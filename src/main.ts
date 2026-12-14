import "./style.css";
import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource/space-mono/latin-400.css";
import "@fontsource/space-mono/latin-700.css";
import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { Physics, FIXED_DT } from "./physics";
import { Player, FOOT_OFFSET, MOVEMENT } from "./player";
import { Input } from "./input";
import { FollowCamera } from "./camera";
import { RuinsWorld } from "./world";
import { CharacterSprite, SOLARGON, SOLARGON_FALL } from "./animation";
import { KillObjective, RUINS_LEVEL } from "./level-objective";
import { FINISH as RUINS_FINISH, PLATFORMS as RUINS_PLATFORMS, SPAWN as RUINS_SPAWN, COURSE_GATES as RUINS_GATES } from "./course";
import { UI } from "./ui";
import { FixedClock } from "./timestep";
import type { Vec3 } from "./types";
import { RENDER_WIDTH, RENDER_HEIGHT } from "./rendering";
import { Combat, ENCOUNTERS as RUINS_ENCOUNTERS, ENEMY, PlayerVitals } from "./combat";
import { EnemyView, HUMAN_ZOMBIE } from "./enemy-view";
import { PlayerAttacks, ATTACK, type CombatPose } from "./player-attacks";
import { PlayerCombatView, SOLARGON_COMBAT, SOLARGON_SOLAR } from "./player-combat-view";
import { CHECKPOINTS as RUINS_CHECKPOINTS } from "./course-extension";
import { DashLines } from "./dash-lines";
import { ImpactAudio } from "./impact-audio";
import { STAMINA } from "./stamina";
import { PlayerGuard } from "./player-guard";
import { BlockView } from "./block-view";
import { loadPixelFx } from "./pixel-fx";
import { GRAVITON, GRAVITON_COMBAT, characterControls } from "./graviton";
import { WalkSparkles } from "./walk-sparkles";
import { GravitonWorld } from "./graviton-world";
import { CHARACTER_LEVELS, characterGameUrl } from "./character-levels";
import { drawCharacterPortrait } from "./character-portraits";
import {
  GRAVITON_SPAWN, GRAVITON_FINISH, GRAVITON_PLATFORMS, GRAVITON_RAMPS, GRAVITON_WALLS,
  GRAVITON_GROUND, GRAVITON_ENCOUNTERS, GRAVITON_CHECKPOINTS, GRAVITON_RELAYS,
  GRAVITON_WALK_ROUTE, GRAVITY_ORBS, gravityOrbPosition, RelayObjective,
} from "./graviton-level";

import { Beetle, patrols, stomp } from "./beetles";
import { LaunchPads } from "./launch-pads";
import { Trails } from "./trails";

const ui = new UI();
async function boot() {
  // Each course owns its physics/scene lifecycle. Selecting another character
  // on the title screen starts its course through the same clean boot path.
  const activeCharacter = ui.character;
  const ownedLevel = CHARACTER_LEVELS[activeCharacter];
  const gravitonCourse = ownedLevel.id === "graviton";
  if (new URLSearchParams(location.search).has("level")) {
    const url = new URL(location.href);
    url.searchParams.set("level", ownedLevel.id);
    history.replaceState(null, "", url);
  }
  const SPAWN = gravitonCourse ? GRAVITON_SPAWN : RUINS_SPAWN;
  const FINISH = gravitonCourse ? GRAVITON_FINISH : RUINS_FINISH;
  const PLATFORMS = gravitonCourse ? GRAVITON_PLATFORMS : RUINS_PLATFORMS;
  const COURSE_GATES = gravitonCourse ? [] : RUINS_GATES;
  const CHECKPOINTS = gravitonCourse ? GRAVITON_CHECKPOINTS : RUINS_CHECKPOINTS;
  const ENCOUNTERS = gravitonCourse ? GRAVITON_ENCOUNTERS : RUINS_ENCOUNTERS;
  const relays = new RelayObjective();
  await RAPIER.init();
  await loadPixelFx();
  // Isolate movement regressions locally; public builds always include combat.
  const combatEnabled = !(
    import.meta.env.DEV && new URLSearchParams(location.search).has("peaceful")
  );
  const [texture, enemyTexture, combatTexture, fallTexture, solarTexture, gravitonTexture, gravitonCombatTexture] = await Promise.all(
    [
      new THREE.TextureLoader().loadAsync(SOLARGON.atlas),
      combatEnabled
        ? new THREE.TextureLoader().loadAsync(HUMAN_ZOMBIE.atlas)
        : Promise.resolve(null),
      new THREE.TextureLoader().loadAsync(SOLARGON_COMBAT.atlas),
      new THREE.TextureLoader().loadAsync(SOLARGON_FALL.atlas),
      new THREE.TextureLoader().loadAsync(SOLARGON_SOLAR.atlas),
      new THREE.TextureLoader().loadAsync(GRAVITON.atlas),
      new THREE.TextureLoader().loadAsync(GRAVITON_COMBAT.atlas),
    ],
  );
  const environment = await Promise.all(
    (gravitonCourse ? ["graviton-basalt-floor-v1.png", "graviton-basalt-cliff-v1.png", "graviton-cosmic-sky-v1.png"] : ["ruins-slate.png", "ruins-eclipse.png"])
      .map(name => new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}assets/environments/${name}`)),
  );
  drawCharacterPortrait(document.getElementById("portrait-solargon") as HTMLCanvasElement,
    texture.image, SOLARGON, "right");
  drawCharacterPortrait(document.getElementById("portrait-graviton") as HTMLCanvasElement,
    gravitonTexture.image, GRAVITON, "left");
  const canvas = document.getElementById("world") as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(RENDER_WIDTH, RENDER_HEIGHT, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  const physics = new Physics(gravitonCourse ? {
      ground: GRAVITON_GROUND, platforms: PLATFORMS, ramps: GRAVITON_RAMPS,
      walls: GRAVITON_WALLS, finish: FINISH,
    } : undefined),
    player = new Player(physics),
    input = new Input(),
    camera = new FollowCamera(RENDER_HEIGHT, { x: 0, y: 17, z: 24 }),
    world = gravitonCourse ? new GravitonWorld({floor:environment[0],cliff:environment[1],sky:environment[2]}) : new RuinsWorld(environment[0]);
  const pads = new LaunchPads(world.scene, gravitonCourse);
  const trails = new Trails(world.scene, PLATFORMS, gravitonCourse);
  player.reset(SPAWN);
  physics.step();
  const characters = {
    solargon: new CharacterSprite(SOLARGON, texture, { falling: fallTexture }),
    graviton: new CharacterSprite(GRAVITON, gravitonTexture),
  };
  const character = characters[activeCharacter];
  const objective = new KillObjective(
    gravitonCourse ? ENCOUNTERS.length : RUINS_LEVEL.killTarget,
    ENCOUNTERS.length,
  );
  const vitals = new PlayerVitals();
  const enemies = ENCOUNTERS.map(
    (definition) => new Combat(physics, definition, vitals),
  );
  const beetles = combatEnabled ? patrols(gravitonCourse).map(home =>
    new Beetle(world.scene, physics, home, gravitonCourse)) : [];
  const targets = [...enemies, ...beetles.map(b => b.target)];
  const combat = enemies[0];
  const enemyViews = enemyTexture
    ? enemies.map(() => new EnemyView(world.scene, enemyTexture))
    : [];
  const attacks = new PlayerAttacks(physics);
  const guard = new PlayerGuard(attacks.stamina);
  const blockViews = {
    solargon: new BlockView(world.scene),
    graviton: new BlockView(world.scene, GRAVITON.palette),
  };
  const blockView = blockViews[activeCharacter];
  vitals.blockHit = (incoming) => guard.tryBlock(incoming, player.direction);
  const impactAudio = new ImpactAudio();
  const combatViews = {
    solargon: new PlayerCombatView(world.scene, combatTexture, solarTexture),
    graviton: new PlayerCombatView(world.scene, gravitonCombatTexture, gravitonCombatTexture,
      GRAVITON_COMBAT, GRAVITON.palette),
  };
  const combatView = combatViews[activeCharacter];
  let defeatTime = 0;
  let displayPose: CombatPose | null = null;
  if (!combatEnabled)
    enemies.forEach((enemy) => enemy.collider.setEnabled(false));
  document.getElementById("health")!.hidden = !combatEnabled;
  const characterDashes = { solargon: new DashLines(SOLARGON.palette), graviton: new DashLines(GRAVITON.palette) };
  const dashLines = characterDashes[activeCharacter];
  for (const id of ["solargon", "graviton"] as const) {
    characters[id].sprite.visible = characters[id].occludedSprite.visible = false;
    combatViews[id].character.sprite.visible = combatViews[id].character.occludedSprite.visible = false;
    world.scene.add(characters[id].sprite, characters[id].occludedSprite, characterDashes[id].mesh);
  }
  const walkSparkles = new WalkSparkles(GRAVITON.palette);
  world.scene.add(walkSparkles.mesh);
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.52, 20),
    new THREE.MeshBasicMaterial({
      color: "#354d39",
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  world.scene.add(shadow);
  const clock = new FixedClock();
  const renderFocus = new THREE.Vector3();
  let time = 0,
    elapsed = 0,
    last = performance.now(),
    falls = 0,
    section = 0,
    gatesPassed = 0,
    manual = false;
  const samples: number[] = [];
  let checkpoint = -1;
  let checkpointPosition = { ...SPAWN };
  let checkpointGates = 0;
  function resetCombat(preserveKills = false) {
    vitals.reset();
    attacks.reset();
    guard.reset();
    walkSparkles.reset();
    defeatTime = 0;
    enemies.forEach((enemy, index) => {
      enemy.reset(preserveKills && objective.has(index));
      if (!combatEnabled) enemy.collider.setEnabled(false);
    });
  }
  function restart() {
    if (ui.character !== activeCharacter) {
      const url = characterGameUrl(location.href, ui.character, true);
      location.assign(url.href);
      return;
    }
    history.replaceState(null, "", characterGameUrl(location.href, activeCharacter, true));
    beetles.forEach(b => b.reset());
    pads.reset();
    trails.reset();
    objective.reset();
    relays.reset();
    time = 0;
    elapsed = 0;
    falls = 0;
    section = 0;
    gatesPassed = 0;
    checkpoint = -1;
    checkpointPosition = { ...SPAWN };
    checkpointGates = 0;
    clock.reset();
    input.clear();
    for (const platform of physics.platforms)
      if (platform.spec.moving) {
        platform.body.setTranslation(
          {
            x: platform.spec.x,
            y: platform.spec.top - 1.4,
            z: platform.spec.z,
          },
          true,
        );
        platform.body.setNextKinematicTranslation({
          x: platform.spec.x,
          y: platform.spec.top - 1.4,
          z: platform.spec.z,
        });
        platform.delta = { x: 0, y: 0, z: 0 };
      }
    player.reset(SPAWN);
    resetCombat();
    physics.step();
    camera.update(SPAWN, { x: 0, y: 0, z: 0 }, 0, true);
    ui.show("playing");
  }
  function recover() {
    input.clear();
    player.reset(checkpointPosition);
    resetCombat(true);
    physics.step();
    gatesPassed = checkpointGates;
    camera.update(checkpointPosition, { x: 0, y: 0, z: 0 }, 0, true);
    void ui.respawnFlash();
  }
  function pause() {
    guard.cancel();
    player.guardMoveScale = 1;
    attacks.clearBuffered();
    if (ui.screen === "playing") {
      input.clear();
      ui.show("paused");
    } else if (ui.screen === "paused") {
      input.clear();
      ui.show("playing");
    }
    clock.reset();
  }
  ui.onStart = restart;
  ui.onRestart = restart;
  ui.onResume = () => {
    attacks.clearBuffered();
    input.clear();
    clock.reset();
    ui.show("playing");
  };
  ui.onPause = pause;
  ui.onCharacterSelect = () => {
    input.clear();
    location.assign(characterGameUrl(location.href, activeCharacter, false).href);
  };
  input.onPause = pause;
  input.onRestart = () => {
    if (ui.screen !== "title") restart();
  };
  input.onConfirm = () => {
    if (ui.screen !== "playing") ui.confirm();
  };
  input.onBack = () => {
    if (ui.screen === "paused") ui.onResume();
  };
  input.onMenuMove = (direction) => ui.moveSelection(direction);
  input.onMenuHorizontal = (direction) => ui.moveSelection(direction, true);
  input.onSource = (source, connected, unsupported) =>
    ui.setInput(source, connected, unsupported);
  input.onDisconnect = () => {
    if (ui.screen === "playing") pause();
  };
  window.addEventListener("blur", () => {
    if (ui.screen === "playing") pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && ui.screen === "playing") pause();
  });
  function tick() {
    if (ui.screen !== "playing") return;
    elapsed += FIXED_DT;
    if (vitals.health <= 0) {
      defeatTime += FIXED_DT;
      if (defeatTime >= 0.65) recover();
      return;
    }
    time += FIXED_DT;
    physics.updatePlatforms(gravitonCourse
      ? (relays.activatedAt[0] < 0 ? 0 : time - relays.activatedAt[0]) : time);
    if (combatEnabled) enemies.forEach((enemy) => enemy.beginStep());
    const controls = characterControls(activeCharacter, input.read());
    guard.update(controls, player, attacks.kind !== null);
    player.update(controls);
    physics.step();
    attacks.update(controls, player, combatEnabled ? targets : []);
    if (attacks.kind || !player.grounded || player.dashing) guard.cancel();
    walkSparkles.step(
      activeCharacter === "graviton" && player.animation === "running" && player.grounded &&
      !attacks.kind && !guard.blocking && vitals.health > 0 &&
      Math.hypot(player.velocity.x, player.velocity.z) > 0.2,
      player.position, player.velocity,
    );
    if (combatEnabled) {
      const healthBeforeEnemies = vitals.health;
      vitals.tick();
      for (const beetle of beetles) {
        if (beetle.step(player, vitals, time)) {
          trails.bonus(beetle.target.position, time);
          impactAudio.relayActivated();
        }
      }
      for (const enemy of enemies) {
        if (stomp(player, enemy)) impactAudio.relayActivated();
        enemy.update(player);
      }
      if (gravitonCourse) GRAVITY_ORBS.forEach((_, index) => {
        const orb = gravityOrbPosition(index, time), p = player.position;
        const dx = p.x - orb.x, dz = p.z - orb.z;
        if (Math.hypot(dx, dz) < 0.9 && Math.abs(p.y - orb.y) < 0.95)
          vitals.damage({ x: dx, y: 0, z: dz });
      });
      if (vitals.health < healthBeforeEnemies) attacks.interruptSolar(player);
      enemies.forEach((enemy, index) => {
        if (enemy.hp <= 0) objective.record(index);
      });
    }
    if (combat.health <= 0) {
      input.clear();
      attacks.cancel();
      guard.cancel();
      walkSparkles.reset();
      return;
    }
    const position = player.position;
    if (pads.step(player)) impactAudio.relayActivated();
    if (trails.collect(position, time, impactAudio)) {
      attacks.stamina.reset();
      vitals.health = Math.min(3, vitals.health + 1);
    }
    if (gravitonCourse && relays.update(position, player.grounded, time)) impactAudio.relayActivated();
    if (position.y < -12) {
      falls++;
      recover();
      return;
    }
    let nearestIndex = 0,
      nearest = Infinity;
    PLATFORMS.forEach((platform, index) => {
      const distance = Math.hypot(
        position.x - platform.x,
        position.z - platform.z,
      );
      if (distance < nearest) {
        nearest = distance;
        nearestIndex = index;
      }
    });
    section = PLATFORMS[nearestIndex].section;
    const gate = COURSE_GATES[gatesPassed];
    if (
      gate &&
      Math.hypot(position.x - gate.x, position.z - gate.z) < gate.radius &&
      position.y - FOOT_OFFSET >= (gate.minY ?? -Infinity)
    )
      gatesPassed++;
    CHECKPOINTS.forEach((point, index) => {
      if (
        index > checkpoint &&
        gatesPassed >= point.requiredGates &&
        player.grounded &&
        Math.hypot(position.x - point.x, position.z - point.z) < point.radius &&
        Math.abs(position.y - FOOT_OFFSET - point.y) < 0.2
      ) {
        checkpoint = index;
        checkpointPosition = {
          x: point.x,
          y: point.y + FOOT_OFFSET + 0.04,
          z: point.z,
        };
        checkpointGates = gatesPassed;
        combat.health = 3;
      }
    });
    if (
      player.grounded &&
      gatesPassed === COURSE_GATES.length &&
      (gravitonCourse ? relays.unlocked : (objective.unlocked || !combatEnabled)) &&
      Math.hypot(position.x - FINISH.x, position.z - FINISH.z) < 1.55 &&
      Math.abs(position.y - FOOT_OFFSET - FINISH.y) < 0.25
    ) {
      input.clear();
      attacks.cancel();
      guard.cancel();
      ui.show("finished", falls, gravitonCourse ? relays.count : objective.kills,
        gravitonCourse ? GRAVITON_RELAYS.length : objective.target, trails.score);
    }
  }
  function render(dt: number, alpha: number) {
    impactAudio.update(attacks, ui.screen === "playing");
    const current = player.position;
    const position = {
      x: THREE.MathUtils.lerp(player.previous.x, current.x, alpha),
      y: THREE.MathUtils.lerp(player.previous.y, current.y, alpha),
      z: THREE.MathUtils.lerp(player.previous.z, current.z, alpha),
    };
    for (const b of beetles) b.render(time);
    trails.render(position, time);
    camera.update(position, player.velocity, dt);
    if (attacks.beamActive) camera.solarKick(attacks.solarFireAge);
    character.update(
      { x: position.x, y: position.y - FOOT_OFFSET + 0.02, z: position.z },
      player.animation,
      player.direction,
      dt,
      camera.camera,
      camera.pixelSize,
    );
    dashLines.update(
      player.dashing &&
        vitals.health > 0 &&
        (ui.screen === "playing" || ui.screen === "paused"),
      character.sprite.position,
      player.velocity,
      camera.camera,
      time,
    );
    const opacity =
      combat.invulnerable > 0 && combat.health > 0
        ? Math.floor(combat.invulnerable * 14) % 2
          ? 0.3
          : 1
        : 1;
    const pose =
      combat.health <= 0
        ? defeatTime < 0.15
          ? "hurt"
          : "defeat"
        : combat.invulnerable > ENEMY.invulnerability - 0.15
          ? "hurt"
          : guard.blocking ? "block" : attacks.pose;
    displayPose = pose;
    blockView.update(guard, position, player.direction);
    const attackDirection = attacks.kind
      ? Math.abs(attacks.direction.x) > 0
        ? attacks.direction.x > 0
          ? "right"
          : "left"
        : attacks.direction.z > 0
          ? "front"
          : "back"
      : player.direction;
    character.sprite.visible = character.occludedSprite.visible = !pose;
    character.sprite.material.opacity = opacity;
    combatView.update(
      pose,
      attackDirection,
      { x: position.x, y: position.y - FOOT_OFFSET + 0.02, z: position.z },
      attacks,
      camera.camera,
      camera.pixelSize,
      dt,
      opacity,
      alpha,
    );
    walkSparkles.update(camera.camera, camera.pixelSize, alpha);
    enemyViews.forEach((view, i) =>
      view.update(enemies[i], camera.camera, camera.pixelSize, dt, alpha),
    );
    if (combatEnabled) ui.updateHealth(combat.health);
    ui.updateSolar(
      attacks.solarCooldown,
      ATTACK.solarCooldown,
      attacks.stamina.value >= STAMINA.solar,
    );
    ui.updateStamina(attacks.stamina.value);
    ui.updateGuard(guard.blocking, guard.recovery > 0);
    ui.updateObjective(gravitonCourse ? relays.count : objective.kills,
      gravitonCourse ? GRAVITON_RELAYS.length : objective.target, gravitonCourse ? "RELAYS" : "KILLS");
    world.setExitUnlocked(gravitonCourse ? relays.unlocked : (objective.unlocked || !combatEnabled));
    if (world instanceof GravitonWorld) world.setRelays(relays.activatedAt);
    const ground = physics.groundBelow(current, player.collider);
    shadow.visible = !!ground;
    if (ground) {
      const height = current.y - ground.timeOfImpact;
      shadow.position.set(position.x, height + 0.045, position.z);
      const distance = Math.max(0, ground.timeOfImpact - FOOT_OFFSET);
      shadow.scale.setScalar(1 + distance * 0.07);
      (shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0.08,
        0.33 - distance * 0.055,
      );
    }
    world.update(
      Math.max(0, time - (1 - alpha) * FIXED_DT),
      physics,
      renderFocus.set(position.x, position.y, position.z),
    );
    ui.update(player.dashCooldown, player.dashing, MOVEMENT.dashCooldown);
    renderer.render(world.scene, camera.camera);
  }
  function frame(now: number) {
    requestAnimationFrame(frame);
    input.poll();
    const rawDt = (now - last) / 1000,
      lastScreen = ui.screen;
    last = now;
    const dt = Math.min(0.1, Math.max(0, rawDt));
    if (lastScreen === "playing" && rawDt < 0.2) {
      samples.push(rawDt * 1000);
      if (samples.length > 600) samples.shift();
    }
    if (!manual) {
      if (ui.screen === "playing") clock.advance(dt, tick);
      else clock.reset();
    }
    render(
      ui.screen === "paused" ? 0 : dt,
      ui.screen === "playing" && !manual && vitals.health > 0 ? clock.alpha : 1,
    );
  }
  camera.update(SPAWN, { x: 0, y: 0, z: 0 }, 0, true);
  // Upload textures and compile materials before accepting Start, rather than
  // doing that work when their part of the course first enters the camera.
  const textures = new Set<THREE.Texture>();
  textures.add(fallTexture);
  world.scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite))
      return;
    for (const material of Array.isArray(object.material)
      ? object.material
      : [object.material]) {
      const map = (material as THREE.MeshLambertMaterial).map;
      if (map) textures.add(map);
    }
  });
  if (world instanceof RuinsWorld) world.installHorizon(environment[1]);
  textures.forEach((texture) => renderer.initTexture(texture));
  dashLines.mesh.visible = true;
  await renderer.compileAsync(world.scene, camera.camera);
  dashLines.mesh.visible = false;
  render(0, 1);
  last = performance.now();
  ui.ready();
  requestAnimationFrame(frame);
  // Only the development server with ?test exposes deterministic browser-test controls.
  if (import.meta.env.DEV && new URLSearchParams(location.search).has("test")) {
    const debug = {
      state: () => ({
        position: player.position,
        velocity: { ...player.velocity },
        grounded: player.grounded,
        animation: player.animation,
        animationAtlas: (
          character.sprite.material.map?.image as HTMLImageElement | undefined
        )?.src,
        direction: player.direction,
        character: ui.character,
        activeCharacter,
        level: gravitonCourse ? "graviton" : "ruins",
        beetles: beetles.map(b => ({hp:b.target.hp, position:b.target.position})),
        shards: trails.score, chain: trails.chain,
        relays: { count: relays.count, activatedAt: [...relays.activatedAt] },
        animationFrame: character.frameIndex,
        walkSparkles: walkSparkles.snapshot(),
        screen: ui.screen,
        time,
        elapsed,
        falls,
        jumps: player.jumps,
        dashes: player.dashes,
        dashing: player.dashing,
        dashLines: dashLines.mesh.visible ? 6 : 0,
        dashCooldown: player.dashCooldown,
        landings: player.landings,
        section,
        gatesPassed,
        checkpoint,
        kills: objective.kills,
        killTarget: objective.target,
        exitUnlocked: gravitonCourse ? relays.unlocked : objective.unlocked,
        defeatTime,
        displayPose,
        combat: {
          enabled: combatEnabled,
          health: combat.health,
          blocking: guard.blocking,
          guardBroken: guard.broken,
          guardRecovery: guard.recovery,
          blocks: guard.blocks,
          guardBreaks: guard.breaks,
          enemyHp: combat.hp,
          enemyPosition: combat.position,
          action: combat.action,
          actionTime: combat.actionTime,
          facing: combat.facing,
          windup: combat.windup,
          projectiles: combat.projectiles,
          shots: combat.shots,
          meleeHits: combat.meleeHits,
          projectileHits: combat.projectileHits,
          wallHits: combat.wallHits,
          spriteWidth: enemyViews[0]?.character.sprite.scale.x ?? 0,
          spriteHeight: enemyViews[0]?.character.sprite.scale.y ?? 0,
          playerSpriteWidth: character.sprite.scale.x,
          enemies: enemies.map((enemy) => ({
            hp: enemy.hp,
            position: enemy.position,
            action: enemy.action,
          })),
          attack: attacks.kind,
          attackAge: attacks.age,
          swings: attacks.swings,
          beams: attacks.beams,
          hits: attacks.hits,
          solarCooldown: attacks.solarCooldown,
          beamLength: attacks.beamLength,
          beamActive: attacks.beamActive,
          solarPhase: attacks.solarPhase,
          solarFireAge: attacks.solarFireAge,
          animationFrame: combatView.character.frameIndex,
          solarFires: attacks.solarFires,
          beamClearance: attacks.beamClearance,
          attackDirection: { ...attacks.direction },
          stamina: attacks.stamina.value,
          fireballShots: attacks.projectiles.shots,
          fireballChain: attacks.fireballChain,
          effects: combatView.effects.snapshot(),
          enemyEffects: enemyViews[0]?.snapshot(),
          fireballs: attacks.projectiles.balls.map((ball) => ({
            ...ball,
            position: { ...ball.position },
            previous: { ...ball.previous },
          })),
        },
        drawCalls: renderer.info.render.calls,
        fps: samples.length
          ? 1000 / (samples.reduce((a, b) => a + b, 0) / samples.length)
          : 0,
        frameP95: samples.length
          ? [...samples].sort((a, b) => a - b)[
              Math.floor(samples.length * 0.95)
            ]
          : 0,
        samples: samples.length,
      }),
      gpu: () => {
        const gl = renderer.getContext(),
          extension = gl.getExtension("WEBGL_debug_renderer_info");
        return extension
          ? (gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) as string)
          : "Unavailable";
      },
      manual: (enabled: boolean) => {
        manual = enabled;
        clock.reset();
      },
      advance: (frames: number) => {
        for (let i = 0; i < frames; i++) {
          input.poll();
          tick();
        }
        render(ui.screen === "paused" ? 0 : FIXED_DT, 1);
      },
      teleport: (position: Vec3) => {
        player.reset(position);
        physics.step();
        camera.update(position, { x: 0, y: 0, z: 0 }, 0, true);
      },
      course: PLATFORMS,
      levelFeatures: gravitonCourse ? { relays: GRAVITON_RELAYS, finish: GRAVITON_FINISH,
        ground: GRAVITON_GROUND, route: GRAVITON_WALK_ROUTE } : null,
    };
    Object.assign(window, { __solargon: debug });
  }
  if (new URLSearchParams(location.search).get("play") === "1") restart();
}
boot().catch((error: unknown) => {
  console.error(error);
  ui.error(
    error instanceof Error
      ? error.message
      : "Try reloading this page in a browser with WebGL enabled.",
  );
});
