# Wave work — continuous, escalating rushes

## Rhythm

All encounters share one two-second formation beat. Sectors last 16 seconds (eight beats), with the first beat 0.4 seconds into each sector. This gives exactly two seconds between scheduled beats within and across sectors. The six existing mixed formation phrases still rotate in order; shorter phrases repeat within a sector. No rush has a silent tail. The sector cycle repeats indefinitely: mixed → Stalker Rush → mixed → Snake Rush.

| Sector | Start | Encounter | Scheduled enemies |
| --- | --- | --- | ---: |
| 1 | 0:00 | First contact | 32 |
| 2 | 0:16 | Stalker Rush | 64 |
| 3 | 0:32 | Cross current | 40 |
| 4 | 0:48 | Snake Rush | 40 |
| 5 | 1:04 | Fault line | 48 |
| 6 | 1:20 | Stalker Rush II | 72 |
| 7 | 1:36 | Event horizon | 56 |
| 8 | 1:52 | Snake Rush II | 48 |

Counts are scheduled attempts before the live population cap. Surviving enemies remain active across sectors.

## Difficulty curve

The increasing formation budget uses a slightly superlinear curve: `growth(level) = level + 0.10 * level^1.5`. The level is the number of prior mixed sectors, or prior appearances of the same rush type. Difficulty grows through density rather than faster and faster beats.

- Mixed: starts at four enemies per beat, increases after every rush, and caps at 44 scheduled enemies per beat. A well or snake formation includes ordinary escorts to maintain the budget; a full well quota cannot create an empty beat. Large formations spread into multiple ranks.
- Stalker Rush: starts with 16 four-corner groups per sector (64 stalkers).
- Snake Rush: starts with 10 four-corner groups per sector (40 snakes).
- Each rush gains groups based on the same growth curve, distributing them evenly among the eight beats. All four corners are attempted before another group spawns. Late per-beat limits are 40 stalkers or 20 snakes.

The existing 84-enemy population cap and player-safe spawn redirection remain active. When the cap is full, excess arrivals are discarded without accumulating a backlog. The game continues the same encounter cycle and spawn rhythm indefinitely even at the difficulty ceiling. Faster sector transitions also mean existing sector-based enemy difficulty advances earlier in real time; enemy AI, stats, weapons, rewards and rendering are otherwise unchanged.

## Validation and tuning

The rhythm, growth formula, count ceilings and corner grid are in `src/game/director.js`. The tests cover continuous cadence across sector boundaries, mixed and rush escalation, corner distribution, warning staggers, safe spawning, a full well quota, the live cap and replay reset.

- `npm test`: 26 tests passed.
- Three seeded normal-input simulations reached sectors 11, 15 and 15 (172, 230 and 230 seconds respectively); one ended normally in defeat.
- A 900-second simulation with damage disabled exercised 57 sectors, reached the 84-enemy cap and maintained finite positions.

These are balance defaults, not a substitute for human playtesting.
