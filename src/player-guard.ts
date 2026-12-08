import { FIXED_DT } from "./physics";
import type { Stamina } from "./stamina";
import type { Player } from "./player";
import type { Direction, MovementInput, Vec3 } from "./types";

export const GUARD = {
  hitCost: 25,
  upkeepPerSecond: 8,
  moveScale: 0.35,
  breakRecovery: 0.45,
  frontDot: 0.5,
};

export class PlayerGuard {
  blocking = false;
  broken = false;
  recovery = 0;
  flash = 0;
  blocks = 0;
  breaks = 0;
  constructor(private stamina: Stamina) {}

  reset() {
    this.cancel();
    this.broken = false;
    this.recovery = this.flash = this.blocks = this.breaks = 0;
  }
  cancel() {
    this.blocking = false;
  }
  update(input: MovementInput, player: Player, attacking: boolean) {
    this.recovery = Math.max(0, this.recovery - FIXED_DT);
    this.flash = Math.max(0, this.flash - FIXED_DT);
    if (!input.blockHeld) this.broken = false;
    this.blocking = !!input.blockHeld && !this.broken && this.recovery <= 0 &&
      player.grounded && !player.dashing && !attacking &&
      !input.attackPressed && !input.fireballPressed && !input.specialPressed &&
      !input.specialHeld && !input.jumpPressed && !input.dashPressed;
    if (this.blocking && !this.stamina.spend(GUARD.upkeepPerSecond * FIXED_DT))
      this.breakGuard();
    player.guardMoveScale = this.blocking ? GUARD.moveScale : 1;
  }
  tryBlock(incoming: Vec3, facing: Direction) {
    if (!this.blocking) return false;
    const x = facing === "right" ? 1 : facing === "left" ? -1 : 0;
    const z = facing === "front" ? 1 : facing === "back" ? -1 : 0;
    const length = Math.hypot(incoming.x, incoming.z);
    if (length < 1e-8 || -(incoming.x * x + incoming.z * z) / length < GUARD.frontDot)
      return false;
    if (!this.stamina.spend(GUARD.hitCost)) {
      this.breakGuard();
      return false;
    }
    this.blocks++;
    this.flash = 0.12;
    return true;
  }
  private breakGuard() {
    this.blocking = false;
    this.broken = true;
    this.recovery = GUARD.breakRecovery;
    this.stamina.spend(this.stamina.value);
    this.breaks++;
  }
}
