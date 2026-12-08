import * as THREE from "three";
import type { Physics } from "./physics";
import { rampMesh } from "./course";
import { batchStaticBoxes } from "./scenery";
import {
  GRAVITON_GROUND as GROUND, GRAVITON_PLATFORMS as PLATFORMS, GRAVITON_RAMPS as RAMPS,
  GRAVITON_WALLS as WALLS, GRAVITON_RELAYS as RELAYS, GRAVITON_FINISH as FINISH,
  GRAVITON_CHECKPOINTS as CHECKPOINTS, GRAVITY_ORBS, gravityOrbPosition,
} from "./graviton-level";

const skyFragment = `
  varying vec2 vUv;
  uniform float time, progress;
  uniform sampler2D skyMap;
  float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p) {
    vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
  }
  void main() {
    vec2 uv=vUv;
    float n=noise(uv*7.0+vec2(time*.007,0.0))*.65+noise(uv*19.0-time*.004)*.35;
    vec2 drift=vec2(sin(time*.08+uv.y*5.0),cos(time*.06+uv.x*4.0))*.001;
    vec3 color=texture2D(skyMap,uv+drift).rgb*(.85+progress*.12);
    float cloud=pow(max(0.0,sin(uv.x*7.0+uv.y*9.0+n*5.0)),4.0);
    color+=vec3(.012,.001,.022)*cloud*n;
    vec2 cell=floor(uv*vec2(260.0,145.0)), local=fract(uv*vec2(260.0,145.0))-.5;
    float star=step(.986,hash(cell))*pow(max(0.0,1.0-length(local)*2.7),5.0);
    color+=vec3(.60,.67,1.0)*star*(.65+.35*sin(time*.9+hash(cell)*60.0));
    gl_FragColor=vec4(color,1.0);
    #include <colorspace_fragment>
  }
`;

function crystalGeometry() {
  const vertices:number[]=[],indices:number[]=[];
  for(const [height,radius] of [[0,.22],[.68,.30]])for(let i=0;i<5;i++){
    const angle=i*Math.PI*2/5;vertices.push(Math.cos(angle)*radius,height,Math.sin(angle)*radius);
  }
  vertices.push(.05,1,0);
  for(let i=0;i<5;i++){
    const next=(i+1)%5;indices.push(i,5+i,next,next,5+i,5+next,5+i,10,5+next);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

/** A faceted apron below the walkable surface; it never changes a collision edge. */
function cliffEdge(width:number,depth:number,height:number){
  const vertices:number[]=[],uv:number[]=[],indices:number[]=[],segments=Math.ceil(width/1.6);
  for(let i=0;i<=segments;i++){
    const x=-width/2+width*i/segments,variation=.5+.5*Math.sin(i*2.7+width);
    vertices.push(x,-.18,depth/2+.025,x,-height-.35*variation,depth/2+.25+.65*variation);
    uv.push(x/5,0,x/5,-height/4);
    if(i<segments){const n=i*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}

/** A separate cosmic course; the Ruins renderer and its palette remain intact. */
export class GravitonWorld {
  readonly scene=new THREE.Scene();
  private boxGeometry=new THREE.BoxGeometry(1,1,1);
  private crystalGeometry=crystalGeometry();
  private toothGeometry=new THREE.ConeGeometry(.55,1.5,4);
  private rock=new THREE.MeshLambertMaterial({color:"#33253f",flatShading:true});
  private trim=new THREE.MeshLambertMaterial({color:"#625175",flatShading:true});
  private floor=new THREE.MeshLambertMaterial();
  private cyan=new THREE.MeshStandardMaterial({color:"#75ddff",emissive:"#1b609c",emissiveIntensity:.25,roughness:.3,metalness:.25,flatShading:true});
  private violet=new THREE.MeshStandardMaterial({color:"#b163dc",emissive:"#541b83",emissiveIntensity:.25,roughness:.35,metalness:.2,flatShading:true});
  private moving=new Map<string,THREE.Group>();
  private relays:THREE.Group[]=[];
  private relayTimes=RELAYS.map(()=>-1);
  private orbs:THREE.Group[]=[];
  private portal=new THREE.Group();
  private unlocked=false;
  private portalLight=new THREE.MeshBasicMaterial({color:"#43345c",toneMapped:false});
  private liftEnergy=new THREE.Mesh(new THREE.CylinderGeometry(2.55,2.55,2.5,24,1,true),new THREE.ShaderMaterial({
    uniforms:{time:{value:0},power:{value:.15}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    blending:THREE.AdditiveBlending,toneMapped:false,
    vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader:`varying vec2 vUv;uniform float time,power;void main(){
      float bands=pow(.5+.5*sin(vUv.y*42.0-time*5.0+vUv.x*15.0),14.0);
      float ends=sin(vUv.y*3.14159);
      gl_FragColor=vec4(.15,.65,1.0,bands*ends*.28*power);
    }`,
  }));
  private sunlight=new THREE.DirectionalLight("#c9c5ff",2.0);
  private sky=new THREE.Mesh(new THREE.PlaneGeometry(36,20.25),new THREE.ShaderMaterial({
    uniforms:{time:{value:0},progress:{value:0},skyMap:{value:null}},depthWrite:false,depthTest:true,
    vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader:skyFragment,toneMapped:false,
  }));

  constructor(textures:{floor:THREE.Texture;cliff:THREE.Texture;sky:THREE.Texture}){
    for(const texture of [textures.floor,textures.cliff]){
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.wrapS=texture.wrapT=THREE.MirroredRepeatWrapping;
      texture.magFilter=THREE.NearestFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
    }
    // Avoid the conspicuous bilateral pattern produced by mirroring the cliff art.
    textures.cliff.wrapS=textures.cliff.wrapT=THREE.RepeatWrapping;
    textures.sky.colorSpace=THREE.SRGBColorSpace;
    this.sky.material.uniforms.skyMap.value=textures.sky;
    this.floor.map=textures.floor;this.floor.needsUpdate=true;
    this.rock.map=textures.cliff;this.rock.color.set("#ffffff");
    this.trim.map=textures.cliff;this.trim.color.set("#c6b1d8");
    this.scene.background=new THREE.Color("#10091e");
    this.scene.fog=new THREE.Fog("#160c28",35,95);
    this.scene.add(new THREE.HemisphereLight("#d4c4f6","#21132e",1.5));
    const light=this.sunlight;light.castShadow=true;light.shadow.mapSize.set(1024,1024);
    Object.assign(light.shadow.camera,{left:-22,right:22,top:22,bottom:-22,far:90});
    light.shadow.normalBias=.08;light.shadow.bias=-.0005;
    this.scene.add(light,light.target,this.sky);
    this.liftEnergy.position.set(38,1.5,-5);this.scene.add(this.liftEnergy);
    this.sky.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(0,6,26).normalize());
    const groundTexture=textures.floor.clone();groundTexture.repeat.set(GROUND.width/4,GROUND.depth/4);
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(GROUND.width,GROUND.depth),
      new THREE.MeshLambertMaterial({map:groundTexture}));
    ground.rotation.x=-Math.PI/2;ground.position.set(GROUND.x,GROUND.top,GROUND.z);ground.receiveShadow=true;
    this.scene.add(ground);
    const foundationTexture=textures.cliff.clone();foundationTexture.repeat.set(GROUND.width/5,1.3);
    this.box(this.scene,new THREE.MeshLambertMaterial({map:foundationTexture}),GROUND.x,GROUND.top-3.05,GROUND.z,GROUND.width,6,GROUND.depth);
    const foundationEdge=new THREE.Mesh(cliffEdge(GROUND.width,GROUND.depth,6),this.rock);
    foundationEdge.position.set(GROUND.x,GROUND.top,GROUND.z);foundationEdge.receiveShadow=true;this.scene.add(foundationEdge);
    for(const platform of PLATFORMS){
      const group=new THREE.Group();group.position.set(platform.x,platform.top,platform.z);this.scene.add(group);
      const sideMap=textures.cliff.clone();sideMap.repeat.set(platform.width/4,1);
      this.box(group,new THREE.MeshLambertMaterial({map:sideMap}),0,-1.56,0,platform.width,2.8,platform.depth);
      const topMap=textures.floor.clone();topMap.repeat.set(platform.width/4,platform.depth/4);
      this.box(group,new THREE.MeshLambertMaterial({map:topMap}),0,-.08,0,platform.width,.16,platform.depth);
      const edge=new THREE.Mesh(cliffEdge(platform.width,platform.depth,2.85),this.rock);
      edge.receiveShadow=true;group.add(edge);
      // Thin luminous seams delineate useful edges without filling the floor.
      for(const z of [-1,1])this.box(group,this.cyan,0,.018,z*(platform.depth/2-.12),platform.width-.5,.035,.045);
      for(let n=0;n<Math.floor(platform.width/3);n++){
        const tooth=new THREE.Mesh(this.toothGeometry,this.rock);
        tooth.rotation.z=Math.PI;tooth.position.set(-platform.width/2+1.5+n*3,-3,platform.depth/2-.5);
        group.add(tooth);
      }
      if(platform.moving){
        const ring=new THREE.Mesh(new THREE.TorusGeometry(2.35,.07,4,48),this.cyan);
        ring.rotation.x=Math.PI/2;ring.position.y=.04;group.add(ring);
        this.moving.set(platform.id,group);
        for(const x of [-2.8,2.8])this.box(this.scene,this.trim,platform.x+x,1.1,platform.z,.18,3.2,.18);
      }
    }
    for(const ramp of RAMPS){
      const data=rampMesh(ramp),indexed=new THREE.BufferGeometry();
      indexed.setAttribute("position",new THREE.BufferAttribute(data.vertices,3));indexed.setIndex(new THREE.BufferAttribute(data.indices,1));
      const geometry=indexed.toNonIndexed();indexed.dispose();geometry.computeVertexNormals();
      // Project each face separately so vertical ramp sides do not smear a single texel row.
      const uv:number[]=[],positions=geometry.getAttribute("position"),normals=geometry.getAttribute("normal");
      for(let i=0;i<positions.count;i++){
        if(Math.abs(normals.getY(i))>.5)uv.push(positions.getX(i)/4,positions.getZ(i)/4);
        else uv.push((Math.abs(normals.getX(i))>Math.abs(normals.getZ(i))?positions.getZ(i):positions.getX(i))/4,positions.getY(i)/4);
      }
      geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
      const mesh=new THREE.Mesh(geometry,this.floor);mesh.receiveShadow=true;this.scene.add(mesh);
      const edge=new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(ramp.start.x,ramp.start.y+.04,ramp.start.z),new THREE.Vector3(ramp.end.x,ramp.end.y+.04,ramp.end.z),
      ]);
      this.scene.add(new THREE.Line(edge,new THREE.LineBasicMaterial({color:"#61b6dd",transparent:true,opacity:.5})));
    }
    for(const wall of WALLS){
      this.box(this.scene,this.rock,wall.x,wall.y,wall.z,wall.width,wall.height,wall.depth);
      if(wall.kind==="hurdle")this.box(this.scene,this.violet,wall.x-wall.width/2+.08,wall.y+wall.height/2+.025,wall.z,.10,.04,wall.depth-.2);
      else this.crystalCluster(wall.x,wall.y+wall.height/2,wall.z,1.1);
    }
    // Crystal silhouettes, broken monuments and planet fragments frame each beat.
    for(let i=0;i<26;i++){
      const x=-7+i*5, z=i%2?-12.7:14.4;
      this.crystalCluster(x,GROUND.top,z,.5+(i%4)*.3);
    }
    for(const [x,y,z,scale] of [[10,7,-23,3.4],[43,9,-27,4.6],[75,6,-23,3.8],[107,10,-27,5.0]]){
      const ruin=new THREE.Group();ruin.position.set(x,y,z);ruin.rotation.z=.3+(x%3)*.12;
      for(const sign of [-1,1]){
        this.box(ruin,this.rock,sign*scale/2,0,0,.7,scale,.75);
        this.box(ruin,this.trim,0,sign*scale/2,0,scale+.4,.65,.75);
      }
      const orbit=new THREE.Mesh(new THREE.TorusGeometry(scale*.64,.04,4,48),this.violet);
      orbit.rotation.x=.3;ruin.add(orbit);this.scene.add(ruin);
    }
    RELAYS.forEach((relay,index)=>{
      const group=new THREE.Group();group.position.set(relay.x,relay.y+.03,relay.z);
      const ring=new THREE.Mesh(new THREE.TorusGeometry(1.25,.08,4,40),this.cyan);ring.rotation.x=Math.PI/2;group.add(ring);
      const core=new THREE.Mesh(new THREE.OctahedronGeometry(.43),this.cyan);core.position.y=.95;group.add(core);
      const orbit=new THREE.Mesh(new THREE.TorusGeometry(.68,.035,3,24),this.violet);orbit.position.y=.95;orbit.rotation.x=1.15;group.add(orbit);
      this.box(group,this.trim,0,-.025,0,1.4,.1,1.4);
      this.relays.push(group);this.scene.add(group);
      if(index===0){
        const line=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(relay.x,.3,relay.z),new THREE.Vector3(31,.3,relay.z),new THREE.Vector3(38,.3,-5)]);
        this.scene.add(new THREE.Line(line,new THREE.LineBasicMaterial({color:"#65e3ff",transparent:true,opacity:.4})));
      }
    });
    for(const point of CHECKPOINTS){
      const mesh=new THREE.Mesh(new THREE.RingGeometry(.65,.82,24),this.violet);mesh.rotation.x=-Math.PI/2;
      mesh.position.set(point.x,point.y+.035,point.z);this.scene.add(mesh);
    }
    GRAVITY_ORBS.forEach(orb=>{
      const group=new THREE.Group();
      group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.52,1),new THREE.MeshBasicMaterial({color:"#11091c"})));
      group.add(new THREE.PointLight("#bd62ee",2,5,2));
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.65,.05,4,32),this.violet);group.add(ring);
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4,spike=new THREE.Mesh(new THREE.ConeGeometry(.13,.35,4),this.violet);
        spike.position.set(Math.sin(angle)*.8,Math.cos(angle)*.8,0);spike.rotation.z=-angle;group.add(spike);
      }
      this.orbs.push(group);this.scene.add(group);
      const track=new THREE.Mesh(new THREE.RingGeometry(orb.radius-.025,orb.radius+.025,64),new THREE.MeshBasicMaterial({color:"#c254f2",transparent:true,opacity:.45,side:THREE.DoubleSide}));
      track.rotation.x=-Math.PI/2;track.position.set(orb.x,1.225,orb.z);this.scene.add(track);
    });
    this.portal.position.set(FINISH.x,FINISH.y,FINISH.z-2.5);this.scene.add(this.portal);
    for(const sign of [-1,1])this.box(this.portal,this.trim,sign*1.8,1.8,0,.85,3.6,1.1);
    this.box(this.portal,this.rock,0,3.9,0,4.8,.45,1.2);
    const portalRing=new THREE.Mesh(new THREE.TorusGeometry(1.25,.09,4,64),this.portalLight);portalRing.position.y=2;this.portal.add(portalRing);
    const inner=new THREE.Mesh(new THREE.CircleGeometry(1.17,48),new THREE.MeshBasicMaterial({color:"#0e0921",transparent:true,opacity:.8,side:THREE.DoubleSide}));inner.position.set(0,2,-.03);this.portal.add(inner);
    this.crystalCluster(FINISH.x-3.2,FINISH.y,FINISH.z-2,1.3);this.crystalCluster(FINISH.x+3.2,FINISH.y,FINISH.z-2,1.1);
    batchStaticBoxes(this.scene,this.boxGeometry,new Set(this.moving.values()));
    batchStaticBoxes(this.scene,this.crystalGeometry,new Set());
    batchStaticBoxes(this.scene,this.toothGeometry,new Set(this.moving.values()));
  }

  private box(parent:THREE.Object3D,material:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number){
    const mesh=new THREE.Mesh(this.boxGeometry,material);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  private crystalCluster(x:number,y:number,z:number,size:number){
    for(let i=0;i<3;i++){
      const mesh=new THREE.Mesh(this.crystalGeometry,i%2?this.cyan:this.violet);mesh.scale.set(1+i*.08,size*(1-i*.17),1);
      mesh.position.set(x+(i-1)*.32,y,z+(i%2)*.2);mesh.rotation.z=(i-1)*.25;mesh.rotation.y=x*.37+i;
      mesh.castShadow=mesh.receiveShadow=true;this.scene.add(mesh);
    }
  }
  setRelays(times:readonly number[]){this.relayTimes=[...times];}
  setExitUnlocked(unlocked:boolean){
    if(this.unlocked===unlocked)return;
    this.unlocked=unlocked;this.portalLight.color.set(unlocked?"#a8f2ff":"#43345c");
  }
  update(time:number,physics:Physics,focus:THREE.Vector3){
    const direction=new THREE.Vector3(0,6,26).normalize();
    this.sky.position.copy(focus).addScaledVector(direction,-95);
    this.sky.material.uniforms.time.value=time;
    this.sky.material.uniforms.progress.value=this.relayTimes.filter(t=>t>=0).length/3;
    this.liftEnergy.material.uniforms.time.value=time;
    this.liftEnergy.material.uniforms.power.value=this.relayTimes[0]>=0?1:.15;
    this.sunlight.position.set(focus.x-10,focus.y+24,focus.z+14);this.sunlight.target.position.copy(focus);this.sunlight.target.updateMatrixWorld();
    for(const platform of physics.platforms){
      const visual=this.moving.get(platform.spec.id);if(!visual)continue;
      const p=platform.body.translation();visual.position.set(p.x,p.y+1.4,p.z);
    }
    this.relays.forEach((group,i)=>{
      const core=group.children[1] as THREE.Mesh,orbit=group.children[2] as THREE.Mesh;
      core.rotation.y=time*.8;core.position.y=.95+Math.sin(time*2+i)*.10;
      const active=this.relayTimes[i]>=0;
      core.scale.setScalar(active?.55:1);orbit.rotation.z=time*(active?1.5:.4);
      (group.children[0] as THREE.Mesh).scale.setScalar(active?1.15:1);
      const burst=active?Math.max(0,1-(time-this.relayTimes[i])/.5):0;
      orbit.scale.setScalar(1+burst*.7);
    });
    this.orbs.forEach((orb,i)=>{const p=gravityOrbPosition(i,time);orb.position.set(p.x,p.y,p.z);orb.rotation.z=time*(i?-1:1);});
    const ring=this.portal.children[3];if(ring)ring.rotation.z=this.unlocked?time*.3:0;
  }
}
