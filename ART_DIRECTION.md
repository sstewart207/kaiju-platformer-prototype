# Kaiju platformer art direction

This is the project's art bible, updated December 13, 2026. Use it when creating or integrating Solargon, Voidra, Graviton, Toxicraven, Blizzardon, enemies, or effects. It records the working direction established by Solargon's first course. The current sprite artwork is still a draft pending visual review; its clipping and anatomy errors are not style requirements.

## Reference priority

1. The team's latest explicit feedback.
2. Patrick's original character designs below: preserve identity and anatomy.
3. The game's current scene and Solargon gameplay artwork: match presentation and sprite treatment.
4. The production rules and prompt template in this document.

The posters are concept references, not animation sheets or textures to paste into the game. Their advertising text, frames, city backdrops, plush photography, and unrelated characters do not belong in gameplay assets. Do not replace a named character with another similarly colored kaiju from a group poster.

## The game style

**Floating courses with broad, connected routes and optional high paths.** The December 13 playtest changed the earlier ground-based direction. Show open sky between landings, readable top faces and slim, bright edges on bonus platforms. Retain the shuttle catch deck, gravity lift approach and connected walking routes. Gold and cyan shards mark reward paths. Small horned beetles patrol both courses.

Use the original compact sprite proportions and pixel clusters. Preserve camera-relative keyboard and stick movement.

![Solargon opening](art/playtest/ruins-eclipse.png)
![Graviton opening](art/playtest/graviton-sky.png)

![Current Solargon animation draft](public/assets/solargon-atlas-v2.png)

The course screenshot establishes camera composition, character-to-platform scale, texture density and lighting. The Solargon atlas establishes the gold/brown outline treatment and broad sprite proportions. Compare new art in the live scene, not just against an enlarged sprite.

Ground dash uses the existing low landing pose (frame 7) as a steady horizontal dash pose, without cycling the bouncy running frames. This is a draft pose reuse; future dash art should preserve ground anchors and a stable silhouette. Rising uses the movement atlas; descending uses the separate four-direction `solargon-fall-v1.png` draft with extended landing legs and raised wings. Do not reuse the rising pose for falling. State-specific atlas metadata keeps the same world scale and planted-foot anchor.

Living sprites can use the manifest's optional `secondaryMotion`: a gentle one-pixel upper-body breathing cycle while idle, and up to two pixels of crown/hair sway while walking. Solargon breathes on a roughly 2.7-second cycle; the human zombie breathes on a 2.8-second cycle and has hair motion. Keep feet/lower legs fixed, preserve nearest-neighbor sampling and frame UVs, and clear the deformation for dash, attack, hurt and defeat poses. The faint wall-occlusion sprite must share the same deformation. These are small runtime motions, not replacements for proper walk or attack frames. Future characters should enable hair motion only where their actual artwork has hair; do not automatically bend horns or wings.

Dash feedback uses six small tapered speed lines behind the character, aligned to the projected movement direction. **Derive the colors from the current playable character's palette**, using its primary color and a lighter highlight. Define these in the playable character manifest and pass that palette to the dash effect; never hardcode Solargon's colors in the shared effect. Solargon uses gold (`#f4c45a`) and cream (`#fff4cf`). Follow each other character's established palette below when their playable assets are implemented.

Keep the lines close to the silhouette, visible only during the burst and depth-tested against the world. Avoid full-screen streaks or extra text.

Combat feedback uses the playable palette too: Solargon's attacks use gold and exposed cream/white highlights; zombie attacks use ember orange. Claws, fireballs and directional hit sparks use animated PixelFX sheets. Claw opening/closure is retimed to the existing active phase and dim follow-through, within the shared forward collision footprint. Keep visible length clipped to scenery, including corner cover. Fireball heads use their collision radius; trailing flames/smoke are cosmetic. Solar Ray now uses the procedural treatment below. Textured sprites retain nearest-neighbor sampling; procedural effects use crisp pixel-sized details with restrained soft light around them. Keep effects depth-tested and animation tied to simulation ages so pause is exact. Keep body motion anchored and never hide bright cores with opaque nested shells. Effects supplement the existing attack poses. Source and baking parameters: [effects notes](art/effects/README.md).

### Solargon Solar Ray — December 7, 2026

Use the existing `public/assets/solargon-solar-v2.png`: eight generated poses in each of four directions, with per-frame planted-foot anchors. Charge uses frames 0/1/3, firing 2/4/5/4, and recovery 6/7. Claw, hurt and defeat retain the earlier combat sheet. These remain draft drawings; the VFX update does not approve or replace their anatomy.

| Phase | Current presentation and timing |
| --- | --- |
| Charge | Held input charges for 0.35 seconds. A braced inhale and slight anchored compression accompany golden motes converging on the raised mouth, growing mouth/chest glow, a pulsing aura and rising synthesized sound. |
| Fire | A responsive tap fires on release for 0.20 seconds; holding sustains the braced beam while stamina permits. Use a tight mouth origin widening into a white-hot core, yellow/gold surround and soft orange falloff. Small animated ripples/filaments, a distinct muzzle burst, a brightness spike, local warm light, brief recoil and a pixel-snapped camera kick mark release. |
| Recovery | Held-fire release stops damage immediately. A short cosmetic beam collapse leads into 0.24-second recovery. Remove charge motes, endpoint flare and solar light when interrupted or reset. |

The beam follows the simulated advancing front and wall-clipped range. Its luminous core communicates the hit region; the faint surrounding glow, muzzle flash and sparks are cosmetic. Add a compact flare and scattering sparks at the wave front, wall contact or maximum range; actual enemy hits retain their directional contact effects. Do not extend a stretched texture through cover. The held attack commits aim and plants Solargon; dash, jump and incoming damage interrupt it. Preserve the approved quick tap's movement and responsiveness.

`src/solar-ray-vfx.ts` owns the procedural shader, pooled particles, aura, flares and one local light. `src/player-combat-view.ts`, `src/camera.ts` and `src/impact-audio.ts` provide anchored motion, a short render-only kick and charge/release sound. Reuse the `solarFires` release event for future audio. No new character pixels, full-screen bloom pass, combat tuning or UI prose were added.

Review [charge](art/playtest/solar-ray-polish/charge.png), [release](art/playtest/solar-ray-polish/release.png), [beam](art/playtest/solar-ray-polish/beam.png) and [wall contact](art/playtest/solar-ray-polish/wall-impact.png) at normal 1920 × 1080 gameplay size. Procedural VFX are usable without new artwork; a hand-authored mouth corona/contact sequence and recorded audio could refine them later. Human feel/art review and physical controller testing remain pending. The older baked solar stream is preserved as source history, not the current beam renderer.

### Guard visual status

Held F/L2 currently reuses the raised-paw draft pose with a small gold guard effect. The approved future visual is a short upright crescent just ahead of Solargon, with a bright gold edge, faint pixel pattern and flashes at actual contacts. That crescent visual remains pending; keep it separate from Solar Ray's charge aura.

### Rendering constants

| Item | Current implementation |
| --- | --- |
| World | Three.js 3D geometry, Rapier collision |
| Internal resolution | 1920 × 1080; crisp sprite textures and nearest-neighbor display scaling |
| Camera | Orthographic, 18 world units vertically, 16:9; both offsets (0, 17, 24) |
| Camera behavior | Fixed orientation aligned with world X/Z movement; smoothed look-ahead capped at 2.04 world units; screen-plane pixel snapping |
| Sprite behavior | Camera-facing transparent sprite, per-frame rectangles and ground anchors; render-only pixel snapping |
| Solargon scale | Manifest size 2.4; visible size also depends on frame padding and aspect ratio |
| Collision body | Capsule radius 0.34, half-height 0.4; feet 0.74 units below body center |
| Shadow | Small contact shadow under the character; softens with jump height |
| Interface | Sharp display-resolution text; functional labels, controls, time/results and menu buttons only |

Keep simulation positions continuous. Never change collision size to fit a wing or a tail. Align the planted feet to the shared ground point; the character's head and wings can extend beyond the capsule.

### Ruins eclipse draft · December 13

Solargon’s course uses a gold eclipse over distant temple ruins, bronze inlays and warm light on slate. Keep the connected routes and recovery ramps visible. The courtyard sun dial and arch crests echo the eclipse. The panorama sits behind the course and darkens below the horizon.

The two AI-generated pixel-style drafts are [the temple panorama](public/assets/environments/ruins-eclipse.png) and [the slate paving](public/assets/environments/ruins-slate.png). Review the [opening courtyard](art/playtest/ruins-eclipse.png) at gameplay size. The earlier grass palette below is retained for historical reference.

### Original environment palette

These are source colors, before lighting and tone mapping. Match the rendered scene rather than sampling an already-lit screenshot and applying lighting twice.

| Role | Colors |
| --- | --- |
| Sky / distance fog | `#94DED0` |
| Stone and trim | `#D5C89F`, `#E6D5A2`, `#9B9F78` |
| Floor tiles | `#C5B78B`, `#D5C699`, `#EEE0B0` |
| Grass / foliage | `#6FA65B`, `#8DBA64`, `#548759` |
| Navigation flags | `#4DA9AA` |
| Sun gate / gold | `#F8CB63` |
| UI background / text | `#123F43`, `#FFF6D4` |

Use repeating masonry and tile structure, continuous grass, trees, simple flowers and occasional vines. All terraces sit within visible terrain. Connect the main route with wide, walkable ramps; stepping off lands on safe grass. Avoid floating scenery, voids, random surface noise, raw untextured blocks as final terrain, glossy photoreal materials, heavy bloom, excessive particles, or inconsistent pixel density. Keep walking and landing surfaces clearly visible.

## Character identities

The descriptions below are observed from the supplied sheets. Effect suggestions translate the requested ability into this game's style; they do not add new character powers.

| Character | Preserve from the source | Palette and silhouette separation | Later ability treatment |
| --- | --- | --- | --- |
| **Solargon** | Golden layered scales, crown-like horns, red eyes, cream belly, six legs, four wings and sun/star-tipped tail | Warm gold, ochre shadows and brown outline; broad winged silhouette | Solar Ray: gathered gold charge, white-hot core, gold/orange falloff, muzzle burst and compact contact sparks; see current treatment above |
| **Voidra** | Near-black body, purple swept horns, violet eyes, galaxy-pattern wing membranes and belly, pale lavender claws | Deep indigo/violet with sparse star clusters; expressive horns and wing shape | Teleport: brief violet departure/arrival marks, keeping the landing point readable |
| **Graviton** | Dark purple body, one central glossy near-black teardrop eye with small white glints, angular head/back spikes, central dark chest orb, luminous blue-violet orbital ring around head/shoulders | More geometric and ring-dominated than Voidra; electric violet highlights against dark purple; no large white eye crescent | Black hole: inward pull, orbiting energy and a collapse, adapted to his blue-violet palette |
| **Toxicraven** | Black feather/scale body, distinct hooked raven beak, lime eyes, green feather/spine accents, lime claws, biohazard chest mark | Sharp beak and feather silhouette; charcoal and acid green; do not turn it into a generic green dragon | Corrosive projectile: compact lime glob with a short, sparse trail |
| **Blizzardon** | Rounded pale-blue body, white belly/claws, blue eyes, icy pale dorsal/head spikes and thick spiked tail | Cool blue/white, solid grounded silhouette; retain contrast against turquoise fog | Freeze: a small pale-blue burst and visible frost on the target |

Blizzardon is the provisional fifth character from the brief. Use the **Blizzardon** panel in the original roster, not FrostbiteZilla, Frosthulu, or another ice-themed character. Use **Voidra** from that same roster, not Lunar Dreadnaught. Graviton and Voidra must remain visibly different even though their themes overlap.

### Graviton asset status and next art step

Shane confirmed December 7 that the bottom-center Graviton panel in `art/references/graviton-toxicraven-reference.png` is the only available identity reference. Work from that panel; Solargon's gameplay atlas supplies pixel-art style, scale and camera treatment only. Preserve Graviton's dark purple body, angular spikes, black chest singularity and luminous blue-violet ring wrapping around his head/shoulders. Do not transfer Solargon's gold palette, six legs, wings or sun tail, and do not substitute the other purple character on the poster.

The current transparent neutral preview is saved below. It is a single full-body three-quarter pose facing right, generated from that panel and the Solargon style reference. Version 2 corrects the single eye toward the source's glossy near-black teardrop with small glints; version 1 is preserved. Shane subsequently requested walking sparkles and chose to make Graviton playable. The game now offers Solargon and Graviton on the title screen; Graviton uses his own movement and combat draft sheets rather than this neutral preview.

These generated images are **AI-generated pixel-style drafts**, not hand-pixeled artwork or verified native 96 × 96 sprite grids. They have pixel-like clusters, additional colors and some soft edges. Nearest-neighbor rendering preserves their pixels but does not make the source hand-authored pixel art. Keep the strict shared grid/palette requirements below as the target for future finished art. Human identity, gait, anchor and transition review remains pending.

![Graviton neutral pixel-art preview v2](art/concepts/graviton/neutral-preview-v2.png)

| Asset | Status as of December 7, 2026 |
| --- | --- |
| Original concept | Present: bottom-center panel in `art/references/graviton-toxicraven-reference.png`; only confirmed identity source |
| Neutral pixel-art preview | Present: `art/concepts/graviton/neutral-preview-v2.png`; eye revision for review; v1 preserved |
| Provenance and transparency audit | Present: `art/concepts/graviton/GENERATION.md` and per-version `.audit.json` files |
| Directional movement sheet | Present: `public/assets/graviton-movement-v2.png`; four directions, nine poses per row; distinct jump/fall; dash reuses land |
| Combat sheet | Present: `public/assets/graviton-combat-v1.png`; guard, claw windup/strike/recovery, hurt and defeat in four directions |
| Runtime frame/anchor metadata and manifest | Present: `art/graviton-movement-v2.audit.json`, `art/graviton-combat-v1.audit.json`, `src/graviton.ts`; preview audits remain separate |
| Walking sparkles | Present: `src/walk-sparkles.ts`; small violet/cyan/white glints emitted during actual grounded walking, with drift/twinkle/fade and pause/reset behavior |
| Walking gait | Corrected after Shane's dragging-foot feedback: frame 0 plus `src/walk-motion.ts` independently articulates both lower legs in opposite lift/support phases; source walk frames 2–5 are retained but no longer played |
| Playable scope | Title selection, walking/jumping/dash, basic melee, block, damage/recovery and a separate cosmic course; keyboard and synthetic DualSense checks |
| Level environment | First playable draft: purple basalt, cyan/violet crystals and energy, singularity sky, three relays, gravity lift and orbiting hazards; human review pending |
| Black-hole VFX and gameplay | Not implemented; a reference link is saved below |

Inspect the current right/left/front/back movement and combat drafts against the original at normal 1920 × 1080 gameplay size. The read-only `scripts/audit-graviton-sprites.py` measures Graviton's own crop rectangles, row baselines and per-sheet world scale; do not reuse Solargon's audit cuts. Keep the eye and chest hidden in back views, the orbit ring readable, and feet stable across poses. The current integrated sheets have no detected cell-boundary contacts at the runtime alpha threshold. Human visual approval and physical DualSense playtesting are still separate. Provenance and exact prompts: [generation notes](art/concepts/graviton/GENERATION.md) and [atlas prompts](art/concepts/graviton/ATLAS_PROMPTS.md).

Shane requested small animated sparkles during walking on December 7. The implemented effect uses sparse violet/cyan/white pixel glints that drift around or trail the moving character, without obscuring his eye or chest. Keep it separate from the sprite pixels, stop new emissions at idle/attacks/dash, and allow the last glints to fade. Sparkles follow actual walking state and share the simulation clock so pause/restart behavior stays predictable. Graviton's claw contacts, dash lines and guard also use his violet/cyan palette. Solargon's fireball and Solar Ray remain specific to Solargon; do not give those gold attacks to Graviton as a stand-in for his future black hole.

The original drawn walk loop left one foot looking planted throughout. The current 0.48-second render-only gait gives each foot its own lifted swing and zero-lift support phase, with opposite phases and side-view fore/aft travel. Calibrated lower-leg weights preserve the head, eye, orbit ring, chest, source pixels and UVs. Clear this deformation for idle, jump/fall, dash and combat; share it with the occlusion sprite and freeze it on pause. Both feet must visibly lift during a full loop in every direction; merely cycling distinct frame numbers is insufficient validation. Two unsuccessful generated redraws were rejected rather than integrated. [Walking correction and exact prompts](art/concepts/graviton/WALK_FIX_NOTES.md). This remains a draft cutout-style gait for human feel review.

Shane selected Graviton as the second kaiju on November 23, 2026. His signature ability is a black hole. [Sprite Fusion's Black Hole VFX](https://www.spritefusion.com/pixel-art-vfx/black-hole) is a saved future reference for inward pull, an orbiting disk and collapse in Graviton's blue-violet palette. The link is research, not a shipped Graviton asset.

### Graviton's level environment

The dedicated character-select screen uses the current movement atlas sprites, with audited frame crops and runtime transparency bounds to fit both portraits consistently. Keep nearest-neighbor display, gold/cream selection accents for Solargon and violet/cyan for Graviton. The screen is independent of either playable environment: never preview Graviton standing in Solargon's Ruins. Cards show only character names, their owned level and functional controls. No new portrait artwork or bitmap edits were needed for this screen.

Shane supplied [this scene reference](art/references/graviton-level-reference.png) on December 7 and explicitly rejected Ruins' bland Flash-game feel. Use its fractured graphite/amethyst rock, luminous cyan arcs, magenta crystal accents and huge turbulent singularity as the environment direction. The poster title and decorative wording do not belong in the game. It does not replace Graviton's original identity reference.

The first local course uses generated basalt floor/cliff materials and a new background-only sky plate, faceted procedural crystals and cliff aprons, floating distant monuments, animated relay rings, a vertical energy lift, orbiting spiked hazards and a portal. Keep solid ground and broad connected routes: the reference's isolated jumping islands are not the approved movement layout. Floating fragments belong in distant scenery. The lower camera pitch applies only to this course and preserves the existing route/input yaw alignment and 1920 × 1080 render.

These environment images are AI-generated stylized drafts, not hand-pixeled art. Avoid claiming final pixel-grid cleanup or finished rock geometry. Preserve the character sprites, nearest-neighbor sampling and readable contrast against dark rock. [Runtime asset paths, generation provenance and exact prompts](art/environments/graviton/GENERATION.md). Graviton's black-hole attack remains separate pending gameplay work.

### Source sheets

Solargon: main design and front/side/back details.

![Solargon source concept](art/references/solargon-concept.png)

Voidra: bottom-left panel. Blizzardon: top-left panel. Other characters on this sheet are outside the current roster.

![Voidra and Blizzardon original source sheet](art/references/original-kaiju-roster.png)

Graviton: bottom-center panel. Toxicraven: top-right panel. Other panels are not substitutes for these characters.

![Graviton and Toxicraven original source sheet](art/references/graviton-toxicraven-reference.png)

## Sprite production requirements

### Human zombie combat draft

The user authorized bipedal human zombies for the combat milestone on October 27. This supersedes the earlier dragon-only restriction and the instruction to wait for Patrick's decision. Patrick can change the final enemy design later. Preserve the older undead-kaiju studies; they are no longer the active enemy artwork.

Current zombie: two arms, two legs, olive skin, messy dark hair, amber eyes, torn plum shirt, charcoal trousers and brown boots. Match Solargon's chunky outlines and compact pixel-art treatment; avoid realistic horror or gore. Zombies swipe up close and throw fireballs from a hand. The neutral preview is `art/concepts/human-zombies/walker-preview-v1.png`; active atlas is `public/assets/human-zombie-atlas-v1.png`. Visible standing height is 2.1 world units; compare beside Solargon rather than shrinking enemies by default. Behavior, physics and artwork remain separate.

Solargon's separate `public/assets/solargon-combat-v1.png` provides four-direction swipe preparation/strike, hit recoil and defeat poses. Charge/release, sustained breath and recovery use `public/assets/solargon-solar-v2.png`; descent uses `public/assets/solargon-fall-v1.png`, separate from jump art. Keep the existing movement atlas. These are generated draft poses; anatomy consistency and transitions still need team review. Full prompts and provenance: `art/GENERATION.md` and `art/concepts/human-zombies/GENERATION.md`.

### Shared asset requirements

- Use transparent PNG initially; WebP with alpha is supported by the runtime. No background, baked ground shadow, text, border, checkerboard, or promotional graphics.
- Draw crisp pixel clusters with a limited character-specific palette and a dark colored outline. Keep tiny scales and galaxy speckles readable at the character's actual screen size in the 1920 × 1080 render. No soft image upscaling or photographic fabric texture.
- Use consistent anatomy in every view and pose. Do not mirror asymmetric design details without checking the original reference. Keep the complete silhouette inside its frame.
- For new finished movement sheets, use **96 × 96 cells, 9 columns × 4 rows**: 864 × 384 pixels. Keep at least 12 pixels of transparent padding on every edge; planted feet share baseline y = 83. A working generated candidate may be larger, but must be inspected and supplied with correct frame rectangles before use.
- Direction rows are **right, left, front, back**. All directions use the same scale and a slightly elevated viewing angle consistent with the scene.
- Columns are **idle 1, idle 2, run 1, run 2, run 3, run 4, jump, fall, land**. Run frames need an actual limb cycle. Jump and fall require distinct poses. A single land pose is sufficient for this milestone.
- Keep foot anchors consistent across animations; don't align frames by the tallest horn or widest wing. Match visible character size against Solargon in the courtyard, accounting for transparent padding.
- Combat now uses separate attack, special, damage and defeat clips for Solargon. Preserve real pose changes as well as VFX; do not substitute an effect for a missing sprite pose. Other characters remain outside this milestone.

The current Solargon draft uses an irregular 8 × 4 movement sheet plus a separate four-direction falling atlas selected through `stateAtlases`. For a new 9-column sheet, set `columns: 9`, set falling to frame 7 and landing to frame 8, and supply its own rectangles/anchors. Movement code does not need to change.

The current `scripts/audit-sprites.ps1` has row boundaries specifically for Solargon v2. Do not run it unchanged on a new character and assume the output is valid. Author or derive that character's frame metadata from its actual sheet, then inspect it visually.

## Generation workflow and reusable prompt

Use the built-in image generation tool for raster character creation and edits. Attach the appropriate original sheet as the identity reference and Solargon's gameplay atlas as the style reference. Name the relevant panel explicitly. Ask for actual alpha transparency. Preserve source images and discarded drafts separately from active game assets.

Generate a single neutral character preview first. Compare it against the correct source panel and Solargon in the scene; obtain the team's visual feedback before treating it as final. Then create the directional animation frames. If a full atlas produces clipped silhouettes or inconsistent anatomy, generate smaller directional strips or individual poses rather than accepting a broken grid.

### Neutral character prompt template

> Create a transparent pixel-art gameplay sprite of [CHARACTER]. Use [SPECIFIC SOURCE PANEL] only for character identity and Solargon's gameplay sprite for the shared game style. Preserve [OBSERVED FEATURES FROM THE TABLE]. Use [CHARACTER PALETTE], compact rounded proportions, crisp readable pixel clusters and a dark colored outline. Show the complete body in a slightly elevated three-quarter view suitable for the existing orthographic 3D ruins. Match Solargon's visible screen size and detail density. Leave generous transparent margins. No typography, background, poster framing, fabric texture, external shadow, bloom or unrelated characters. Do not change the character's anatomy to resemble Solargon.

### Animation prompt extension

> Keep the approved neutral design, scale, anatomy, palette and outline unchanged. Produce [DIRECTION / POSES] with clear limb movement and consistent feet anchors. Use exact equal-sized cells, full silhouettes and wide transparent gutters. Inspect every frame for wing/tail clipping, drifting proportions, stray pixels and false transparency. The target movement set is two idle frames, four running frames, jump, fall and land in right, left, front and back views.

An image-generation request is not evidence that the requested grid, anatomy or transparency was produced correctly. Verify the actual result. Keep the final prompt and input references alongside the asset, as done in `art/GENERATION.md`.

## Integration and review checklist

- Compare neutral previews side by side with the correct concept panel and Solargon; confirm eyes, major colors, horns, limbs, wing count and tail shape.
- Inspect alpha and every frame boundary at full size; reject clipped silhouettes, background residue, stray neighboring limbs and changing anatomy.
- Inspect the animation at its actual small rendered size. Verify a readable run cycle, unique jump/fall poses, and a stable feet baseline when changing direction.
- Place the character on the existing course without changing camera, lighting, level scale or movement tuning to hide asset problems.
- Check idle, all four running directions, a short jump, a held jump, landing, pillar occlusion, depth readability and the contact shadow.
- Ensure the new palette is legible against both stone and turquoise fog, and effects do not obscure the character or landing surface.
- Document any remaining missing frames plainly. Update this reference when the team approves a style change.

Player-facing text is limited to functional labels, controls, time/results and menu buttons. No prose hints, descriptions, taglines, decorative area names, slogans, inspirational lines, marketing text or development notes in the interface.
