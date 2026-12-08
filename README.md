# Untitled kaiju platformer

A browser platformer featuring Patrick's kaiju characters, with 3D environments and pixel-art sprites. Solargon and Graviton are playable. The game has no final name yet.

**[Play the public build](https://sstewart207.github.io/kaiju-platformer-prototype/)** in Chrome or Edge. No account or installation needed.

![Public build](art/playtest/solargon-solar-beam.png)

## Current state

**Public build:** select Solargon for Ruins or Graviton for his own cosmic course. Each character can enter only their own level. Both use keyboard/DualSense controls and 1080p graphics, with jumping, dashing, checkpoints and optional shortcuts. Ruins' tested walking route takes about 2:32; Graviton's course uses three relays to open its portal.

Solargon can use a longer claw slash with knockback, chain three fireballs, or hold a braced mouth ray. The local November 2 combat pass adds animated PixelFX claw rakes, flame trails, charge motes and directional hit sparks. Solar breath charges for 0.35 seconds, commits its aim and plants Solargon while a thicker ray surges outward. Release cuts damage immediately, followed by a brief collapse and 0.24-second recovery. Dash/jump cancel it; damage interrupts it. Zombies use separate orange effects and strike poses timed to contact; their melee damage follows the visible wall-clipped footprint. Attacks use stamina; the ray stops when it runs out. Movement, jumping and dash remain free outside the breath's brace/recovery. Defeat 12 human zombies across four groups to unlock the exit, then reach it. Kills survive checkpoint recovery; restarting resets the course. Health, stamina, kill count and solar recharge appear in the HUD. Combat and falling sprites are replaceable drafts for team review.

Course tests run around 144 FPS on the development laptop. Shane reports DualSense working in his October 26 playtest. Chromebook performance and USB/Bluetooth-specific checks remain pending.

## Run locally

Use Node.js 22.12+ or 24 LTS. From this folder:

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite, normally http://127.0.0.1:5173/. The first installation needs internet access. All game artwork and fonts are served locally afterward.

```powershell
npm run build        # Strict TypeScript check and production build
npm run preview      # Serve the production build
npm test             # Physics/controller regression tests
npm run test:browser # Edge browser tests on Windows
```

The browser tests use an installed Microsoft Edge. For other operating systems, change the Playwright channel in its config to an installed browser.

## Publishing

GitHub Pages hosts the `dist` build. `.github/workflows/pages.yml` checks and deploys pushes to `main` using standard GitHub-hosted runners. The build uses the repository subpath, and the sprite URL follows Vite's base URL. Local development and preview keep the normal `/` path.

To run the optional anonymous hosted-build smoke test in PowerShell:

```powershell
$env:PLAYTEST_URL='https://sstewart207.github.io/kaiju-platformer-prototype/'
npm run test:browser -- --grep 'published game'
```

## Controls

The character-select screen shows each character's actual sprite and exclusive level. Choose a portrait with the mouse, arrow keys or DualSense stick/D-pad, then Start / Enter / Cross. The Characters button in pause/results returns to selection. Ruins belongs to Solargon; Graviton cannot enter it, including through a mismatched level URL or restart.

Graviton has his own movement/combat draft artwork, a single glossy black eye, and small violet/cyan sparkles while walking. Movement, jump, dash, melee and block use the same controls. Fireball and Solar Ray are Solargon-only; Graviton's black-hole ability is still pending. His art is AI-generated pixel-style artwork, not a hand-pixeled native 96 × 96 atlas. See [the art bible](ART_DIRECTION.md) and [generation notes](art/concepts/graviton/GENERATION.md).

Graviton starts his separate cosmic course: activate three relays to open the portal, with a gravity-lift shortcut, an upper orbital deck, orbiting hazards, six optional zombie encounters and two checkpoints. Connected ground and broad ramps provide a walking route; jumping and the lift are optional. New violet/cyan scenery uses generated rock materials and a singularity backdrop inspired by Shane's level reference. The layout and environment art remain a first playable pass for human review. [Level design](LEVEL_DESIGN.md#gravitons-course--december-7-2026) · [Environment assets and exact prompts](art/environments/graviton/GENERATION.md).

The local November 23 build adds hold-to-block on F / L2. Face incoming attacks to protect the front, spending stamina on guarding and each blocked hit. Guard slows walking and drops for attacks, jumping or dashing. Empty stamina breaks it; release block before raising it again. This pass uses the existing raised-paw sprite and a small gold guard effect. Human tuning and physical L2 testing remain pending.

| Action | Keyboard | DualSense |
| --- | --- | --- |
| Move | WASD / arrows | Left stick / D-pad |
| Jump | Space; hold for height | Cross; hold for height |
| Dash | Shift | Square / R1 |
| Attack | J | Circle |
| Fireball; tap to chain | L | L1 |
| Solar burst / braced breath | Tap / hold K | Tap / hold R2 |
| Block | Hold F | Hold L2 |
| Pause | Escape | Options |
| Restart | R | Triangle |

## Next

Review swipe impact, fireball chaining, stamina balance, Graviton's course and draft artwork. More characters, co-op and human 1v1 matchmaking are planned.

[Test plan](TEST_PLAN.md) · [Backlog](TODO.md) · [Developer setup](DEVELOPMENT.md)
