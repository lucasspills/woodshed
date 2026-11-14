/* Reading Test: the level table, the excerpt generator, grading, the adaptive test, practice, weak spots.
   Pitches are diatonic positions (letter index + 7 * octave: C4 = 28, E4 = 30, G2 = 18) plus an alteration,
   like the notation module. Time is in quarter notes from the start of the excerpt. Spec: docs/reading-test.md. */
(function () {
  const R = (WS.reading = {});
  const STEP = [0, 2, 4, 5, 7, 9, 11];
  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];
  const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];
  const mod7 = (n) => ((n % 7) + 7) % 7;

  /* ---------------- Keys ---------------- */
  const KEYS = {
    C: { tL: 0, sig: 0, mode: 'major', name: 'C major' },
    G: { tL: 4, sig: 1, mode: 'major', name: 'G major' },
    F: { tL: 3, sig: -1, mode: 'major', name: 'F major' },
    D: { tL: 1, sig: 2, mode: 'major', name: 'D major' },
    Bb: { tL: 6, sig: -2, mode: 'major', name: 'B♭ major' },
    A: { tL: 5, sig: 3, mode: 'major', name: 'A major' },
    Eb: { tL: 2, sig: -3, mode: 'major', name: 'E♭ major' },
    Am: { tL: 5, sig: 0, mode: 'minor', name: 'A minor' },
    Em: { tL: 2, sig: 1, mode: 'minor', name: 'E minor' },
    Dm: { tL: 1, sig: -1, mode: 'minor', name: 'D minor' },
    Bm: { tL: 6, sig: 2, mode: 'minor', name: 'B minor' },
    Gm: { tL: 4, sig: -2, mode: 'minor', name: 'G minor' },
  };
  for (const [id, k] of Object.entries(KEYS)) k.id = id;
  R.KEYS = KEYS;
  R.sigAlt = (sig, L) => {
    if (sig > 0 && SHARP_ORDER.slice(0, sig).includes(L)) return 1;
    if (sig < 0 && FLAT_ORDER.slice(0, -sig).includes(L)) return -1;
    return 0;
  };
  R.midiOf = (pos, alt) => 12 * (Math.floor(pos / 7) + 1) + STEP[mod7(pos)] + alt;
  R.nameOf = (pos, alt) => LETTERS[mod7(pos)] + (alt > 0 ? '♯'.repeat(alt) : alt < 0 ? '♭'.repeat(-alt) : '') + Math.floor(pos / 7);
  /* Spell a MIDI note in a key (for wrong notes drawn on the staff): the key's own letters first, then sharps
     in sharp keys and flats in flat keys. */
  R.spell = (midi, key) => {
    const oct = Math.floor(midi / 12) - 1;
    const pc = ((midi % 12) + 12) % 12;
    let best = null;
    for (let L = 0; L < 7; L++) {
      for (const o of [oct - 1, oct, oct + 1]) {
        const alt = midi - (12 * (o + 1) + STEP[L]);
        if (Math.abs(alt) > 1) continue;
        const inKey = alt === R.sigAlt(key.sig, L);
        const pref = inKey ? 0 : (alt > 0) === (key.sig >= 0) ? 1 : 2;
        if (!best || pref < best.pref) best = { pos: L + 7 * o, alt, pref };
      }
    }
    void pc;
    return best;
  };

  /* ---------------- Meters ---------------- */
  // q: quarters per bar. beat: quarters per click. group: beaming group in quarters.
  const METERS = {
    '4/4': { id: '4/4', num: 4, den: 4, q: 4, beat: 1, group: 1 },
    '3/4': { id: '3/4', num: 3, den: 4, q: 3, beat: 1, group: 1 },
    '6/8': { id: '6/8', num: 6, den: 8, q: 3, beat: 1.5, group: 1.5 },
  };
  R.METERS = METERS;

  /* Rhythm banks, in quarters. Negative = a rest. */
  const RHY = {
    '4/4': {
      basic: [[4], [2, 2], [1, 1, 2], [2, 1, 1], [1, 1, 1, 1], [1, 2, 1]],
      dhalf: [[3, 1], [1, 3]],
      rest: [[1, -1, 2], [2, -1, 1], [1, 1, -1, 1], [2, 1, -1]],
      eighths: [[0.5, 0.5, 1, 2], [1, 0.5, 0.5, 2], [2, 0.5, 0.5, 1], [0.5, 0.5, 0.5, 0.5, 2], [1, 1, 0.5, 0.5, 1], [0.5, 0.5, 1, 0.5, 0.5, 1]],
      dotted: [[1.5, 0.5, 2], [1.5, 0.5, 1, 1], [2, 1.5, 0.5], [1, 1, 1.5, 0.5]],
      sync: [[0.5, 1, 0.5, 2], [1, 0.5, 1, 0.5, 1], [0.5, 1, 0.5, 1, 1]],
      sixteenth: [[0.25, 0.25, 0.25, 0.25, 1, 2], [1, 0.25, 0.25, 0.25, 0.25, 2], [0.25, 0.25, 0.5, 1, 2], [0.5, 0.25, 0.25, 1, 2]],
      end: [[4], [2, 2], [1, 1, 2]],
      endMore: [[3, 1]],
    },
    '3/4': {
      basic: [[2, 1], [1, 2], [1, 1, 1]],
      dhalf: [[3]],
      rest: [[1, -1, 1], [2, -1], [1, 1, -1]],
      eighths: [[0.5, 0.5, 1, 1], [1, 0.5, 0.5, 1], [0.5, 0.5, 2]],
      dotted: [[1.5, 0.5, 1]],
      sync: [[0.5, 1, 0.5, 1]],
      sixteenth: [[0.25, 0.25, 0.25, 0.25, 2], [1, 0.25, 0.25, 0.25, 0.25, 1]],
      end: [[3], [1, 2]],
      endMore: [],
    },
    '6/8': {
      basic: [[1.5, 1.5], [1, 0.5, 1.5], [1.5, 1, 0.5], [1, 0.5, 1, 0.5], [0.5, 0.5, 0.5, 1.5]],
      dhalf: [[3]],
      rest: [[1, -0.5, 1.5], [1.5, 1, -0.5]],
      eighths: [[0.5, 0.5, 0.5, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 1, 0.5]],
      dotted: [],
      sync: [],
      sixteenth: [[0.25, 0.25, 0.5, 0.5, 1.5]],
      end: [[3], [1.5, 1.5], [1, 0.5, 1.5]],
      endMore: [],
    },
  };

  /* ---------------- Levels ----------------
     18 levels of 5 steps on a 100–1900 scale, like the SASR. Built: levels 1–5 (steps 0–24, scores 100–599).
     Each step adds to the one before. Tempo is quarter notes per minute. */
  const BASE = {
    meters: ['4/4'], bars: [4], keys: ['C'], positions: ['tonic'], maxStep: 1, rhythms: ['basic'],
    both: [], shifts: 0, ties: false, chroma: false, ledger: 0, reach: 5, dyads: false, rhChords: false, tempo: 60,
    title: '', adds: '',
  };
  const STEPS = [
    // Level 1: five-finger C
    { title: 'Five-finger C', adds: 'C position, one hand at a time. Steps only.', tempo: 60 },
    { adds: 'Skips (3rds), dotted halves and 3/4.', maxStep: 2, rhythms: ['+dhalf'], meters: ['+3/4'], tempo: 62 },
    { adds: 'Hands take turns, bar by bar.', both: ['alt'], tempo: 64 },
    { adds: 'Middle C position (both thumbs on C).', positions: ['+middleC'], tempo: 66 },
    { adds: 'Rests. Longer excerpts.', rhythms: ['+rest'], bars: [4, 6], tempo: 70 },
    // Level 2: positions and hands together
    { title: 'Positions, hands together', adds: 'G and F positions, 4ths and 5ths, left hand holding notes under the melody.', keys: ['C', 'G', 'F'], maxStep: 4, both: ['alt', 'held', 'held'], tempo: 64 },
    { adds: 'Six-bar excerpts.', bars: [4, 6, 6], tempo: 68 },
    { adds: 'Eighth notes.', rhythms: ['+eighths'], tempo: 66 },
    { adds: 'Left-hand 5ths and 4ths.', both: ['held', 'fifths', 'fifths'], tempo: 70 },
    { adds: 'A minor and ties.', keys: ['+Am'], ties: true, bars: [6], tempo: 74 },
    // Level 3: shifts and broken chords
    { title: 'Shifts and broken chords', adds: 'A hand-position shift. D major.', keys: ['+D'], shifts: 1, bars: [6, 8], tempo: 68 },
    { adds: 'Broken-chord left hand, dotted quarter–eighth.', both: ['fifths', 'broken', 'broken'], rhythms: ['+dotted'], tempo: 70 },
    { adds: 'Both hands moving.', both: ['broken', 'walk', 'walk'], tempo: 72 },
    { adds: 'Two shifts. Waltz bass.', shifts: 2, both: ['broken', 'walk', 'waltz'], bars: [8], tempo: 76 },
    { adds: 'E minor and D minor.', keys: ['+Em', '+Dm'], tempo: 80 },
    // Level 4: accompaniment patterns
    { title: 'Accompaniment patterns', adds: 'Alberti bass. B♭ major.', keys: ['C', 'G', 'F', 'D', 'Bb', 'Am', 'Em', 'Dm'], both: ['alberti', 'broken', 'walk', 'waltz'], tempo: 72 },
    { adds: 'Accidentals: chromatic approach notes, the raised 7th in minor.', chroma: true, tempo: 76 },
    { adds: 'Wider reach: leaps to a 6th, ledger lines.', reach: 6, maxStep: 5, ledger: 1, tempo: 76 },
    { adds: '6/8 time.', meters: ['+6/8'], tempo: 78 },
    { adds: 'Right-hand 3rds and 6ths.', dyads: true, tempo: 80 },
    // Level 5: chords and reach
    { title: 'Chords and reach', adds: 'Three sharps or flats. Left-hand triads.', keys: ['+A', '+Eb', '+Bm', '+Gm'], both: ['alberti', 'triads', 'walk', 'waltz'], tempo: 72 },
    { adds: 'Right-hand chords, left-hand arpeggios.', rhChords: true, reach: 8, both: ['alberti', 'triads', 'arpeggio', 'walk'], tempo: 76 },
    { adds: 'Syncopation and octave leaps.', rhythms: ['+sync'], maxStep: 7, tempo: 80 },
    { adds: 'Sixteenth notes. Two ledger lines.', rhythms: ['+sixteenth'], ledger: 2, tempo: 72 },
    { adds: 'Both hands busy.', both: ['alberti', 'arpeggio', 'walk2', 'walk2'], tempo: 84 },
  ];
  const merge = (prev, add) => {
    const out = { ...prev };
    for (const [k, v] of Object.entries(add)) {
      if (Array.isArray(v) && v.length && typeof v[0] === 'string' && v[0].startsWith('+')) {
        out[k] = [...prev[k], ...v.map((x) => x.replace(/^\+/, '')).filter((x) => !prev[k].includes(x.replace(/^\+/, '')))];
      } else out[k] = v;
    }
    return out;
  };
  R.LEVELS = [];
  STEPS.reduce((prev, add, i) => {
    const cfg = merge(prev, add);
    if (!add.title) cfg.title = prev.title;
    cfg.idx = i;
    cfg.level = Math.floor(i / 5) + 1;
    cfg.step = i % 5;
    R.LEVELS.push(cfg);
    return cfg;
  }, BASE);
  R.MAX = R.LEVELS.length - 1;
  R.value = (idx) => 100 + 20 * idx;
  R.idxOf = (score) => WS.clamp(Math.floor((score - 100) / 20), 0, R.MAX);
  R.label = (idx) => `${Math.floor(idx / 5) + 1}.${idx % 5 + 1}`;
  R.levelName = (idx) => `Level ${Math.floor(idx / 5) + 1}, step ${idx % 5 + 1}`;
  R.textures = (idx) => (R.LEVELS[idx].both.length ? ['rh', 'lh', 'both'] : ['rh', 'lh']);

  /* ---------------- Helpers ---------------- */
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  const weighted = (rng, items) => {
    const total = items.reduce((s, it) => s + Math.max(0, it.w), 0);
    if (total <= 0) return items.length ? items[0] : null;
    let r = rng() * total;
    for (const it of items) { r -= Math.max(0, it.w); if (r <= 0) return it; }
    return items[items.length - 1];
  };
  const degOf = (pos, key) => mod7(pos - key.tL);
  const chordDegs = (root) => [root, (root + 2) % 7, (root + 4) % 7];
  const isChordTone = (pos, key, root) => chordDegs(root).includes(degOf(pos, key));
  /* Alteration of a diatonic position in a key. In minor the 7th is raised near the dominant or when it leads to
     the tonic (harmonic minor), natural otherwise. */
  const altFor = (pos, key, ctx = {}) => {
    let alt = R.sigAlt(key.sig, mod7(pos)) + (ctx.chroma || 0);
    if (key.mode === 'minor' && degOf(pos, key) === 6 && (ctx.root === 4 || ctx.root === 6 || ctx.toTonic)) alt += 1;
    return alt;
  };

  /* Position windows per hand (where the hand may sit), widened by ledger-line steps. */
  const WIN = { rh: [27, 39], lh: [17, 28] };
  const windowFor = (hand, cfg) => [WIN[hand][0] - (cfg.ledger ? cfg.ledger + 1 : 0), WIN[hand][1] + (cfg.ledger ? cfg.ledger + 1 : 0)];
  const tonicPos = (hand, key) => (hand === 'rh' ? 28 + key.tL : key.tL >= 4 ? 14 + key.tL : 21 + key.tL);

  /* The hand positions an excerpt uses, bar by bar: a low end and a high end (a five-finger position, or wider). */
  const planPositions = (rng, hand, key, cfg, bars, posMode) => {
    const span = cfg.reach - 1;
    let base;
    if (posMode === 'middleC') base = hand === 'rh' ? 28 : 24;
    else base = tonicPos(hand, key);
    const [wl, wh] = windowFor(hand, cfg);
    if (cfg.ledger && posMode !== 'middleC' && rng() < 0.3) {
      const alt = hand === 'rh' ? base + 7 : base - 7;
      if (alt >= wl && alt + span <= wh) base = alt;
    }
    if (posMode === 'middleC' && hand === 'lh') base = 24; // LH thumb on middle C: F3–C4
    const out = Array.from({ length: bars }, () => ({ lo: base, hi: base + (posMode === 'middleC' ? 4 : span) }));
    const n = Math.min(cfg.shifts, Math.max(0, bars - 3));
    if (n && posMode !== 'middleC') {
      const opts = (hand === 'rh' ? [3, 4, -3] : [-3, 3, 4]).map((d) => base + d).filter((lo) => lo >= wl && lo + span <= wh);
      const pts = [];
      while (pts.length < n) {
        const b = 1 + Math.floor(rng() * (bars - 2));
        if (!pts.includes(b) && !pts.some((p) => Math.abs(p - b) < 2)) pts.push(b);
        if (pts.length < n && bars < 6) break;
      }
      pts.sort((a, b) => a - b);
      let cur = base;
      pts.forEach((b, i) => {
        const choices = opts.filter((lo) => lo !== cur);
        if (!choices.length) return;
        // The second shift goes back home, so the excerpt can end on the tonic in a familiar spot
        const next = i === pts.length - 1 && pts.length > 1 ? base : pick(rng, choices);
        for (let k = b; k < bars; k++) out[k] = { lo: next, hi: next + span, shifted: k === b };
        cur = next;
      });
    }
    return out;
  };

  /* Harmony: one chord root (scale degree) per bar, ending V–I. */
  const planHarmony = (rng, bars) => {
    const out = [0];
    for (let b = 1; b < bars; b++) {
      if (b === bars - 1) out.push(0);
      else if (b === bars - 2) out.push(4);
      else out.push(weighted(rng, [{ v: 3, w: 3 }, { v: 4, w: 2.5 }, { v: 0, w: 1.5 }, { v: 5, w: 1.2 }, { v: 1, w: 1 }].filter((x) => x.v !== out[b - 1])).v);
    }
    return out;
  };

  /* A bar's rhythm for a melody voice. */
  const barRhythm = (rng, cfg, meter, last, first) => {
    const bank = RHY[meter.id];
    if (last) {
      let pool = bank.end.slice();
      if (cfg.rhythms.includes('dhalf')) pool = pool.concat(bank.endMore);
      if (meter.id === '3/4' && !cfg.rhythms.includes('dhalf')) pool = [[1, 2]];
      return pick(rng, pool).slice();
    }
    const pools = [];
    for (const r of cfg.rhythms) {
      const set = bank[r] || [];
      if (!set.length) continue;
      const w = r === 'basic' ? 2 : r === 'rest' ? (first ? 0 : 0.7) : 1.2;
      pools.push({ v: set, w });
    }
    let pool = weighted(rng, pools).v;
    // 3/4 without dotted halves: no whole-bar note
    if (meter.id === '3/4' && !cfg.rhythms.includes('dhalf')) pool = pool.filter((p) => !(p.length === 1));
    if (!pool.length) pool = bank.basic;
    return pick(rng, pool).slice();
  };

  /* The weak-spot weight for a note on a staff position (practice only). */
  const weakWeight = (weak, staff, pos) => {
    if (!weak) return 0;
    const it = weak[`n:${staff}${pos}`];
    if (!it || it.n < 4) return 0;
    return Math.max(0, 0.85 - it.ok / it.n) * 3;
  };

  /* Walk a melody through a list of slots ({ dur, rest, lo, hi, root, strong, shifted }). */
  const walk = (rng, slots, key, cfg, opts = {}) => {
    const real = slots.filter((s) => !s.rest);
    if (!real.length) return;
    const lastSlot = real[real.length - 1];
    const tonics = [];
    for (let p = lastSlot.lo; p <= lastSlot.hi; p++) if (degOf(p, key) === 0) tonics.push(p);
    let prev = null; let lastD = 0; let reps = 0;
    // How many notes are left after each one in the same hand, so the line can always reach the final tonic by step
    const left = real.map((sl, i) => { let k = 0; for (let j = i + 1; j < real.length; j++) { if (real[j].hand !== sl.hand) return null; k++; } return k; });
    const W = { 0: 0.5, 1: 3, 2: 1.7, 3: 0.8, 4: 0.6, 5: 0.35, 6: 0.15, 7: 0.3 };
    real.forEach((s, i) => {
      const isLast = i === real.length - 1;
      const isPen = i === real.length - 2;
      if (isLast) {
        const cand = tonics.length ? tonics : [s.lo];
        s.pos = cand.reduce((b, p) => (prev == null || Math.abs(p - prev) < Math.abs(b - prev) ? p : b), cand[0]);
        return;
      }
      const items = [];
      for (let p = s.lo; p <= s.hi; p++) {
        let w;
        if (prev == null || (s.shifted && s.firstOfBar)) {
          // First note, or the first note after a hand moves: a chord tone, ideally the root or third
          w = isChordTone(p, key, s.root) ? (degOf(p, key) === s.root ? 3 : 2) : 0.25;
          if (prev != null) w *= 1 / (1 + Math.abs(p - prev) * 0.08);
        } else {
          const d = p - prev;
          const ad = Math.abs(d);
          if (ad > cfg.maxStep || W[ad] == null) continue;
          w = W[ad];
          if (ad === 0 && reps >= 1) w *= 0.1;
          if (Math.abs(lastD) >= 3) w *= Math.sign(d) === -Math.sign(lastD) && ad <= 2 ? 2.5 : ad >= 3 ? 0.3 : 1;
          else if (lastD && Math.sign(d) === Math.sign(lastD) && ad <= 2 && ad > 0) w *= 1.15;
        }
        if ((s.strong || s.dur >= 2) && prev != null) w *= isChordTone(p, key, s.root) ? 2.2 : 0.6;
        if (tonics.length && left[i] != null) {
          const near = Math.min(...tonics.map((t) => Math.abs(t - p)));
          if (near > cfg.maxStep * left[i]) continue;
          if (isPen && near === 1) w *= 4;
        }
        w *= 1 + weakWeight(opts.weak, s.staff, p);
        items.push({ p, w });
      }
      const ch = items.length ? weighted(rng, items) : { p: WS.clamp(prev == null ? s.lo : prev, s.lo, s.hi) };
      const d = prev == null ? 0 : ch.p - prev;
      reps = d === 0 && prev != null ? reps + 1 : 0;
      if (d) lastD = d;
      s.interval = prev == null ? null : Math.abs(d);
      prev = ch.p;
      s.pos = ch.p;
    });
  };

  /* Chord tones of a root inside [lo, hi], low to high. */
  const tonesIn = (lo, hi, key, root) => { const out = []; for (let p = lo; p <= hi; p++) if (isChordTone(p, key, root)) out.push(p); return out; };
  /* A three-note voicing of the chord in a window, close to the previous one (voice leading). */
  const triadIn = (lo, hi, key, root, prev, preferRoot) => {
    const tones = tonesIn(lo, hi, key, root);
    let best = null;
    for (let a = 0; a < tones.length; a++) for (let b = a + 1; b < tones.length; b++) for (let c = b + 1; c < tones.length; c++) {
      const set = [tones[a], tones[b], tones[c]];
      const degs = new Set(set.map((p) => degOf(p, key)));
      if (degs.size < 3 || set[2] - set[0] > 5) continue;
      let cost = prev ? set.reduce((s, p, i) => s + Math.abs(p - (prev[i] != null ? prev[i] : p)), 0) : 0;
      if (preferRoot && degOf(set[0], key) !== root) cost += 3;
      if (!best || cost < best.cost) best = { set, cost };
    }
    return best ? best.set : tones.slice(0, 3);
  };

  /* ---------------- The generator ----------------
     opts: { texture: 'rh' | 'lh' | 'both', seed, weak (items map, practice only) } */
  R.generate = (idx, opts = {}) => {
    const cfg = R.LEVELS[WS.clamp(idx, 0, R.MAX)];
    const seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 2 ** 31);
    const rng = WS.rng(seed);
    const meter = METERS[pick(rng, cfg.meters)];
    const bars = pick(rng, cfg.bars);
    const posMode = pick(rng, cfg.positions);
    const key = KEYS[posMode === 'middleC' ? 'C' : pick(rng, cfg.keys)];
    let texture = opts.texture || pick(rng, R.textures(idx));
    if (texture === 'both' && !cfg.both.length) texture = 'rh';
    let style = texture === 'both' ? pick(rng, cfg.both) : null;
    if (style === 'waltz' && meter.id !== '3/4') style = 'broken';
    if (style === 'alt' && posMode !== 'middleC' && cfg.idx >= 5 && rng() < 0.5) style = 'held';
    const harmony = planHarmony(rng, bars);
    const notes = [];
    let nid = 0;
    const add = (n) => { n.id = nid++; notes.push(n); return n; };

    // Which hand plays the melody in each bar
    const melHand = (b) => (texture === 'lh' ? 'lh' : texture === 'rh' ? 'rh' : style === 'alt' ? (b % 2 === 0 ? 'rh' : 'lh') : 'rh');
    const pos = { rh: planPositions(rng, 'rh', key, cfg, bars, posMode), lh: planPositions(rng, 'lh', key, cfg, bars, posMode) };
    // Only the hand that moves gets the shifts in hands-together music: keep the accompaniment home
    if (texture === 'both' && style !== 'alt') {
      if (rng() < 0.6) pos.lh = pos.lh.map(() => ({ ...pos.lh[0], shifted: false }));
      else pos.rh = pos.rh.map(() => ({ ...pos.rh[0], shifted: false }));
    }
    if (style === 'alt') ['rh', 'lh'].forEach((h) => { pos[h] = pos[h].map((p) => ({ ...p, shifted: false })); });

    // ----- Melody slots
    const slots = [];
    for (let b = 0; b < bars; b++) {
      const hand = melHand(b);
      const rhythm = barRhythm(rng, cfg, meter, b === bars - 1, b === 0);
      let t = b * meter.q;
      rhythm.forEach((d, k) => {
        const dur = Math.abs(d);
        const strong = Math.abs((t - b * meter.q) % (meter.id === '6/8' ? 1.5 : 2)) < 1e-6;
        slots.push({ bar: b, start: t, dur, rest: d < 0, hand, staff: hand === 'rh' ? 't' : 'b', lo: pos[hand][b].lo, hi: pos[hand][b].hi, root: harmony[b], strong, firstOfBar: k === 0, shifted: (pos[hand][b].shifted && k === 0) || (style === 'alt' && k === 0 && b > 0) });
        t += dur;
      });
    }
    // In 'alt' the melody passes between hands: each hand's passage walks on its own range
    walk(rng, slots, key, cfg, opts);

    // Ties across a barline: the next bar starts on the same note, held over
    if (cfg.ties) {
      for (let b = 0; b < bars - 2; b++) {
        if (rng() > 0.3) continue;
        const lastOf = slots.filter((s) => s.bar === b).pop();
        const firstNext = slots.find((s) => s.bar === b + 1);
        if (!lastOf || !firstNext || lastOf.rest || firstNext.rest || lastOf.hand !== firstNext.hand || firstNext.dur > 2) continue;
        if (firstNext.pos < firstNext.lo || lastOf.pos > firstNext.hi || lastOf.pos < firstNext.lo) continue;
        firstNext.pos = lastOf.pos;
        lastOf.tieTo = true;
        firstNext.tieFrom = true;
      }
    }

    // Chromatic approach notes: a note a whole step below its target, raised
    const chroma = new Map();
    if (cfg.chroma) {
      for (let i = 0; i < slots.length - 1; i++) {
        const a = slots[i]; const b = slots[i + 1];
        if (a.rest || b.rest || a.tieTo || b.tieFrom || a.hand !== b.hand || a.dur > 1 || a.strong || rng() > 0.35) continue;
        if (b.pos - a.pos !== 1) continue;
        const ma = R.midiOf(a.pos, altFor(a.pos, key, { root: a.root }));
        const mb = R.midiOf(b.pos, altFor(b.pos, key, { root: b.root }));
        // Raised a half step, but never into an E♯ or B♯ (a white key spelled as a sharp)
        if (mb - ma === 2 && altFor(a.pos, key, { root: a.root }) <= 0 && !(altFor(a.pos, key, { root: a.root }) === 0 && [2, 6].includes(mod7(a.pos)))) chroma.set(a, 1);
      }
    }

    // Turn melody slots into notes
    const prevByHand = {};
    slots.forEach((s, i) => {
      if (s.rest) { add({ staff: s.staff, hand: s.hand, start: s.start, dur: s.dur, rest: true }); return; }
      const next = slots[i + 1];
      const toTonic = next && !next.rest && degOf(next.pos, key) === 0 && next.pos - s.pos === 1;
      const heads = [{ pos: s.pos, alt: altFor(s.pos, key, { root: s.root, chroma: chroma.get(s) || 0, toTonic }) }];
      // Right-hand 3rds and 6ths on held notes, chords on downbeats
      if (s.hand === 'rh' && texture !== 'lh' && (cfg.dyads || cfg.rhChords) && (s.dur >= 1.5 || (s.strong && s.dur >= 1))
        && !s.tieFrom && !s.tieTo && isChordTone(s.pos, key, s.root) && rng() < 0.55) {
        // Chord tones under the melody note, within a 6th, each a different note of the chord
        const below = [];
        for (let d = 1; d <= 5; d++) {
          const p = s.pos - d;
          if (p < 28) break;
          if (isChordTone(p, key, s.root) && degOf(p, key) !== degOf(s.pos, key) && !below.some((q) => degOf(q, key) === degOf(p, key))) below.push({ p, d });
        }
        let add2 = [];
        if (cfg.rhChords && below.length >= 2 && rng() < 0.5) add2 = below.slice(0, 2).map((x) => x.p);
        else if (below.length) add2 = [(below.find((x) => x.d === 2 || x.d === 5) || below[0]).p];
        add2.forEach((p) => heads.push({ pos: p, alt: altFor(p, key, { root: s.root }) }));
      }
      heads.forEach((hd) => { hd.midi = R.midiOf(hd.pos, hd.alt); });
      heads.sort((a, b) => a.pos - b.pos);
      const prev = prevByHand[s.hand];
      add({
        staff: s.staff, hand: s.hand, start: s.start, dur: s.dur, heads, tieTo: !!s.tieTo, tieFrom: !!s.tieFrom,
        tags: { interval: prev == null ? null : Math.abs(s.pos - prev), shift: !!(s.shifted && s.firstOfBar && s.bar > 0), dur: s.dur, mel: true },
      });
      prevByHand[s.hand] = s.pos;
    });

    // ----- The other hand
    const restBar = (staff, hand, b) => add({ staff, hand, start: b * meter.q, dur: meter.q, rest: true, whole: true });
    if (texture === 'rh') for (let b = 0; b < bars; b++) restBar('b', 'lh', b);
    else if (texture === 'lh') for (let b = 0; b < bars; b++) restBar('t', 'rh', b);
    else if (style === 'alt') for (let b = 0; b < bars; b++) restBar(melHand(b) === 'rh' ? 'b' : 't', melHand(b) === 'rh' ? 'lh' : 'rh', b);
    else accompany(rng, { cfg, meter, bars, key, harmony, style, pos: pos.lh, add, opts });

    // Hands never share a key or cross: a left-hand note that would sound at or above the right hand drops an octave
    if (texture === 'both' && style !== 'alt') {
      const rhNotes = notes.filter((n) => n.hand === 'rh' && !n.rest);
      for (const n of notes) {
        if (n.hand !== 'lh' || n.rest) continue;
        const over = rhNotes.filter((m) => m.start < n.start + n.dur - 1e-6 && n.start < m.start + m.dur - 1e-6);
        if (!over.length) continue;
        const rhLow = Math.min(...over.flatMap((m) => m.heads.map((hd) => hd.midi)));
        if (n.heads.some((hd) => hd.midi >= rhLow)) {
          n.heads.forEach((hd) => { if (hd.midi >= rhLow) { hd.pos -= 7; hd.midi -= 12; } });
          n.heads.sort((a, b) => a.pos - b.pos);
          const ps = n.heads.map((hd) => hd.pos);
          n.heads = n.heads.filter((hd, i) => ps.indexOf(hd.pos) === i);
        }
      }
    }

    notes.sort((a, b) => a.start - b.start || (a.staff === 't' ? -1 : 1));
    const ex = {
      v: 1, seed, idx: cfg.idx, key, meter, bars, texture, style,
      tempo: cfg.tempo, notes, q: bars * meter.q,
    };
    ex.expected = R.expectedOf(ex);
    return ex;
  };

  /* The left hand under a right-hand melody. */
  const accompany = (rng, { cfg, meter, bars, key, harmony, style, pos, add, opts }) => {
    let prevSet = null;
    const lo0 = pos[0].lo; const hi0 = pos[0].hi;
    const half = meter.id === '6/8' ? 1.5 : meter.q === 4 ? 2 : null;
    if (style === 'walk' || style === 'walk2') {
      // A second melody in the left hand: simpler rhythm, ends on the tonic
      const lcfg = { ...cfg, rhythms: style === 'walk2' ? cfg.rhythms.filter((r) => r !== 'sixteenth' && r !== 'sync') : ['basic', ...(cfg.rhythms.includes('dhalf') ? ['dhalf'] : [])], maxStep: Math.min(cfg.maxStep, style === 'walk2' ? 4 : 2) };
      const slots = [];
      for (let b = 0; b < bars; b++) {
        let rh = barRhythm(rng, lcfg, meter, b === bars - 1, b === 0);
        rh = rh.map((d) => Math.abs(d));
        let t = b * meter.q;
        rh.forEach((d, k) => { slots.push({ bar: b, start: t, dur: d, hand: 'lh', staff: 'b', lo: pos[b].lo, hi: pos[b].hi, root: harmony[b], strong: k === 0, firstOfBar: k === 0, shifted: pos[b].shifted && k === 0 }); t += d; });
      }
      walk(rng, slots, key, lcfg, opts);
      let prev = null;
      slots.forEach((s) => {
        const hd = { pos: s.pos, alt: altFor(s.pos, key, { root: s.root }) };
        hd.midi = R.midiOf(hd.pos, hd.alt);
        add({ staff: 'b', hand: 'lh', start: s.start, dur: s.dur, heads: [hd], tags: { interval: prev == null ? null : Math.abs(s.pos - prev), shift: !!(s.shifted && s.bar > 0), dur: s.dur, mel: true } });
        prev = s.pos;
      });
      return;
    }
    for (let b = 0; b < bars; b++) {
      const root = harmony[b];
      const last = b === bars - 1;
      const t0 = b * meter.q;
      const lo = pos[b].lo; const hi = pos[b].hi;
      const mk = (start, dur, set, tags = {}) => {
        const heads = set.map((p) => { const hd = { pos: p, alt: altFor(p, key, { root }) }; hd.midi = R.midiOf(p, hd.alt); return hd; });
        add({ staff: 'b', hand: 'lh', start, dur, heads, tags: { dur, acc: true, shift: !!(pos[b].shifted && start === t0 && b > 0), ...tags } });
      };
      const tones = tonesIn(lo, hi, key, root);
      const nearest = (cands) => cands.reduce((best, p) => (prevSet == null || Math.abs(p - prevSet[0]) < Math.abs(best - prevSet[0]) ? p : best), cands[0]);
      const rootTone = () => { const r = tones.filter((p) => degOf(p, key) === root); return r.length ? nearest(r) : nearest(tones.length ? tones : [lo]); };
      const dyad = () => {
        const pairs = [];
        for (let i = 0; i < tones.length; i++) for (let j = i + 1; j < tones.length; j++) {
          const sp = tones[j] - tones[i];
          if (sp < 2 || sp > 4) continue;
          let w = 1;
          if (degOf(tones[i], key) === root && sp === 4) w = 4;
          else if (degOf(tones[i], key) === root || degOf(tones[j], key) === root) w = 2;
          if (prevSet) w /= 1 + (Math.abs(tones[i] - prevSet[0]) * 0.3);
          pairs.push({ v: [tones[i], tones[j]], w });
        }
        return pairs.length ? weighted(rng, pairs).v : [rootTone()];
      };
      const winLo = Math.min(lo, lo0) - 1; const winHi = Math.max(hi, hi0) + 2;
      if (style === 'held' || (last && ['held', 'walk'].includes(style))) {
        const r = rootTone();
        if (!last && half && rng() < 0.45) {
          const other = tones.filter((p) => p !== r);
          mk(t0, half, [r]); mk(t0 + half, meter.q - half, [other.length ? nearest(other) : r]);
        } else mk(t0, meter.q, [r]);
        prevSet = [r];
      } else if (style === 'fifths' || (last && style === 'broken')) {
        const d = dyad();
        if (!last && half && rng() < 0.3) { mk(t0, half, d); mk(t0 + half, meter.q - half, d); } else mk(t0, meter.q, d);
        prevSet = d;
      } else if (style === 'broken') {
        const tri = triadIn(lo, hi, key, root, prevSet, b === 0);
        const [l, m, h] = tri.length === 3 ? tri : [tri[0], tri[1] != null ? tri[1] : tri[0], tri[1] != null ? tri[1] : tri[0]];
        if (meter.id === '4/4') { [l, h, m, h].forEach((p, k) => mk(t0 + k, 1, [p])); }
        else if (meter.id === '3/4') { [l, m, h].forEach((p, k) => mk(t0 + k, 1, [p])); }
        else { mk(t0, 1, [l]); mk(t0 + 1, 0.5, [m]); mk(t0 + 1.5, 1, [h]); mk(t0 + 2.5, 0.5, [m]); }
        prevSet = tri;
      } else if (style === 'waltz') {
        const tri = triadIn(winLo, winHi, key, root, prevSet, true);
        if (last) mk(t0, meter.q, tri);
        else { mk(t0, 1, [tri[0]]); mk(t0 + 1, 1, tri.slice(1)); mk(t0 + 2, 1, tri.slice(1)); }
        prevSet = tri;
      } else if (style === 'alberti') {
        const tri = triadIn(winLo, winHi, key, root, prevSet, b === 0 || last);
        if (last) mk(t0, meter.q, tri);
        else {
          const [l, m, h] = tri;
          const pat = meter.id === '4/4' ? [l, h, m, h, l, h, m, h] : meter.id === '3/4' ? [l, h, m, h, m, h] : [l, m, h, m, h, m];
          pat.forEach((p, k) => mk(t0 + k * 0.5, 0.5, [p]));
        }
        prevSet = tri;
      } else if (style === 'triads') {
        const tri = triadIn(winLo, winHi, key, root, prevSet, b === 0 || last);
        if (!last && half && rng() < 0.5) { mk(t0, half, tri); mk(t0 + half, meter.q - half, tri); } else mk(t0, meter.q, tri);
        prevSet = tri;
      } else if (style === 'arpeggio') {
        const [wl] = windowFor('lh', cfg);
        let r0 = null;
        for (let p = Math.max(wl, lo0 - 3); p <= hi0 + 2; p++) if (degOf(p, key) === root) { r0 = p; break; }
        if (r0 == null) r0 = rootTone();
        if (last) mk(t0, meter.q, [r0, r0 + 4]);
        else {
          const pat = meter.id === '4/4' ? [r0, r0 + 4, r0 + 7, r0 + 4, r0, r0 + 4, r0 + 7, r0 + 4] : [r0, r0 + 4, r0 + 7, r0 + 4, r0 + 7, r0 + 4];
          pat.forEach((p, k) => mk(t0 + k * 0.5, 0.5, [p]));
        }
        prevSet = [r0];
      } else {
        mk(t0, meter.q, [rootTone()]);
      }
    }
  };

  /* The notes the player must strike, in time order (tied continuations aren't struck again). */
  R.expectedOf = (ex) => {
    const out = [];
    for (const n of ex.notes) {
      if (n.rest || n.tieFrom) continue;
      let dur = n.dur;
      if (n.tieTo) { const nx = ex.notes.find((m) => !m.rest && m.tieFrom && m.hand === n.hand && Math.abs(m.start - (n.start + n.dur)) < 1e-6); if (nx) dur += nx.dur; }
      n.heads.forEach((hd, hi) => {
        const keys = [`n:${n.staff}${hd.pos}`, `h:${n.hand}`];
        const tg = n.tags || {};
        if (tg.mel && tg.interval != null && hi === n.heads.length - 1) keys.push(`i:${Math.min(tg.interval, 7)}`);
        if (tg.shift) keys.push('shift');
        if (tg.dur === 0.5) keys.push('r:e');
        else if (tg.dur === 0.25) keys.push('r:s');
        else if (tg.dur === 1.5 || tg.dur === 0.75) keys.push('r:d');
        if (n.heads.length > 1) keys.push('chord');
        if (hd.alt !== R.sigAlt(ex.key.sig, mod7(hd.pos))) keys.push('acc');
        out.push({ i: out.length, midi: hd.midi, beat: n.start, dur, hand: n.hand, note: n.id, head: hi, keys });
      });
    }
    out.sort((a, b) => a.beat - b.beat || a.midi - b.midi);
    out.forEach((e, i) => { e.i = i; });
    return out;
  };

  /* ---------------- Timing ----------------
     The excerpt's clock: spq = seconds per quarter note, clicks per bar, count-in. tempoPct scales it (practice). */
  R.timing = (ex, tempoPct = 1) => {
    const qpm = ex.tempo * tempoPct;
    const spq = 60 / qpm;
    const beat = ex.meter.beat;
    return { qpm, spq, spb: spq * beat, clicksPerBar: ex.meter.q / beat, countIn: ex.meter.q, clickBpm: Math.round(qpm / beat) };
  };

  /* ---------------- Grading ----------------
     played: [{ midi, t }] on the audio clock, with the calibration offset already taken off.
     clock: { t0 (time of beat 0 after the count-in), spq } */
  R.grade = (ex, played, clock) => {
    const { t0, spq } = clock;
    const exp = ex.expected;
    const early = WS.clamp(0.5 * spq, 0.18, 0.45);
    const late = WS.clamp(0.6 * spq, 0.2, 0.55);
    const T = exp.map((e) => t0 + e.beat * spq);
    const end = t0 + ex.q * spq;
    const P = played.filter((p) => p.t >= t0 - early && p.t <= end + late).sort((a, b) => a.t - b.t);
    // Pair each expected note with the closest played note of the same pitch inside the window
    const pairs = [];
    exp.forEach((e, i) => P.forEach((p, j) => {
      if (p.midi !== e.midi) return;
      const dt = p.t - T[i];
      if (dt < -early || dt > late) return;
      pairs.push({ i, j, dt });
    }));
    pairs.sort((a, b) => Math.abs(a.dt) - Math.abs(b.dt));
    const matchE = new Map(); const matchP = new Set();
    for (const pr of pairs) { if (matchE.has(pr.i) || matchP.has(pr.j)) continue; matchE.set(pr.i, pr); matchP.add(pr.j); }
    const tight = Math.max(0.1 * spq, 0.06);
    const loose = Math.max(0.25 * spq, 0.12);
    const notes = exp.map((e, i) => {
      const m = matchE.get(i);
      if (!m) return { ...e, status: 'miss' };
      const r = Math.abs(m.dt) <= tight ? 1 : Math.abs(m.dt) <= loose ? 0.5 : 0;
      return { ...e, dt: m.dt, r, status: r === 1 ? 'good' : m.dt < 0 ? 'early' : 'late' };
    });
    const extras = P.filter((_, j) => !matchP.has(j)).map((p) => ({ midi: p.midi, t: p.t, beat: (p.t - t0) / spq }));
    const matched = matchE.size;
    const pitch = exp.length ? Math.max(0, matched - 0.5 * extras.length) / exp.length : 1;
    const rhythm = matched ? notes.filter((n) => n.r != null).reduce((s, n) => s + n.r, 0) / matched : 0;
    // Stops: a stretch of more than 1.5 beats where notes were due and nothing was played
    const onsets = [...new Set(T.map((t) => Math.round(t * 1000) / 1000))].sort((a, b) => a - b);
    const times = P.map((p) => p.t);
    const silent = onsets.map((t) => !times.some((pt) => pt >= t - early && pt <= t + late));
    let stops = 0;
    const stopAt = [];
    for (let i = 0; i < onsets.length; i++) {
      if (!silent[i] || (i > 0 && silent[i - 1])) continue;
      const nextPlay = times.find((pt) => pt > onsets[i] + late);
      const resume = nextPlay == null ? end : nextPlay;
      if (resume - onsets[i] > 1.5 * spq) { stops++; stopAt.push((onsets[i] - t0) / spq); }
    }
    const continuity = Math.max(0, 1 - 0.34 * stops);
    const total = 0.4 * continuity + 0.35 * pitch + 0.25 * rhythm;
    return {
      total, pitch, rhythm, continuity, stops, stopAt, matched, expected: exp.length, extras, notes,
      passed: total >= 0.8 && stops === 0,
      perfect: matched === exp.length && !extras.length && notes.every((n) => n.status === 'good'),
    };
  };

  /* ---------------- State ---------------- */
  R.st = () => {
    const s = WS.S();
    if (!s.reading) s.reading = { tests: [], sasr: [], items: {}, excerpts: 0, passed: 0, perfect: 0, practice: { idx: null }, best: 0, days: {} };
    const r = s.reading;
    for (const k of ['tests', 'sasr']) if (!r[k]) r[k] = [];
    if (!r.items) r.items = {};
    if (!r.practice) r.practice = { idx: null };
    if (!r.days) r.days = {};
    return r;
  };
  R.lastScore = () => { const t = R.st().tests; return t.length ? t[t.length - 1].score : null; };
  R.best = () => R.st().best || 0;
  R.recordItems = (res) => {
    const items = R.st().items;
    for (const n of res.notes) {
      const ok = n.status !== 'miss' && n.r >= 0.5;
      for (const k of n.keys) { const it = (items[k] = items[k] || { n: 0, ok: 0 }); it.n++; if (ok) it.ok++; }
    }
  };

  /* What each weak-spot key means, in words */
  R.itemLabel = (k) => {
    if (k.startsWith('n:')) { const staff = k[2]; const pos = Number(k.slice(3)); return `${LETTERS[mod7(pos)]}${Math.floor(pos / 7)} in the ${staff === 't' ? 'treble' : 'bass'} clef`; }
    if (k === 'h:rh') return 'Right hand';
    if (k === 'h:lh') return 'Left hand';
    if (k.startsWith('i:')) { const n = Number(k.slice(2)); return n === 0 ? 'Repeated notes' : `${['', 'Steps (2nds)', 'Skips (3rds)', 'Leaps of a 4th', 'Leaps of a 5th', 'Leaps of a 6th', 'Leaps of a 7th', 'Octave leaps'][n]}`; }
    if (k === 'shift') return 'First note after a hand moves';
    if (k === 'r:e') return 'Eighth notes';
    if (k === 'r:s') return 'Sixteenth notes';
    if (k === 'r:d') return 'Dotted rhythms';
    if (k === 'chord') return 'Chords and double notes';
    if (k === 'acc') return 'Accidentals';
    return k;
  };
  /* The weakest areas with enough data, worst first. */
  R.weakSpots = (n = 6, minN = 8) => {
    const items = R.st().items;
    return Object.entries(items).filter(([, v]) => v.n >= minN).map(([k, v]) => ({ k, label: R.itemLabel(k), n: v.n, acc: v.ok / v.n }))
      .filter((x) => x.acc < 0.92).sort((a, b) => a.acc - b.acc).slice(0, n);
  };

  /* ---------------- The test ----------------
     A pass moves up one step (20 points); a fail is a strike; three strikes end it. */
  R.STRIKES = 3;
  R.TEST_MAX = 30;
  R.startPoints = () => {
    const last = R.lastScore();
    const out = [{ id: 'beginner', name: 'Beginner', idx: 0, note: 'Start at 100' }];
    if (last != null) out.push({ id: 'mine', name: 'From my level', idx: R.idxOf(last - 60), note: `Start at ${R.value(R.idxOf(last - 60))}` });
    out.push({ id: 'intermediate', name: 'Intermediate', idx: Math.min(R.MAX, 20), note: `Start at ${R.value(Math.min(R.MAX, 20))}` });
    return out;
  };
  R.newTest = (startIdx) => ({ mode: 'test', start: startIdx, idx: startIdx, strikes: 0, hp: -1, best: {}, n: 0, tex: 0, log: [], xp: 0 });
  R.testExcerpt = (t) => {
    const tex = R.textures(t.idx);
    const ex = R.generate(t.idx, { texture: tex[t.tex % tex.length] });
    t.tex++;
    return ex;
  };
  R.testScore = (t) => {
    const nextBest = t.best[t.hp + 1] || 0;
    const bonus = Math.round(19 * WS.clamp((nextBest - 0.5) / 0.3, 0, 1));
    if (t.hp < 0) return Math.max(100, R.value(t.start) - 20) + (t.start === 0 ? bonus : 0);
    return R.value(t.hp) + bonus;
  };
  R.testRecord = (t, ex, res) => {
    t.n++;
    t.best[t.idx] = Math.max(t.best[t.idx] || 0, res.total);
    t.log.push({ idx: t.idx, texture: ex.texture, total: Math.round(res.total * 100), passed: res.passed, stops: res.stops });
    R.afterExcerpt(ex, res, 'test', t);
    if (res.passed) {
      t.hp = Math.max(t.hp, t.idx);
      if (t.idx < R.MAX) t.idx++;
      else t.strikes = R.STRIKES; // top of what's built: the test is over
    } else t.strikes++;
    t.done = t.strikes >= R.STRIKES || t.n >= R.TEST_MAX;
    return t;
  };
  R.finishTest = (t) => {
    const r = R.st();
    const score = R.testScore(t);
    const prevBest = r.best || 0;
    const today = WS.todayKey();
    let xp = 25;
    const newBest = score > prevBest;
    if (newBest && r.tests.length) xp += 60;
    r.best = Math.max(prevBest, score);
    r.tests.push({ day: today, at: new Date(WS.nowMs()).toISOString(), start: R.value(t.start), score, n: t.n, passed: t.log.filter((x) => x.passed).length });
    if (r.tests.length > 500) r.tests.splice(0, r.tests.length - 500);
    const s = WS.S();
    s.xp += xp;
    WS.progress.day(today).xp += xp;
    t.xp += xp;
    if (!WS.progress.day(today).sight) WS.progress.setTask(today, 'sight', true);
    WS.store.save();
    const out = { score, newBest, prevBest, xp: t.xp, first: r.tests.length === 1 };
    WS.bus.emit('reading', { mode: 'test', score, n: t.n, newBest });
    WS.bus.emit('progress');
    return out;
  };

  /* ---------------- Practice ----------------
     3 passes in a row move up a step, any fail moves down one. */
  R.practiceStart = () => {
    const r = R.st();
    if (r.practice.idx != null) return r.practice.idx;
    const last = R.lastScore();
    return last == null ? 0 : R.idxOf(last - 40);
  };
  R.newPractice = (idx, hands = 'rotate', tempoPct = 1) => ({ mode: 'practice', idx, hands, tempoPct, streak: 0, n: 0, passed: 0, tex: 0, xp: 0, log: [] });
  R.practiceExcerpt = (p) => {
    let texture;
    const tex = R.textures(p.idx);
    if (p.hands === 'rotate') {
      // Lean toward the hand that's weaker
      const it = R.st().items;
      const acc = (h) => { const x = it[`h:${h}`]; return x && x.n >= 20 ? x.ok / x.n : 0.85; };
      const base = tex[p.tex % tex.length];
      texture = base;
      if (tex.length > 1 && Math.random() < 0.3) texture = acc('lh') < acc('rh') - 0.05 ? 'lh' : acc('rh') < acc('lh') - 0.05 ? 'rh' : base;
    } else texture = p.hands === 'both' && !tex.includes('both') ? 'rh' : p.hands;
    p.tex++;
    return R.generate(p.idx, { texture, weak: R.st().items });
  };
  R.practiceRecord = (p, ex, res) => {
    p.n++;
    p.log.push({ idx: p.idx, total: Math.round(res.total * 100), passed: res.passed });
    R.afterExcerpt(ex, res, 'practice', p);
    let moved = 0;
    if (res.passed) {
      p.passed++; p.streak++;
      if (p.streak >= 3 && p.idx < R.MAX) { p.idx++; p.streak = 0; moved = 1; }
    } else {
      p.streak = 0;
      if (p.idx > 0) { p.idx--; moved = -1; }
    }
    R.st().practice.idx = p.idx;
    WS.store.save();
    return moved;
  };
  R.finishPractice = (p) => {
    if (!p.n) return null;
    WS.bus.emit('reading', { mode: 'practice', n: p.n, passed: p.passed, idx: p.idx });
    return { n: p.n, passed: p.passed, xp: p.xp };
  };

  /* Shared bookkeeping after every excerpt: counts, weak spots, XP, tonight's sight-reading. */
  R.afterExcerpt = (ex, res, mode, run) => {
    const r = R.st();
    const today = WS.todayKey();
    r.excerpts++;
    if (res.passed) r.passed++;
    if (res.perfect) r.perfect = (r.perfect || 0) + 1;
    const d = (r.days[today] = r.days[today] || { n: 0, passed: 0 });
    d.n++; if (res.passed) d.passed++;
    R.recordItems(res);
    const lvl = Math.floor(ex.idx / 5) + 1;
    const xp = res.passed ? (mode === 'test' ? 4 : 3) + lvl : 0;
    if (xp) { WS.S().xp += xp; WS.progress.day(today).xp += xp; run.xp += xp; }
    if (mode === 'practice' && d.n >= 5 && !WS.progress.day(today).sight) WS.progress.setTask(today, 'sight', true);
    WS.store.save();
    WS.bus.emit('readingExcerpt', { mode, idx: ex.idx, passed: res.passed, perfect: res.perfect, total: res.total });
  };

  /* SASR scores entered by hand, to compare the two scales */
  R.addSasr = (score, day) => {
    const r = R.st();
    r.sasr.push({ day: day || WS.todayKey(), score: Math.round(score) });
    r.sasr.sort((a, b) => (a.day < b.day ? -1 : 1));
    WS.store.save();
  };
})();
