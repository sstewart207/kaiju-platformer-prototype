# Combat follow-up

## November 23 — directional guard

Hold F / L2 to block while grounded. Initial tuning uses a 120-degree frontal cone, 35% walking speed, 8 stamina/second upkeep, and 25 stamina per blocked hit. A successful block prevents health damage and consumes incoming projectiles. Rear and side attacks outside the cone still deal damage. Several attackers share the same stamina pool; an unaffordable hit deals normal damage and breaks guard for 0.45 seconds. Release block before rearming it. Attacks, jumping and dashing lower the guard. Pause, focus loss, controller disconnect and restart clear it through the existing input lifecycle.

The prototype uses the existing raised-paw pose and a depth-tested gold frontal guard arc that flashes at contact. Proper authored guard animation and human balance review remain pending. Implementation is in `player-guard.ts`; enemy melee and projectile contacts both consult the same shared-vitals guard callback. Controls use keyboard F and standard Gamepad button 6, L2 / LT.

November 2 local follow-up: PixelFX sheets replace primitive effect geometry for both sides. Claw animation is retimed to the existing strike window; fireballs churn with directional flame/smoke tails, charges gather motes, the ray streams, and contact sparks disperse for 0.5 seconds. Zombie strike art now selects its actual contact pose at the active phase. Zombie melee uses a shared 0.6 half-width and conservatively wall-clipped 1.6 reach; lateral or covered bodies outside that footprint are not hit. Charge/release body accents reuse existing character poses. Core player attack timings, costs, inputs and fixed-step physics remain unchanged. See `art/effects/README.md` for source, license and regeneration.

Status: second combat pass, October 28, 2026. Readability and collision changes reviewed by Sarah (game mechanics subagent). Human feel/balance review remains pending.

## Current tuning

- Solar breath (November 2 user-selected redesign): 0.35-second charge, planted movement and aim committed at press. A finite 64 units/second front extends to a wall-clipped maximum of 10 units. Width swells over 0.08 seconds; the same envelope scales the collision cross-section (maximum half-width 0.28, half-height 0.30) and rendered ray. Side-view muzzle is 0.85 units forward; front/back use 0.5. Ray origin is body centre +0.55 high, preserving low-wall clearance. Holding sustains firing until release or stamina exhaustion. Tapping retains a 0.20-second burst after charge. Release stops damage immediately; a cosmetic collapse lasts at most 0.07 seconds and recovery lasts 0.24 seconds, with movement at 30% during recovery. Dash/jump cancel immediately, taking damage interrupts, and pause/disconnect invalidate the held breath on resume (including windup). A fresh press is required to recast, with 1.25 seconds of recharge after recovery. Attack costs and continuous drain remain unchanged. Charge/release poses now brace/recoil/settle; audio follows charge, actual firing and cutoff. Human feel/audio approval remains pending.

- Swipe: one damage, reach 2.8 (previously 2.1), a 0.1-second windup, 0.20-second active phase (previously 0.12), 0.48-second total action and 50 ms local hit-stop on contact. Step speed is reduced to 3 units/second to keep about 0.6 units of forward travel. An explicit volume intersects enemy capsules; its shared width/height and wall-clipped length drive the filled three-claw slash. Corner clipping is deliberately conservative. Bright cores disappear when damage ends; a dim gold follow-through lasts up to 0.12 seconds. Existing draft poses are held through contact, then ease into recovery.
- Fireball: L/L1, one damage, 16 units/second, radius 0.23, lifetime 1.5 seconds. Swept collision includes the muzzle gap and stops at the first wall/body. Fresh taps can buffer one next shot, up to three per chain; holding does not repeat. The next chain becomes available 0.65 seconds after the last shot starts.
- Stamina: 100 capacity, swipe 12, fireball 18, solar start 10, held ray 25/second. Regenerate 25/second after 0.6 seconds without spending. Exhaustion stops the ray and requires release plus a new press. Movement/jump/dash are free. Restart and checkpoint recovery restore stamina; pause freezes it. Death/restart clear active attacks/projectiles; pause clears pending attack inputs while preserving in-flight projectiles.

Effects use a common gold/cream palette with darker outlines, exposed bright cores, a tapered non-damaging fireball trail and directional contact fragments. Ray/fireball collision dimensions are unchanged. Outline hulls use back faces so they do not hide the inner colors. Muzzle glow hides/clamps at nearby cover. Audio combines filtered air, a short impact crack and a low thump through a shared volume limiter. No downloaded audio or new character artwork is included.

Automated checks cover collisions, input/reset/exhaustion, chaining and identical projectile damage/stamina at 30/60/144 Hz rendering. Physical controller and subjective audio/impact review remain pending.

## Findings before this pass

The swipe deals one damage against two-health zombies, while solar deals two. More importantly, a hit changes HP and selects a hurt pose without directional knockback. Swipe animation uses two poses. There is no stamina system; a held ray can continue indefinitely. These are code findings. Their contribution to the weak combat feel is our diagnosis to validate in play.

## Original implementation targets

1. **Make one swipe feel solid.** Add planted anticipation, a clear contact pose and recovery. Add a small forward step through the existing Rapier controller, never a teleport. Match the contact frame and attack volume. On impact, apply wall-safe directional knockback/stagger, a short sound, contact flash and approximately 40–60 ms of local hit-stop. These timings are starting values. Preserve fixed-step physics; do not pause unrelated world systems or discard buffered input. Distinguish missed swings from landed hits. Retune damage after the hit feels convincing.
2. **Add a separate fireball.** A traveling, finite-speed projectile with swept sphere collision, lifetime and one hit per enemy/projectile. Give it a separate binding from swipe and ray. Start with a three-shot chain: fresh taps during a short input buffer schedule the next shot in the allowed recovery window. Holding does not repeat shots. Reset the chain after its timing window; no unlimited queued inputs. Keep mouth origin, visible projectile and collision radius aligned.
3. **Add stamina.** Discrete costs for swipe/fireball, per-second drain for the ray, delayed regeneration after spending. Initial tuning proposal: 100 capacity, swipe 12, fireball 18, ray 25/second, regeneration 25/second after 0.6 seconds without spending. Charge per action once, not per animation frame. At zero, stop the ray; require release and a fresh press before restarting. Block unaffordable attacks before windup. Walking and jumping remain free. Evaluate a small dash cost separately while preserving the approved rapid-dash rhythm. Display only a functional stamina bar/label.

## Checks

- Swipe reliably connects in all four directions and near steps; neither attacker nor victim passes through walls.
- Hit feedback appears once per valid contact; missed swings do not trigger it.
- Fireballs hit thin walls, do not tunnel, and chain correctly at 30/60/144 Hz rendering.
- Holding any attack cannot bypass stamina, queue endless attacks or restart an exhausted beam automatically.
- Pause, blur, disconnect, death and restart safely clear chains/held attacks; document stamina recovery/reset rules.
- Compare a short fight before/after for impact, responsiveness and clarity. Keep the existing 1080p/60 FPS target.

## Research

[Mihir Sheth, Santa Monica Studio: Evolving God of War's Combat for a New Perspective, GDC 2019](https://media.gdcvault.com/gdc2019/presentations/Sheth_Mihir_EvolvingCombat.pdf), especially slides 20–21: responsive combinations, expressive enemy reactions and attacks that physically carry the attacker forward. Our proposed swipe step, reactions and chaining adapt those principles to this game's fixed camera and Rapier controller. The specific stamina values and hit-stop duration above are proposed tuning, not values established by that source.
