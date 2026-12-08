import type { CharacterManifest, PlayableCharacterManifest, MovementInput } from "./types";
import type { CombatPose } from "./player-attacks";
import movement from "../art/graviton-movement-v2.audit.json";
import combat from "../art/graviton-combat-v1.audit.json";

export type CharacterId = "solargon" | "graviton";
export const GRAVITON: PlayableCharacterManifest = {
  name: "Graviton",
  occlusionColor: "#c6adff",
  palette: { primary: "#ad71ff", highlight: "#99efff" },
  atlas: `${import.meta.env.BASE_URL}assets/graviton-movement-v2.png`,
  columns: 9, rows: 4, size: 2.4, groundAnchor: [0.5, 0.08],
  pixelsPerUnit: movement.pixelsPerUnit, frames: movement.frames,
  directions: { right: 0, left: 1, front: 2, back: 3 },
  walkMotion: {
    seconds: 0.48, stride: 0.13, lift: 0.16,
    // Measured against frame 0's ankle/claw positions in each directional crop.
    footCenters: { right: [0.42, 0.79], left: [0.22, 0.60], front: [0.28, 0.70], back: [0.35, 0.73] },
  },
  animations: {
    idle: { frames: [0, 1], fps: 0.75, loop: true },
    running: { frames: [0], fps: 1, loop: true },
    jumping: { frames: [6], fps: 1, loop: false },
    falling: { frames: [7], fps: 1, loop: false },
    landing: { frames: [8], fps: 1, loop: false },
    dashing: { frames: [8], fps: 1, loop: false },
  },
};
export const GRAVITON_COMBAT: CharacterManifest<CombatPose> = {
  name: "Graviton", atlas: `${import.meta.env.BASE_URL}assets/graviton-combat-v1.png`,
  occlusionColor: "#c6adff",
  columns: 6, rows: 4, size: 2.4, groundAnchor: [0.5, 0.08],
  pixelsPerUnit: combat.pixelsPerUnit, frames: combat.frames,
  directions: GRAVITON.directions,
  animations: {
    block: { frames: [0], fps: 1, loop: false },
    swipeWindup: { frames: [1], fps: 1, loop: false },
    swipe: { frames: [2, 3], fps: 5, loop: false },
    hurt: { frames: [4], fps: 1, loop: false },
    defeat: { frames: [5], fps: 1, loop: false },
    // Special poses are not reachable until Graviton's own ability exists.
    charge: { frames: [0], fps: 1, loop: false },
    beam: { frames: [0], fps: 1, loop: false },
    recover: { frames: [3], fps: 1, loop: false },
  },
};

/** Keep Solargon's fireball/ray out of Graviton's first playable pass. */
export function characterControls(id: CharacterId, input: MovementInput): MovementInput {
  return id === "solargon" ? input : {
    ...input, specialPressed: false, specialHeld: false, fireballPressed: false,
  };
}
