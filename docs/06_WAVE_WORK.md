# Wave work — recurring rushes

The existing 22-second sectors now alternate between a mixed encounter and a themed corner rush. All six original mixed formation scores still rotate in their original order. Rush sectors use the existing sector banner, telegraph, enemy behaviour, safety rules and population limit.

| Sector | Start | Encounter | Scheduled rush arrivals |
| --- | --- | --- | --- |
| 1 | 0:00 | First contact | — |
| 2 | 0:22 | Snake Rush | 12 |
| 3 | 0:44 | Cross current | — |
| 4 | 1:06 | Stalker Rush | 32 |
| 5 | 1:28 | Fault line | — |
| 6 | 1:50 | Snake Rush | 16 |
| 7 | 2:12 | Event horizon | — |
| 8 | 2:34 | Stalker Rush | 40 |

Each rush returns every four sectors. All four corners participate in every burst (one snake or two stalkers per corner), with randomized positions and short warning staggers. The first burst starts 0.6 seconds into the sector. Repeated appearances add one burst and shorten the interval until reaching the following limits:

| Rush | Initial bursts | Maximum bursts | Initial / minimum interval | Maximum scheduled arrivals |
| --- | --- | --- | --- | --- |
| Snake | 3 | 7 | 2.8 / 1.55 seconds | 28 |
| Stalker | 4 | 8 | 2.35 / 1.35 seconds | 64 |

A quiet spawning interval follows the last burst before the next mixed sector. Surviving enemies remain active, so recovery depends on player performance. Existing spawns within 15 arena units of the player are redirected, which may move a corner arrival to its opposite corner. The global 84-enemy cap can also suppress scheduled arrivals; no backlog is accumulated.

## Tuning and validation

The cadence and burst counts live in `encounter()` in `src/game/director.js`; corner placement lives in `cornerRush()`. No enemy stats, pursuit logic, rewards, weapons, UI or renderer changes are needed.

Run `npm test` for regression tests covering all six mixed scores, corner formations, recurring escalation, warning staggers, spawn safety, population cap and replay reset. The first-pass numbers are tuning defaults; human playtesting is needed to calibrate difficulty.
