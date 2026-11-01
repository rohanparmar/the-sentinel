import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { buildPanda } from './panda.js';

const P = new URLSearchParams(location.search);
const SHOT = P.get('shot') || 'wide';
const SS = +(P.get('ss') || 2); // supersample factor (render at SS x 1920x1080, downsampled later)
const W = 1920 * SS, H = 1080 * SS;
const A = './assets/';

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
canvas.style.width = '1920px'; canvas.style.height = '1080px';
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = +(P.get('exp') || 1.0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const texL = new THREE.TextureLoader();
const gltfL = new GLTFLoader();
const aniso = renderer.capabilities.getMaxAnisotropy();

function pbrTex(name, rx, ry, opts = {}) {
  const t = {};
  for (const k of ['diff', 'nor', 'arm']) {
    const tx = texL.load(`${A}tex/${name}/${k}.jpg`); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rx, ry); tx.anisotropy = aniso;
    if (k === 'diff') tx.colorSpace = THREE.SRGBColorSpace; t[k] = tx;
  }
  return new THREE.MeshPhysicalMaterial({ map: t.diff, normalMap: t.nor, aoMap: t.arm, roughnessMap: t.arm, metalnessMap: t.arm, metalness: 1, roughness: 1, ...opts });
}
const box = (w, h, d, m, r = 0.004) => { const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const loaded = [];
async function glb(path, setup) { const g = await gltfL.loadAsync(A + path); g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = aniso; } }); setup?.(g.scene, g); scene.add(g.scene); return g; }

// ---------- materials ----------
const M = {
  cab: new THREE.MeshPhysicalMaterial({ color: 0x8f9e8b, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35 }),
  cabUpper: new THREE.MeshPhysicalMaterial({ color: 0xe9e5dc, roughness: 0.4, clearcoat: 0.2, clearcoatRoughness: 0.3 }),
  carcass: new THREE.MeshStandardMaterial({ color: 0x6f7a6c, roughness: 0.6 }),
  handle: new THREE.MeshPhysicalMaterial({ color: 0xc9a46a, metalness: 1, roughness: 0.28 }),
  steel: new THREE.MeshPhysicalMaterial({ color: 0xc8ccd0, metalness: 1, roughness: 0.22 }),
  brushed: new THREE.MeshPhysicalMaterial({ color: 0xb9bdc1, metalness: 1, roughness: 0.38 }),
  dark: new THREE.MeshPhysicalMaterial({ color: 0x1b1d20, roughness: 0.5 }),
  rubber: new THREE.MeshPhysicalMaterial({ color: 0x141518, roughness: 0.8 }),
  glassOut: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  frame: new THREE.MeshPhysicalMaterial({ color: 0x2a2a2a, roughness: 0.5 }),
  // robot
  white: new THREE.MeshPhysicalMaterial({ color: 0xf2f2f0, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
  off_white: new THREE.MeshPhysicalMaterial({ color: 0xe0e3e4, roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  black: new THREE.MeshPhysicalMaterial({ color: 0x2a2b2e, roughness: 0.45, clearcoat: 0.3 }),
  green: new THREE.MeshPhysicalMaterial({ color: 0x29c46a, emissive: 0x1bd36a, emissiveIntensity: 1.2 }),
  light_blue: new THREE.MeshPhysicalMaterial({ color: 0x0a8ac7, emissive: 0x18a0ff, emissiveIntensity: 1.5 }),
  led: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 3.2) }),
};

// ---------- room ----------
const room = new THREE.Group(); scene.add(room);
const floorM = pbrTex('wood_floor', 4, 4, { metalness: 0 }); floorM.metalnessMap = null;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), floorM); floor.rotation.x = -Math.PI / 2; floor.position.z = 1.5; floor.receiveShadow = true; room.add(floor);
const wallM = pbrTex('white_plaster_02', 3, 1.5, { metalness: 0, color: 0xf6f1e8, normalScale: new THREE.Vector2(0.15, 0.15) }); wallM.metalnessMap = null; wallM.map = null; wallM.aoMap = null; wallM.roughnessMap = null; wallM.roughness = 0.85;
const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.2), wallM); at(back, 0, 1.6, -0.66); back.receiveShadow = true; room.add(back);
const left = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), wallM); left.rotation.y = Math.PI / 2; at(left, -2.6, 1.6, 1.5); left.receiveShadow = true; room.add(left);
const right = left.clone(); right.rotation.y = -Math.PI / 2; at(right, 3.4, 1.6, 1.5); room.add(right);
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.9 })); ceil.rotation.x = Math.PI / 2; at(ceil, 0, 2.75, 1.5); room.add(ceil);
// backsplash tiles
const tileM = pbrTex('long_white_tiles', 3.1, 0.55, { metalness: 0, roughness: 1, clearcoat: 0.5, clearcoatRoughness: 0.15 }); tileM.metalnessMap = null;
const splash = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 0.56), tileM); at(splash, 0.325, 1.18, -0.655); splash.receiveShadow = true; room.add(splash);

// ---------- counters ----------
const CT = 0.9, DEPTH = 0.62, Z0 = -0.65; // counter top height, depth, back wall z
const topM = new THREE.MeshPhysicalMaterial({ color: 0xe9e6df, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.1 });
const STOVE_X = 0.25, STOVE_W = 0.5;
function runCabinets(x0, x1) {
  const g = new THREE.Group(); const w = x1 - x0, cx = (x0 + x1) / 2, cz = Z0 + DEPTH / 2;
  g.add(at(box(w, 0.1, DEPTH - 0.06, M.rubber, 0), cx, 0.05, cz - 0.03));
  g.add(at(box(w, CT - 0.14, DEPTH - 0.02, M.carcass, 0), cx, 0.1 + (CT - 0.14) / 2, cz - 0.01));
  const n = Math.max(1, Math.round(w / 0.6)), dw = w / n;
  for (let i = 0; i < n; i++) {
    const dx = x0 + dw * (i + 0.5);
    g.add(at(box(dw - 0.006, 0.17, 0.02, M.cab, 0.006), dx, CT - 0.04 - 0.095, Z0 + DEPTH + 0.0));
    g.add(at(box(dw - 0.006, CT - 0.37, 0.02, M.cab, 0.006), dx, 0.1 + (CT - 0.37) / 2 + 0.005, Z0 + DEPTH));
    const hb = box(0.16, 0.012, 0.012, M.handle, 0.005); g.add(at(hb, dx, CT - 0.12, Z0 + DEPTH + 0.025));
    const hv = box(0.012, 0.14, 0.012, M.handle, 0.005); g.add(at(hv, dx + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), CT - 0.36, Z0 + DEPTH + 0.025));
  }
  const top = box(w + 0.0, 0.035, DEPTH + 0.025, topM, 0.004); g.add(at(top, cx, CT - 0.0175, cz + 0.0125));
  // uppers
  const un = Math.max(1, Math.round(w / 0.55)), uw = w / un;
  for (let i = 0; i < un; i++) {
    const ux = x0 + uw * (i + 0.5);
    g.add(at(box(uw - 0.004, 0.72, 0.34, M.cabUpper, 0.006), ux, 1.86, Z0 + 0.17));
    g.add(at(box(0.012, 0.13, 0.012, M.handle, 0.005), ux + (i % 2 ? 1 : -1) * (uw / 2 - 0.05), 1.58, Z0 + 0.35));
  }
  room.add(g);
}
runCabinets(-1.25, STOVE_X - STOVE_W / 2);
runCabinets(STOVE_X + STOVE_W / 2, 1.9);
// window left of the run
const winX = -1.85, winY = 1.55;
room.add(at(box(0.9, 1.1, 0.06, M.frame, 0.01), winX, winY, Z0 + 0.0));
const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.25, 2.3) })); at(glass, winX, winY, Z0 + 0.035); room.add(glass);
room.add(at(box(0.03, 1.02, 0.03, M.frame, 0.005), winX, winY, Z0 + 0.04));
room.add(at(box(0.82, 0.03, 0.03, M.frame, 0.005), winX, winY + 0.1, Z0 + 0.04));
room.add(at(box(1.0, 0.03, 0.18, M.cabUpper, 0.005), winX, winY - 0.57, Z0 + 0.09));
// range hood
const hood = new THREE.Group();
hood.add(at(box(0.62, 0.14, 0.5, M.brushed, 0.01), STOVE_X, 1.62, Z0 + 0.25));
const chim = box(0.28, 0.95, 0.24, M.brushed, 0.006); hood.add(at(chim, STOVE_X, 2.2, Z0 + 0.12));
hood.add(at(box(0.5, 0.004, 0.36, M.led, 0), STOVE_X, 1.548, Z0 + 0.27));
room.add(hood);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0xfff4e6, 0x3b2f25, 0.15); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
sun.position.set(-3.8, 3.6, 2.6); sun.target.position.set(0.2, 0.9, -0.2); scene.add(sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.02; sun.shadow.radius = 6;
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 12 }); scene.add(sun);
const hoodSpot = new THREE.SpotLight(0xfff2de, 2.2, 3, 0.95, 0.8, 1.6); hoodSpot.position.set(STOVE_X, 1.54, Z0 + 0.27); hoodSpot.target.position.set(STOVE_X, 0.8, Z0 + 0.3);
hoodSpot.castShadow = true; hoodSpot.shadow.mapSize.set(2048, 2048); hoodSpot.shadow.bias = -0.0003; hoodSpot.shadow.radius = 4; scene.add(hoodSpot, hoodSpot.target);
const fill = new THREE.PointLight(0xffe6c8, 1.2, 6, 2); fill.position.set(1.2, 2.4, 2.2); scene.add(fill);
const burnerGlow = new THREE.PointLight(0xff5a1e, 0.0, 0.8, 2); scene.add(burnerGlow);

// ---------- loading ----------
async function load() {
  const hdr = await new HDRLoader().loadAsync(A + 'hdri/' + (P.get('hdri') || 'kiara_interior') + '_2k.hdr');
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(hdr).texture; scene.environmentIntensity = +(P.get('env') || 0.55);
  scene.background = new THREE.Color(0x222222);

  const stoveTopY = { v: 0.86 };
  await glb('models/electric_stove/electric_stove.gltf', (s) => { s.position.set(STOVE_X, 0, Z0 + 0.31); });
  // pot on front-right burner, pan held by robot
  await glb('models/pot_enamel_01/pot_enamel_01.gltf', (s) => { s.position.set(STOVE_X - 0.11, 0.86 - 0.129, Z0 + 0.42); s.scale.setScalar(1.1); });
  await glb('models/wooden_cutting_board/wooden_cutting_board.gltf', (s) => { s.position.set(-0.55, CT, Z0 + 0.33); s.rotation.y = 0.15; });
  await glb('models/lemon/lemon.gltf', (s) => { s.position.set(-0.42, CT + 0.02, Z0 + 0.36); });
  await glb('models/yellow_onion/yellow_onion.gltf', (s) => { s.position.set(-0.68, CT + 0.02, Z0 + 0.3); });
  await glb('models/wooden_bowl_01/wooden_bowl_01.gltf', (s) => { s.position.set(-0.95, CT, Z0 + 0.3); });
  await glb('models/food_avocado_01/food_avocado_01.gltf', (s) => { s.position.set(-0.93, CT + 0.03, Z0 + 0.3); });
  await glb('models/food_apple_01/food_apple_01.gltf', (s) => { s.position.set(-0.99, CT + 0.03, Z0 + 0.33); });
  await glb('models/jug_01/jug_01.gltf', (s) => { s.position.set(-1.12, CT, Z0 + 0.15); });
  await glb('models/vintage_electric_kettle/vintage_electric_kettle.gltf', (s) => { s.position.set(1.55, CT, Z0 + 0.22); s.rotation.y = -0.5; });
  await glb('models/potted_plant_01/potted_plant_01.gltf', (s) => { s.position.set(1.75, CT, Z0 + 0.2); s.scale.setScalar(0.8); });
  await glb('models/wooden_spoon/wooden_spoon.gltf', (s) => { s.position.set(-0.5, CT + 0.03, Z0 + 0.5); s.rotation.y = 1.2; });
  for (const lx of [-0.9, 1.3]) { const l = new THREE.PointLight(0xffc98a, 1.6, 4, 2); l.position.set(lx, 1.6, 0.55); scene.add(l); }

  // ---------- person (Ready Player Me avatar) ----------
  const person = await glb('models/rpm.glb', (s) => { s.position.set(STOVE_X - 0.1, 0, 0.17); s.rotation.y = Math.PI + 0.22; });
  const bones = {}; person.scene.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isMesh && o.material) {
      const n = o.material.name;
      if (n === 'Wolf3D_Headwear') o.visible = false;
      if (n === 'Wolf3D_Outfit_Top') { o.material.map = null; o.material.color.set(0x34404f); o.material.roughness = 0.9; }
      if (n === 'Wolf3D_Outfit_Bottom') { o.material.map = null; o.material.color.set(0x2b2f36); o.material.roughness = 0.85; }
    } });
  window.__bones = bones;
  person.scene.updateMatrixWorld(true);
  const handT = new THREE.Vector3(...(JSON.parse(P.get('hand') || 'null') || [STOVE_X + 0.07, 0.95, Z0 + 0.26]));
  twoBone(bones.RightArm, bones.RightForeArm, bones.RightHand, handT, new THREE.Vector3(0.6, -1, 0.5));
  twoBone(bones.LeftArm, bones.LeftForeArm, bones.LeftHand, new THREE.Vector3(STOVE_X - 0.52, 0.92, 0.1), new THREE.Vector3(-0.5, -1, 0.6));
  aim(bones.RightHand, bones.RightHandMiddle1, new THREE.Vector3(0.25, -0.3, -1));
  aim(bones.LeftHand, bones.LeftHandMiddle1, new THREE.Vector3(0.1, -0.6, -0.5));
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (const k of [1, 2, 3]) { const b = bones['RightHand' + f + k]; if (b) b.rotateX(+(P.get('curl') || 0.22)); }
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (const k of [1, 2, 3]) { const b = bones['LeftHand' + f + k]; if (b) b.rotateX(0.45); }
  for (const n of ['Spine', 'Spine1']) bones[n] && bones[n].rotateX(0.07);
  lookAtBone(bones.Head, new THREE.Vector3(STOVE_X - 0.1, 0.9, Z0 + 0.45));
  window.__person = person.scene;

  // ---------- robot: Panda on a mobile base ----------
  const panda = await buildPanda(A + 'panda/', M);
  const robot = new THREE.Group(); scene.add(robot);
  const RB = { x: STOVE_X + 0.82, z: 0.12, yaw: Math.PI / 2 + 0.5 };
  window.__home = !!P.get('home');
  robot.position.set(RB.x, 0, RB.z); robot.rotation.y = RB.yaw;
  const baseH = 0.74;
  robot.add(at(box(0.6, 0.24, 0.54, M.white, 0.03), 0, 0.17, 0)); robot.add(at(box(0.5, 0.012, 0.44, M.black, 0.004), 0, 0.295, 0));
  robot.add(at(box(0.64, 0.06, 0.58, M.rubber, 0.025), 0, 0.06, 0));
  const ring = new THREE.Mesh(new THREE.BoxGeometry(0.625, 0.012, 0.565), M.led); at(ring, 0, 0.12, 0); robot.add(ring);
  robot.add(at(box(0.22, baseH - 0.3, 0.22, M.off_white, 0.02), 0.04, 0.3 + (baseH - 0.3) / 2, 0));
  // sensor mast + head camera
  robot.add(at(box(0.04, 1.05, 0.04, M.black, 0.01), -0.2, baseH + 0.52, 0.2));
  const head = new THREE.Group(); at(head, -0.2, baseH + 1.08, 0.2); robot.add(head);
  head.add(box(0.2, 0.07, 0.07, M.black, 0.02));
  for (const s of [-0.06, 0.06]) { const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 32), new THREE.MeshPhysicalMaterial({ color: 0x05070a, roughness: 0.05, clearcoat: 1 })); lens.rotation.x = Math.PI / 2; at(lens, s, 0, 0.036); head.add(lens); }
  const recLed = new THREE.Mesh(new THREE.SphereGeometry(0.006, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.3, 0.2) })); at(recLed, 0, 0.022, 0.036); head.add(recLed);
  panda.root.position.set(0.08, baseH, 0.0); robot.add(panda.root);
  panda.root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  robot.updateMatrixWorld(true);
  head.lookAt(new THREE.Vector3(STOVE_X, 0.9, Z0 + 0.3)); head.rotateY(Math.PI);

  // pan attached to hand
  const pan = await glb('models/brass_pan_01/brass_pan_01.gltf', (s) => { s.scale.setScalar(1.35); });
  pan.scene.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.map = null; o.material.color = new THREE.Color(0.09, 0.09, 0.095); o.material.metalness = 0.7; o.material.roughness = 0.42; } });
  const grip = new THREE.Object3D(); panda.tcp.add(grip);
  // pan basis in tcp frame: pan_x->+y, pan_y->-z, pan_z->-x ; handle grip point at pan local (0,0.035,-0.27)*s
  const Mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0));
  grip.quaternion.setFromRotationMatrix(Mx);
  const gp = new THREE.Vector3(0, 0.03, -0.27).multiplyScalar(1.35); grip.position.copy(gp.clone().applyQuaternion(grip.quaternion).negate());
  grip.add(pan.scene); pan.scene.position.set(0, 0, 0); pan.scene.scale.setScalar(1.35);

  // IK: pan centre over back-left burner, slightly above
  const panTarget = new THREE.Vector3(STOVE_X + 0.13, 0.86 + 0.21, Z0 + 0.2).add(new THREE.Vector3(...(JSON.parse(P.get('pt') || '[0,0,0]'))));
  // tcp world orientation: z down, x toward +world X rotated a bit toward robot
  const ang = +(P.get('pa') || -0.35);
  const xw = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang)), zw = new THREE.Vector3(0, -1, 0), yw = zw.clone().cross(xw);
  const tq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xw, yw, zw));
  const gripWorld = panTarget.clone().add(xw.clone().multiplyScalar(0.27 * 1.35)).add(new THREE.Vector3(0, 0.05, 0));
  const res = panda.ik(gripWorld, tq, [0, 0.2, 0, -1.8, 0, 2.0, 0.8]);
  panda.set(res.q, 0.012);
  window.__handT = handT; window.__panT = panTarget;
  if (P.get('home')) { panda.set(JSON.parse(P.get('hq') || '[1.5, -0.7, 0, -2.7, 0, 2.0, 0.8]'), 0.012); pan.scene.visible = !!P.get('panvis'); }
  console.log('ik err', res.err, JSON.stringify(res.q.map((v) => +v.toFixed(3))));
  window.__ikErr = res.err;
  burnerGlow.position.set(STOVE_X + 0.11, 0.92, Z0 + 0.19); burnerGlow.intensity = 0.0;

  window.__scene = { person: person.scene, robot, pan: pan.scene, head };
}

function aim(bone, child, dirWorld) {
  bone.parent.updateMatrixWorld(true); bone.updateMatrixWorld(true);
  const a = bone.getWorldPosition(new THREE.Vector3()), b = child.getWorldPosition(new THREE.Vector3());
  const cur = b.sub(a).normalize(), tgt = dirWorld.clone().normalize();
  const qw = new THREE.Quaternion().setFromUnitVectors(cur, tgt);
  const bw = bone.getWorldQuaternion(new THREE.Quaternion()); const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pw.invert().multiply(qw.multiply(bw))); bone.updateMatrixWorld(true);
}
function twoBone(up, lo, hand, T, pole) {
  up.updateMatrixWorld(true);
  const S = up.getWorldPosition(new THREE.Vector3()), E = lo.getWorldPosition(new THREE.Vector3()), Hh = hand.getWorldPosition(new THREE.Vector3());
  const a = S.distanceTo(E), b = E.distanceTo(Hh); const d = Math.min(a + b - 1e-3, S.distanceTo(T));
  const dir = T.clone().sub(S).normalize(); const pl = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
  const Ep = S.clone().add(dir.clone().multiplyScalar(x)).add(pl.multiplyScalar(h));
  aim(up, lo, Ep.clone().sub(S)); aim(lo, hand, T.clone().sub(Ep));
}
function lookAtBone(head, target) {
  head.updateMatrixWorld(true); const p = head.getWorldPosition(new THREE.Vector3());
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
  const want = target.clone().sub(p).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(fwd, want);
  const qq = new THREE.Quaternion().slerp(q, 0.7); const bw = head.getWorldQuaternion(new THREE.Quaternion()); const pw = head.parent.getWorldQuaternion(new THREE.Quaternion());
  head.quaternion.copy(pw.invert().multiply(qq.multiply(bw)));
}
// Mixamo pose from T-pose. Values are local euler offsets (radians) applied on top of bind pose.
const DEFAULT_POSE = {
  LeftArm: [0, 0, -1.25], LeftForeArm: [0, 0, 0], RightArm: [0.15, -0.35, 0.55], RightForeArm: [0, -1.1, 0],
  RightHand: [0, 0, 0.2], LeftHand: [0, 0, 0], Spine: [0.08, 0, 0], Spine1: [0.04, 0, 0], Neck: [0.1, 0, 0], Head: [0.25, -0.25, 0],
};
function poseHuman(b, over) {
  const pose = { ...DEFAULT_POSE, ...(over || {}) };
  for (const [k, e] of Object.entries(pose)) { const bone = b[k]; if (!bone) continue; bone.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...e))); }
}

// ---------- shots ----------
const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.05, 50); camera.filmGauge = 35;
const SHOTS = {
  wide: { pos: [-1.2, 1.55, 3.1], look: [0.35, 1.0, -0.2], fov: 38, focus: 3.0, ap: 0.0 },
  medium: { pos: [1.2, 1.45, 1.85], look: [0.2, 1.0, -0.3], fov: 32, focus: 2.1, ap: 0.0015 },
  close: { pos: [0.95, 1.28, 0.42], look: [0.33, 0.98, -0.43], fov: 30, focus: 1.02, ap: 0.008 },
  headcam: { pos: null, fov: 54 },
};
const shot = SHOTS[SHOT] || SHOTS.wide;
if (P.get('cam')) { const c = JSON.parse(P.get('cam')); Object.assign(shot, c); }

await load();
if (SHOT === 'headcam') {
  const h = window.__scene.head; const p = new THREE.Vector3(); h.getWorldPosition(p);
  camera.position.copy(p).add(new THREE.Vector3(0, 0, 0)); camera.lookAt(STOVE_X - 0.12, 0.9, Z0 + 0.38); camera.fov = shot.fov;
  if (P.get('noperson')) window.__scene.person.visible = false;
  if (P.get('norobotarm')) {}
} else {
  camera.position.fromArray(shot.pos); camera.lookAt(new THREE.Vector3(...shot.look)); camera.fov = shot.fov;
  if (P.get('noperson')) window.__scene.person.visible = false;
}
camera.updateProjectionMatrix();

// ---------- post ----------
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
if (!P.get('noao')) {
  const gtao = new GTAOPass(scene, camera, W, H);
  gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: 16 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  gtao.blendIntensity = +(P.get('ao') || 0.85);
  composer.addPass(gtao);
}
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.18, 0.35, 1.6));
if (shot.ap > 0) composer.addPass(new BokehPass(scene, camera, { focus: shot.focus, aperture: shot.ap, maxblur: 0.006 }));
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uVig: { value: 0.22 }, uGrain: { value: 0.022 }, uSensor: { value: P.get('sensor') ? 1 : 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uGrain, uSensor; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      vec3 c;
      if (uSensor > 0.5) { // cheap robot camera: chromatic offset, barrel, lower contrast, cool cast
        vec2 d = uv - 0.5; uv = 0.5 + d * (1.0 + 0.06 * dot(d,d));
        c = vec3(texture2D(tDiffuse, uv + d*0.004).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - d*0.004).b);
        c = mix(vec3(dot(c, vec3(0.3,0.59,0.11))), c, 0.75) * vec3(0.95,1.0,1.05);
      } else c = texture2D(tDiffuse, uv).rgb;
      c = mix(c, c*c*(3.0-2.0*c), 0.12);
      c *= vec3(1.02, 1.0, 0.97);
      vec2 d = (vUv - 0.5) * vec2(1.5, 1.0);
      c *= 1.0 - uVig * smoothstep(0.3, 1.0, length(d));
      c += (h(gl_FragCoord.xy) - 0.5) * (uGrain + uSensor * 0.04);
      gl_FragColor = vec4(clamp(c,0.0,1.0),1.0);
    }`,
});
composer.addPass(grade);
composer.render();
const pr = (v) => { const q = v.clone().project(camera); return [Math.round((q.x + 1) / 2 * 1920), Math.round((1 - q.y) / 2 * 1080)]; };
console.log('MARKS ' + JSON.stringify({ hand: pr(window.__handT), pan: pr(window.__panT) }));
window.__ready = true;
