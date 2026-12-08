# Graviton environment draft — December 7, 2026

Shane requested a distinct Graviton level after rejecting Ruins' bland Flash-game feel. The attached scene is saved unchanged as [the environment reference](../../references/graviton-level-reference.png). It supplies the violet singularity sky, cyan energy, dark fractured rock and crystals; it is not a character identity reference or a collision layout.

## Integrated assets

Generated with the built-in image_gen tool, opaque backgrounds. The selected PNGs were copied intact into the project, without bitmap post-processing.

| Asset | Runtime path | Original generated filename |
| --- | --- | --- |
| Floor albedo | [graviton-basalt-floor-v1.png](../../../public/assets/environments/graviton-basalt-floor-v1.png) | exec-1d901cd7-7fbe-406f-9f44-2253b49c554b.png |
| Cliff albedo | [graviton-basalt-cliff-v1.png](../../../public/assets/environments/graviton-basalt-cliff-v1.png) | exec-dbbb256d-8313-4169-b3b2-eaa0062a0426.png |
| Background plate | [graviton-cosmic-sky-v1.png](../../../public/assets/environments/graviton-cosmic-sky-v1.png) | exec-720a43c8-039b-4351-b396-8c5b2f962e10.png |

These are AI-generated stylized environment drafts, not hand-pixeled textures. Floor uses mirrored repetition; cliff uses regular repetition to avoid bilateral patterns. A repeatable texture was requested, but perfect seamlessness and final art approval are not claimed. Source character sprites are unchanged.

The renderer adds animated star twinkle, a faint drifting sky overlay, faceted rock aprons, crystal clusters, relay rings, a rising energy cylinder at the lift, orbiting hazard rings and local violet hazard lights. All animation uses simulation time and freezes on pause. Solid ground and wide ramps remain underneath the routes.

## Exact final prompts

### floor

Reference image: `art/references/graviton-level-reference.png` (visual direction only).

Create a seamless SQUARE repeating game-material ALBEDO TEXTURE for the walkable basalt stone in this Graviton level reference. Use the attached image for charcoal/purple fractured-rock identity and cyan/violet accent palette only. Output material surface ONLY, no scene or level layout. Orthographic TOP-DOWN flat texture of rough dark graphite-violet basalt plates, varied irregular polygonal cracks, subtly chipped facets, small restrained violet mineral flecks, occasional thin muted blue-violet energy veins. Natural irregular fractured stone, NOT bricks, NOT a regular grid of tiles, NOT shiny metal. Detailed enough to keep large 3D platform tops from looking like flat Flash-game blocks, but restrained contrast so a small purple character remains readable over it. Pixel-cluster/stylized game-art texture consistent with the source and crisp sprite game; avoid photo noise or plastic smoothness. Mid-dark gray-violet rock base with readable small stone variation, not near-black holes. Even neutral material lighting, no directional cast shadows or baked perspective. Seamless/repeatable on all four edges. Fill the full square with the same material; no transparent margin, isolated rock, floor border, checkerboard, icons, text, characters, crystals sticking up, labels, watermark or poster.

### cliff

Reference image: `art/references/graviton-level-reference.png` (visual direction only).

Create a seamless SQUARE repeating 3D game-material ALBEDO TEXTURE for the VERTICAL CLIFF SIDES in this Graviton level reference. Attached image is identity/palette inspiration ONLY. Output a full square material texture, no scene. Dark graphite/amethyst basalt rock face, angular broken stone strata, believable chipped faceted mineral surfaces, irregular vertical fractures, deep purple shadows with slate-lavender edge highlights, a few subtle cyan-violet thin crystalline veins. Rich sculpted-looking rock detail that will read on a tall extruded 3D cliff wall, without looking like flat untextured boxes. Stylized crisp game art with coherent pixel-like clusters, restrained texture density and palette; no photographic gravel/noise, no regular bricks or rectangular tiles. Natural matte stone with even neutral diffuse lighting, no dramatic cast shadows, no perspective distortion. Seamless edges for repetition in both axes. The entire square is opaque rock material with no border, text, symbols, icons, characters, poster framing, checkerboard or transparent margin.

### sky

Reference image: `art/references/graviton-level-reference.png` (visual direction only).

Using the attached Graviton level artwork as VISUAL DIRECTION, create a wide 16:9 BACKGROUND-ONLY cosmic panorama for a side-view pixel-sprite action game. This must be a new clean background plate, not a copy of the poster or playable level. Deep violet/navy starfield, layered purple nebula clouds, a HUGE distant black singularity with a turbulent violet/magenta accretion corona in the upper-right quadrant, hot white-violet highlights and thin cyan charged streaks tracing a broad spiral through the upper sky. A few distant fractured obsidian monument silhouettes and drifting geometric rock fragments near the sides create parallax depth; sparse wisps of magenta fog in the lower third. Preserve broad darker quieter space across the lower middle for foreground geometry and character readability. Rich atmospheric depth, luminous hand-painted/stylized game environment matching the reference's cosmic mood, not a simplistic flat neon ring. Fine stars, radial filaments and irregular plasma structures. Do NOT draw any playable platforms, foreground ground, character, monsters, collectibles, crystals in the foreground, doors, HUD, letters, words, titles, logos, watermarks, poster borders or typography. Only distant background sky and far-away scenery. Opaque full-bleed background, no transparency.

## Remaining art work

Replace broad collision slabs with purpose-built fractured rock meshes while retaining the tested top surfaces and broad connections. Hand-author pixel-aligned stone/crystal materials and portal/relay effects if the team chooses a strict pixel-art environment. Review sky brightness and purple character contrast at normal gameplay size. Graviton's usable black-hole ability is a separate pending task; the distant singularity is scenery.

