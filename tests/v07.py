"""0.7: the circle of fifths on the Play screen. Key ranking logic, notes lighting up, the key window,
the trail, locking a key, out-of-key notes, numerals, the on/off toggle, phone width."""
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


def press(pg, notes, on=True):
    pg.evaluate(f"{notes}.forEach((n) => WS.input.inject(n, {str(on).lower()}, performance.now(), 90))")


with sync_playwright() as p:
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    pg = b.new_page(viewport={"width": 1440, "height": 1100})
    pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    pg.on("console", lambda m: m.type == "error" and errors.append(f"console: {m.text}"))
    pg.goto(URL + "#tonight")
    pg.wait_for_selector(".page-title")
    pg.click("text=Skip for now")

    # ---------- Logic
    r = pg.evaluate("""(() => {
      const F = WS.fifths;
      const name = (pcs, o = {}) => { const w = new Map(pcs.map((p) => [p, 1])); const r = F.rank(w, o); return r.fits.length ? F.keyName(r.fits[0].key) : 'none:' + F.keyName(r.closest.key); };
      return {
        order: F.ORDER.map((pc) => WS.theory.FLAT[pc]).join(' '),
        cScale: name([0, 2, 4, 5, 7, 9, 11]),
        gScale: name([7, 9, 11, 0, 2, 4, 6]),
        ebScale: name([3, 5, 7, 8, 10, 0, 2]),
        cTriad: name([0, 4, 7], { chordRoot: 0, bass: 0 }),
        amTriad: name([9, 0, 4], { chordRoot: 9, bass: 9 }),
        harmMinor: name([9, 11, 0, 2, 4, 5, 8], { bass: 9 }),
        chromatic: name([0, 1, 2, 3]),
        sig: [F.sigText({ tonic: 0 }), F.sigText({ tonic: 2 }), F.sigText({ tonic: 5 }), F.sigText({ tonic: 4, minor: true })],
        nums: F.numerals({ tonic: 0, minor: false }).map((n) => n.ring + n.pos + n.num).join(' '),
        spellF: [F.spell(6, { tonic: 7 }), F.spell(10, { tonic: 5 }), F.spell(8, { tonic: 9, minor: true })],
      };
    })()""")
    check(r["order"] == "C G D A E B G♭ D♭ A♭ E♭ B♭ F", f"fifths order {r['order']}")
    check(r["cScale"] == "C major" and r["gScale"] == "G major" and r["ebScale"] == "E♭ major", f"scales find their keys {r['cScale']}, {r['gScale']}, {r['ebScale']}")
    check(r["cTriad"] == "C major" and r["amTriad"] == "A minor", f"triads lean to their own key {r['cTriad']}, {r['amTriad']}")
    check(r["harmMinor"] == "A minor", f"a raised 7th still reads as A minor {r['harmMinor']}")
    check(r["chromatic"].startswith("none:"), f"C D♭ D E♭ fits no single key {r['chromatic']}")
    check(r["sig"] == ["no sharps or flats", "2 sharps", "1 flat", "1 sharp"], f"key signatures {r['sig']}")
    check(r["nums"] == "maj11IV maj0I maj1V min11ii min0vi min1iii min2vii°", f"numerals placed {r['nums']}")
    check(r["spellF"] == ["F♯", "B♭", "G♯"], f"spelling inside a key {r['spellF']}")

    # ---------- On the Play screen
    pg.goto(URL + "#play")
    pg.wait_for_selector(".cof-panel")
    check(pg.locator(".cof-seg").count() == 24, "24 segments: 12 major, 12 minor")
    check("Play a few notes" in pg.inner_text(".cof-key"), "idle prompt")

    pg.evaluate("WS.S().settings.circleTrail = 3")
    press(pg, "[48, 64, 67]")  # C E G, C in the bass
    pg.wait_for_timeout(150)
    lit = pg.evaluate("[...document.querySelectorAll('.cof-maj.lit')].map((g) => g.dataset.pos).join(',')")
    check(lit == "0,1,4", f"C, G, E light up ({lit})")
    check(pg.inner_text(".cof-key").strip() == "C major", f"C triad shows C major: {pg.inner_text('.cof-key')}")
    check(pg.locator(".cof-maj.chord[data-pos='0']").count() == 1, "the C chord is marked on C")
    check(pg.locator(".cof-seg.in-key").count() == 14, "a 7-wide key window on both rings")
    check(pg.locator(".cof-shape").count() == 1 and pg.locator(".cof-dot").count() == 3, "shape joins the three notes")
    check(pg.locator(".cof-dot.bass").count() == 1, "bass note marked")
    check(pg.locator(".cof-maj[data-pos='0'] .cof-num").text_content() == "I" and pg.locator(".cof-min[data-pos='0'] .cof-num").text_content() == "vi", "I on C, vi on Am")
    pg.screenshot(path=str(SHOTS / "v07-c-major.png"))
    press(pg, "[48, 64, 67]", on=False)

    # Trail: after letting go, notes stay lit for a moment, then fade out
    pg.wait_for_timeout(300)
    check(pg.locator(".cof-maj.lit").count() == 3, "notes stay lit on the trail")
    pg.wait_for_timeout(3300)
    check(pg.locator(".cof-maj.lit").count() == 0, "and fade out after 3 s")

    # A melody one note at a time builds the key
    pg.evaluate("""async () => { for (const n of [67, 69, 71, 72, 74, 76, 78]) { WS.input.inject(n, true, performance.now(), 80); await new Promise((r) => setTimeout(r, 60)); WS.input.inject(n, false, performance.now()); } }""")
    pg.wait_for_timeout(150)
    check(pg.inner_text(".cof-key").strip() == "G major", f"G major scale as a melody: {pg.inner_text('.cof-key')}")
    check("1 sharp" in pg.inner_text(".cof-sub"), "key signature named")
    pg.click("text=Clear")
    check(pg.locator(".cof-maj.lit").count() == 0, "Clear empties the circle")

    # Lock a key, then play outside it
    pg.click(".cof-maj[data-pos='11']")  # F major
    check("F major" in pg.text_content(".cof-key") and "Locked" in pg.text_content(".cof-key"), "click locks F major")
    press(pg, "[60, 64, 66]")  # C E F♯
    pg.wait_for_timeout(100)
    check(pg.locator(".cof-maj.out").count() == 1 and pg.locator(".cof-maj.out[data-pos='6']").count() == 1, "F♯ is out of F major")
    check("Outside the key" in pg.inner_text(".cof-sub"), "outside notes named")
    pg.screenshot(path=str(SHOTS / "v07-locked.png"))
    press(pg, "[60, 64, 66]", on=False)
    pg.click("text=Unlock key")
    check("Locked" not in pg.text_content(".cof-key"), "unlocked")
    pg.click("text=Clear")

    # A minor chord marks the inner ring
    press(pg, "[57, 60, 64]")
    pg.wait_for_timeout(100)
    check(pg.locator(".cof-min.chord[data-pos='0']").count() == 1, "Am chord marked on the inner ring")
    check(pg.inner_text(".cof-key").strip() == "A minor", f"Am triad: {pg.inner_text('.cof-key')}")
    press(pg, "[57, 60, 64]", on=False)

    # Toggle off and on, remembered
    pg.click("button:has-text('Circle of fifths')")
    check(pg.locator(".cof-panel").is_hidden(), "toggle hides the circle")
    check(pg.evaluate("WS.S().settings.playCircle") is False, "setting saved")
    pg.click("button:has-text('Circle of fifths')")
    check(pg.locator(".cof-panel").is_visible(), "toggle shows it again")

    # Phone width
    pg.set_viewport_size({"width": 390, "height": 900})
    pg.goto(URL + "#play")
    pg.wait_for_selector(".cof-panel")
    press(pg, "[50, 53, 57, 60]")
    pg.wait_for_timeout(100)
    w = pg.evaluate("document.querySelector('.cof').getBoundingClientRect().width")
    check(200 < w <= 390, f"circle fits a phone ({w:.0f}px)")
    over = pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(over <= 1, f"no sideways scroll ({over}px)")
    pg.locator(".cof-panel").screenshot(path=str(SHOTS / "v07-phone.png"))
    b.close()

if errors:
    print("\n".join(errors))
    sys.exit(1)
print("All circle-of-fifths checks passed.")
