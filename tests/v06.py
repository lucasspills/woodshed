"""0.6: the Reading Test. Generator and grading logic, the home screen, practice and test runs played by the
debug hooks, results drawn on the page, scrolling between lines, SASR entry, phone width."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
import serve  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
BASE, _srv = serve.start()
URL = BASE + "index.html?debug&nosw"
SHOTS = ROOT / "tests" / "shots"
SHOTS.mkdir(parents=True, exist_ok=True)
errors = []


def check(cond, msg):
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        errors.append(msg)


def wait_phase(pg, phase, timeout=40000):
    pg.wait_for_function(f"WS.ui._reading && WS.ui._reading.phase === '{phase}'", timeout=timeout)


with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 950})
    pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    pg.on("console", lambda m: m.type == "error" and errors.append(f"console: {m.text}"))
    pg.goto(URL + "#tonight")
    pg.wait_for_selector(".page-title")
    pg.click("text=Skip for now")

    # ---------- Generator: every level, every hand texture, bars add up, ends on the tonic
    res = pg.evaluate("""(() => {
      const R = WS.reading; let bad = []; let n = 0;
      for (let idx = 0; idx <= R.MAX; idx++) for (let seed = 1; seed <= 40; seed++) for (const tex of R.textures(idx)) {
        n++;
        const ex = R.generate(idx, { seed, texture: tex });
        for (const st of ['t', 'b']) for (let bar = 0; bar < ex.bars; bar++) {
          const sum = ex.notes.filter((x) => x.staff === st && x.start >= bar * ex.meter.q - 1e-9 && x.start < (bar + 1) * ex.meter.q - 1e-9).reduce((s, x) => s + x.dur, 0);
          if (Math.abs(sum - ex.meter.q) > 1e-6) bad.push([idx, seed, tex, st, bar, sum]);
        }
        const mel = ex.notes.filter((x) => !x.rest && x.tags && x.tags.mel);
        const last = mel[mel.length - 1].heads; const p = last[last.length - 1].pos;
        if ((((p - ex.key.tL) % 7) + 7) % 7 !== 0) bad.push([idx, seed, tex, 'end']);
        if (!ex.expected.length) bad.push([idx, seed, tex, 'empty']);
      }
      return { n, bad: bad.slice(0, 5), nbad: bad.length };
    })()""")
    check(res["nbad"] == 0, f"{res['n']} generated excerpts fill every bar and end on the tonic {res['bad']}")
    lv = pg.evaluate("WS.reading.LEVELS.map((c) => [c.level, c.step, c.tempo])")
    check(len(lv) == 25 and lv[0][:2] == [1, 0] and lv[-1][:2] == [5, 4], "25 steps: levels 1 to 5, five steps each")

    # ---------- Grading
    g = pg.evaluate("""(() => {
      const R = WS.reading;
      const ex = R.generate(6, { seed: 3, texture: 'both' });
      const clock = { t0: 10, spq: 0.75 };
      const perfect = ex.expected.map((e) => ({ midi: e.midi, t: 10 + e.beat * 0.75 + 0.01 }));
      const a = R.grade(ex, perfect, clock);
      const missOne = perfect.filter((_, i) => i !== 2);
      const b = R.grade(ex, missOne, clock);
      const wrong = perfect.map((p, i) => (i === 1 ? { ...p, midi: p.midi + 1 } : p));
      const c = R.grade(ex, wrong, clock);
      // Stop for a bar in the middle
      const mid = ex.q / 2;
      const stop = perfect.filter((p) => { const beat = (p.t - 10) / 0.75; return beat < mid || beat >= mid + 3; });
      const d = R.grade(ex, stop, clock);
      const late = perfect.map((p) => ({ ...p, t: p.t + 0.2 }));
      const e = R.grade(ex, late, clock);
      return { a: [a.total, a.passed, a.perfect, a.stops], b: [b.total, b.passed, b.matched, b.expected], c: [c.extras.length, c.pitch < 1], d: [d.stops, d.passed], e: [e.rhythm, e.pitch] };
    })()""")
    check(g["a"][0] > 0.99 and g["a"][1] and g["a"][2] and g["a"][3] == 0, f"a clean take is perfect {g['a']}")
    check(g["b"][2] == g["b"][3] - 1 and g["b"][0] < g["a"][0], f"a missed note costs pitch {g['b']}")
    check(g["c"][0] == 1 and g["c"][1], f"a wrong note is an extra {g['c']}")
    check(g["d"][0] >= 1 and not g["d"][1], f"three beats of silence is a stop and fails {g['d']}")
    check(g["e"][1] > 0.99 and g["e"][0] < 0.7, f"late notes keep pitch but lose rhythm {g['e']}")

    # ---------- Test score arithmetic
    t = pg.evaluate("""(() => {
      const R = WS.reading; const t = R.newTest(0);
      const ok = { total: 0.95, passed: true, notes: [], extras: [], stopAt: [] };
      const no = { total: 0.7, passed: false, notes: [], extras: [], stopAt: [] };
      const ex = R.generate(0, { seed: 1 });
      [ok, ok, ok, no, ok, no, no].forEach((r) => R.testRecord(t, ex, r));
      return { done: t.done, hp: t.hp, score: R.testScore(t), strikes: t.strikes };
    })()""")
    check(t["done"] and t["hp"] == 3 and t["strikes"] == 3 and 160 <= t["score"] <= 179, f"4 passes then 3 misses ends near 160–179 {t}")

    # ---------- Home screen
    pg.goto(URL + "#reading")
    pg.wait_for_selector(".rt-card")
    check(pg.locator(".nav-link[data-view=reading].active").count() == 1, "Reading is in the rail and active")
    pg.screenshot(path=str(SHOTS / "60-reading-home.png"), full_page=True)

    # ---------- Practice: a clean take
    pg.evaluate("WS.debug.readTempo = 150")
    pg.evaluate("WS.ui.startReading({ mode: 'practice', start: 7 })")
    wait_phase(pg, "preview")
    pg.wait_for_selector(".rt-paper svg.score")
    check(pg.locator(".rt-paper .mg.head").count() > 4, "the excerpt is engraved with noteheads")
    check(pg.evaluate("getComputedStyle(document.querySelector('.rt-paper')).backgroundColor") == "rgb(255, 255, 255)", "the page is white")
    pg.screenshot(path=str(SHOTS / "61-reading-preview.png"))
    pg.keyboard.press("Space")
    pg.evaluate("WS.debug.readPlay()")
    pg.wait_for_timeout(2600)
    check(pg.evaluate("document.querySelector('.score-cursor').getAttribute('opacity')") == "1", "the cursor shows while playing")
    pg.screenshot(path=str(SHOTS / "62-reading-playing.png"))
    wait_phase(pg, "result")
    r = pg.evaluate("WS.ui._reading.res")
    check(r["passed"] and r["stops"] == 0 and r["pitch"] > 0.99, f"debug play passes a practice excerpt ({round(r['total'] * 100)}%, rhythm {round(r['rhythm'] * 100)}%)")
    check(pg.locator(".rt-paper .h-good").count() > 0 and pg.locator(".rt-paper .h-miss").count() == 0, "noteheads are marked green after the take")
    pg.screenshot(path=str(SHOTS / "63-reading-result-pass.png"))

    # A take with a stop and a wrong note
    pg.keyboard.press("Space")
    wait_phase(pg, "preview")
    pg.evaluate("WS.ui._reading.start()")
    pg.evaluate("WS.debug.readPlay({ stopFrom: 4, stopBeats: 4, wrong: [0] })")
    wait_phase(pg, "result")
    r = pg.evaluate("WS.ui._reading.res")
    check(not r["passed"] and r["stops"] >= 1 and len(r["extras"]) >= 1, f"a stop and a wrong note fail the excerpt ({r['stops']} stops, {len(r['extras'])} extras)")
    check(pg.locator(".rt-paper .h-miss").count() > 0 and pg.locator(".rt-paper .h-extra").count() > 0 and pg.locator(".stop-mark").count() > 0, "missed notes red, wrong notes as x-heads, the stop marked")
    st = pg.evaluate("WS.debug.state().reading")
    check(st["excerpts"] == 9 and st["passed"] == 5 and st["practice"]["idx"] == 6, f"practice drops a step on a miss and counts excerpts {st['excerpts']}, {st['practice']}")
    pg.screenshot(path=str(SHOTS / "64-reading-result-fail.png"))
    pg.click("text=Done")
    pg.wait_for_selector(".rt-card")

    # ---------- The test: 3 passes, then 3 misses
    pg.evaluate("WS.ui.startReading({ mode: 'test', start: 0 })")
    for i in range(6):
        wait_phase(pg, "preview")
        pg.evaluate("WS.ui._reading.start()")
        if i < 3:
            pg.evaluate("WS.debug.readPlay()")
        wait_phase(pg, "result", timeout=60000)
        if i < 5:
            pg.keyboard.press("Enter")
    pg.wait_for_selector(".rt-summary", timeout=5000) if pg.locator(".rt-summary").count() else pg.click("text=See your score")
    pg.wait_for_selector(".rt-summary")
    s = pg.evaluate("WS.debug.state()")
    tests = s["reading"]["tests"]
    check(len(tests) == 1 and 140 <= tests[0]["score"] <= 159 and tests[0]["n"] == 6, f"the test ends after three misses with a score ({tests})")
    check(s["days"][pg.evaluate("WS.todayKey()")]["sight"], "a finished test ticks tonight's sight-reading")
    check("read-first" in s.get("ach", {}), "the first-test trophy unlocks")
    pg.screenshot(path=str(SHOTS / "65-reading-test-summary.png"))

    # ---------- SASR entry and the chart
    pg.click("text=Back to Reading")
    pg.wait_for_selector(".rt-sasr-in")
    pg.fill(".rt-sasr-in", "196")
    pg.click("text=Add score")
    pg.wait_for_selector(".rt-chart")
    check(pg.locator(".rt-line-s-dot").count() == 1 and pg.locator(".rt-line-w-dot").count() == 1, "the chart shows a Woodshed test and an SASR score")
    check("Reading Test" in pg.inner_text(".rt-card") and "From my level" in pg.inner_text(".rt-starts"), "a score offers starting from your level")
    pg.screenshot(path=str(SHOTS / "66-reading-home-after.png"), full_page=True)

    # ---------- Phone width: two bars a line, the page scrolls to the line being played
    m = b.new_page(viewport={"width": 390, "height": 844})
    m.on("pageerror", lambda e: errors.append(f"pageerror (phone): {e}"))
    m.goto(URL + "#reading")
    m.wait_for_selector(".rt-card")
    over = m.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
    check(not over, "the Reading home fits a phone without sideways scrolling")
    m.screenshot(path=str(SHOTS / "67-reading-phone.png"), full_page=True)
    m.evaluate("WS.debug.readTempo = 150")
    # Level 3.4 has 8-bar excerpts: four lines at two bars a line
    m.evaluate("WS.ui.startReading({ mode: 'practice', start: 14 })")
    m.wait_for_function("WS.ui._reading && WS.ui._reading.phase === 'preview'")
    nsys = m.evaluate("document.querySelectorAll('.rt-paper .system').length")
    check(nsys >= 3, f"a long excerpt breaks into {nsys} lines on a phone")
    m.evaluate("WS.ui._reading.start()")
    m.evaluate("WS.debug.readPlay()")
    m.wait_for_timeout(9000)
    top = m.evaluate("document.querySelector('.rt-paper').scrollTop")
    check(top > 20, f"the page scrolls down to the line being played ({top}px)")
    m.screenshot(path=str(SHOTS / "68-reading-phone-run.png"))
    m.wait_for_function("WS.ui._reading.phase === 'result'", timeout=60000)
    m.close()

    b.close()

print()
if errors:
    print(f"{len(errors)} problem(s):")
    for e in errors:
        print(" -", e)
    sys.exit(1)
print("All reading checks passed.")
