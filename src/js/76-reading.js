/* The Reading screen: the sight-reading test and practice, played on a white page of real sheet music.
   Preview → count-in → play in real time (cursor, metronome, optional play-along) → marks on the page.
   Spec: docs/reading-test.md. */
(function () {
  const h = WS.h;
  const svg = WS.svg;
  const UI = WS.ui;
  const VIEWS = UI.VIEWS;
  const R = WS.reading;
  const A = WS.audio;
  const btn = (label, onclick, cls = 'btn') => h('button', { type: 'button', class: cls, onclick }, label);
  const pct = (x) => `${Math.round(x * 100)}%`;
  const PREVIEW_S = 20;

  const icon = (d, size = 18) => svg('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'icon' }, svg('path', { d }));
  const BOOK = 'M4 5.5h6a2 2 0 0 1 2 2V19a2 2 0 0 0-2-2H4zM20 5.5h-6a2 2 0 0 0-2 2V19a2 2 0 0 1 2-2h6z';

  const settings = () => WS.S().settings;
  const S0 = () => {
    const s = settings();
    if (s.readAlong == null) s.readAlong = true;
    if (s.readAlongVol == null) s.readAlongVol = 0.35;
    if (s.readMetroVol == null) s.readMetroVol = 0.7;
    if (s.readTempo == null) s.readTempo = 1;
    if (s.readHands == null) s.readHands = 'rotate';
    return s;
  };
  const onLeave = (el, fn) => {
    const obs = new MutationObserver(() => { if (!document.body.contains(el)) { obs.disconnect(); fn(); } });
    obs.observe(WS.$('#view'), { childList: true });
  };

  /* =========================================================================================
     HOME
     ========================================================================================= */
  VIEWS.reading = (root) => {
    UI._readingActive = false;
    const s = S0();
    const r = R.st();
    const last = R.lastScore();
    const today = WS.todayKey();
    const td = r.days[today] || { n: 0, passed: 0 };
    root.append(h('header', { class: 'page-head' },
      h('div', { class: 'page-head-text' },
        h('h1', { class: 'page-title', text: 'Reading' }),
        h('p', { class: 'page-sub', text: 'Sight-reading on real sheet music, new every time. Never stop, keep your eyes ahead, and let the mistakes go.' }))));

    // Numbers
    root.append(h('section', { class: 'rt-stats' },
      stat(last != null ? String(last) : '–', last != null ? R.levelName(R.idxOf(last)) : 'Take a test to get a score', 'Last test'),
      stat(r.best ? String(r.best) : '–', r.best ? 'your best so far' : 'no tests yet', 'Best'),
      stat(String(td.n), `${td.passed} passed today · ${WS.fmtInt(r.excerpts)} in all`, 'Excerpts today'),
      stat(R.label(R.practiceStart()), R.LEVELS[R.practiceStart()].title, 'Practice level')));

    // Test and practice
    const starts = R.startPoints();
    const testPanel = h('section', { class: 'panel rt-card' },
      h('div', { class: 'rt-card-h' }, icon(BOOK, 22), h('h2', { text: 'Reading Test' })),
      h('p', { text: 'Your score on a 100–1900 scale, like the SASR. Right hand, left hand, then hands together, getting harder with every pass. Three misses end it. About 10–15 minutes.' }),
      h('div', { class: 'rt-starts' }, starts.map((st) => h('button', { type: 'button', class: `rt-start${st.id === (last != null ? 'mine' : 'beginner') ? ' rt-start-rec' : ''}`, onclick: () => UI.startReading({ mode: 'test', start: st.idx }) },
        h('strong', { text: st.name }), h('span', { class: 'muted small', text: st.note })))),
      h('p', { class: 'muted small', text: 'Passing needs 80% with no stops. Only levels 1–5 exist so far, so the test tops out at 599.' }));

    let pIdx = R.practiceStart();
    const pLabel = h('strong', { class: 'rt-plabel' });
    const pTitle = h('span', { class: 'muted small' });
    const paintP = () => { pLabel.textContent = `Level ${R.label(pIdx)}`; pTitle.textContent = `${R.LEVELS[pIdx].title}. ${R.LEVELS[pIdx].adds}`; UI.glyphify(pTitle); };
    paintP();
    const hands = h('select', { class: 'select', 'aria-label': 'Hands', onchange: (e) => { s.readHands = e.target.value; WS.store.save(); } },
      [['rotate', 'Rotate hands'], ['rh', 'Right hand'], ['lh', 'Left hand'], ['both', 'Hands together']].map(([v, l]) => h('option', { value: v, selected: s.readHands === v ? true : null }, l)));
    const tempoOut = h('output', { class: 'rt-out', text: pct(s.readTempo) });
    const tempo = h('input', { type: 'range', min: 0.7, max: 1.2, step: 0.05, value: s.readTempo, 'aria-label': 'Tempo', oninput: (e) => { s.readTempo = Number(e.target.value); tempoOut.textContent = pct(s.readTempo); WS.store.save(); } });
    const practicePanel = h('section', { class: 'panel rt-card' },
      h('div', { class: 'rt-card-h' }, icon('M12 20V10M18 20V4M6 20v-4', 22), h('h2', { text: 'Practice' })),
      h('p', { text: 'Easy reading, lots of it. Three passes in a row move you up a step, a miss moves you down one. Leans toward your weak spots. Doesn’t touch your score.' }),
      h('div', { class: 'rt-level-pick' },
        btn('−', () => { pIdx = Math.max(0, pIdx - 1); paintP(); }, 'btn btn-ghost btn-sm'),
        h('div', { class: 'rt-level-txt' }, pLabel, pTitle),
        btn('+', () => { pIdx = Math.min(R.MAX, pIdx + 1); paintP(); }, 'btn btn-ghost btn-sm')),
      h('div', { class: 'row rt-prow' }, hands, h('label', { class: 'rt-range' }, 'Tempo ', tempo, tempoOut)),
      h('div', { class: 'row' }, btn('Start practice', () => UI.startReading({ mode: 'practice', start: pIdx }), 'btn btn-primary')));
    root.append(h('div', { class: 'rt-grid' }, testPanel, practicePanel));

    // History
    root.append(historyPanel());

    // Weak spots
    const weak = R.weakSpots();
    root.append(h('section', { class: 'panel' },
      h('h2', { text: 'Weak spots' }),
      weak.length
        ? h('ul', { class: 'rt-weak' }, weak.map((w) => h('li', {},
          h('span', { text: w.label }),
          h('span', { class: 'pbar' }, h('i', { style: { width: `${Math.round(w.acc * 100)}%` } })),
          h('span', { class: 'muted small', text: `${pct(w.acc)} of ${w.n}` }))))
        : h('p', { class: 'muted', text: 'After a few excerpts this lists the notes, leaps and rhythms you miss most. Practice mode works them in.' })));

    // Levels
    root.append(h('section', { class: 'panel' },
      h('h2', { text: 'The levels' }),
      h('p', { class: 'muted small', text: 'Each level has five steps of 20 points. A step adds one thing to everything before it.' }),
      h('ol', { class: 'rt-levels' }, [0, 1, 2, 3, 4].map((L) => h('li', {},
        h('h3', {}, `Level ${L + 1} `, h('span', { class: 'muted small', text: `${100 * (L + 1)}–${100 * (L + 1) + 99} · ${R.LEVELS[L * 5].title}` })),
        h('ol', { class: 'rt-steps' }, [0, 1, 2, 3, 4].map((k) => {
          const c = R.LEVELS[L * 5 + k];
          return h('li', {}, h('span', { class: 'rt-step-n', text: R.label(c.idx) }), h('span', { text: `${c.adds} ` }), h('span', { class: 'muted small', text: `♩ ${c.tempo}` }));
        }))))),
      h('p', { class: 'muted small', text: 'Levels 6–18 (up to 1900) come later.' })));
  };

  const stat = (big, small, label) => h('div', { class: 'stat rt-stat' },
    h('p', { class: 'stat-label', text: label }), h('span', { class: 'big-num', text: big }), h('p', { class: 'muted small', text: small }));

  /* Scores over time, Woodshed's next to the SASR scores entered by hand */
  const historyPanel = () => {
    const r = R.st();
    const tests = r.tests.slice(-40);
    const sasr = r.sasr.slice(-40);
    const panel = h('section', { class: 'panel' }, h('h2', { text: 'Your scores' }));
    const all = [...tests.map((t) => ({ day: t.day, v: t.score, k: 'w' })), ...sasr.map((t) => ({ day: t.day, v: t.score, k: 's' }))].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    if (!all.length) panel.append(h('p', { class: 'muted', text: 'Your test scores show up here. Add your Piano Marvel SASR scores below to see both on one chart.' }));
    else {
      const days = [...new Set(all.map((p) => p.day))];
      const W = 640; const H = 200; const pl = 40; const pr = 12; const pt = 12; const pb = 26;
      const vmin = Math.max(100, Math.floor((Math.min(...all.map((p) => p.v)) - 20) / 50) * 50);
      const vmax = Math.ceil((Math.max(...all.map((p) => p.v)) + 20) / 50) * 50;
      const xOf = (day) => (days.length === 1 ? (pl + W - pr) / 2 : pl + (days.indexOf(day) / (days.length - 1)) * (W - pl - pr));
      const yOf = (v) => pt + (1 - (v - vmin) / Math.max(1, vmax - vmin)) * (H - pt - pb);
      const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'rt-chart', role: 'img', 'aria-label': `Reading scores over time: ${tests.length} Woodshed tests, ${sasr.length} SASR scores` });
      for (let v = vmin; v <= vmax; v += 50) {
        g.append(svg('line', { x1: pl, x2: W - pr, y1: yOf(v), y2: yOf(v), class: 'rt-grid-l' }));
        const tx = svg('text', { x: pl - 6, y: yOf(v) + 4, class: 'rt-axis', 'text-anchor': 'end' });
        tx.textContent = String(v);
        g.append(tx);
      }
      for (const [k, cls] of [['w', 'rt-line-w'], ['s', 'rt-line-s']]) {
        const pts = all.filter((p) => p.k === k);
        // One point per day: the day's last score
        const byDay = new Map(); pts.forEach((p) => byDay.set(p.day, p.v));
        const list = [...byDay.entries()].map(([day, v]) => [xOf(day), yOf(v), v, day]);
        if (list.length > 1) g.append(svg('polyline', { points: list.map(([x, y]) => `${x},${y}`).join(' '), class: cls }));
        list.forEach(([x, y, v, day]) => { const c = svg('circle', { cx: x, cy: y, r: 4, class: `${cls}-dot` }); c.append(svg('title', {})); c.firstChild.textContent = `${k === 'w' ? 'Woodshed' : 'SASR'} ${v} · ${WS.fmtDay(day)}`; g.append(c); });
      }
      const ends = [days[0], days[days.length - 1]];
      [...new Set(ends)].forEach((d) => { const t = svg('text', { x: xOf(d), y: H - 6, class: 'rt-axis', 'text-anchor': 'middle' }); t.textContent = WS.fmtDay(d); g.append(t); });
      panel.append(h('div', { class: 'rt-legend' }, h('span', { class: 'rt-key rt-key-w' }, 'Woodshed test'), h('span', { class: 'rt-key rt-key-s' }, 'SASR (Piano Marvel)')), g);
    }
    // Enter an SASR score
    const inp = h('input', { type: 'number', min: 100, max: 1900, step: 1, placeholder: 'e.g. 196', class: 'input rt-sasr-in', 'aria-label': 'SASR score' });
    const add = () => {
      const v = Number(inp.value);
      if (!(v >= 100 && v <= 1900)) { WS.toast('An SASR score is between 100 and 1900.'); return; }
      R.addSasr(v);
      WS.toast(`Saved SASR ${Math.round(v)} for today.`);
      UI.rerender();
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    const lastS = r.sasr[r.sasr.length - 1];
    panel.append(h('div', { class: 'row rt-sasr' }, h('label', { class: 'muted small' }, 'Took the SASR? ', inp), btn('Add score', add, 'btn btn-ghost btn-sm'),
      lastS ? h('span', { class: 'muted small', text: `Last SASR: ${lastS.score} on ${WS.fmtDay(lastS.day)}` }) : null));
    return panel;
  };

  /* =========================================================================================
     A RUN (test or practice)
     ========================================================================================= */
  UI.startReading = ({ mode, start }) => {
    if (UI.current !== 'reading') { location.hash = '#reading'; UI.go('reading'); }
    const s = S0();
    const root = WS.$('#view');
    root.replaceChildren();
    const ctx = A.ensure();
    WS.out.ensure();
    WS.input.qwertyWanted = true;
    WS.input.forceSound = true;
    UI._readingActive = true;
    if (WS.piano && WS.piano.available() && WS.piano.status === 'idle') WS.piano.load();
    if (WS.input.status !== 'connected' && settings().inputMode !== 'qwerty') WS.toast('No MIDI keyboard connected: computer keys play C3 upward (Z row) and C4 upward (Q row).', 4200);

    const run = mode === 'test' ? R.newTest(start) : R.newPractice(start, s.readHands, s.readTempo);
    // Audio paths for this run: clicks and play-along each with their own level
    const clickGain = ctx.createGain(); clickGain.gain.value = s.readMetroVol; clickGain.connect(A.master);
    const alongGain = ctx.createGain(); alongGain.gain.value = s.readAlong ? s.readAlongVol : 0; alongGain.connect(WS.out.bus);
    let scheduled = [];   // play-along voices and synth nodes for this excerpt

    // ---- Layout
    const title = h('h1', { class: 'page-title rt-title' });
    const kicker = h('span', { class: 'sheet-kicker' });
    const meta = h('div', { class: 'rt-meta' });
    const paper = h('div', { class: 'rt-paper', tabindex: '-1' });
    const status = h('p', { class: 'rt-status', 'aria-live': 'polite' });
    const actions = h('div', { class: 'row rt-actions' });
    const resultBox = h('div', { class: 'rt-result', hidden: true });

    const alongTog = h('input', { type: 'checkbox', checked: s.readAlong ? true : null, onchange: (e) => { s.readAlong = e.target.checked; alongGain.gain.setTargetAtTime(s.readAlong ? s.readAlongVol : 0, ctx.currentTime, 0.02); alongVol.disabled = !s.readAlong; WS.store.save(); } });
    const alongVol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.readAlongVol, 'aria-label': 'Play-along volume', disabled: s.readAlong ? null : true, oninput: (e) => { s.readAlongVol = Number(e.target.value); if (s.readAlong) alongGain.gain.setTargetAtTime(s.readAlongVol, ctx.currentTime, 0.02); WS.store.save(); } });
    const metroVol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.readMetroVol, 'aria-label': 'Metronome volume', oninput: (e) => { s.readMetroVol = Number(e.target.value); clickGain.gain.setTargetAtTime(s.readMetroVol, ctx.currentTime, 0.02); WS.store.save(); } });
    const mixer = h('div', { class: 'rt-mixer' },
      h('label', { class: 'rt-mix' }, alongTog, ' Play-along', alongVol),
      h('label', { class: 'rt-mix' }, 'Metronome', metroVol));

    root.append(h('div', { class: 'rt-run' },
      h('div', { class: 'rt-top' },
        btn('← Reading', () => quit(), 'btn btn-ghost btn-sm'),
        h('div', { class: 'rt-head' }, kicker, title),
        meta),
      mixer,
      paper,
      h('div', { class: 'rt-under' }, status, actions),
      resultBox));
    UI.glyphify(root);

    let ex = null; let rendered = null; let phase = 'idle'; let timer = null; let raf = 0;
    let clock = null; let played = []; let lastSys = -1; let previewEnd = 0;
    const cal = () => (settings().calibrationMs || 0) / 1000;

    const paintMeta = () => {
      meta.replaceChildren();
      if (run.mode === 'test') {
        meta.append(h('span', { class: 'rt-strikes', title: 'Misses: three end the test' },
          [...Array(R.STRIKES)].map((_, i) => h('span', { class: `rt-strike${i < run.strikes ? ' on' : ''}` }))),
        h('span', { class: 'muted small', text: `Excerpt ${run.n + (phase === 'result' || phase === 'done' ? 0 : 1)} · score so far ${R.testScore(run)}` }));
      } else {
        meta.append(h('span', { class: 'rt-strikes', title: 'Passes in a row: three move you up' },
          [0, 1, 2].map((i) => h('span', { class: `rt-streak${i < run.streak ? ' on' : ''}` }))),
        h('span', { class: 'muted small', text: `${run.passed} of ${run.n} passed${run.tempoPct !== 1 ? ` · tempo ${pct(run.tempoPct)}` : ''}` }));
      }
    };
    const setTitle = () => {
      kicker.textContent = run.mode === 'test' ? 'Reading Test' : 'Practice';
      title.textContent = `Level ${R.label(ex.idx)} · ${ex.texture === 'rh' ? 'Right hand' : ex.texture === 'lh' ? 'Left hand' : 'Hands together'}`;
    };

    const stopAudio = () => {
      for (const v of scheduled) {
        try {
          if (v.g) { v.g.gain.cancelScheduledValues(ctx.currentTime); v.g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); }
          (v.srcs || []).forEach((x) => { try { x.stop(ctx.currentTime + 0.2); } catch (e) { /* ok */ } });
        } catch (e) { /* ok */ }
      }
      scheduled = [];
    };

    // ---- One excerpt
    const nextExcerpt = () => {
      stopAudio();
      cancelAnimationFrame(raf); clearInterval(timer);
      resultBox.hidden = true;
      ex = run.mode === 'test' ? R.testExcerpt(run) : R.practiceExcerpt(run);
      if (WS.debug && WS.debug.readTempo) ex.tempo = WS.debug.readTempo;
      const tm = R.timing(ex, run.mode === 'practice' ? run.tempoPct : 1);
      // Keep the staff a readable size: on a narrow page draw fewer, larger bars per line
      const pw = paper.clientWidth || 1000;
      const W = pw >= 900 ? 1000 : Math.max(460, Math.min(1000, Math.round(pw / 0.68)));
      rendered = WS.engrave.render(ex, { width: W, barsPerSystem: W < 720 ? 2 : W < 900 && ex.bars > 4 ? 3 : null, tempoText: tm.clickBpm });
      paper.replaceChildren(rendered.svg);
      paper.scrollTop = 0;
      lastSys = 0;
      sizePaper();
      setTitle();
      paintMeta();
      startPreview(tm);
    };

    const sizePaper = () => {
      if (!rendered) return;
      const scale = paper.clientWidth / rendered.width;
      const n = rendered.systems.length;
      paper.style.maxHeight = n > 2 ? `${Math.round((2 * rendered.sysH + 14) * scale)}px` : '';
    };
    const onResize = () => sizePaper();
    window.addEventListener('resize', onResize);

    const startPreview = (tm) => {
      phase = 'preview';
      played = [];
      previewEnd = performance.now() + PREVIEW_S * 1000;
      actions.replaceChildren(btn('Start now (Space)', () => go(tm), 'btn btn-primary'), btn(run.mode === 'test' ? 'End test' : 'Done', () => quit(), 'btn btn-ghost'));
      const paint = () => {
        const left = Math.max(0, Math.ceil((previewEnd - performance.now()) / 1000));
        status.replaceChildren(h('strong', { text: `Look it over: ${left}s. ` }), `${ex.key.name}, ${ex.meter.num}/${ex.meter.den}, ${ex.bars} bars at ${ex.meter.beat === 1.5 ? '♩.' : '♩'} = ${tm.clickBpm}. Space, Enter or a tap of the pedal starts it.`);
        UI.glyphify(status);
        if (left <= 0) go(tm);
      };
      paint();
      timer = setInterval(paint, 250);
      rendered.setCursor(0);
      rendered.setCursor(null);
    };

    // ---- Count-in and play
    const go = (tm) => {
      if (phase !== 'preview') return;
      clearInterval(timer);
      phase = 'countin';
      actions.replaceChildren(btn(run.mode === 'test' ? 'End test' : 'Stop', () => quit(), 'btn btn-ghost'));
      A.ensure();
      const startAt = ctx.currentTime + 0.35;
      const t0 = startAt + tm.countIn * tm.spq;
      clock = { t0, spq: tm.spq, tm, end: t0 + ex.q * tm.spq };
      // Clicks: one bar of count-in, then through to the end
      const clicks = Math.round((tm.countIn + ex.q) / ex.meter.beat);
      for (let i = 0; i < clicks; i++) {
        const t = startAt + i * tm.spb;
        A.click(t, i % tm.clicksPerBar === 0, clickGain);
      }
      // Play-along: the right notes, in time, through their own volume
      const P = WS.piano;
      for (const e of ex.expected) {
        const t = t0 + e.beat * tm.spq;
        const dur = Math.max(0.12, e.dur * tm.spq * 0.94);
        if (P && P.ready()) { const v = P.schedule(e.midi, 64, t, dur, alongGain); if (v) scheduled.push(v); }
        else scheduled.push(synthNote(e.midi, t, dur));
      }
      rendered.setCursor(0);
      loop();
    };

    const synthNote = (midi, t, dur) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.15);
      o.connect(g).connect(alongGain);
      o.start(t); o.stop(t + dur + 0.2);
      return { g, srcs: [o] };
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const now = A.heardNow();
      const beat = (now - clock.t0) / clock.spq;
      if (beat < 0) {
        phase = 'countin';
        const n = Math.floor((now - (clock.t0 - clock.tm.countIn * clock.spq)) / clock.tm.spb) + 1;
        status.replaceChildren(h('span', { class: 'rt-count' }, [...Array(clock.tm.clicksPerBar)].map((_, i) => h('span', { class: i < n ? 'on' : '', text: String(i + 1) }))));
        rendered.setCursor(0);
        return;
      }
      if (phase === 'countin') { phase = 'play'; status.replaceChildren(h('span', { class: 'rt-playing', text: 'Keep going. Eyes ahead.' })); }
      const sys = rendered.setCursor(Math.min(beat, ex.q - 1e-3));
      if (sys != null && sys !== lastSys) {
        lastSys = sys;
        // Bring the line being played to the top, with the next one showing underneath
        const scale = paper.clientWidth / rendered.width;
        paper.scrollTo({ top: Math.max(0, (rendered.systems[sys].y - 4) * scale), behavior: WS.reducedMotion() ? 'auto' : 'smooth' });
      }
      if (now > clock.end + Math.min(0.6 * clock.spq, 0.55) + 0.05) finishExcerpt();
    };

    const onNote = (e) => {
      if (e.src === 'playback') return;
      if (phase === 'preview' || phase === 'result' || phase === 'done' || phase === 'idle') return;
      played.push({ midi: e.n, t: A.perfToHeard(e.t) - cal() });
    };
    const onPedal = (e) => {
      if (!e.down) return;
      if (phase === 'preview') go(R.timing(ex, run.mode === 'practice' ? run.tempoPct : 1));
      else if (phase === 'result') advance();
    };

    // ---- After the take
    let lastRes = null;
    const finishExcerpt = () => {
      cancelAnimationFrame(raf);
      phase = 'result';
      rendered.setCursor(null);
      const res = R.grade(ex, played, clock);
      lastRes = res;
      rendered.markResult(res);
      paper.scrollTo({ top: 0, behavior: 'auto' });
      let moved = 0;
      if (run.mode === 'test') R.testRecord(run, ex, res);
      else moved = R.practiceRecord(run, ex, res);
      if (res.passed) A.sfx('good'); else A.sfx('miss');
      paintMeta();
      status.replaceChildren(h('strong', { class: res.passed ? 'ok' : 'no', text: res.passed ? (res.perfect ? 'Perfect.' : 'Passed.') : res.stops ? 'Not yet: you stopped.' : 'Not yet.' }),
        ` ${pct(res.total)}`);
      resultBox.hidden = false;
      resultBox.replaceChildren(
        h('div', { class: 'rt-res-nums' },
          num('Score', pct(res.total), res.total >= 0.8 ? 'ok' : 'no'),
          num('Notes', pct(res.pitch), '', `${res.matched} of ${res.expected}${res.extras.length ? `, ${res.extras.length} extra` : ''}`),
          num('Rhythm', pct(res.rhythm), '', 'on the beat'),
          num('Stops', String(res.stops), res.stops ? 'no' : 'ok', res.stops ? 'more than 1½ beats of silence' : 'kept going')),
        h('p', { class: 'rt-legend-line' },
          h('span', { class: 'lg lg-good' }, 'on time'), h('span', { class: 'lg lg-off' }, 'off the beat'), h('span', { class: 'lg lg-miss' }, 'missed'), h('span', { class: 'lg lg-x' }, 'wrong note')),
        run.mode === 'practice' && moved ? h('p', { class: moved > 0 ? 'ok-line' : 'muted', text: moved > 0 ? `Three in a row: up to level ${R.label(run.idx)}.` : `Down to level ${R.label(run.idx)} for now.` }) : null,
        run.mode === 'test' && res.passed && !run.done ? h('p', { class: 'ok-line', text: `Up to ${R.value(run.idx)}.` }) : null,
        run.mode === 'test' && !res.passed && !run.done ? h('p', { class: 'muted', text: `Miss ${run.strikes} of ${R.STRIKES}. Next one is the same level.` }) : null);
      UI.glyphify(resultBox);
      if (run.mode === 'test' && run.done) {
        actions.replaceChildren(btn('See your score (Enter)', () => advance(), 'btn btn-primary'));
      } else {
        actions.replaceChildren(btn('Next (Space)', () => advance(), 'btn btn-primary'), btn(run.mode === 'test' ? 'End test' : 'Done', () => quit(), 'btn btn-ghost'));
      }
      actions.querySelector('.btn-primary').focus({ preventScroll: true });
    };
    const num = (label, v, cls, sub) => h('div', { class: 'rt-num' }, h('span', { class: 'muted small', text: label }), h('strong', { class: cls || '', text: v }), sub ? h('span', { class: 'muted small', text: sub }) : null);

    const advance = () => {
      if (phase !== 'result') return;
      if (run.mode === 'test' && run.done) return endTest();
      nextExcerpt();
    };

    // ---- Ending
    const endTest = () => {
      phase = 'done';
      stopAudio();
      const out = R.finishTest(run);
      const pane = h('section', { class: 'summary rt-summary', role: 'dialog', 'aria-labelledby': 'rt-sum' },
        h('p', { class: 'sheet-kicker', text: 'Reading Test' }),
        h('h2', { id: 'rt-sum', class: 'sum-title sum-pass', text: String(out.score) }),
        h('p', { class: 'sum-line', text: `${R.levelName(R.idxOf(out.score))}: ${R.LEVELS[R.idxOf(out.score)].title}.` }),
        out.first ? h('p', { class: 'ok-line', text: 'Your first score. Take it again tomorrow and watch it move.' })
          : out.newBest ? h('p', { class: 'ok-line', text: `New best (was ${out.prevBest}).` }) : h('p', { class: 'muted', text: `Best: ${R.best()}.` }),
        h('p', { class: 'sum-xp', text: `+${out.xp} XP` }),
        h('ol', { class: 'rt-log' }, run.log.map((x) => h('li', { class: x.passed ? 'ok' : 'no' }, h('span', { text: R.label(x.idx) }), h('span', { text: x.texture === 'rh' ? 'RH' : x.texture === 'lh' ? 'LH' : 'Both' }), h('span', { text: `${x.total}%` })))),
        h('div', { class: 'sheet-actions' },
          btn('Practise at this level', () => UI.startReading({ mode: 'practice', start: R.idxOf(out.score - 40) }), 'btn btn-primary'),
          btn('Back to Reading', () => { UI._readingActive = false; UI.go('reading'); }, 'btn btn-ghost')));
      WS.$('.rt-run').replaceChildren(pane);
      UI.glyphify(pane);
      pane.querySelector('.btn-primary').focus();
    };

    const quit = () => {
      cancelAnimationFrame(raf); clearInterval(timer);
      stopAudio();
      if (run.mode === 'test' && run.n > 0 && phase !== 'done') {
        run.done = true;
        phase = 'result';
        return endTest();
      }
      if (run.mode === 'practice' && run.n > 0) {
        const out = R.finishPractice(run);
        if (out) WS.toast(`Practice: ${out.passed} of ${out.n} passed, now at level ${R.label(run.idx)}. +${out.xp} XP`, 3600);
      }
      phase = 'done';
      UI._readingActive = false;
      UI.go('reading');
    };

    const onKey = (e) => {
      if (e.target.closest && e.target.closest('input, select, textarea')) return;
      if (e.key === 'Escape') { e.preventDefault(); quit(); return; }
      if (e.key !== ' ' && e.key !== 'Enter') return;
      // While computer keys play the piano, Space is free (no sustain here) but Enter is safer to document
      if (phase === 'preview') { e.preventDefault(); go(R.timing(ex, run.mode === 'practice' ? run.tempoPct : 1)); }
      else if (phase === 'result') { e.preventDefault(); advance(); }
    };

    const unsubs = [WS.bus.on('noteon', onNote), WS.bus.on('pedal', onPedal)];
    document.addEventListener('keydown', onKey);
    const cleanup = () => {
      unsubs.forEach((f) => f());
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(raf); clearInterval(timer);
      stopAudio();
      try { clickGain.disconnect(); alongGain.disconnect(); } catch (e) { /* ok */ }
      UI._readingActive = false;
      if (run.mode === 'practice' && run.n > 0 && phase !== 'done') { phase = 'done'; R.finishPractice(run); }
    };
    onLeave(paper, cleanup);

    UI._reading = {
      get ex() { return ex; }, get phase() { return phase; }, get run() { return run; }, get clock() { return clock; }, get res() { return lastRes; },
      start: () => go(R.timing(ex, run.mode === 'practice' ? run.tempoPct : 1)), next: advance, quit,
    };
    // Fonts first, so the music never draws in a fallback face
    const ready = document.fonts && document.fonts.load ? document.fonts.load(`40px Bravura`).catch(() => {}) : Promise.resolve();
    ready.then(() => { if (document.body.contains(paper)) nextExcerpt(); });
  };
})();
