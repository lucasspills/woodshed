/* Engraving: a Reading Test excerpt drawn as real sheet music on a grand staff, in black on white, with Bravura
   (SMuFL) glyphs. Systems stack down the page like a printed score. Returns the SVG plus what the player needs:
   where every notehead is (to colour it after a take), each system's vertical extent (to scroll the page) and a
   beat → x map (for the cursor).

   Units: one staff space = S = 10 viewBox units. Bravura's em is 4 staff spaces. Pitches are diatonic positions
   (C4 = 28); treble top line F5 = 38, bass top line A3 = 26. */
(function () {
  const E = (WS.engrave = {});
  const NS = 'http://www.w3.org/2000/svg';
  const S = 10;
  const EM = 4 * S;
  const el = (tag, attrs = {}, text) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, typeof v === 'number' ? Math.round(v * 100) / 100 : v);
    if (text != null) e.textContent = text;
    return e;
  };
  const G = {
    gClef: 0xE050, fClef: 0xE062, brace: 0xE000,
    whole: 0xE0A2, half: 0xE0A3, black: 0xE0A4, xhead: 0xE0A9,
    restWhole: 0xE4E3, restHalf: 0xE4E4, restQuarter: 0xE4E5, rest8: 0xE4E6, rest16: 0xE4E7,
    flag8Up: 0xE240, flag8Down: 0xE241, flag16Up: 0xE242, flag16Down: 0xE243,
    flat: 0xE260, natural: 0xE261, sharp: 0xE262, dot: 0xE1E7, metQuarter: 0xE1D5,
  };
  const glyph = (code, x, y, cls = 'mg', extra = {}) => el('text', { x, y, class: cls, 'font-size': EM, ...extra }, String.fromCodePoint(code));
  const HEAD_W = { whole: 1.688 * S, half: 1.18 * S, black: 1.18 * S };
  const STEM_W = 0.12 * S;
  const mod7 = (n) => ((n % 7) + 7) % 7;

  const TOP = { t: 38, b: 26 };      // top line of each staff
  const MID = { t: 34, b: 22 };      // middle line
  const SHARP_POS = { t: [38, 35, 39, 36, 33, 37, 34], b: [24, 21, 25, 22, 19, 23, 20] };
  const FLAT_POS = { t: [34, 37, 33, 36, 32, 35, 31], b: [20, 23, 19, 22, 18, 21, 17] };

  /* Note value → glyph and flags */
  const valueOf = (dur) => {
    const table = [[4, 'whole', 0, 0], [3, 'half', 1, 0], [2, 'half', 0, 0], [1.5, 'black', 1, 0], [1, 'black', 0, 0], [0.75, 'black', 1, 1], [0.5, 'black', 0, 1], [0.375, 'black', 1, 2], [0.25, 'black', 0, 2]];
    for (const [d, head, dots, flags] of table) if (Math.abs(dur - d) < 1e-6) return { head, dots, flags };
    return { head: 'black', dots: 0, flags: 0 };
  };

  /* opts: { width (viewBox units, default 1000), barsPerSystem, tempoText } */
  E.render = (ex, opts = {}) => {
    const W = opts.width || 1000;
    const meter = ex.meter;
    const bars = ex.bars;
    const bps = opts.barsPerSystem || (bars <= 4 ? bars : bars === 6 ? 3 : 4);
    const sysCount = Math.ceil(bars / bps);
    const key = ex.key;

    // ---- Accidentals to print: per staff, per bar, against the key signature and earlier notes in the bar
    const sigAlt = (pos) => WS.reading.sigAlt(key.sig, mod7(pos));
    const shown = new Map(); // head -> 'sharp' | 'flat' | 'natural'
    for (const staff of ['t', 'b']) {
      for (let b = 0; b < bars; b++) {
        const cur = new Map();
        const inBar = ex.notes.filter((n) => n.staff === staff && !n.rest && n.start >= b * meter.q - 1e-9 && n.start < (b + 1) * meter.q - 1e-9);
        for (const n of inBar) for (const hd of n.heads) {
          const have = cur.has(hd.pos) ? cur.get(hd.pos) : sigAlt(hd.pos);
          if (hd.alt !== have && !n.tieFrom) shown.set(hd, hd.alt > 0 ? 'sharp' : hd.alt < 0 ? 'flat' : 'natural');
          cur.set(hd.pos, hd.alt);
        }
      }
    }

    // ---- Horizontal layout: columns of onsets in each bar, sized by the time to the next onset
    const barInfo = [];
    for (let b = 0; b < bars; b++) {
      const b0 = b * meter.q; const b1 = b0 + meter.q;
      const inBar = ex.notes.filter((n) => n.start >= b0 - 1e-9 && n.start < b1 - 1e-9);
      const allWhole = (staff) => inBar.filter((n) => n.staff === staff).every((n) => n.rest && n.whole);
      const times = [...new Set(inBar.filter((n) => !(n.rest && n.whole)).map((n) => Math.round(n.start * 1000) / 1000))].sort((a, x) => a - x);
      if (!times.length) times.push(b0);
      const cols = times.map((t, i) => {
        const next = i + 1 < times.length ? times[i + 1] : b1;
        const here = inBar.filter((n) => Math.abs(n.start - t) < 1e-6 && !(n.rest && n.whole));
        const accN = Math.max(0, ...here.map((n) => (n.heads || []).filter((hd) => shown.has(hd)).length));
        const dots = here.some((n) => valueOf(n.dur).dots);
        const seconds = here.some((n) => n.heads && n.heads.some((hd, k) => k > 0 && hd.pos - n.heads[k - 1].pos === 1));
        const whole = here.some((n) => !n.rest && valueOf(n.dur).head === 'whole');
        const w = S * (1.7 + 2.5 * Math.sqrt(next - t)) + (dots ? 0.7 * S : 0) + (seconds ? 1.2 * S : 0) + (whole ? 0.5 * S : 0);
        return { t, w, acc: accN ? accN * 1.15 * S + 0.25 * S : 0, notes: here };
      });
      const natural = 1.4 * S + cols.reduce((s, c) => s + c.w + c.acc, 0) + 0.6 * S;
      barInfo.push({ b, b0, b1, cols, natural, inBar, wholeRest: { t: allWhole('t'), b: allWhole('b') } });
    }

    // ---- Vertical layout
    const SYS_H = 27 * S;
    const trebleOff = 6 * S;               // treble top line below the system top
    const bassOff = trebleOff + 4 * S + 7 * S;
    const yOf = (staff, pos, sys) => sys.y + (staff === 't' ? trebleOff + (TOP.t - pos) * S / 2 : bassOff + (TOP.b - pos) * S / 2);
    const sigW = Math.abs(key.sig) * 1.1 * S + (key.sig ? 0.8 * S : 0);
    const timeW = 2.6 * S;
    const LEFT = 2.6 * S;                   // room for the brace

    const svg = el('svg', { viewBox: `0 0 ${W} ${sysCount * SYS_H + 2 * S}`, class: 'score', role: 'img', 'aria-label': `${key.name}, ${meter.num}/${meter.den}, ${bars} bars` });
    svg.append(el('rect', { x: 0, y: 0, width: W, height: sysCount * SYS_H + 2 * S, class: 'score-paper' }));
    const headEls = new Map();   // `${noteId}:${head}` -> element
    const systems = [];
    const anchors = [];          // { beat, sys, x }
    const noteGeo = new Map();   // noteId -> { sys, x, stemUp, heads: [{x, y}] }

    for (let si = 0; si < sysCount; si++) {
      const first = si * bps;
      const list = barInfo.slice(first, Math.min(bars, first + bps));
      const sys = { i: si, y: si * SYS_H + S, bars: list.map((x) => x.b) };
      systems.push(sys);
      const g = el('g', { class: 'system' });
      svg.append(g);
      const trebleTop = sys.y + trebleOff;
      const bassBot = sys.y + bassOff + 4 * S;
      sys.top = trebleTop - 3 * S; sys.bot = bassBot + 3 * S;
      // Staff lines
      for (const off of [trebleOff, bassOff]) for (let k = 0; k < 5; k++) {
        const y = sys.y + off + k * S;
        g.append(el('line', { x1: LEFT, x2: W - 0.5 * S, y1: y, y2: y, class: 'sl' }));
      }
      // Brace and the line joining the staves
      const braceH = bassBot - trebleTop;
      const sy = braceH / (4 * S);
      g.append(el('text', { x: 0, y: 0, class: 'mg', 'font-size': EM, transform: `translate(${0.3 * S} ${bassBot}) scale(${sy * 0.95} ${sy})` }, String.fromCodePoint(G.brace)));
      g.append(el('line', { x1: LEFT, x2: LEFT, y1: trebleTop, y2: bassBot, class: 'bl' }));
      // Clefs, key signature, time signature
      let x = LEFT + 0.8 * S;
      g.append(glyph(G.gClef, x, yOf('t', 32, sys)));
      g.append(glyph(G.fClef, x, yOf('b', 24, sys)));
      x += 3.6 * S;
      for (const staff of ['t', 'b']) {
        const list2 = key.sig > 0 ? SHARP_POS[staff].slice(0, key.sig) : FLAT_POS[staff].slice(0, -key.sig);
        list2.forEach((p, k) => g.append(glyph(key.sig > 0 ? G.sharp : G.flat, x + k * 1.1 * S, yOf(staff, p, sys))));
      }
      x += sigW;
      if (si === 0) {
        for (const staff of ['t', 'b']) {
          const digits = (n, pos) => String(n).split('').forEach((d, k, arr) => {
            const dw = 1.8 * S;
            g.append(glyph(0xE080 + Number(d), x + (timeW - arr.length * dw) / 2 + k * dw, yOf(staff, pos, sys)));
          });
          digits(meter.num, MID[staff] + 2);
          digits(meter.den, MID[staff] - 2);
        }
        x += timeW + 0.6 * S;
        // Tempo mark above the first system
        if (opts.tempoText !== false) {
          const ty = trebleTop - 3.4 * S;
          const tg = el('g', { class: 'tempo-mark' });
          const dotted = meter.beat === 1.5;
          tg.append(glyph(G.metQuarter, LEFT + 0.6 * S, ty, 'mg mg-small', { 'font-size': EM * 0.62 }));
          if (dotted) tg.append(glyph(G.dot, LEFT + 1.7 * S, ty, 'mg mg-small', { 'font-size': EM * 0.62 }));
          tg.append(el('text', { x: LEFT + (dotted ? 2.6 : 2.2) * S, y: ty, class: 'tempo-text' }, `= ${opts.tempoText || Math.round(ex.tempo / meter.beat)}`));
          g.append(tg);
        }
      } else {
        g.append(el('text', { x: LEFT + 0.2 * S, y: trebleTop - 2.4 * S, class: 'bar-num' }, String(first + 1)));
      }
      // Bars, justified to the width that's left
      const avail = W - 0.5 * S - x;
      const naturalSum = list.reduce((s, bi) => s + bi.natural, 0);
      // A short last system isn't stretched across the whole page
      const stretch = list.length < bps && si === sysCount - 1 && si > 0 ? Math.min(avail / naturalSum, 1.6) : avail / naturalSum;
      for (const bi of list) {
        const bw = bi.natural * stretch;
        const bx = x;
        const scale = (bw - 2.0 * S) / Math.max(1, bi.natural - 2.0 * S);
        let cx = bx + 1.4 * S;
        bi.x0 = bx; bi.x1 = bx + bw; bi.sys = sys;
        for (const c of bi.cols) {
          c.x = cx + c.acc;          // notehead left edge
          cx += (c.w + c.acc) * scale;
        }
        x = bx + bw;
        // Barline
        const last = bi.b === bars - 1;
        if (last) {
          g.append(el('line', { x1: x - 1.1 * S, x2: x - 1.1 * S, y1: trebleTop, y2: bassBot, class: 'bl' }));
          g.append(el('rect', { x: x - 0.5 * S, y: trebleTop, width: 0.5 * S, height: bassBot - trebleTop, class: 'bl-thick' }));
        } else g.append(el('line', { x1: x - 0.08 * S, x2: x - 0.08 * S, y1: trebleTop, y2: bassBot, class: 'bl' }));
        // Cursor anchors: each onset at the centre of its noteheads, the bar's end at the barline
        bi.cols.forEach((c) => anchors.push({ beat: c.t, sys: si, x: c.x + HEAD_W.black / 2 }));
        anchors.push({ beat: bi.b1 - 1e-6, sys: si, x: x - 0.4 * S });
        drawBar(g, bi, sys);
      }
      if (si < sysCount - 1 || list.length === bps) { /* lines already run to the edge */ }
      else {
        // Shorten staff lines on a short last system
        g.querySelectorAll('.sl').forEach((ln) => ln.setAttribute('x2', x));
      }
    }

    function drawBar(g, bi, sys) {
      for (const staff of ['t', 'b']) {
        if (bi.wholeRest[staff]) {
          // A whole-bar rest, centred in the bar
          const cx = (bi.x0 + bi.x1) / 2 - 0.56 * S;
          g.append(glyph(G.restWhole, cx, yOf(staff, MID[staff] + 2, sys), 'mg rest'));
          continue;
        }
        const notes = bi.inBar.filter((n) => n.staff === staff).sort((a, b) => a.start - b.start);
        const colOf = (n) => bi.cols.find((c) => Math.abs(c.t - n.start) < 1e-6);
        // Beam groups: runs of notes shorter than a quarter inside one beaming group
        const groups = [];
        let cur = null;
        for (const n of notes) {
          const v = n.rest ? null : valueOf(n.dur);
          const gi = Math.floor((n.start - bi.b0 + 1e-6) / meter.group);
          if (v && v.flags && (!cur || cur.gi === gi)) {
            if (!cur) { cur = { gi, notes: [] }; groups.push(cur); }
            cur.notes.push(n);
          } else {
            cur = null;
            if (v && v.flags) { cur = { gi, notes: [n] }; groups.push(cur); }
          }
        }
        const beamed = new Map();
        groups.filter((gr) => gr.notes.length >= 2).forEach((gr) => gr.notes.forEach((n) => beamed.set(n, gr)));
        // Stem direction: away from the middle line, decided by the note furthest from it (a whole beam group together)
        const dirOf = (list) => {
          const ps = list.flatMap((n) => n.heads.map((hd) => hd.pos));
          const hi = Math.max(...ps) - MID[staff]; const lo = MID[staff] - Math.min(...ps);
          return hi > lo ? 'down' : hi < lo ? 'up' : 'down';
        };
        for (const n of notes) {
          const c = colOf(n);
          if (!c) continue;
          const v = valueOf(n.dur);
          if (n.rest) { drawRest(g, n, v, c.x, staff, sys); continue; }
          const gr = beamed.get(n);
          const dir = gr ? (gr.dir = gr.dir || dirOf(gr.notes)) : dirOf([n]);
          drawNote(g, n, v, c.x, staff, sys, dir, !!gr);
        }
        for (const gr of groups) if (gr.notes.length >= 2) drawBeam(g, gr, staff, sys);
      }
    }

    function drawRest(g, n, v, x, staff, sys) {
      const code = { 4: G.restWhole, 3: G.restHalf, 2: G.restHalf, 1.5: G.restQuarter, 1: G.restQuarter, 0.5: G.rest8, 0.25: G.rest16 }[n.dur] || G.restQuarter;
      const pos = code === G.restWhole ? MID[staff] + 2 : MID[staff];
      g.append(glyph(code, x, yOf(staff, pos, sys), 'mg rest'));
      if (v.dots) g.append(glyph(G.dot, x + 1.5 * S, yOf(staff, MID[staff] + 1, sys), 'mg rest'));
    }

    function drawNote(g, n, v, x, staff, sys, dir, isBeamed) {
      const up = dir === 'up';
      const hw = HEAD_W[v.head];
      const heads = n.heads.slice().sort((a, b) => a.pos - b.pos);
      // Seconds: with the stem up the upper note of a pair goes right; with it down the lower goes left
      const off = heads.map(() => 0);
      if (up) { for (let k = 1; k < heads.length; k++) if (heads[k].pos - heads[k - 1].pos === 1 && !off[k - 1]) off[k] = hw - STEM_W; }
      else { for (let k = heads.length - 2; k >= 0; k--) if (heads[k + 1].pos - heads[k].pos === 1 && !off[k + 1]) off[k] = -(hw - STEM_W); }
      const geo = { sys: sys.i, x, up, staff, heads: [] };
      // Accidentals, in columns leftward so close ones don't collide
      const accHeads = heads.filter((hd) => shown.has(hd)).reverse();
      const accCols = [];
      accHeads.forEach((hd) => {
        let col = 0;
        while (accCols[col] && accCols[col].some((p) => Math.abs(p - hd.pos) < 6)) col++;
        (accCols[col] = accCols[col] || []).push(hd.pos);
        const kind = shown.get(hd);
        const minOff = Math.min(0, ...off);
        g.append(glyph(G[kind], x + minOff - (col + 1) * 1.15 * S, yOf(staff, hd.pos, sys), 'mg acc'));
      });
      // Ledger lines
      const ledgers = new Map();
      for (const [k, hd] of heads.entries()) {
        const top = TOP[staff]; const bot = TOP[staff] - 8;
        const xs = [x + off[k] - 0.4 * S, x + off[k] + hw + 0.4 * S];
        const addL = (p) => { const e = ledgers.get(p); ledgers.set(p, e ? [Math.min(e[0], xs[0]), Math.max(e[1], xs[1])] : xs); };
        if (hd.pos > top) for (let p = top + 2; p <= hd.pos; p += 2) addL(p);
        if (hd.pos < bot) for (let p = bot - 2; p >= hd.pos; p -= 2) addL(p);
      }
      for (const [p, [x1, x2]] of ledgers) g.append(el('line', { x1, x2, y1: yOf(staff, p, sys), y2: yOf(staff, p, sys), class: 'll' }));
      // Heads
      heads.forEach((hd, k) => {
        const y = yOf(staff, hd.pos, sys);
        const t = glyph(G[v.head], x + off[k], y, 'mg head');
        g.append(t);
        const hi = n.heads.indexOf(hd);
        headEls.set(`${n.id}:${hi}`, t);
        geo.heads.push({ x: x + off[k], y, pos: hd.pos });
        if (v.dots) {
          const dy = hd.pos % 2 === 0 ? -S / 2 : 0;
          g.append(glyph(G.dot, x + Math.max(0, ...off) + hw + 0.35 * S, y + dy, 'mg'));
        }
      });
      // Stem
      if (v.head !== 'whole') {
        const lowY = yOf(staff, heads[0].pos, sys);
        const highY = yOf(staff, heads[heads.length - 1].pos, sys);
        const midY = yOf(staff, MID[staff], sys);
        let x0; let y0; let y1;
        if (up) {
          x0 = x + hw - STEM_W / 2; y0 = lowY - 0.168 * S; y1 = highY - 3.5 * S;
          if (y1 > midY) y1 = midY;
        } else {
          x0 = x + STEM_W / 2; y0 = highY + 0.168 * S; y1 = lowY + 3.5 * S;
          if (y1 < midY) y1 = midY;
        }
        geo.stem = { x: x0, y0, y1 };
        if (!isBeamed) {
          g.append(el('line', { x1: x0, x2: x0, y1: y0, y2: y1, class: 'stem' }));
          if (v.flags) {
            const code = up ? (v.flags === 1 ? G.flag8Up : G.flag16Up) : (v.flags === 1 ? G.flag8Down : G.flag16Down);
            g.append(glyph(code, x0 - STEM_W / 2, y1, 'mg'));
          }
        }
      }
      noteGeo.set(n.id, geo);
    }

    function drawBeam(g, gr, staff, sys) {
      const geos = gr.notes.map((n) => noteGeo.get(n.id)).filter(Boolean);
      if (geos.length < 2) return;
      const up = geos[0].up;
      const first = geos[0].stem; const last = geos[geos.length - 1].stem;
      let slope = (last.y1 - first.y1) / Math.max(1, last.x - first.x);
      const maxRise = 1.0 * S;
      const rise = WS.clamp(slope * (last.x - first.x), -maxRise, maxRise);
      slope = rise / Math.max(1, last.x - first.x);
      // Place the beam so every stem is at least 2.75 spaces long
      let base = first.y1;
      const lineAt = (x) => base + slope * (x - first.x);
      for (const gm of geos) {
        const st = gm.stem;
        const need = up ? st.y0 - 2.75 * S : st.y0 + 2.75 * S;
        const at = lineAt(st.x);
        if (up && at > need) base -= at - need;
        if (!up && at < need) base += need - at;
      }
      const th = 0.5 * S;
      for (const gm of geos) {
        const st = gm.stem;
        g.append(el('line', { x1: st.x, x2: st.x, y1: st.y0, y2: lineAt(st.x), class: 'stem' }));
      }
      const beamPoly = (xa, xb, offY) => {
        const ya = lineAt(xa) + offY; const yb = lineAt(xb) + offY;
        const t = up ? th : -th;
        return el('polygon', { points: `${xa},${ya} ${xb},${yb} ${xb},${yb + t} ${xa},${ya + t}`, class: 'beam' });
      };
      const xa = first.x - STEM_W / 2; const xb = last.x + STEM_W / 2;
      g.append(beamPoly(xa, xb, 0));
      // Second beam for sixteenths (with a short stub for a lone one)
      const off2 = up ? 0.75 * S : -0.75 * S;
      const sixteenth = gr.notes.map((n) => valueOf(n.dur).flags >= 2);
      for (let i = 0; i < geos.length; i++) {
        if (!sixteenth[i]) continue;
        let j = i;
        while (j + 1 < geos.length && sixteenth[j + 1]) j++;
        const x1 = geos[i].stem.x - STEM_W / 2;
        const x2 = geos[j].stem.x + STEM_W / 2;
        if (j > i) g.append(beamPoly(x1, x2, off2));
        else {
          const stub = 1.1 * S;
          g.append(i > 0 ? beamPoly(x1 - stub, x1 + STEM_W, off2) : beamPoly(x1, x1 + stub, off2));
        }
        i = j;
      }
    }

    // ---- Ties
    for (const n of ex.notes) {
      if (!n.tieTo) continue;
      const nx = ex.notes.find((m) => m.tieFrom && m.staff === n.staff && Math.abs(m.start - (n.start + n.dur)) < 1e-6);
      const a = noteGeo.get(n.id); const b = nx && noteGeo.get(nx.id);
      if (!a) continue;
      const ha = a.heads[a.heads.length - 1];
      const below = a.up;
      const dy = below ? 0.7 * S : -0.7 * S;
      const curve = (x1, x2, y) => {
        const h = (below ? 1 : -1) * Math.min(1.6 * S, 0.25 * (x2 - x1) + 0.4 * S);
        return el('path', { d: `M${x1},${y} Q${(x1 + x2) / 2},${y + h * 1.4} ${x2},${y} Q${(x1 + x2) / 2},${y + h * 1.1} ${x1},${y}Z`, class: 'tie' });
      };
      const y = ha.y + dy;
      const svgEl = svg.querySelectorAll('.system')[a.sys];
      if (b && b.sys === a.sys) svgEl.append(curve(ha.x + HEAD_W.black * 0.8, b.heads[0].x + HEAD_W.black * 0.2, y));
      else if (b) {
        svgEl.append(curve(ha.x + HEAD_W.black * 0.8, W - 1.5 * S, y));
        const sysB = systems[b.sys];
        const yb = b.heads[0].y + dy;
        void sysB;
        svg.querySelectorAll('.system')[b.sys].append(curve(b.heads[0].x - 2.2 * S, b.heads[0].x + HEAD_W.black * 0.2, yb));
      }
    }

    // ---- The cursor map: beat (quarters from the start) → { sys, x }
    anchors.sort((a, b) => a.beat - b.beat);
    const beatX = (beat) => {
      if (beat <= anchors[0].beat) return { sys: anchors[0].sys, x: anchors[0].x };
      for (let i = 0; i < anchors.length - 1; i++) {
        const a = anchors[i]; const b = anchors[i + 1];
        if (beat >= a.beat && beat <= b.beat) {
          if (a.sys !== b.sys) return { sys: b.sys, x: b.x };
          const f = (beat - a.beat) / Math.max(1e-6, b.beat - a.beat);
          return { sys: a.sys, x: a.x + f * (b.x - a.x) };
        }
      }
      const z = anchors[anchors.length - 1];
      return { sys: z.sys, x: z.x };
    };

    /* After a take: colour the noteheads and draw the wrong notes as small x-heads. */
    const markResult = (res) => {
      svg.querySelectorAll('.extra').forEach((e) => e.remove());
      for (const r of res.notes) {
        const h = headEls.get(`${r.note}:${r.head}`);
        if (h) h.setAttribute('class', `mg head h-${r.status}`);
      }
      for (const x of res.extras) {
        const sp = WS.reading.spell(x.midi, key);
        if (!sp || x.beat < -0.5 || x.beat > ex.q + 0.5) continue;
        const staff = x.midi >= 60 ? 't' : 'b';
        const at = beatX(WS.clamp(x.beat, 0, ex.q - 0.01));
        const sys = systems[at.sys];
        const y = yOf(staff, sp.pos, sys);
        const grp = el('g', { class: 'extra' });
        grp.append(glyph(G.xhead, at.x - HEAD_W.black / 2 + 0.9 * S, y, 'mg h-extra'));
        svg.querySelectorAll('.system')[at.sys].append(grp);
      }
      res.stopAt.forEach((beat) => {
        const at = beatX(beat);
        const sys = systems[at.sys];
        const grp = el('g', { class: 'extra' });
        grp.append(el('text', { x: at.x, y: sys.y + trebleOff - 1.2 * S, class: 'stop-mark', 'text-anchor': 'middle' }, 'stopped'));
        svg.querySelectorAll('.system')[at.sys].append(grp);
      });
    };
    const clearResult = () => {
      svg.querySelectorAll('.extra').forEach((e) => e.remove());
      for (const h of headEls.values()) h.setAttribute('class', 'mg head');
    };

    // The cursor
    const cursor = el('rect', { class: 'score-cursor', x: 0, y: 0, width: 0.4 * S, height: bassOff + 4 * S - trebleOff + 4 * S, rx: 0.2 * S, opacity: 0 });
    svg.append(cursor);
    const setCursor = (beat) => {
      if (beat == null) { cursor.setAttribute('opacity', 0); return null; }
      const at = beatX(beat);
      const sys = systems[at.sys];
      cursor.setAttribute('x', Math.round((at.x - 0.2 * S) * 10) / 10);
      cursor.setAttribute('y', sys.y + trebleOff - 2 * S);
      cursor.setAttribute('opacity', 1);
      return at.sys;
    };

    return { svg, systems, sysH: SYS_H, width: W, beatX, markResult, clearResult, setCursor, headEls };
  };
})();
