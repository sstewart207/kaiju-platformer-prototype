import type { PlatformSpec, Vec3 } from "./types";
import type { PathRamp, RuinWall } from "./course";
import type { EnemyDefinition } from "./combat";

export const GRAVITON_SPAWN: Vec3 = { x: -3, y: 0.82, z: 3 };
export const GRAVITON_FINISH = { x: 113, y: 1.6, z: 2 };
export const GRAVITON_GROUND = { x: 56, z: 1, top: -0.1, width: 156, depth: 34 };
export const GRAVITON_PLATFORMS: PlatformSpec[] = [
  { id: "moon-1", x: 2, z: -2, top: 1.1, width: 3.5, depth: 3.5, thickness: .62, section: 0 },
  { id: "moon-2", x: 7, z: -4, top: 2.25, width: 3.5, depth: 3.5, thickness: .62, section: 0 },
  { id: "moon-3", x: 12, z: -5, top: 3.4, width: 3.5, depth: 3.5, thickness: .62, section: 0 },
  { id: "lift-approach", x: 30, z: -4, top: 0.25, width: 10, depth: 5, section: 1 },
  { id: "lift-catch", x: 33, z: 1, top: -0.1, width: 16, depth: 6, section: 1 },
  { id: "void-entry", x: 0, z: 2, top: 0, width: 18, depth: 12, section: 0 },
  { id: "crystal-approach", x: 17, z: 0, top: 0.25, width: 18, depth: 14, section: 0 },
  { id: "lower-crossing", x: 40, z: 7, top: 0.25, width: 30, depth: 7, section: 1 },
  { id: "gravity-lift", x: 38, z: -5, top: 0.25, width: 6, depth: 6, section: 1,
    moving: { axis: "y", distance: 2.25, period: 5 } },
  { id: "orbit-deck", x: 48, z: -5, top: 2.5, width: 14, depth: 12, section: 1 },
  { id: "middle-crossing", x: 65, z: 3, top: 0.45, width: 18, depth: 12, section: 2 },
  { id: "prism-court", x: 83, z: 3, top: 1.2, width: 22, depth: 18, section: 2 },
  { id: "portal-causeway", x: 100, z: 2, top: 1.6, width: 14, depth: 10, section: 3 },
  { id: "portal-landing", x: 113, z: 2, top: 1.6, width: 14, depth: 12, section: 3 },
];
export const GRAVITON_RAMPS: PathRamp[] = [
  { start: { x: 7, y: 0.018, z: 2 }, end: { x: 11, y: 0.268, z: 2 }, width: 8 },
  { start: { x: 24, y: 0.268, z: 2 }, end: { x: 30, y: 0.268, z: 7 }, width: 8 },
  // Broad walking approach to the upper deck, independent of lift timing.
  { start: { x: 56, y: 0.268, z: 8 }, end: { x: 56, y: 2.518, z: -5 }, width: 7 },
  { start: { x: 53, y: 0.268, z: 8 }, end: { x: 60, y: 0.468, z: 8 }, width: 7 },
  { start: { x: 68, y: 0.468, z: 3 }, end: { x: 76, y: 1.218, z: 3 }, width: 8 },
  { start: { x: 92, y: 1.218, z: 3 }, end: { x: 97, y: 1.618, z: 3 }, width: 8 },
  // Shallow ground recovery ramps at both ends; no mandatory fall/reset loop.
  { start: { x: -12, y: -0.082, z: 3 }, end: { x: -6, y: 0.018, z: 3 }, width: 8 },
  { start: { x: 104, y: -0.082, z: 13 }, end: { x: 111, y: 1.618, z: 7 }, width: 8 },
];
export const GRAVITON_WALLS: RuinWall[] = [
  { x: 80, y: 1.65, z: 0, width: 1.2, height: 0.9, depth: 4, kind: "hurdle" },
  { x: 89, y: 1.65, z: 4, width: 1.2, height: 0.9, depth: 4, kind: "hurdle" },
  { x: 16, y: 1.15, z: -5.8, width: 1.5, height: 1.8, depth: 1.2, kind: "planter" },
  { x: 46, y: 3.4, z: -10, width: 1.4, height: 1.8, depth: 1.4, kind: "planter" },
  { x: 84, y: 2.35, z: -4.7, width: 1.4, height: 2.3, depth: 1.4, kind: "planter" },
];
export const GRAVITON_RELAYS = [
  { x: 20, y: 0.25, z: -2 },
  { x: 49, y: 2.5, z: -5 },
  { x: 85, y: 1.2, z: 8 },
] as const;
export const GRAVITON_CHECKPOINTS = [
  { x: 23, y: 0.25, z: 1, requiredGates: 0, radius: 2.5 },
  { x: 65, y: 0.45, z: 6, requiredGates: 0, radius: 3 },
] as const;
export const GRAVITON_ENCOUNTERS: readonly EnemyDefinition[] = [
  { spawn: { x: 23, y: 1.03, z: -3 }, patrol: [{ x: 23, y: 1.03, z: -4 }, { x: 25, y: 1.03, z: -4 }] },
  { spawn: { x: 30, y: 1.03, z: 8 }, patrol: [{ x: 28, y: 1.03, z: 8 }, { x: 32, y: 1.03, z: 8 }] },
  { spawn: { x: 48, y: 3.28, z: -8 }, patrol: [{ x: 47, y: 3.28, z: -8 }, { x: 51, y: 3.28, z: -8 }] },
  { spawn: { x: 78, y: 1.98, z: -2 }, patrol: [{ x: 77, y: 1.98, z: -2 }, { x: 79, y: 1.98, z: -2 }] },
  { spawn: { x: 91, y: 1.98, z: 9 }, patrol: [{ x: 89, y: 1.98, z: 9 }, { x: 93, y: 1.98, z: 9 }] },
  { spawn: { x: 107, y: 2.38, z: -1 }, patrol: [{ x: 105, y: 2.38, z: -1 }, { x: 109, y: 2.38, z: -1 }] },
];
export const GRAVITY_ORBS = [
  { x: 82, y: 2.0, z: 0, radius: 3.2, period: 5.4, phase: 0 },
  { x: 90, y: 2.0, z: -1, radius: 2.7, period: 4.5, phase: Math.PI },
] as const;
export function gravityOrbPosition(index: number, time: number): Vec3 {
  const orb = GRAVITY_ORBS[index], angle = time * Math.PI * 2 / orb.period + orb.phase;
  return { x: orb.x + Math.cos(angle) * orb.radius, y: orb.y, z: orb.z + Math.sin(angle) * orb.radius };
}

export class RelayObjective {
  readonly activatedAt = GRAVITON_RELAYS.map(() => -1);
  get count() { return this.activatedAt.filter(t => t >= 0).length; }
  get unlocked() { return this.count === GRAVITON_RELAYS.length; }
  reset() { this.activatedAt.fill(-1); }
  update(position: Vec3, grounded: boolean, time: number) {
    if (!grounded) return false;
    let changed = false;
    GRAVITON_RELAYS.forEach((relay, i) => {
      if (this.activatedAt[i] < 0 && Math.hypot(position.x - relay.x, position.z - relay.z) < 1.6
        && Math.abs(position.y - 0.74 - relay.y) < 0.35) {
        this.activatedAt[i] = time;
        changed = true;
      }
    });
    return changed;
  }
}

export const GRAVITON_WALK_ROUTE = [
  { x: -3, z: 3 }, { x: 12, z: 3 }, { x: 12, z: -2 }, { x: 20, z: -2 },
  { x: 23, z: 1 }, { x: 27, z: 7 }, { x: 56, z: 8 }, { x: 56, z: -5 },
  { x: 49, z: -5 }, { x: 56, z: -5 }, { x: 56, z: 8 }, { x: 65, z: 8 },
  { x: 68, z: 3 }, { x: 76, z: 3 }, { x: 76, z: 9 }, { x: 85, z: 9 },
  { x: 85, z: 8 }, { x: 93, z: 9 }, { x: 93, z: 3 }, { x: 100, z: 3 }, { x: 113, z: 2 },
] as const;
