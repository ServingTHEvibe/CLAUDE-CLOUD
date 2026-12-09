# Game Brief: Hold the Block

## In your words
I want to make a cinematic 3D third-person action game called Hold the Block. The main character is a young Black father and aspiring rapper protecting his family after a fictional gang cuts off his neighborhood during a summer blackout. He fights through his apartment complex and the surrounding block to get his daughter and younger brother to safety. Build the gameplay around close-quarters brawling, arcade-style shootouts, and moments where he has to get civilians out of danger.

1. Set the look. Make it feel like a gritty, big-budget action movie. Use warm gold streetlights, deep blue night shadows, rain on the pavement, and red emergency lights reflecting in storefront windows. Give the neighborhood its own personality with porch lights, murals, a corner store, and neighbors calling to each other when the power goes out.
2. Build the main character. Give him a charcoal hoodie under a worn burgundy varsity jacket, dark jeans, and sneakers. Animate his punches, dodges, and shooting, and give him a different physical presence around his family. He can keep his voice steady for his daughter even when his hands are shaking.
3. Design the first playable level. Open inside the family's apartment as the lights cut out. Start with a brawl in the stairwell, escalate to a shootout in the courtyard, then finish with an escape through the corner store while the owner holds open the back door. Teach movement, melee, and shooting through those encounters. Add checkpoints before each major fight.
4. Playtest and fix bugs. Run the level from the apartment to the escape. Check the camera in tight spaces, enemy and family movement, hit detection, checkpoint reloads, and what happens when the player backtracks or clears an encounter out of order. Fix progression blockers and replay the level before calling it done.

**Pitch:** A blackout summer night, one block, one father: brawl down the stairwell, shoot it out in the courtyard and get your daughter, your little brother and your neighbors out the back of the corner store.

**Genre:** cinematic third-person action (brawler + arcade shooter + escort/rescue)

**Controls:** WASD or arrows to move, Shift sprint, mouse to look (click to capture; Z/X turn the camera without a mouse), left mouse or J to punch (3-hit combo), hold right mouse or K to aim the pistol and left mouse or J to fire, R reload, Space dodge, E interact/rescue, P pause, M mute, Enter skip a cutscene.

**Question:** Does brawling, arcade gunplay and civilian rescue through one block feel like a big-budget action movie?

**Hooks:** Dre fights differently when his family is close: around Nia he slows, lowers his guard and takes her hand; after a fight his hands shake while his voice to her stays steady.

**Intent:** payoff builds (you said: stairwell brawl → courtyard shootout → store escape)

## Look and references
- Look: gritty big-budget action-movie night; warm gold streetlights against deep blue night shadows; rain falling and pooling on wet pavement with long light streaks; red emergency strobes reflecting in the corner store's windows; porch lanterns, painted murals, the corner store's generator glow; every figure built from shaped parts, never emoji or plain blocks.
- References: none named *(guessed: values only from the genre — a 3-hit combo, a dodge with invulnerability frames, telegraphed enemy attacks, laser-sight warnings before a shot)*.
- View: 3D · Camera: third-person over the right shoulder, collides with walls and pulls in for tight spaces, tightens further when aiming.

## First minute
The family's apartment, rain on the windows, a ballgame on the TV. The lights flicker and die; neighbors call across the courtyard ("Y'all lost power too?"). Dre walks to Nia's room (movement), kneels and talks to her with E (interact), then to Kev at the window, who sees men in the stairwell. With both behind him, the door opens to the hallway: checkpoint, then the first thug comes up the stairs and the punch prompt appears.

## Challenge
The stairwell brawl at about one minute: three melee thugs in a tight space, each with a visible wind-up to dodge or interrupt. The courtyard at about three minutes: two waves of gunmen whose red laser sights warn of a shot, with runners pushing Dre out of cover, while two neighbors are pinned. The store at about six minutes: gunmen inside, then a brute with a pipe and runners storming the front while Dre gets everyone to the back door. A death returns to the last checkpoint with that fight reset.

## Core loop
- Enter a space → read the threat (wind-ups, laser sights) → punch, dodge or shoot it down.
- Clear it → family and neighbors move up → the next door opens and a checkpoint saves.
- Each space raises the threat: fists, then guns, then everything at once with the exit in sight.

## Goal & fail state
- Win: Dre, Nia and Kev (and Rosa from the store) through the corner store's back door that Mr. Ortiz holds open.
- Fail: Dre's health reaches zero → back to the last checkpoint, that encounter reset.

## Features
- [x] Third-person movement, sprint, dodge and a wall-aware camera
- [x] 3-hit punch combo with hit detection, hit-stun and knockback
- [x] Pistol: aim, fire, reload, ammo pickups, headshots, aim assist
- [x] Three enemy kinds with telegraphed attacks: runner, shooter, brute
- [x] Family that follows, holds back during fights, and changes Dre's stance
- [x] Civilian rescues: Ms. Pearl, Junior, Rosa
- [x] One level: apartment → stairwell → courtyard → corner store, with checkpoints before each fight

## Your systems
- close-quarters brawling · in the slice
- arcade shootouts · in the slice
- getting civilians out of danger · in the slice
- checkpoints · in the slice
- family movement (follow / hold) · in the slice

## Keep
-

## Avoid
- No real gang names or real-world places: the Static and Marigold Avenue are fictional.

## Out of scope
- More than one level; a save between sessions; voice acting (lines are subtitles); rapping minigame *(later)*.

## Build order
1. The whole level, apartment to back door, with melee, pistol, three enemy kinds, family, civilians, checkpoints and the end screen.

---
**Kill condition:** if the fights still feel floaty after two tuning rounds on hit-stun and camera.

**Who it's for / what they feel:** action-movie fans; the feeling of a scared, steady father holding his block together for one night.

**Games you love / don't:** none named.
