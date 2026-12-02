# Woodshed build notes

Woodshed is Lucas's piano practice app: the Piano Roadmap turned into a daily, graded, gamified plan. This file is the hand-off between build sessions. **The source of truth is the GitHub repo `lucasspills/woodshed`**; the app is live at https://lucasspills.github.io/woodshed/ (GitHub Pages, deployed from the root of `main`).

- Current version: **0.7.0**, built 1 Dec 2026
- Spec: https://claude.ai/artifact/TkvLt3HvgLwMvznjeEUFAz
- Research report: https://claude.ai/artifact/JzywSTrUWhy72GXMzHQSEA
- Roadmap with Drill Library: https://claude.ai/artifact/Jzs5ehfYj11s1ZMvP1yaB6

## Continuing the build

1. Attach the repo (`lucasspills/woodshed`) and clone it.
2. Make the change in `src/` (and `tools/` for sounds), add tests.
3. `python3 build.py && python3 tests/logic.py && python3 tests/smoke.py && python3 tests/play.py && python3 tests/features.py && python3 tests/v05.py && python3 tests/v06.py && python3 tests/v07.py`, and look at the screenshots in `tests/shots/`.
4. Commit and push to `main`. Pages redeploys in a minute or two; the app picks up the new version the next time it's opened online.
5. Update this file (also kept in the claude.ai project as `claude/woodshed-build-notes.md`).

Tests serve the repo root over a local web server (`tests/serve.py`) and open `index.html?debug&nosw` (`nosw` skips the service worker). The Play test also checks the service worker and offline mode.

## What the app does

**Tonight.** Opens on tonight's session. It works out the roadmap week from the plan start date and the focus from the weekday: Mon/Thu ear, Tue/Fri harmony, Wed/Sat improv, Sun review. Steps: warm-up (with gold chances), sight-reading and score piece (ticked by hand), then the focus drill. The core (sight-reading plus score piece) counts toward the weekly goal (5 of 7 days) and the streak. A freeze is earned every 7 core days, up to 2, used automatically only when they cover the whole gap. Ranks: Busker 0, Session player 1,500, Soloist 6,000, Virtuoso 20,000 XP.

**Chord Runner**, 12 levels:

| Lane | Levels | Base / target tempo |
| --- | --- | --- |
| Harmony (H1) | Major, Minor, Major + minor, Dim + aug, All four triads | 50/70, 50/70, 55/75, 50/70, 55/80 |
| Harmony (H4) | maj7 + 7, m7 + ø7, °7, All five sevenths | 45/65, 45/65, 45/65, 50/75 |
| Improv (I1) | Shells shape A, shape B, both shapes (ii–V–I, clicks on 2 and 4) | 50/80, 50/80, 55/80 |

- 12 chords per round, one per bar after a one-bar count-in; 11 hits pass.
- Key pool starts with C, F, B♭; each pass adds 3 keys (C F B♭ E♭ A♭ D♭ G♭ B E A D G).
- Tempo staircase (full pool): 3 clean rounds raise by 8 BPM (4 after two reversals), a fail lowers by the same, floor base − 15.
- Stars: ★1 pass with all 12 keys at base, ★2 pass at target, ★3 flawless at target. Silver any time (unlocks the next level); gold only on the cold check (first round of the day, on a later day than the silver).
- XP: 2 per hit, +10 pass, +50 silver, +100 gold, +30 core day, +100 weekly goal; a fully gold level pays 25%.
- Grading: exact pitch-class set (any inversion, extra notes fail); shells are two keys, root on the bottom, guide tone within an octave, below middle C. Window ½ beat early, ¼ beat late; perfect within 8% of a beat (min 60 ms), judged on the audio clock minus the calibration offset.

**Play (0.3).** Free play with nine sounds, a split, or a layer.
- **Sounds** (`src/js/37-sounds.js` catalog; samples in `sounds/<id>/`, made by `tools/make_sounds.py`):

  | id | Name | Source (license) | Bands | Files |
  | --- | --- | --- | --- | --- |
  | salamander | Salamander Grand | Salamander V3, Yamaha C5 (CC BY 3.0) | 3 | 90 |
  | steinway | Steinway Grand | Splendid Grand Piano (public domain) | 4 | 102 |
  | kawai | Kawai Grand | VCSL Kawai grand (CC0) | 3 | 78 |
  | upright | Upright Piano | VCSL Knight upright (CC0) | 2 | 46 |
  | honkytonk | Honky-Tonk | Old Piano FB, freepats (CC0) | 1 | 28 |
  | rhodes | Rhodes | jRhodes3d, Mark I Stage 73 (CC0) | 3 | 44 |
  | wurlitzer | Wurlitzer | Greg Sullivan's EP200 (CC BY 3.0) | 4 | 46 |
  | bass | Bass | Growly Bass, Squier Jazz Bass (CC0); sounds an octave below the keys | 3 | 42 |
  | pad | Synth Pad | generated live in Web Audio (`36-pad.js`) | – | – |

  About 20 MB of Opus in total. One sample per minor third at most for the dense sets, trimmed by register, faded, Opus 64 kbps (48 kbps mono). Loudness is matched to the Salamander: one gain per velocity band so soft-to-loud follows the Salamander's curve (most sources had normalized layers); the Salamander itself is untouched. Small extra trims live in the catalog (`trim` dB). The tool also pitch-checks every file; the only flags are the top octave (detector limits) and the bass (an octave down, by design).
- **Engine** (`35-sampler.js`): files load on demand (middle band first, so a sound is playable within a moment), decode, attack trimmed (first point above 2% of the early peak, minus 1.5 ms). Velocity → touch curve (light 0.7 / normal 1 / heavy 1.45 exponent) → two neighbouring bands blended equal-power, plus gain within a band (`minGain`, default 0.42). Pedal, re-strike damping (60 ms), no dampers from F6 up on the pianos, 72 voices. Only the most recently used instruments stay decoded (700 MB budget).
- **Rig** (`37-sounds.js`, `WS.rig`): `single`, `split` (left/right instrument and split point; "Set split point" takes the next key pressed and doesn't sound it) or `layer` (two instruments on every key, equal-power mix). The bass ignores the sustain pedal, so in a split the pedal holds only the right hand.
- **Output** (`WS.out`): every Play sound and the drills' grand share one path: dry + reverb (generated impulses: Room 1.3 s, Hall 3.4 s with a 22 ms predelay; Dry = no reverb; amount slider) → volume → zero-latency soft clipper → speakers. No compressor (it looks ahead). `latencyHint: 0`; latency readout warns on Bluetooth.
- **Drills and lessons** always use the Salamander Grand (`WS.piano`), following Keyboard → "Piano sound in drills".

**Roadmap (0.4).** `45-roadmap.js` holds the whole Piano Roadmap and Drill Library as data: 4 phases, 6 lanes (Reading, Score pieces, Harmony, Ear, Improv, Technique and craft), 68 drill cards (steps, tables, pass rule, links to Chord Runner levels or ear games), milestone checklists per phase, a week-by-week schedule for weeks 1–52 (`WEEKS`, rows with `codes` per slot), the starting skill table and the plateau rules. Status in `state.roadmap` (`passed`, `checks`, `notes`). The current phase is the first whose milestones aren't all ticked; Tonight follows the week schedule (`P.tonight` reads `RM.weekRow`). Screen: phase tabs with progress, This week (six slots linking to cards), goal + milestones, lanes of drill cards, week-by-week table, drill sheet with "Mark passed" and notes.

**Metronome (0.4).** `38-metronome.js` (engine) + screen. Tempo 20–400 (slider, ±1/±5, arrows, tap, T key, space to start/stop). A pattern is a list of bars (`{beats, unit, accents[], subdiv}`), so multi-bar patterns and changing meters work; each beat cycles accent / normal / soft / mute. 13 subdivisions (eighths, triplets, 16ths, swing, offbeats, dotted, gallops, quintuplets, sextuplets, septuplets). 7 synthesized sounds. Trainers: tempo trainer (+N every M bars to a max), gap trainer (play N bars, mute M), random mute, count-in. Timing check grades your notes against the clicks (with calibration) and shows rushing/dragging and spread. Presets (9 built in: 4/4, jazz 2 and 4, swing, waltz, 6/8, 5/4, 7/8, 4/4→3/4, clave), save your own. Stats into `state.metroStats`. Lucas hasn't said yet which Tempo-app features he uses most; ask before the next metronome change.

**Lucas's feedback on 0.4 (11 Nov 2026).** Liked: the metronome ("really, really good job"), achievements, recordings; roadmap much better. Disliked: the ear games ("terrible", needs a complete redesign: it plays a cadence, then a note, and asks him to find that exact note, which he can only do by playing wrong notes first, and those wrong notes are graded). Chord Runner is "kind of cool" but not visually stimulating and doesn't feel good to play; he wants sheet music for every chord and a mode that hides the chord names. Logging must be automatic, and it should ask him once at the end of a session. Games he likes: Guitar Hero, Clash Royale, Rhythm Heaven, Duolingo. What hooks him: score chasing, unlocking things, competing with himself. Streaks matter less to him. He has never used Melodics or Simply Piano and doesn't want that style of app.

**Chord Runner 0.5.** Every chord can show on a staff (`12-notation.js`: SVG staff, spelled notes, accidentals in columns, ledger lines; triads and sevenths in root position in the treble clef from C4, shells in the bass clef from E2). View setting `settings.crView`: `both` (default) / `staff` (names hidden: crates show ♪, sub-line says "Any voicing counts") / `names`. Cycle it with V or the HUD button. Scoring: 100 a chord, 150 if perfect, times a multiplier that grows every 4 in a row (max 4×). Live score in the HUD, gold once it passes your best; perfect hits flash the screen and throw sparkles; best score per level is saved in `L.state(id).bestScore`, and the summary calls out a new best.

**Reading (0.6).** Woodshed's own sight-reading trainer, built to replace Piano Marvel for Lucas (spec: `docs/reading-test.md`). Route `#reading`, in the rail after Roadmap.
- **Generator** (`47-reading.js`): 25 steps (levels 1–5 × 5 steps, scores 100–599, labels 1.1–5.5) in `R.LEVELS`, each adding one feature (positions, keys, rhythms, hands together styles: alt/held/fifths/broken/walk/waltz/alberti/triads/arpeggio/walk2, shifts, ties, chromatic notes, ledger lines, dyads, chords, 6/8). Melodies walk five-finger positions over a I…V–I harmony, chord tones on strong beats, always reaching the tonic by step; hands never share or cross a key. Seeded (`WS.rng`).
- **Engraver** (`13-engrave.js`): grand staff in black on white with a Bravura subset (`src/fonts/bravura-subset.woff2`, SIL OFL): brace, clefs, key and time signatures, beams per beat (16th sub-beams), flags, dots, rests, ties across lines, ledger lines, accidentals per bar, seconds in chords, tempo mark. Systems stack like a printed page (4 bars a line; 3 for 6-bar excerpts; 2 on a phone, drawn larger). Returns a beat→x map for the cursor and `markResult` (green/amber/red heads, red x-heads for wrong notes, "stopped" marks).
- **Grading:** continuity 40% (a stop = >1.5 beats of silence where notes were due), pitch 35% (matched minus half per extra), rhythm 25% (full within 10% of a beat/60 ms, half within 25%/120 ms). Pass = 80% and no stops. Notes matched by pitch within −0.5…+0.6 beat on the audio clock minus calibration.
- **Test:** start Beginner / From my level (last − 60) / Intermediate; pass → +1 step, fail → strike, 3 strikes end; score = highest step passed + up to 19 for the next. Rotates RH, LH, both. **Practice:** starts at last score − 40; 3 passes up, any fail down; hands and tempo (70–120%) choosable; leans toward weak spots (`state.reading.items`: note per staff position, hand, interval, shift, rhythm, chords, accidentals).
- **Run screen** (`76-reading.js`): 20 s preview (Space, Enter or a pedal tap starts it), one-bar count-in, cursor, the page scrolls so the current line is on top with the next under it. Metronome always on with its own slider; play-along of the right notes (Salamander via `Sampler.schedule`, own gain into the output bus) with an on/off toggle and its own slider. Marks only after the take. Esc ends (a test with excerpts done still scores).
- **Around it:** score history chart with SASR scores entered by hand, weak spots list, level list. XP per pass, +25 a test, +60 new best; a finished test or 5 practice excerpts ticks tonight's sight-reading; 9 Reading trophies; practice time logged as sight-reading with a session summary line. State: `state.reading` (`tests`, `sasr`, `items`, `excerpts`, `passed`, `perfect`, `practice.idx`, `best`, `days`). Settings `readAlong`, `readAlongVol`, `readMetroVol`, `readTempo`, `readHands`.
- Debug: `WS.debug.readPlay({miss, wrong, offsetMs, stopFrom, stopBeats})`, `WS.debug.readTempo`.
- Calibration: Lucas's first SASR was 196 (14 Nov). Compare his entered SASR scores with Woodshed's; re-tune tempos/steps if they drift by ~50 for two weeks.

**Circle of fifths (0.7).** A panel on Play (`72-fifths.js`, `UI.fifthsWheel()`, toggled by the "Circle of fifths" pill, `settings.playCircle`). Outer ring: notes / major keys in fifths order from C at the top; inner ring: relative minors. What you hold lights the outer segments (pedal-held notes a little dimmer), and notes you let go stay lit on a trail that fades (`settings.circleTrail`: off, 3, 8 or 30 s; Clear empties it). A shape inside joins the lit notes in circle order; the bass note gets a gold ring; a recognized chord gets a gold outline on its slot (major-family chords on the outer ring at the root, minor-family on the inner ring). With 3+ notes, `F.rank` scores all 24 keys: every note must be in the key (a minor key also allows its raised 7th, with a small penalty), then tonic ×3, 5th ×1.5, 3rd ×1 (held 1, pedal 0.8, trail notes count 0.6 flat), chord root on the tonic +3, bass on the tonic +2, minor −0.4, last key shown +0.3. The best fit shows as a dashed 7-segment window with numerals (I IV V / ii iii vi / vii°, or the minor-key set) and a gold tonic dot; the side panel names the key, its signature, its relative key and up to 3 other windows that hold the notes, or the closest key and the outside notes. Clicking a segment locks that key (notes outside it turn red); click again or "Unlock key". Out-of-key notes are spelled as on the circle; in-key notes by the key (`F.spell`).

**Practice log, Stats, insights (0.4, made automatic in 0.5).** 0.5 has no manual timer. The first note opens a session and 10 quiet minutes close it (`LG.GAP_END`); gaps over 3 minutes don't count as time, and sessions under 2 minutes aren't kept. Time is filed by area from the screen you're on (`areaMs`), and what you did is collected in `did` (Chord Runner rounds, ear rounds, metronome runs, recordings). `LG.describe` turns that into the summary line. A closed session with 2+ minutes of unlabeled free play sets `ask` and shows a one-tap card (sight-reading, score piece, both, improv, songs by ear, old songs, just playing). The answer relabels the minutes, and reading or score answers tick Tonight. The card waits until a game closes, and it comes back on the next launch if it was never answered. "Done for now" on the session card closes a session right away. Manual logging stays for practice away from the app.

**Original 0.4 log notes:** `56-log.js`. Every note played counts as practice time if the gap is under 20 s, filed by area from the current screen (`state.activity[day] = {sec, notes, areas, hours}`); playback is ignored. Session timer (rail pill, pause, finish → form) and manual logging (`state.log`: minutes, areas, piece, tempo, 1–5 rating, notes). Logging sight-reading or score piece ticks them on Tonight. Day minutes = max(logged, tracked, Chord Runner minutes). Stats screen (route `#stats`, `#progress` aliases to it): six headline numbers, insights, minutes per day (14 days), time by area (30 days), the log (click to edit), tempo progress per Chord Runner level, ear accuracy by degree and quality, metronome timing history, then the old Progress panels under "Chord Runner". `LG.insights()` is a rule list: week vs last week, weekly goal, neglected lane, weakest quality and roots, tempo gains, weakest scale degree, time of day, score-piece gap, ratings, timing tendency, roadmap progress.

**Ear games (0.4).** `65-ear.js` + screen `#ear` (also a lane on Games). Degrees (E1, 5 levels), Echo (E2, 5), Bass Detective (E3, 4: pop progressions, play the bass back), Chord Quality (E4/E5, 5: tap the quality or play the chord). Cadence I–IV–V–I first; answers are pitch classes, any octave. 10 questions, 8 passes and opens the next level; XP 3 per right + 15 pass + 25 first pass (halved for re-aced levels). State: `state.ear[game][level]`, `state.earItems` (per degree / quality / bass degree), `state.earRounds`. Tonight's ear days open the game the week's drill card names. Playback uses the Salamander once loaded.

**Achievements (0.4).** `57-achievements.js`: 51 trophies in 9 groups (consistency, time, Chord Runner, ear, metronome, recording, roadmap, ranks), tiers 1–3, XP on unlock, a few secret. Checked on bus events (`progress`, `round`, `ear`, `log`, `metro`, `record`, `roadmap`, `session`); the first check after boot unlocks old progress silently. Screen `#trophies`.

**Recordings (0.4).** `58-recorder.js`: Record button on Play captures notes, velocity and pedal as MIDI events (`state.recordings`, up to 300, each `{name, tag, dur, notes, ev: [[ms, kind, note, vel]]}`). Replays through the current Play sound, keys light up; rename, tag, delete (press twice), download a standard .mid (type 0, 480 PPQ at 120 BPM).

**Installable and offline (0.3).** `manifest.webmanifest` + icons (`tools/make_icons.py`) let Chrome install it as an app. `sw.js` (written by `build.py` with a content version) fetches the page network-first, so updates arrive on the next online open, and keeps every sound file cache-first after its first load. Sound URLs carry a per-instrument version (`WS.SOUND_VERSION`) so rebuilt sounds are fetched again.

**Navigation (0.4):** Tonight, Roadmap, Play, Games (Chord Runner + ear lane, route `#path`), Ear, Metronome, Stats, Trophies, Keyboard, Settings.

**Other screens.** Keyboard (Web MIDI connect, hot-plug, 88-key test, computer-keys fallback: Z row from C3, Q row from C4, −/= octaves, space = pedal in Play; calibration tap test). Progress (12-week calendar, accuracy by quality and root, most-missed chords, recent rounds). Settings (plan start week, metronome, backup export/restore, reset).

**Storage.** One JSON state object in IndexedDB (localStorage fallback), `navigator.storage.persist()`. Each address keeps its own data: export a backup from the old file and restore it on the hosted app.

**Palette.** Dust Grey #DAD7CD, Dry Sage #A3B18A, Fern #588157, Hunter Green #3A5A40, Pine Teal #344E41, page #1E2C25.

## Files

```
index.html, sw.js, manifest.webmanifest, .nojekyll   built by build.py (committed: Pages serves them)
src/index.html        page shell (<!--STYLE--> and <!--SCRIPT--> filled by build.py)
src/styles.css        all styles
src/js/00-core.js     namespace WS, DOM helpers, event bus, dates
src/js/10-theory.js   spelling, chord qualities, shells, matching, naming
src/js/13-engrave.js   Reading Test engraving: grand staff, beams, cursor map, result marks
src/js/20-store.js    IndexedDB state, export/import
src/js/30-audio.js    AudioContext, heard-time clock, metronome, sfx, fallback synth, note routing
src/js/35-sampler.js  shared output (rooms, clipper) and the sampled-instrument engine
src/js/36-pad.js      the generated synth pad
src/js/37-sounds.js   instrument catalog, memory budget, WS.piano, the Play rig
src/js/38-metronome.js the metronome engine, presets, timing check
src/js/40-input.js    Web MIDI + computer keys -> noteon/noteoff/pedal
src/js/45-roadmap.js  the Piano Roadmap and Drill Library as data, schedule, status
src/js/47-reading.js  Reading Test: levels, excerpt generator, grading, test, practice, weak spots
src/js/50-levels.js   levels, prompts, staircase, stars, XP
src/js/55-progress.js core days, weekly goal, streak, ranks, tonight's plan
src/js/56-log.js      activity tracking, session timer, practice log, stats and insights
src/js/57-achievements.js trophies and their checks
src/js/58-recorder.js MIDI recording, playback, .mid export
src/js/60-runner.js   Chord Runner engine and drawing
src/js/65-ear.js      ear games: question makers, playback, grading, XP
src/js/70-ui.js       Tonight, Games, Play, Progress panels, Keyboard, Settings, level sheet, game overlay
src/js/72-fifths.js   circle of fifths: key ranking, numerals, the Play panel
src/js/75-views.js    Roadmap, Metronome, Stats, Ear, Trophies, session timer, recordings panel
src/js/76-reading.js  Reading screen and the test/practice run
src/js/90-main.js     boot, routing, service worker, debug hooks
src/fonts/            Kalam 700, Atkinson Hyperlegible 400/700, Bravura subset (all OFL 1.1)
docs/reading-test.md  Reading Test spec
sounds/<id>/          <root>-<band>.webm + zones.json per instrument
icons/                app icons
tools/make_sounds.py  downloads sources (danigb/samples on GitHub, npm) into .cache/ and builds sounds/
tools/make_icons.py   renders icons/ with headless Chromium
tests/                logic.py (in-page logic), smoke.py (end to end), play.py (sounds, split, layer, rooms, offline),
                      features.py (roadmap, metronome, log, ear games, recordings, trophies, phone width), v05.py, v06.py (Reading),
                      v07.py (circle of fifths)
```

## Next builds

0. **Ear game redesign (top priority, waiting on Lucas's pick).** Throw out the current design. Rules for the new one: you never need perfect pitch; the key stays audible the whole time (a drone, or a backing loop); only the notes in play are offered, or they're lit up; hunting for a note is part of the game and doesn't fail you (score comes from speed and how few tries you need, not from a pass/fail per note); it should feel like Rhythm Heaven or Guitar Hero (on the beat, short rounds, score chasing, unlocks). Concepts pitched to him 11 Nov: call-and-response on a groove, a "find it" hunt scored by tries and speed, and a melody-from-backing mode using public-domain tunes or his own imported MIDI.
0b. **Chord Runner feel pass.** More visual and audio juice, more stimulating scenery, and his input on what "feels good" means.
0c. **Song player, Synthesia-style (Lucas's idea, 11 Nov).** Import .mid files (the format Synthesia uses; people share them on MuseScore and MIDI sites). Falling notes or a staff view; scrub to anywhere, rewind, fast-forward, speed control, loop a section, a wait-for-me mode. Could feed the ear game and Score Quest.

1. **Improv Coach ("Idea of the Day").** Pick a progression and key; backing loop (bass plus soft chords, can use the Bass and Rhodes/pad sounds) at a chosen tempo; chord names and numbers as they go by; one challenge, checked over MIDI, with XP. Progression bank: 1-5-6-4, 6-4-1-5, 1-6-4-5, 1-4-5, major 2-5-1 and 2-5-1-6, minor 2-5-1, minor walk-down 1–♭7–♭6–5, songs he's learning (Stand By Me, Let It Be, Für Elise). Challenges: borrowed iv / ♭VI / ♭VII, raised 7th over V in minor, sus4 resolving to 3, approach notes, around the circle of fifths, voice-leading score, call-and-response. Settings: key, tempo, progression, difficulty, "surprise me". Coach idea: log the moves he falls back on in free play and pick ones he rarely uses.
2. **Reading Test next steps:** Lucas plays levels 1–5 and reports what feels off; then levels 6–8, a look-ahead fade mode (research §3), and checking Woodshed scores against his SASR entries.
3. **Score Quest:** sheet music import (MusicXML; PDFs converted via Audiveris or MuseScore), follow-along that marks wrong notes and timing slips, chunking with per-chunk tempo, loop a passage slower, chord names over bars, Prepare and Assess modes. "Put in any sheet music PDF" is very important to Lucas.
4. **Pieces library:** each piece with background, what you should be able to do first, what you'll get from learning it, difficulty; public domain only (Satie, Debussy, Chopin, Bach…). Ties into Score Quest.
5. **Theory articles:** short lessons (intervals, qualities, voicings, borrowed chords, voice leading, reading tricks), each linking to the drill that practises it.
6. **More ear and improv games:** Lick Ladder, Jam Session, interval ID, a chord-recognition game from Play's chord namer.
7. **Coach and review:** daily suggestions from weak spots, FSRS for facts, expanding intervals for motor skills, skill decay ("cracked" levels), weekly report, checkpoint tests every 4 weeks (sight-reading, theory, ear, improv).
8. **More Chord Runner levels** for the roadmap's other harmony drills (H2 inversions, H7/H8 numerals, H9–H11 progressions, H12 minor ii–V–i, rootless voicings I6).
9. **Rewards polish:** weekly ghost, phase bosses, unlockables (scenery, sounds).
10. **Live practice clinics section** (every two weeks): schedule and countdown, topic, a prep practice set, archive with notes linked to articles and drills. Only matters once Woodshed has other users.
11. **Product version, later:** accounts and cloud sync, teacher check-ins (teacher sees app data before a short video call), mic input for acoustic pianos, mobile app, recognizing pieces from audio.

Metronome follow-up: ask Lucas which Tempo features he uses most and fill any gaps (e.g. setlists, song sections with bar counts, polyrhythms, visual-only mode).

## Known limits

- Bluetooth headphones add roughly 150–250 ms no app can remove. Wired headphones (what Lucas uses now) or the Mac speakers.
- Pedalled bass notes stop at their trimmed length (9 s low, 7 s up to B3; electric pianos 5–6 s).
- The Kawai's soft layer is boosted about 21 dB to match (the VCSL recordings are quiet), so it may carry a little hiss.
- Sound levels were matched by measurement, not by ear; trims are easy to adjust in the catalog.
- Computer-keys mode can drop the third or fourth key of a chord on laptop keyboards.
- Two older checks fail in the headless test browser on 0.6 code as well as 0.7 (checked 1 Dec 2026): play.py "kawai/rhodes: a loud six-note chord hits the limiter no harder than the grand's" and v06.py "the first-test trophy unlocks". Look into them on the next sound or Reading change.
- The Ear lane is a placeholder. Reading Test levels stop at 5 (score 599).

## Changelog

- **0.7.0 (1 Dec 2026):** Circle of fifths on the Play screen: the notes you play light up, a shape joins them, the key they fit shows as a 7-segment window with chord numerals, notes stay lit on a fading trail so melodies count, and clicking a key locks it and marks notes outside it in red.

- **0.6.0 (14 Nov 2026):** Reading: an adaptive sight-reading test on a 100–1900 scale (levels 1–5 built) and a practice mode, on generated excerpts engraved as real black-on-white sheet music with a moving cursor, line-by-line scrolling, metronome and an optional play-along with its own volume. Marks after each take, score history with SASR comparison, weak spots, trophies.

- **0.5.0 (11 Nov 2026):** Chord Runner shows every chord on a staff, with a staff-only mode that hides the names (V toggles), plus score, multiplier, best score, and flash and sparkles on hits. The practice log is fully automatic: sessions open and close themselves and collect what you did, and a one-tap question labels free play.

- **0.4.0 (10 Nov 2026):** Roadmap screen with the full Piano Roadmap and Drill Library (4 phases, 68 drill cards, milestones, weeks 1–52) and Tonight following it all year. Metronome (any meter, per-beat accents, 13 subdivisions, multi-bar patterns, tempo/gap/random-mute trainers, timing check, presets). Practice log with a session timer, automatic tracking and a Stats screen with insights. Ear games (Degrees, Echo, Bass Detective, Chord Quality). 51 achievements and a Trophies screen. MIDI recordings on Play with .mid export. New navigation.

- **0.3.0 (4 Nov 2026):** Hosted on GitHub Pages and installable, with offline support. Nine Play sounds (Salamander, Steinway, Kawai, Upright, Honky-Tonk, Rhodes, Wurlitzer, Bass, Synth Pad), loaded on demand and cached. Split mode (two sounds, settable split point) and Layer mode (two sounds stacked, mix slider). Room presets Dry / Room / Hall plus amount. New sound test suite.
- **0.2.0 (4 Nov 2026):** Play mode with the sampled grand piano; new palette.
- **0.1.0 (27 Oct 2026):** first build. Tonight plan, path, Chord Runner (12 levels), stars, staircase, keyboard setup and calibration, progress, backups.
