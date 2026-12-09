# Playtest report: Hold the Block, Level 1 "Lights Out"

Date: 2026-12-09
Build: `prototypes/hold-the-block/` (three.js r186, browser)
Tester: a scripted bot (`prototypes/hold-the-block/evidence/playtest.js`) in headless Chromium with a software renderer. **No person has played it yet.**
Design references: `design/levels/level-01-lights-out.md`, `design/game-brief.md`

## How it was run

`node evidence/playtest.js <scenario> <outdir>` (add `PT_FULL=1` to render at full quality). The bot plays with the real keyboard and mouse input: it moves along nav paths, punches, dodges, aims and fires, and talks to civilians. Every frame it checks:

- that the camera is not inside any solid and can see Dre's head;
- that the family stands on a walkable floor;
- that no enemy is inside a wall;
- how many punches and shots land;
- checkpoint reloads;
- stalls (no progress).

| Scenario | What it tries | Result |
|---|---|---|
| full | Plays apartment → stairwell → courtyard → store → back door, in order | Won at 110 s, 0 deaths |
| backtrack | Runs back to the apartment in the middle of the stairwell fight, in the middle of the courtyard, and after the courtyard is cleared | Won at 219 s, 1 death (store, out of ammo), recovered from the checkpoint |
| order | Rushes the lobby door before the stairwell is clear; reaches the back door without Rosa | The lobby door stays locked and there is no win without Rosa; won at 136 s once she was rescued |
| reload | Dies on purpose in each of the three fights and reloads | Every reload is correct (see below); won at 140 s |

## Final numbers (last replay, after all fixes)

| | full | backtrack | order | reload |
|---|---|---|---|---|
| Camera samples / bad | 6027 / 0 | 12337 / 0 | 7595 / 0 | 7126 / 0 |
| Family off a floor | 0 | 0 | 0 | 0 |
| Enemies inside walls | 0 | 0 | 0 | 0 |
| Punches landed | 39/43 | 54/59 | 43/52 | 45/47 |
| Shots hit | 32/60 | 32/92 | 33/76 | 68/117 |
| Page errors | none | none | none | none |

## Bugs found and fixed

1. **The game re-triggered its win every frame in the alley.** The exit check is now guarded by the `won` flag.
2. **The camera slipped through door-jamb corners** (hallway, lobby). A single back ray was replaced with a 5-ray sweep.
3. **The camera depended on drawing.** Shots are cast from the camera, so headless steps aimed from a stale camera. The camera is now placed inside the simulation step.
4. **The camera pressed into the wall behind Dre** (lobby north wall, the end of a store aisle, the stairwell corner). When a wall is close behind him, the camera now comes as close as 0.12 m and rises over his shoulder.
5. **The camera rose into the lintel above a door.** The upward probe now runs from both the pivot and the camera's own position.
6. **The camera went past the courtyard fence and the sidewalk edge.** Those invisible barriers now block the camera too.
7. **A checkpoint reload could leave the gun empty** ("0/16"). A reload now always starts with a full magazine and at least two spare.
8. **After a reload the camera showed one frame from where Dre died.** The camera now snaps to his position on reload.
9. **Subtitles backed up** (a stairwell taunt still showing in the courtyard). Lines older than 7 s are dropped, and the queue speeds up when it backs up.
10. **The family visibly jumped when they fell behind.** The catch-up jump now happens only out of the camera's sight, or when they are more than 26 m away.
11. **It was too easy** (7 damage taken over the whole level). Enemy damage, numbers and aimers were raised; a clean bot run now ends around 60% health.
12. **The apartment and stairwell were too dark to read.** A candle now comes on after the cut, and the stairwell bulb and exposure were raised.

## Progression and order checks (all pass)

- **Lobby door.** It stays locked until the stairwell is cleared, even when the player runs past the thugs.
- **Courtyard gate.** It needs both the courtyard cleared and both neighbors (Ms. Pearl, Junior) rescued. Clearing them in any order works.
- **Back door.** It opens when the store's second wave starts, with Mr. Ortiz holding it. There is no win until Rosa is rescued and the store is clear.
- **Backtracking mid-fight.** Enemies return to their posts and do not follow into other areas. The fight picks up when Dre returns and clears normally.
- **Checkpoint reload.**
  - Cleared fights stay cleared.
  - The current fight, its civilians and its pickups reset, and so does the store door.
  - The family is placed back on the floor near Dre with full health.

## Known and left as is

- **Family catch-ups.** They happen 3–4 times per run, always out of sight: Kev at the top of the stairs while Dre is on the landing, and both of them leaving the lobby after the courtyard is cleared. Intended.
- **Look.** It was judged only through a software renderer (screenshots in `production/qa/evidence/hold-the-block/`). It reads dark there; if it is too dark on a real screen, raise `exposure` in `config.js`.
- **Not checked.** Feel, timing and sound mix, and mouse-look comfort. These need a person to play.
