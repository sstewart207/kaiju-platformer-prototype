import * as THREE from "three";

import {
  SPAWN,
  FINISH,
  PLATFORMS,
  platformPosition,
  ruinPillars,
  GROUND,
  PATH_RAMPS,
  rampMesh,
  RUIN_WALLS,
  ROUTE_FLAGS,
  COURSE_GATES,
  ARCH_REMNANTS,
} from "./course";
import type { Physics } from "./physics";
import { batchStaticBoxes } from "./scenery";
import { CHECKPOINTS } from "./course-extension";

function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const stone = new THREE.MeshLambertMaterial({ color: "#545065" });
const trim = new THREE.MeshLambertMaterial({ color: "#b88754" });
const darkStone = new THREE.MeshLambertMaterial({ color: "#332d42" });
const leaf = new THREE.MeshLambertMaterial({
  color: "#196059",
  side: THREE.DoubleSide,
});
const gold = new THREE.MeshLambertMaterial({
  color: "#f8cb63",
  emissive: "#b47924",
  emissiveIntensity: 0.2,
});
const blue = new THREE.MeshLambertMaterial({
  color: "#36d6bf",
  side: THREE.DoubleSide,
});
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function box(
  parent: THREE.Object3D,
  mat: THREE.Material | THREE.Material[],
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const mesh = new THREE.Mesh(boxGeo, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function pillar(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  height: number,
  broken = false,
) {
  box(parent, trim, x, y + 0.12, z, 1, 0.24, 1);
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.38, height, 8),
    stone,
  );
  shaft.position.set(x, y + 0.24 + height / 2, z);
  shaft.castShadow = true;
  parent.add(shaft);
  for (let i = 0; i < 3; i++)
    box(parent, darkStone, x, y + 0.35 + (height * i) / 3, z, 0.66, 0.1, 0.66);
  box(parent, trim, x, y + 0.48, z, 0.83, 0.075, 0.83);
  if (!broken) {
    box(parent, gold, x, y + height + 0.1, z, 0.78, 0.055, 0.78);
    const seal = box(parent, gold, x, y + height * 0.68, z + 0.34, 0.22, 0.22, 0.05);
    seal.rotation.z = Math.PI / 4;
    box(parent, trim, x, y + height + 0.25, z, 0.88, 0.2, 0.88);
    box(parent, stone, x, y + height + 0.4, z, 1.04, 0.12, 1.04);
  }
}
function pennant(parent: THREE.Object3D, x: number, y: number, z: number) {
  box(parent, stone, x, y + 1, z, 0.09, 2, 0.09);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.75, 0, 0.65, -0.36, 0], 3),
  );
  geo.computeVertexNormals();
  const flag = new THREE.Mesh(geo, blue);
  flag.position.set(x + 0.02, y + 1.95, z);
  parent.add(flag);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), gold);
  cap.position.set(x, y + 2.04, z);
  parent.add(cap);
}
export class RuinsWorld {
  readonly scene = new THREE.Scene();
  private moving = new Map<string, THREE.Group>();
  private gate: THREE.Group;
  private exitSignal = new THREE.MeshBasicMaterial({
    color: "#6b7f7b",
    toneMapped: false,
  });
  private exitPoolMaterial = new THREE.MeshBasicMaterial({
    color: "#687b78",
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
  });
  private exitUnlocked: boolean | null = null;
  setExitUnlocked(unlocked: boolean) {
    if (this.exitUnlocked === unlocked) return;
    this.exitUnlocked = unlocked;
    this.exitSignal.color.set(unlocked ? "#f8cb63" : "#6b7f7b");
    this.exitPoolMaterial.color.set(unlocked ? "#f7db87" : "#687b78");
    this.exitPoolMaterial.opacity = unlocked ? 0.45 : 0.15;
  }
  private motes: THREE.Points;

  private sunlight: THREE.DirectionalLight;
  installHorizon(sky: THREE.Texture) {
    sky.colorSpace = THREE.SRGBColorSpace;
    const horizon = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { panorama: { value: sky } },
      depthWrite: false, toneMapped: false,
      vertexShader: `varying vec2 vUv;
        void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader: `uniform sampler2D panorama; varying vec2 vUv;
        void main(){
          vec2 uv=vec2(vUv.x, abs((vUv.y-.42)/.58));
          vec3 color=texture2D(panorama,uv).rgb;
          color=mix(vec3(.018,.012,.046),color,smoothstep(.12,.76,vUv.y));
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`,
    }));
    horizon.frustumCulled = false;
    horizon.renderOrder = -100;
    this.scene.add(horizon);
  }
  constructor(floor: THREE.Texture) {
    this.scene.background = new THREE.Color("#59394b");
    this.scene.fog = new THREE.Fog("#59394b", 36, 55);
    const hemi = new THREE.HemisphereLight("#ffded3", "#7562a1", 1.6);
    this.scene.add(hemi);
    const sunlight = new THREE.DirectionalLight("#ffbd76", 2.2);
    this.sunlight = sunlight;
    sunlight.position.set(-16, 18, -12);
    sunlight.castShadow = true;
    sunlight.shadow.mapSize.set(1024, 1024);
    sunlight.shadow.camera.left = -22;
    sunlight.shadow.camera.right = 22;
    sunlight.shadow.camera.top = 22;
    sunlight.shadow.camera.bottom = -22;
    sunlight.shadow.camera.far = 80;
    sunlight.shadow.normalBias = 0.08;
    sunlight.shadow.bias = -0.0005;
    this.scene.add(sunlight);
    this.scene.add(sunlight.target);
    floor.colorSpace = THREE.SRGBColorSpace;
    floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
    floor.magFilter = THREE.NearestFilter;
    floor.minFilter = THREE.NearestMipmapLinearFilter;
    const brick = floor;
    for (const ramp of PATH_RAMPS) {
      const data = rampMesh(ramp),
        geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.BufferAttribute(data.vertices, 3),
      );
      geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
      // Side faces need their own UVs or the last row of paving stretches
      // down the entire height of the ramp.
      const faces = geometry.toNonIndexed();
      faces.computeVertexNormals();
      const positions = faces.getAttribute("position");
      const normals = faces.getAttribute("normal");
      const uv = [];
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
        if (Math.abs(normals.getY(i)) > 0.01) uv.push(x / 9, z / 9);
        else uv.push((x * normals.getZ(i) - z * normals.getX(i)) / 6, y / 6);
      }
      faces.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      const path = new THREE.Mesh(
        faces,
        new THREE.MeshLambertMaterial({ map: floor }),
      );
      path.receiveShadow = true;
      this.scene.add(path);
    }
    // This shuttle is a sliding stone block on ground-level rails. Its upper
    // surface joins two high docks; the lower walking route goes around it.
    for (const z of [-26.1, -21.9])
      box(this.scene, darkStone, 104, 0.02, z, 22, 0.12, 0.18);
    for (const spec of PLATFORMS) {
      const group = new THREE.Group();
      group.position.set(spec.x, spec.top, spec.z);
      this.scene.add(group);
      if (spec.moving) this.moving.set(spec.id, group);
      const sideTex = brick.clone();
      sideTex.repeat.set(spec.width / 6, 0.6);
      const side = new THREE.MeshLambertMaterial({ map: sideTex });
      const endTex = brick.clone();
      endTex.repeat.set(spec.depth / 6, 0.6);
      const end = new THREE.MeshLambertMaterial({ map: endTex });
      const topTex = floor.clone();
      topTex.repeat.set(spec.width / 9, spec.depth / 9);
      const top = new THREE.MeshLambertMaterial({ map: topTex });
      const materials = [end, end, top, side, side, side];
      const thickness = spec.thickness ?? 2.8;
      box(group, materials, 0, -thickness / 2, 0, spec.width, thickness, spec.depth);
      box(group, trim, 0, -0.13, 0, spec.width + 0.12, 0.22, spec.depth + 0.12);
      const floorMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(spec.width, spec.depth),
        top,
      );
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = 0.006;
      floorMesh.receiveShadow = true;
      group.add(floorMesh);
      if (spec.id.startsWith("sun-")) {
        box(group, gold, 0, -0.18, 0, spec.width + 0.14, 0.09, spec.depth + 0.14);
        box(group, trim, 0, -.51, 0, spec.width + .04, .08, spec.depth + .04);
        const sun = new THREE.Mesh(new THREE.RingGeometry(.85,.94,16),gold);
        sun.rotation.x = -Math.PI / 2;
        sun.position.y = .02;
        group.add(sun);
        continue;
      }
      if (spec.moving) {
        for (const z of [-1, 1])
          box(
            group,
            blue,
            0,
            0.035,
            z * (spec.depth / 2 - 0.35),
            spec.width - 0.4,
            0.06,
            0.18,
          );
        const inset = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 4), gold);
        inset.rotation.x = -Math.PI / 2;
        inset.rotation.z = Math.PI / 4;
        inset.position.y = 0.03;
        group.add(inset);
        continue;
      }
      if (spec.id === "courtyard") {
        // Inlaid solar calendar around the starting point.
        for (const radius of [2.65, 3.12]) {
          const ring = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.045, 64), trim);
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(SPAWN.x, 0.018, SPAWN.z);
          group.add(ring);
        }
        for (let i = 0; i < 32; i++) {
          const angle = i * Math.PI / 16;
          const major = i % 4 === 0;
          const tick = box(group, major ? gold : trim,
            SPAWN.x + Math.sin(angle) * 2.9, 0.024, SPAWN.z + Math.cos(angle) * 2.9,
            major ? 0.12 : 0.045, 0.014, major ? 0.65 : 0.23);
          tick.rotation.y = angle;
        }
      }
      const rng = random(spec.x * 111 + spec.z * 13 + 999);
      for (const sign of [-1, 1]) {
        const edge = sign * (spec.depth / 2 - 0.32);
        box(group, trim, 0, 0.012, edge, spec.width - 0.5, 0.012, 0.055);
        for (const end of [-1, 1]) {
          const inlay = box(group, gold, end * (spec.width / 2 - 0.62), 0.025, edge, 0.33, 0.02, 0.33);
          inlay.rotation.y = Math.PI / 4;
        }
        for (let n = 0; n < 5; n++) {
          const x = (rng() - 0.5) * (spec.width - 1),
            z = sign * (spec.depth / 2 - 0.6) + (rng() - 0.5) * 0.5;
          const tuft = new THREE.Mesh(
            new THREE.ConeGeometry(0.16, 0.48, 3),
            leaf,
          );
          tuft.position.set(x, 0.22, z);
          tuft.rotation.z = (rng() - 0.5) * 0.6;
          group.add(tuft);
          if (rng() > 0.45) {
            const bloom = new THREE.Mesh(
              new THREE.BoxGeometry(0.12, 0.08, 0.12),
              new THREE.MeshBasicMaterial({
                color: n % 2 ? "#ffbd76" : "#e7ede1",
              }),
            );
            bloom.position.set(x + 0.25, 0.15, z);
            group.add(bloom);
          }
        }
      }
      for (const prop of ruinPillars(spec))
        pillar(group, prop.x, 0, prop.z, prop.height, prop.broken);
      // Low masonry terraces sit within the surrounding ground.
      box(
        group,
        darkStone,
        0,
        -0.46,
        0,
        spec.width + 0.08,
        0.13,
        spec.depth + 0.08,
      );
      for (let n = 0; n < 3; n++) {
        const x = (rng() - 0.5) * spec.width;
        for (let v = 0; v < 3 + Math.floor(rng() * 4); v++)
          box(
            group,
            leaf,
            x + Math.sin(v * 1.4) * 0.12,
            -0.25 - v * 0.25,
            spec.depth / 2 + 0.025,
            0.13,
            0.2,
            0.07,
          );
      }
    }
    const wallStone = new THREE.MeshLambertMaterial({
      map: brick, emissiveMap: brick, emissive: "#9992aa",
    });
    const coping = new THREE.MeshLambertMaterial({
      map: brick, color: "#ffcd93", emissive: "#644732", emissiveMap: brick,
    });
    for (const wall of RUIN_WALLS) {
      // Scale UVs independently on each face, including long north/south walls.
      const { width, depth, height, x, y, z } = wall;
      const geometry = new THREE.BoxGeometry(width, height, depth);
      const uv = geometry.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) {
        const axis = Math.floor(i / 8);
        uv.setXY(i, uv.getX(i) * (axis === 0 ? depth : width) / 6,
          uv.getY(i) * (axis === 1 ? depth : height) / 6);
      }
      const body = new THREE.Mesh(geometry, wallStone);
      body.position.set(x, y, z);
      body.castShadow = body.receiveShadow = true;
      this.scene.add(body);
      const cap = new THREE.Mesh(geometry, coping);
      cap.position.set(x, y + height / 2 + 0.06, z);
      cap.scale.set(1 + 0.12 / width, 0.12 / height, 1 + 0.12 / depth);
      cap.receiveShadow = true;
      this.scene.add(cap);
      box(this.scene, trim, x, y + height / 2, z, width + 0.14, 0.055, depth + 0.14);
      if (wall.kind === "hurdle") {
        // The distinct blue top indicates a jumpable timing obstacle.
        box(
          this.scene,
          blue,
          wall.x,
          wall.y + wall.height / 2 + 0.13,
          wall.z,
          0.24,
          0.025,
          wall.depth - 0.3,
        );
      } else if (wall.kind === "planter") {
        box(
          this.scene,
          leaf,
          wall.x,
          wall.y + wall.height / 2 + 0.18,
          wall.z,
          wall.width - 0.35,
          0.25,
          wall.depth - 0.35,
        );
      }
    }
    const surfaceAt = (x: number, z: number) =>
      Math.max(
        GROUND.top,
        ...PLATFORMS.filter(
          (p) =>
            !p.moving &&
            Math.abs(x - p.x) <= p.width / 2 &&
            Math.abs(z - p.z) <= p.depth / 2,
        ).map((p) => p.top),
      );
    for (const flag of ROUTE_FLAGS)
      pennant(this.scene, flag.x, surfaceAt(flag.x, flag.z), flag.z);
    for (const gate of COURSE_GATES) {
      const marker = new THREE.Mesh(
        new THREE.RingGeometry(0.8, 1.02, 4),
        new THREE.MeshBasicMaterial({
          color: "#4f9494",
          side: THREE.DoubleSide,
        }),
      );
      marker.rotation.x = -Math.PI / 2;
      marker.rotation.z = Math.PI / 4;
      marker.position.set(gate.x, surfaceAt(gate.x, gate.z) + 0.035, gate.z);
      this.scene.add(marker);
      for (const z of [-1, 1]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.2, 0.7, 6),
          trim,
        );
        post.position.set(
          gate.x,
          surfaceAt(gate.x, gate.z) + 0.35,
          gate.z + z * 2.2,
        );
        this.scene.add(post);
        const cap = new THREE.Mesh(
          new THREE.BoxGeometry(0.25, 0.1, 0.25),
          blue,
        );
        cap.position.copy(post.position);
        cap.position.y += 0.4;
        this.scene.add(cap);
      }
    }
    for (const point of CHECKPOINTS) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.3, 24), blue);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(point.x, point.y + 0.045, point.z);
      this.scene.add(ring);
      pennant(this.scene, point.x - 3.5, point.y, point.z - 3.5);
    }
    // Broken arch remnants frame the gallery and the two shuttle docks.
    for (const arch of ARCH_REMNANTS) {
      for (const x of [-2.2, 2.2])
        pillar(
          this.scene,
          arch.x + x,
          arch.y,
          arch.z,
          3.1,
          x < 0 && arch.x === 59,
        );
      if (arch.x !== 59) {
          box(this.scene, wallStone, arch.x, arch.y + 3.45, arch.z, 5.6, 0.4, 1);
          box(this.scene, trim, arch.x, arch.y + 3.68, arch.z, 5.8, 0.07, 1.08);
          const crest = box(this.scene, gold, arch.x, arch.y + 3.45, arch.z + 0.52, 0.42, 0.42, 0.08);
          crest.rotation.z = Math.PI / 4;
        }
    }
    this.gate = new THREE.Group();
    this.gate.position.set(FINISH.x, FINISH.y, FINISH.z - 2.5);
    this.scene.add(this.gate);
    for (const x of [-1.8, 1.8]) pillar(this.gate, x, 0, 0, 3.5);
    box(this.gate, trim, 0, 3.9, 0, 4.8, 0.45, 1.2);
    box(this.gate, gold, 0, 4.17, 0, 4.5, 0.09, 0.85);
    const sunRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.09, 4, 16),
      this.exitSignal,
    );
    sunRing.position.set(0, 2.25, 0);
    this.gate.add(sunRing);
    for (let i = 0; i < 8; i++) {
      const ray = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, 0.42, 3),
        this.exitSignal,
      );
      const angle = (i * Math.PI) / 4;
      ray.position.set(
        Math.sin(angle) * 1.15,
        2.25 + Math.cos(angle) * 1.15,
        0,
      );
      ray.rotation.z = -angle;
      this.gate.add(ray);
    }
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 32),
      this.exitPoolMaterial,
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.035;
    pool.position.z = 2.5;
    this.gate.add(pool);
    const rng = random(92);
    const positions = new Float32Array(90 * 3);
    for (let i = 0; i < 90; i++) {
      positions[i * 3] = (rng() - 0.5) * 36;
      positions[i * 3 + 1] = rng() * 15;
      positions[i * 3 + 2] = (rng() - 0.5) * 30;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.motes = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: "#fff1bd",
        size: 0.08,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.scene.add(this.motes);
    batchStaticBoxes(this.scene, boxGeo, new Set(this.moving.values()));
  }
  update(time: number, physics: Physics, focus: THREE.Vector3) {
    for (const platform of physics.platforms) {
      const visual = this.moving.get(platform.spec.id);
      if (visual) {
        const p = platformPosition(platform.spec, time);
        visual.position.set(p.x, p.y, p.z);
      }
    }
    this.gate.rotation.y = 0;
    this.motes.position.set(focus.x, Math.sin(time * 0.3) * 0.4, focus.z);
    const light = this.sunlight;
    light.position.set(focus.x - 16, focus.y + 18, focus.z - 12);
    light.target.position.copy(focus);
    light.target.updateMatrixWorld();
  }
}
