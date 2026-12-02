/* Circle of fifths on the Play screen: the notes you play light up on the circle, a shape joins them,
   and the major/minor key they fit is shown as a 7-segment window (any key's notes are 7 neighbours on the circle).
   Click a segment to lock a key; notes outside it turn red and the chords in it get their numerals. */
(function () {
  const h = WS.h;
  // SVG elements with text children, dataset and style objects (WS.svg takes nodes and plain attributes only)
  const svg = (tag, attrs, ...kids) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null) continue;
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else el.setAttribute(k, v);
    }
    for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.appendChild(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return el;
  };
  const T = WS.theory;
  const UI = WS.ui;
  const F = (WS.fifths = {});

  // Position on the circle (clockwise from the top) for each pitch class, and back
  F.ORDER = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
  F.POS = []; F.ORDER.forEach((pc, i) => { F.POS[pc] = i; });
  F.MAJ = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
  F.MIN = ['A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'E♭', 'B♭', 'F', 'C', 'G', 'D'];

  const mod = (n, m) => ((n % m) + m) % m;

  /* A key: tonic pitch class plus major/minor. Its notes are the 7 positions from one left of the major tonic. */
  F.keyPos = (k) => F.POS[k.minor ? mod(k.tonic + 3, 12) : k.tonic]; // position of the relative major
  F.keyName = (k) => {
    const p = F.keyPos(k);
    return k.minor ? `${F.MIN[p]} minor` : `${F.MAJ[p]} major`;
  };
  F.sigText = (k) => {
    const p = F.keyPos(k);
    if (p === 0) return 'no sharps or flats';
    if (p === 6) return '6 sharps (or 6 flats as ' + (k.minor ? 'E♭ minor' : 'G♭ major') + ')';
    return p < 6 ? `${p} sharp${p > 1 ? 's' : ''}` : `${12 - p} flat${12 - p > 1 ? 's' : ''}`;
  };
  F.scale = (k) => {
    const p = F.keyPos(k);
    return new Set([-1, 0, 1, 2, 3, 4, 5].map((d) => F.ORDER[mod(p + d, 12)]));
  };
  F.raised7 = (k) => (k.minor ? mod(k.tonic + 11, 12) : null);

  /* Spell a pitch class inside a key; notes outside the key follow the key's side of the circle. */
  const MAJ_STEPS = [[0, 0], [2, 1], [4, 2], [5, 3], [7, 4], [9, 5], [11, 6]];
  const MIN_STEPS = [[0, 0], [2, 1], [3, 2], [5, 3], [7, 4], [8, 5], [10, 6], [11, 6]];
  F.spell = (pc, k) => {
    if (!k) return T.FLAT[pc];
    const p = F.keyPos(k);
    const tonicName = k.minor ? F.MIN[p] : F.MAJ[p];
    const semis = mod(pc - k.tonic, 12);
    const st = (k.minor ? MIN_STEPS : MAJ_STEPS).find(([s]) => s === semis);
    if (st) { const n = T.spellFrom(tonicName, st[0], st[1]); if (n) return n; }
    return F.MAJ[F.POS[pc]]; // outside the key: the name on the circle
  };

  /* Score every key against the notes you're playing. weights: Map pc -> 0..1. Returns keys that fit, best first,
     plus the closest key when none fits. */
  F.rank = (weights, { chordRoot = null, bass = null, prev = null } = {}) => {
    const pcs = [...weights.keys()];
    const out = [];
    for (let t = 0; t < 12; t++) {
      for (const minor of [false, true]) {
        const k = { tonic: t, minor };
        const set = F.scale(k);
        const r7 = F.raised7(k);
        const outside = pcs.filter((pc) => !set.has(pc) && pc !== r7);
        const w = (pc) => weights.get(pc) || 0;
        let score = w(t) * 3 + w(mod(t + 7, 12)) * 1.5 + w(mod(t + (minor ? 3 : 4), 12));
        if (chordRoot === t) score += 3;
        if (bass === t) score += 2;
        if (minor && r7 != null && w(r7) > 0) score -= 1; // a raised 7th is allowed in minor, but a plain fit wins
        if (minor) score -= 0.4;
        if (prev && prev.tonic === t && prev.minor === minor) score += 0.3; // a light tie-breaker against flicker
        score -= outside.reduce((a, pc) => a + 10 * Math.max(0.3, w(pc)), 0);
        out.push({ key: k, outside, score, viaR7: minor && w(r7) > 0 });
      }
    }
    out.sort((a, b) => b.score - a.score);
    const fits = out.filter((o) => !o.outside.length);
    return { fits, closest: out[0] };
  };

  /* Roman numerals of a key's chords, placed on the circle. Returns [{ring:'maj'|'min', pos, num}] */
  F.numerals = (k) => {
    const p = F.keyPos(k);
    const rel = k.minor
      ? [['maj', -1, 'VI'], ['maj', 0, 'III'], ['maj', 1, 'VII'], ['min', -1, 'iv'], ['min', 0, 'i'], ['min', 1, 'v'], ['min', 2, 'ii°']]
      : [['maj', -1, 'IV'], ['maj', 0, 'I'], ['maj', 1, 'V'], ['min', -1, 'ii'], ['min', 0, 'vi'], ['min', 1, 'iii'], ['min', 2, 'vii°']];
    return rel.map(([ring, d, num]) => ({ ring, pos: mod(p + d, 12), num }));
  };

  /* Where a chord sits on the circle: major-family chords on the outer ring at their root,
     minor-family chords on the inner ring (the minor-key slot for that root). */
  F.chordSlot = (root, q) => {
    const fam = T.Q[q] ? T.Q[q].fam : 'maj';
    return fam === 'min' ? { ring: 'min', pos: F.POS[mod(root + 3, 12)] } : { ring: 'maj', pos: F.POS[root] };
  };

  /* Find the chord in what's held (same matching as T.identify, but returning root and quality). */
  F.chordOf = (notes) => {
    if (notes.length < 3) return null;
    const pcs = [...new Set(notes.map((n) => n % 12))];
    const bass = notes[0] % 12;
    for (const root of [bass, ...pcs.filter((p) => p !== bass)]) {
      for (const [q, def] of Object.entries(T.Q)) {
        if (def.ints.length !== pcs.length) continue;
        if (def.ints.every((i) => pcs.includes((root + i) % 12))) return { root, q };
      }
    }
    return null;
  };

  /* ---------------- The widget ---------------- */
  const R_OUT = 200, R_MID = 146, R_IN = 100, R_POLY = 86;
  const pt = (r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return [r * Math.cos(a), r * Math.sin(a)]; };
  const f1 = (n) => Math.round(n * 10) / 10;
  const sector = (r0, r1, a0, a1) => {
    const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0);
    const big = a1 - a0 > 180 ? 1 : 0;
    return `M${f1(x0)} ${f1(y0)}A${r1} ${r1} 0 ${big} 1 ${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}A${r0} ${r0} 0 ${big} 0 ${f1(x3)} ${f1(y3)}Z`;
  };

  const TRAILS = [['0', 'Off'], ['3', '3 s'], ['8', '8 s'], ['30', '30 s']];

  UI.fifthsWheel = () => {
    const s = WS.S().settings;
    if (s.circleTrail == null) s.circleTrail = 3;
    let lock = null;          // a key you clicked, or null for automatic
    let shown = null;         // the key the window shows right now
    let last = { held: [], sus: [] };
    const recent = new Map(); // pc -> ms it was last sounding
    let raf = 0;

    const root = svg('svg', { class: 'cof', viewBox: '-224 -224 448 448', role: 'img', 'aria-label': 'Circle of fifths' });
    const gWin = svg('g', { class: 'cof-win' });
    const gSeg = svg('g');
    const gPoly = svg('g', { class: 'cof-poly' });
    root.append(svg('circle', { class: 'cof-hub', r: R_IN }), gWin, gSeg, gPoly);

    const seg = { maj: [], min: [] };
    for (let i = 0; i < 12; i++) {
      const a0 = i * 30 - 15, a1 = i * 30 + 15;
      for (const ring of ['maj', 'min']) {
        const [r0, r1] = ring === 'maj' ? [R_MID, R_OUT] : [R_IN, R_MID];
        const [lx, ly] = pt(ring === 'maj' ? (R_MID + R_OUT) / 2 : (R_IN + R_MID) / 2, i * 30);
        const label = ring === 'maj' ? F.MAJ[i] : `${F.MIN[i]}m`;
        const g = svg('g', {
          class: `cof-seg cof-${ring}`, dataset: { pos: i, ring }, tabindex: 0, role: 'button',
          'aria-label': `${ring === 'maj' ? F.MAJ[i] + ' major' : F.MIN[i] + ' minor'}: lock this key`,
        },
        svg('path', { class: 'cof-fill', d: sector(r0, r1, a0, a1) }),
        svg('text', { class: 'cof-label', x: f1(lx), y: f1(ly - (ring === 'maj' ? 2 : 1)) }, label),
        svg('text', { class: 'cof-num', x: f1(lx), y: f1(ly + (ring === 'maj' ? 17 : 14)) }, ''));
        const pick = () => {
          const k = ring === 'maj' ? { tonic: F.ORDER[i], minor: false } : { tonic: mod(F.ORDER[i] - 3, 12), minor: true };
          lock = lock && lock.tonic === k.tonic && lock.minor === k.minor ? null : k;
          paint();
        };
        g.addEventListener('click', pick);
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
        gSeg.append(g);
        seg[ring][i] = g;
      }
    }
    // Enharmonic second name at the bottom of the circle
    root.append(svg('text', { class: 'cof-alt', x: 0, y: f1(R_OUT + 20) }, 'F♯ = G♭'));

    const keyLine = h('p', { class: 'cof-key' });
    const keySub = h('p', { class: 'cof-sub muted small' });
    const notesLine = h('p', { class: 'cof-notes small' });
    const unlockBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', hidden: true, onclick: () => { lock = null; paint(); } }, 'Unlock key');
    const trailSel = h('select', {
      id: 'cof-trail', 'aria-label': 'How long notes stay lit',
      onchange: (e) => { s.circleTrail = Number(e.target.value); WS.store.save(); paint(); },
    }, TRAILS.map(([v, l]) => h('option', { value: v, text: l, selected: String(s.circleTrail) === v })));
    const clearBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => { recent.clear(); shown = null; paint(); } }, 'Clear');

    const side = h('div', { class: 'cof-side' },
      h('h2', { class: 'cof-title', text: 'Circle of fifths' }),
      keyLine, keySub, notesLine,
      h('div', { class: 'row cof-controls' },
        h('label', { class: 'small muted', for: 'cof-trail' }, 'Notes stay lit'), trailSel, clearBtn, unlockBtn),
      h('p', { class: 'muted small cof-help', text: 'Neighbours on the circle share the most notes, so any key is a window of 7 in a row. Click a key to lock it: notes outside it turn red, and its chords get their numerals.' }));

    const el = h('section', { class: 'cof-panel', 'aria-label': 'Circle of fifths' }, h('div', { class: 'cof-wrap' }, root), side);

    /* weights: held 1, held by the pedal 0.8, then fading over the trail */
    const weigh = (now) => {
      const w = new Map();
      const trail = (s.circleTrail || 0) * 1000;
      for (const n of last.held) w.set(n % 12, 1);
      for (const n of last.sus) { const pc = n % 12; if (!w.has(pc)) w.set(pc, 0.8); }
      for (const pc of w.keys()) recent.set(pc, now);
      for (const [pc, t] of recent) {
        if (w.has(pc)) continue;
        const age = now - t;
        if (!trail || age >= trail) { recent.delete(pc); continue; }
        w.set(pc, 0.65 * (1 - age / trail) + 0.05);
      }
      return w;
    };

    const paint = () => {
      const now = performance.now();
      const w = weigh(now);
      const held = last.held;
      const chord = F.chordOf(held);
      const bass = held.length ? held[0] % 12 : null;

      // Which key to show
      let rk = null, outside = [];
      if (lock) {
        shown = lock;
        const set = F.scale(lock);
        const r7 = F.raised7(lock);
        outside = [...w.keys()].filter((pc) => !set.has(pc) && pc !== r7);
      } else if (w.size >= 3) {
        // For the key, a note on the trail counts as present (not by how faded it is), so a scale played
        // one note at a time reads the same as the scale held down.
        const kw = new Map([...w].map(([pc, v]) => [pc, v >= 0.8 ? v : 0.6]));
        rk = F.rank(kw, { chordRoot: chord ? chord.root : null, bass, prev: shown });
        if (rk.fits.length) { shown = rk.fits[0].key; outside = []; }
        else { shown = rk.closest.key; outside = rk.closest.outside; }
      } else if (!w.size) shown = null;
      else shown = null;

      // Window and numerals
      const inWin = new Set();
      const nums = { maj: {}, min: {} };
      gWin.replaceChildren();
      if (shown) {
        const p = F.keyPos(shown);
        for (let d = -1; d <= 5; d++) inWin.add(mod(p + d, 12));
        const a0 = (p - 1) * 30 - 15, a1 = (p + 5) * 30 + 15;
        gWin.append(svg('path', { class: 'cof-win-band', d: sector(R_IN - 4, R_OUT + 6, a0, a1) }));
        const [tx, ty] = pt(R_OUT + 13, p * 30);
        gWin.append(svg('circle', { class: 'cof-win-tonic', cx: f1(tx), cy: f1(ty), r: 4 }));
        for (const n of F.numerals(shown)) nums[n.ring][n.pos] = n.num;
      }
      const tonicSlot = shown ? (shown.minor ? { ring: 'min', pos: F.keyPos(shown) } : { ring: 'maj', pos: F.keyPos(shown) }) : null;
      const chordSlot = chord ? F.chordSlot(chord.root, chord.q) : null;

      for (const ring of ['maj', 'min']) {
        seg[ring].forEach((g, i) => {
          const isNote = ring === 'maj';
          const wt = isNote ? w.get(F.ORDER[i]) || 0 : 0;
          const out = isNote && wt > 0 && outside.includes(F.ORDER[i]);
          g.classList.toggle('in-key', inWin.has(i));
          g.classList.toggle('lit', wt > 0);
          g.classList.toggle('bright', wt >= 0.5);
          g.classList.toggle('out', out);
          g.classList.toggle('chord', !!chordSlot && chordSlot.ring === ring && chordSlot.pos === i);
          g.classList.toggle('tonic', !!tonicSlot && tonicSlot.ring === ring && tonicSlot.pos === i);
          g.classList.toggle('locked', !!lock && tonicSlot && tonicSlot.ring === ring && tonicSlot.pos === i);
          const fill = g.firstChild;
          fill.style.fillOpacity = isNote && wt > 0 ? String(0.25 + 0.75 * wt) : '';
          g.querySelector('.cof-num').textContent = nums[ring][i] || '';
        });
      }

      // The shape joining the notes, in circle order
      gPoly.replaceChildren();
      const pcs = [...w.keys()].sort((a, b) => F.POS[a] - F.POS[b]);
      if (pcs.length >= 2) {
        const pts = pcs.map((pc) => pt(R_POLY, F.POS[pc] * 30));
        gPoly.append(svg(pcs.length === 2 ? 'polyline' : 'polygon', { class: 'cof-shape', points: pts.map(([x, y]) => `${f1(x)},${f1(y)}`).join(' ') }));
      }
      for (const pc of pcs) {
        const [x, y] = pt(R_POLY, F.POS[pc] * 30);
        const wt = w.get(pc);
        gPoly.append(svg('circle', { class: `cof-dot${outside.includes(pc) ? ' out' : ''}${pc === bass ? ' bass' : ''}`, cx: f1(x), cy: f1(y), r: f1(4 + 4 * wt), style: { opacity: String(0.35 + 0.65 * wt) } }));
      }

      // Words
      const spellK = shown || null;
      const names = pcs.map((pc) => F.spell(pc, spellK));
      unlockBtn.hidden = !lock;
      if (lock) {
        keyLine.replaceChildren(h('span', { class: 'cof-lockmark', text: 'Locked' }), ` ${F.keyName(lock)}`);
        keySub.textContent = outside.length
          ? `${F.sigText(lock)}. Outside the key: ${outside.map((pc) => F.spell(pc, lock)).join(', ')}.`
          : `${F.sigText(lock)}.${w.size ? ' Everything you played is in the key.' : ''}`;
      } else if (!w.size) {
        keyLine.textContent = 'Play a few notes';
        keySub.textContent = 'Three or more notes, together or one after another, and the key they fit appears.';
      } else if (!rk) {
        keyLine.textContent = w.size === 1 ? `${names[0]}` : `${names.join(' and ')}`;
        if (w.size === 1) keySub.textContent = 'One note fits 7 keys. Keep going.';
        else {
          const d = spanOf(pcs);
          const what = d === 1 ? 'Next-door neighbours: a 5th (or a 4th) apart.'
            : d === 6 ? 'Opposite sides: a tritone, the farthest two notes can be.'
              : `${d} steps apart on the circle.`;
          keySub.textContent = `${what} Add a third note.`;
        }
      } else if (rk.fits.length) {
        keyLine.textContent = F.keyName(shown);
        // Other windows that hold every note, named as major/relative minor pairs (harmonic-minor-only fits left out)
        const pair = (pos) => `${F.MAJ[pos]} major / ${F.MIN[pos]} minor`;
        const sp = F.keyPos(shown);
        const others = [...new Set(rk.fits.filter((o) => !o.viaR7).map((o) => F.keyPos(o.key)))].filter((pos) => pos !== sp).slice(0, 3);
        const rel = shown.minor ? `${F.MAJ[sp]} major` : `${F.MIN[sp]} minor`;
        keySub.textContent = `${F.sigText(shown)}, same notes as ${rel}.${others.length ? ` Also fits ${others.map(pair).join(', ')}.` : ' The only key that fits.'}`;
      } else {
        keyLine.textContent = 'More than one key';
        keySub.textContent = `Closest is ${F.keyName(shown)}; ${outside.map((pc) => F.spell(pc, shown)).join(', ')} ${outside.length > 1 ? 'are' : 'is'} outside it. Borrowed notes or a key change.`;
      }
      const span = pcs.length >= 2 ? spanOf(pcs) : 0;
      notesLine.textContent = pcs.length ? `Notes: ${names.join(' ')}${pcs.length >= 2 ? ` · spread over ${span + 1} of 12 spots` : ''}` : '';
      root.setAttribute('aria-label', `Circle of fifths. ${keyLine.textContent}. ${notesLine.textContent}`);

      // Keep fading while anything is on a trail
      const fading = [...recent.keys()].some((pc) => w.get(pc) < 0.8 && !last.held.some((n) => n % 12 === pc));
      cancelAnimationFrame(raf);
      if (fading && document.body.contains(el)) raf = requestAnimationFrame(() => setTimeout(paint, 50));
    };

    /* Smallest arc of the circle that holds every note: 7 or fewer spots means one key can hold them all. */
    const spanOf = (pcs) => {
      const pos = pcs.map((pc) => F.POS[pc]).sort((a, b) => a - b);
      let gap = 0;
      pos.forEach((p, i) => { const nx = i + 1 < pos.length ? pos[i + 1] : pos[0] + 12; gap = Math.max(gap, nx - p); });
      return 12 - gap;
    };

    el.update = (held, sus) => { last = { held: [...held].sort((a, b) => a - b), sus: [...sus] }; paint(); };
    el.lock = (k) => { lock = k; paint(); };
    el.state = () => ({ shown, lock });
    el.update([], []);
    return el;
  };
})();
