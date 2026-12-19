# Wave work — variable rush peaks and continuous pacing

## Rhythm and encounter order

All encounters share a two-second formation beat. Standard sectors last 16 seconds (eight beats), with the first beat 0.4 seconds into each sector. Rush sectors start shorter and lengthen with survival time. There is no extra interval between either type of sector.

Two standard sectors always open the run; the first Stalker Rush starts at 0:32. After each rush, a dedicated seeded random sampler chooses two or three standard sectors. It limits identical gap lengths to two in a row, preventing a long monotonous sequence without making the encounter order dependent on combat RNG. Stalker and Snake rushes alternate, and all six original mixed formation phrases rotate in order.

Example schedule, seed 42 (the later start times vary by run):

| Start | Encounter | Duration | Scheduled enemies |
| --- | --- | ---: | ---: |
| 0:00 | First contact | 16s | 32 |
| 0:16 | Cross current | 16s | 32 |
| 0:32 | Stalker Rush | 6s | 24 |
| 0:38 | Fault line | 16s | 40 |
| 0:54 | Event horizon | 16s | 40 |
| 1:10 | Snake Rush | 8s | 20 |
| 1:18 | Redshift | 16s | 48 |
| 1:34 | Critical mass | 16s | 56 |
| 1:50 | First contact | 16s | 64 |
| 2:06 | Stalker Rush | 14s | 60 |
| 2:20 | Cross current | 16s | 72 |
| 2:36 | Fault line | 16s | 72 |
| 2:52 | Snake Rush | 16s | 48 |

Counts are scheduled attempts before the live population limit. Surviving enemies are not removed when a sector ends.

## Difficulty curve

The density curve remains slightly superlinear: `growth(level) = level + 0.10 * level^1.5`.

- Mixed sectors use elapsed survival time divided by 32 seconds as the level, maintaining the prior time-based pace even when the number of standard sectors varies. They start with four enemies per beat and cap at 44. Well and snake formations include ordinary escorts; a full well quota does not interrupt the beat.
- Rush duration starts at three beats (6 seconds). For each 20 seconds of survival beyond the first rush's start, one additional beat is available, up to eight beats (16 seconds). This makes rushes substantial at roughly two minutes, without overwhelming the opening.
- Stalker rushes start at two four-corner groups per beat, and snake rushes at 1.25 groups per beat on average. Density also increases on each reappearance using the same growth curve. Groups are spread evenly over the available beats; each group attempts one enemy per corner. The per-beat caps remain 40 stalkers or 20 snakes.

The original 84-enemy population cap and safe-spawn redirection remain in force. When full, excess spawns are discarded rather than queued. Rushes do not change the pulse mechanic, damage rules, AI, rewards or rendering. Existing sector-based enemy difficulty uses the sequential sector counter, so timing of that progression varies modestly with the new sector lengths.

## Validation and tuning

- `npm test`: 27 tests passed, including opening order, seed variation and replay, duration growth, a continuous beat across variable sectors, density ceilings, safe four-corner formations, and the live cap.
- Three seeded 230-second scripted standard-gameplay runs reached sector 16 without disabling player damage.
- A 900-second stress simulation with damage disabled exercised 58 sectors, reached the 84-enemy cap and maintained finite positions.

The director's timing, duration growth and gap sampler live in `src/game/director.js`. These are balance defaults pending human playtesting.
