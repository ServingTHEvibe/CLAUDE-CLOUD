# Art Bible: Hold the Block

> **Status**: Approved (step 1 of the request)
> **Owned By**: art-director
> **Last Updated**: 2026-12-09
> **Art Director Sign-Off (AD-ART-BIBLE)**: Self-applied against the gate checklist; the person's play is the real review.

## 1. Visual Identity Statement
**Rule: warm light is people, cold dark is danger.** Gold marks home, neighbors and the way out; blue is the night the Static owns; red means an emergency or a threat about to fire.
- *Movie, not toy.* When unsure, choose low key light, haze and silhouettes over flat fill. Test: can you read the frame with the HUD off?
- *The block is a character.* When a wall is blank, give it a mural, a lantern, a sign or a neighbor's voice.
- *Threats announce themselves.* Every enemy attack shows a tell (raised arm, red laser) before it lands.

## 2. Mood & Atmosphere
| State | Target | Light | Descriptors | Energy |
|---|---|---|---|---|
| Apartment (intro) | home, then dread | warm lamp → dark; blue window light, Kev's phone torch | quiet, rain-ticked, close | low |
| Stairwell brawl | claustrophobic | red exit sign, one flickering emergency bulb | cramped, echoing, sweaty | high |
| Courtyard shootout | exposed, epic | gold streetlights and porch lanterns vs blue rain night | wet, wide, crossfire | peak |
| Corner store escape | last stand, hope | cold cooler glow + red ambulance strobes through glass, gold back-door spill | glassy, chaotic, almost-out | peak → release |
| Results | relief | gold alley light, rain easing | breath, family | low |
| Defeat | weight | desaturated blue, slow fade | heavy, quiet | low |

## 3. Shape Language
- Silhouettes read at 40 px: **Dre** broad-shouldered jacket block with hood bump at the neck; **Nia** tiny with two puff braids and a backpack; **Kev** lanky with headphones; **Runner** slim, beanie, forward lean; **Shooter** bulky puffer with a raised hood and an extended gun arm; **Brute** huge, barrel torso, pipe in hand.
- Environment: heavy rectangular brick masses, stoops and railings; rounded forms (cars, planters) are cover.
- UI: thin sharp lines, slanted chevrons; nothing bubbly.

## 4. Color System
| Colour | Hex | Meaning |
|---|---|---|
| Streetlight gold | #ffb347 | safety, neighbors, the path |
| Night blue | #0b1a33 | shadow, the Static's territory |
| Emergency red | #ff2a2a | alarm, enemy aim, damage |
| Varsity burgundy | #6e1f2b | Dre — the hero colour, never used on enemies |
| Charcoal | #2f3136 | hoodie, asphalt |
| Cooler cyan | #7fe8ff | store interior, pickups |
| Mural sunflower | #f2c230 | community art |
- Enemies wear desaturated greys/olive with a single static-white stripe; civilians wear warm colours.
- Colour-blind backup: enemy wind-up has a pose plus a sound; laser sights are lines plus a rising tone; pickups pulse and float.

## 5. Character Design Direction
- Dre: see `design/art/character-dre.md`.
- Tell apart at a glance: family and civilians are warm-coloured and never armed; enemies are grey with the white Static stripe and a mask/bandana.
- Detail budget: faces are simple planes (eyes, beard, brows) because the camera sits 3–5 m away; outfit layers (hood, jacket trim, sneaker soles) carry identity.

## 6. Environment Design Language
- Marigold Avenue: three-storey brick walk-ups, a concrete courtyard with planters, parked cars, a dumpster, rowhouse stoops with porch lanterns; murals ("WE STILL HERE" with sunflowers, a portrait mural with gold rays); Ortiz Corner Market with a lit sign, coolers and a back door to the alley.
- Texture: stylised, painted in code (canvas textures) — brick, signs, murals; wet ground is low-roughness so lights streak across it.
- Prop density: apartments cluttered (lived-in), stairwell bare, courtyard mid (cover every 6–8 m), store dense aisles.
- Storytelling: neighbors' lines as they light lanterns; the stalled ambulance; Nia's drawings on the fridge.

## 7. UI/HUD Visual Direction
- Screen-space, minimal: health bar bottom-left with the burgundy jacket colour, ammo bottom-right, objective top-left, subtitles bottom-centre with speaker names in gold.
- Type: condensed bold sans for titles, plain sans 18 px minimum for subtitles.
- Prompts appear in-world near the thing (E — Get her out).
- Cutscenes add letterbox bars; the camera never cuts during play.

## 8. Asset Standards
- Everything is generated in code (three.js primitives and canvas textures); no external files, so provenance stays "drawn in code".
- Budget: ≤ 12 dynamic lights, static geometry merged per material, characters ≤ 20 parts each.
- Cheap render (`?render=cheap`): no antialias, half pixel ratio, no shadows — for checks only.

## 9. Reference Direction
- Values from the genre only: 3-hit combos with a heavier finisher, i-frame dodges, laser-sight tells, over-the-shoulder aim zoom. No game's scenes, characters or layouts are copied.
