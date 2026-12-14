import { Physics, RAPIER } from "../../src/physics";

// Input and combat unit tests run west of the playable course on flat terrain.
export function physicsWithPracticeDeck() {
  const physics = new Physics();
  physics.world.createCollider(
    RAPIER.ColliderDesc.cuboid(50,2,30).setTranslation(-70,-2.08,40),
  );
  physics.step();
  return physics;
}
