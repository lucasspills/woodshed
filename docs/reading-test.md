# Reading Test: spec

Woodshed's own sight-reading trainer: an adaptive test on a 100–1900 scale (like the SASR) plus a practice
mode that drills weak spots. Built from Lucas's description of the SASR and section 3 of the research report.
Nothing is copied from Piano Marvel: every excerpt is generated.

## What it must feel like (Lucas, 14 Nov 2026)

- **Real sheet music.** Black notation on a white page, standard engraving (Bravura glyphs), grand staff with
  brace, clefs, key and time signatures, barlines, beams, rests, ties. The green app palette stays everywhere else.
- **Lines, not sideways scrolling.** Systems stack down the page like a real score. While you read line 1, line 2
  is already visible below. When a later line starts, the page scrolls down so the current line is on top and the
  next one is visible under it.
- **A cursor** that moves with the beat, so you never lose your place. Thin and quiet.
- **Metronome always on.** Plus a **play-along** of the correct notes (toggle, on by default) with its **own volume
  slider**, separate from the metronome's, so it can sit under the sound of your own playing.
- **Mistakes only after** each excerpt, never during.
- **Game around it, not on it.** XP, best score, history chart, trophies live outside the page.

## The excerpt loop

1. **Preview.** The excerpt appears. Up to 20 seconds to look it over (key, time, patterns, where hands move).
   Start early with Space, Enter or a tap of the sustain pedal; it starts by itself when the time runs out.
2. **Count-in.** One bar of clicks.
3. **Play.** Real time, cursor moving, metronome and play-along running. No waiting, ever.
4. **Result.** The page marks every note: green on time, amber off the beat, red missed; wrong notes you
   played show as small red x-heads where they'd sit on the staff. A line with the score, pitch, rhythm and stops.

Excerpts are 4–8 bars. Each test or practice run rotates **right hand alone → left hand alone → hands
together** (hands-together only once a level has it). Hands-alone excerpts still use the grand staff, the idle
hand showing rests, like a real beginner book.

## Grading (research report §3)

| Part | How | Weight |
| --- | --- | --- |
| Continuity | A stop = a stretch of more than 1.5 beats where notes were due and you played nothing | 40% |
| Pitch | Share of expected notes you played, minus half a point for each extra note | 35% |
| Rhythm | Each matched note: full credit within 10% of a beat (min 60 ms), half within 25% (min 120 ms) | 25% |

An excerpt **passes at 80% with zero stops.** Timing is judged on the audio clock minus the calibration offset.
Matching window: half a beat early to 0.6 beat late; chords can be played in any order.

## Test mode (the score)

- Start point: **Beginner** (100), **From my level** (last score minus 60) or **Intermediate** (500, the top
  built level for now; Advanced comes when levels 6+ exist).
- A pass moves up one sublevel (20 points). A fail is a strike and you stay. **Three strikes end the test**
  (or 30 excerpts). Typically 10–15 minutes.
- **Score** = the highest sublevel passed (100 + 20 per sublevel) plus up to 19 points for how close you came on
  the next one. Shown as a number and a level ("Level 2, step 3", written 2.3).
- Saved with the date. History chart on the Reading screen, with **SASR scores entered by hand** drawn on the
  same chart, so the two scales can be compared and Woodshed's levels re-tuned if they drift.

## Practice mode (no score)

- Starts a little below your score (score minus 40: easy reading, per the roadmap).
- 3 passes in a row move up a sublevel, any fail moves down one (settles near 80% success).
- Choose hands (rotate, right, left, together) and a tempo (70–120%).
- **Weak spots:** every note is logged by staff position, hand, interval into it, whether it came right after a
  position shift, and rhythm. Practice biases new excerpts toward what you miss, and the Reading screen lists
  your weakest areas.

## Levels (built now: 1–5, scores 100–599)

Each level has 5 steps. Features add up; tempo rises within a level.

| Level | Steps | Adds |
| --- | --- | --- |
| 1 · Five-finger C | 1.1–1.5 | C position, hands alone, quarters/halves/wholes, steps (1.1); skips, dotted halves, 3/4 (1.2); hands taking turns bar by bar (1.3); middle C position (1.4); rests, 6 bars (1.5). ♩ 60–70 |
| 2 · Positions, hands together | 2.1–2.5 | G and F positions with key signatures, 4ths and 5ths, left hand holding notes under the melody (2.1); 6 bars (2.2); eighth notes (2.3); left-hand 5ths and 4ths (2.4); A minor, ties (2.5). ♩ 64–74 |
| 3 · Shifts and broken chords | 3.1–3.5 | A hand-position shift, D major (3.1); broken-chord left hand, dotted quarter–eighth (3.2); both hands moving (3.3); two shifts, waltz bass, 8 bars (3.4); E and D minor (3.5). ♩ 68–80 |
| 4 · Accompaniment patterns | 4.1–4.5 | Alberti bass, B♭ major (4.1); chromatic approach notes, raised 7th in minor (4.2); wider reach, leaps to a 6th, ledger lines (4.3); 6/8 (4.4); right-hand 3rds and 6ths (4.5). ♩ 72–80 |
| 5 · Chords and reach | 5.1–5.5 | Three sharps or flats, left-hand triads (5.1); right-hand chords, left-hand arpeggios (5.2); syncopation, octave leaps (5.3); sixteenths, two ledger lines (5.4); both hands busy (5.5). ♩ 72–84 |

Step *n.k* scores 100·n + 20·(k−1): step 1.1 is 100, 2.3 is 240, 5.5 is 580.

Planned later: 6–8 (four flats/sharps, chromatic lines, two-voice hands, wider leaps), 9–12 (intermediate
repertoire textures), 13–18 (advanced). Each will be checked against Lucas's SASR scores before it ships.

## Calibration against the SASR

Lucas's first SASR was 196 (Nov 2026). Content per level follows standard graded method books (Faber Adult,
Alfred, RCM Prep → grade 2). Whenever he takes the SASR, he enters the score; if Woodshed runs more than ~50 points
off for two weeks, tempos and steps get re-tuned.

## Gamification

XP: test excerpt passed 4 + level, practice excerpt 3 + level, finished test +25, new best +60. A finished test
or 5 practice excerpts ticks tonight's sight-reading. Trophies for the first test, each new level reached, excerpt
counts and a flawless excerpt. Practice time is logged as sight-reading automatically.
