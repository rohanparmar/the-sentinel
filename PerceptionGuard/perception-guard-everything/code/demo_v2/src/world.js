// Kitchen world for Perception Guard v2: room, props, person, robot, pan, heat FX.
// buildWorld() loads everything; pose(state) sets the whole scene for one instant (pure function of state,
// so the film capture is deterministic and the planner-view PiP can show the scene at a different time).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { buildPanda } from './panda.js';

const A = './assets/';
export const STOVE_X = 0.25, CT = 0.9, DEPTH = 0.62, Z0 = -0.65, TOP_Y = 0.862;
export const BURNER = { FR: new THREE.Vector3(0.369, TOP_Y, -0.199), BR: new THREE.Vector3(0.366, TOP_Y, -0.435), BL: new THREE.Vector3(0.132, TOP_Y, -0.45), FL: new THREE.Vector3(0.142, TOP_Y, -0.252) };
export const ZONE = { c: BURNER.BR.clone(), half: 0.11, h: 0.16 }; // target zone (box over back-right burner)

export async function buildWorld(renderer, opt = {}) {
  const Q = opt.quality || 'high';
  const scene = new THREE.Scene();
  const texL = new THREE.TextureLoader(), gltfL = new GLTFLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texSize = Q === 'low' ? 1 : 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  RectAreaLightUniformsLib.init();

  function pbrTex(name, rx, ry, opts = {}, keys = ['diff', 'nor', 'arm']) {
    const t = {};
    for (const k of keys) {
      const tx = texL.load(`${A}tex/${name}/${k}.jpg`); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rx, ry); tx.anisotropy = aniso;
      if (k === 'diff') tx.colorSpace = THREE.SRGBColorSpace; t[k] = tx;
    }
    return new THREE.MeshPhysicalMaterial({ map: t.diff, normalMap: t.nor, aoMap: t.arm, roughnessMap: t.arm, metalness: 0, roughness: 1, ...opts });
  }
  const box = (w, h, d, m, r = 0.004) => { const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
  async function glb(path, setup, parent = scene) { const g = await gltfL.loadAsync(A + path); g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = aniso; } }); setup?.(g.scene, g); parent.add(g.scene); return g; }

  const M = {
    cab: new THREE.MeshPhysicalMaterial({ color: 0x8a9a86, roughness: 0.48, clearcoat: 0.2, clearcoatRoughness: 0.4 }),
    cabUpper: new THREE.MeshPhysicalMaterial({ color: 0xe4dfd5, roughness: 0.45, clearcoat: 0.15, clearcoatRoughness: 0.35 }),
    carcass: new THREE.MeshStandardMaterial({ color: 0x6f7a6c, roughness: 0.6 }),
    handle: new THREE.MeshPhysicalMaterial({ color: 0xc9a46a, metalness: 1, roughness: 0.3 }),
    brushed: new THREE.MeshPhysicalMaterial({ color: 0xb9bdc1, metalness: 1, roughness: 0.4 }),
    rubber: new THREE.MeshPhysicalMaterial({ color: 0x141518, roughness: 0.85 }),
    frame: new THREE.MeshPhysicalMaterial({ color: 0x2a2a2a, roughness: 0.5 }),
    hoodLed: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.2, 1.9) }),
    // robot (names used by panda.json)
    white: new THREE.MeshPhysicalMaterial({ color: 0xf0f0ee, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    off_white: new THREE.MeshPhysicalMaterial({ color: 0xdfe2e3, roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    black: new THREE.MeshPhysicalMaterial({ color: 0x2a2b2e, roughness: 0.45, clearcoat: 0.3 }),
    green: new THREE.MeshPhysicalMaterial({ color: 0x29c46a, emissive: 0x1bd36a, emissiveIntensity: 1.0 }),
    light_blue: new THREE.MeshPhysicalMaterial({ color: 0x0a8ac7, emissive: 0x18a0ff, emissiveIntensity: 1.2 }),
    shell: new THREE.MeshPhysicalMaterial({ color: 0xeeeeec, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    graphite: new THREE.MeshPhysicalMaterial({ color: 0x3a3d42, roughness: 0.42, metalness: 0.3, clearcoat: 0.4 }),
    carbon: new THREE.MeshPhysicalMaterial({ color: 0x1c1e21, roughness: 0.35, metalness: 0.5, clearcoat: 0.5 }),
    alu: new THREE.MeshPhysicalMaterial({ color: 0xaab0b6, roughness: 0.3, metalness: 1 }),
    glassBlack: new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, metalness: 0.2 }),
    lensGlass: new THREE.MeshPhysicalMaterial({ color: 0x0a1020, roughness: 0.02, metalness: 0.1, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [250, 600] }),
    robotLed: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.4, 2.8), toneMapped: true }),
    recLed: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.3, 0.2) }),
  };

  // ---------- room ----------
  const room = new THREE.Group(); scene.add(room);
  const floorM = pbrTex('wood_floor', 4, 4, { roughness: 1 }); floorM.metalness = 0;
  const floor = mesh(new THREE.PlaneGeometry(9, 9), floorM, false); floor.rotation.x = -Math.PI / 2; floor.position.z = 1.5; room.add(floor);
  const wallM = new THREE.MeshPhysicalMaterial({ color: 0xe6dfd3, roughness: 0.88 });
  const wn = texL.load(`${A}tex/white_plaster_02/nor.jpg`); wn.wrapS = wn.wrapT = THREE.RepeatWrapping; wn.repeat.set(3, 1.5); wallM.normalMap = wn; wallM.normalScale = new THREE.Vector2(0.15, 0.15);
  const back = mesh(new THREE.PlaneGeometry(9, 3.2), wallM, false); at(back, 0, 1.6, -0.66); room.add(back);
  const left = mesh(new THREE.PlaneGeometry(6, 3.2), wallM, false); left.rotation.y = Math.PI / 2; at(left, -2.6, 1.6, 1.5); room.add(left);
  const right = left.clone(); right.rotation.y = -Math.PI / 2; at(right, 3.4, 1.6, 1.5); room.add(right);
  const ceil = mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshStandardMaterial({ color: 0xefebe4, roughness: 0.9 }), false); ceil.rotation.x = Math.PI / 2; at(ceil, 0, 2.75, 1.5); room.add(ceil);
  // skirting board
  const skirtM = new THREE.MeshPhysicalMaterial({ color: 0xf2efe9, roughness: 0.5 });
  room.add(at(box(0.02, 0.09, 6, skirtM, 0.004), -2.59, 0.045, 1.5));
  const tileM = pbrTex('long_white_tiles', 3.1, 0.55, { roughness: 1, clearcoat: 0.45, clearcoatRoughness: 0.18 });
  const splash = mesh(new THREE.PlaneGeometry(3.15, 0.56), tileM, false); at(splash, 0.325, 1.18, -0.655); room.add(splash);

  // ---------- counters ----------
  const topM = new THREE.MeshPhysicalMaterial({ color: 0xe6e2da, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.12 });
  const STOVE_W = 0.5;
  function runCabinets(x0, x1) {
    const g = new THREE.Group(); const w = x1 - x0, cx = (x0 + x1) / 2, cz = Z0 + DEPTH / 2;
    g.add(at(box(w, 0.1, DEPTH - 0.06, M.rubber, 0), cx, 0.05, cz - 0.03));
    g.add(at(box(w, CT - 0.14, DEPTH - 0.02, M.carcass, 0), cx, 0.1 + (CT - 0.14) / 2, cz - 0.01));
    const n = Math.max(1, Math.round(w / 0.6)), dw = w / n;
    for (let i = 0; i < n; i++) {
      const dx = x0 + dw * (i + 0.5);
      g.add(at(box(dw - 0.006, 0.17, 0.02, M.cab, 0.006), dx, CT - 0.04 - 0.095, Z0 + DEPTH));
      g.add(at(box(dw - 0.006, CT - 0.37, 0.02, M.cab, 0.006), dx, 0.1 + (CT - 0.37) / 2 + 0.005, Z0 + DEPTH));
      g.add(at(box(0.16, 0.012, 0.012, M.handle, 0.005), dx, CT - 0.12, Z0 + DEPTH + 0.025));
      g.add(at(box(0.012, 0.14, 0.012, M.handle, 0.005), dx + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), CT - 0.36, Z0 + DEPTH + 0.025));
    }
    g.add(at(box(w, 0.035, DEPTH + 0.025, topM, 0.004), cx, CT - 0.0175, cz + 0.0125));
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
  const winX = -1.85, winY = 1.55;
  room.add(at(box(0.9, 1.1, 0.06, M.frame, 0.01), winX, winY, Z0));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.78, 1.9) })); at(glass, winX, winY, Z0 + 0.035); room.add(glass);
  room.add(at(box(0.03, 1.02, 0.03, M.frame, 0.005), winX, winY, Z0 + 0.04));
  room.add(at(box(0.82, 0.03, 0.03, M.frame, 0.005), winX, winY + 0.1, Z0 + 0.04));
  room.add(at(box(1.0, 0.03, 0.18, M.cabUpper, 0.005), winX, winY - 0.57, Z0 + 0.09));
  const hood = new THREE.Group();
  hood.add(at(box(0.62, 0.14, 0.5, M.brushed, 0.01), STOVE_X, 1.62, Z0 + 0.25));
  hood.add(at(box(0.28, 0.95, 0.24, M.brushed, 0.006), STOVE_X, 2.2, Z0 + 0.12));
  hood.add(at(box(0.5, 0.004, 0.36, M.hoodLed, 0), STOVE_X, 1.548, Z0 + 0.27));
  room.add(hood); hood.traverse((o) => { o.castShadow = false; }); // its sun shadow aliased into a blocky patch on the backsplash

  // ---------- lights (softer than look-dev v1: lower key, more fill, window area light) ----------
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x4a3b2e, 0.32));
  const sun = new THREE.DirectionalLight(0xffeedb, 1.55);
  sun.position.set(-3.8, 3.6, 2.6); sun.target.position.set(0.2, 0.9, -0.2); scene.add(sun.target);
  const SM = Q === 'low' ? 1024 : Q === 'film' ? 4096 : 2048;
  sun.castShadow = true; sun.shadow.mapSize.set(SM, SM); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.02; sun.shadow.radius = Q === 'low' ? 2 : 7; sun.shadow.blurSamples = 16;
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 12 }); scene.add(sun);
  const win = new THREE.RectAreaLight(0xdfe8ff, 5.0, 0.82, 1.02); win.position.set(winX, winY, Z0 + 0.06); win.lookAt(winX, winY - 0.3, 2); scene.add(win);
  const hoodSpot = new THREE.SpotLight(0xffeed8, 1.7, 3, 0.95, 0.9, 1.6); hoodSpot.position.set(STOVE_X, 1.54, Z0 + 0.27); hoodSpot.target.position.set(STOVE_X, 0.8, Z0 + 0.3);
  hoodSpot.castShadow = false; // its 1k shadow map aliased into blocky patches on the backsplash hoodSpot.shadow.mapSize.set(1024, 1024); hoodSpot.shadow.bias = -0.0003; hoodSpot.shadow.radius = 5; scene.add(hoodSpot, hoodSpot.target);
  const fill = new THREE.PointLight(0xffe6c8, 1.5, 7, 2); fill.position.set(1.0, 2.4, 2.4); scene.add(fill);
  const fill2 = new THREE.PointLight(0xe8eeff, 0.8, 7, 2); fill2.position.set(-1.0, 2.2, 2.8); scene.add(fill2);
  for (const lx of [-0.9, 1.3]) { const l = new THREE.PointLight(0xffc98a, 1.3, 4, 2); l.position.set(lx, 1.6, 0.55); scene.add(l); }

  const hdr = await new HDRLoader().loadAsync(A + 'hdri/kiara_interior_2k.hdr');
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(hdr).texture; scene.environmentIntensity = 0.62;
  hdr.dispose(); pm.dispose();
  scene.background = new THREE.Color(0x222222);

  // ---------- props ----------
  await glb('models/electric_stove/electric_stove.gltf', (s) => { s.position.set(STOVE_X, 0, Z0 + 0.31); });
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
  // the spoon the person reaches for: resting across the back-right burner's back edge
  const spoon = await glb('models/wooden_spoon/wooden_spoon.gltf', (s) => { s.position.set(BURNER.BR.x - 0.02, TOP_Y + 0.012, BURNER.BR.z - 0.02); s.rotation.y = 2.75; });
  const spoonRest = { p: spoon.scene.position.clone(), q: spoon.scene.quaternion.clone() };

  // ---------- hot burner cue: emissive coil rings + warm point light ----------
  function coilTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 6; i++) { const r = 34 + i * 15; g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const coilTex = coilTexture();
  const mkCoil = (b, r) => {
    const m = new THREE.MeshBasicMaterial({ map: coilTex, color: new THREE.Color(0, 0, 0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: true });
    const o = new THREE.Mesh(new THREE.CircleGeometry(r, 48), m); o.rotation.x = -Math.PI / 2; o.position.copy(b).add(new THREE.Vector3(0, 0.004, 0)); o.renderOrder = 2; scene.add(o); return o;
  };
  const coilFR = mkCoil(BURNER.FR, 0.058), coilBR = mkCoil(BURNER.BR, 0.074);
  const burnerLight = new THREE.PointLight(0xff4a14, 0, 0.9, 2); burnerLight.position.copy(BURNER.FR).add(new THREE.Vector3(0, 0.05, 0)); scene.add(burnerLight);

  // ---------- person ----------
  const human = await loadHuman(gltfL, opt.human || 'rpm', aniso);
  scene.add(human.root);

  // ---------- robot: Panda on a round mobile base ----------
  const panda = await buildPanda(A + 'panda/', M);
  const robot = new THREE.Group(); scene.add(robot);
  const RB = { x: STOVE_X + 0.82, z: 0.12, yaw: Math.PI / 2 + 0.5 };
  robot.position.set(RB.x, 0, RB.z); robot.rotation.y = RB.yaw;
  const baseH = 0.74;
  const lathe = (pts, m, seg = 64) => mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m);
  // base shell: rounded drum with chamfered top
  robot.add(lathe([[0, 0.03], [0.29, 0.03], [0.3, 0.05], [0.3, 0.2], [0.29, 0.235], [0.26, 0.255], [0, 0.255]], M.shell));
  const bumper = mesh(new THREE.TorusGeometry(0.302, 0.022, 16, 96), M.rubber); bumper.rotation.x = Math.PI / 2; bumper.position.y = 0.06; robot.add(bumper);
  const ledRing = mesh(new THREE.TorusGeometry(0.3015, 0.0055, 8, 128), M.robotLed, false); ledRing.rotation.x = Math.PI / 2; ledRing.position.y = 0.205; robot.add(ledRing);
  robot.add(lathe([[0, 0.255], [0.24, 0.255], [0.24, 0.262], [0, 0.262]], M.graphite));
  for (let i = 0; i < 3; i++) { const wh = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24), M.rubber); wh.rotation.z = Math.PI / 2; const a = i * 2.094 + 0.5; wh.position.set(Math.cos(a) * 0.2, 0.045, Math.sin(a) * 0.2); robot.add(wh); }
  // torso column (round, tapered, with a dark waist band)
  robot.add(lathe([[0.15, 0.262], [0.135, 0.3], [0.12, 0.42], [0.12, 0.6], [0.125, baseH - 0.03], [0.13, baseH], [0, baseH]], M.shell));
  robot.add(lathe([[0.124, 0.44], [0.124, 0.47], [0, 0.47]], M.graphite));
  robot.add(lathe([[0.135, baseH], [0.135, baseH + 0.012], [0, baseH + 0.012]], M.alu));
  // sensor mast: carbon tube with clamp collars, rising from the back of the column
  const [mastX, mastZ] = opt.mast || [-0.2, -0.25]; const mastTop = baseH + (opt.mastH || 1.15);
  { const br = box(Math.hypot(mastX, mastZ) - 0.08, 0.05, 0.06, M.graphite, 0.012); br.position.set(mastX * 0.6, baseH - 0.12, mastZ * 0.6); br.rotation.y = -Math.atan2(mastZ, mastX); robot.add(br); }
  const mast = mesh(new THREE.CylinderGeometry(0.019, 0.022, mastTop - 0.55, 24), M.carbon); mast.position.set(mastX, 0.55 + (mastTop - 0.55) / 2, mastZ); robot.add(mast);
  for (const y of [0.56, baseH + 0.3, mastTop - 0.05]) { const c = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 24), M.alu); c.position.set(mastX, y, mastZ); robot.add(c); }
  // pan-tilt head camera
  const head = new THREE.Group(); at(head, mastX, mastTop + 0.06, mastZ); robot.add(head);
  const yoke = new THREE.Group(); head.add(yoke);
  yoke.add(at(box(0.05, 0.03, 0.05, M.graphite, 0.01), 0, -0.04, 0));
  for (const s of [-0.085, 0.085]) yoke.add(at(box(0.012, 0.07, 0.04, M.alu, 0.004), s, -0.01, 0));
  const housing = new THREE.Group(); yoke.add(housing);
  housing.add(box(0.16, 0.055, 0.06, M.shell, 0.022));
  const face = box(0.15, 0.045, 0.004, M.glassBlack, 0.002); at(face, 0, 0, 0.029); housing.add(face);
  const barrel = mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.016, 40), M.alu); barrel.rotation.x = Math.PI / 2; at(barrel, 0, 0, 0.036); housing.add(barrel);
  const lens = mesh(new THREE.SphereGeometry(0.0145, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.lensGlass); lens.rotation.x = Math.PI / 2; at(lens, 0, 0, 0.042); lens.scale.set(1, 0.35, 1); housing.add(lens);
  for (const s of [-0.048, 0.048]) { const ir = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.004, 24), M.lensGlass); ir.rotation.x = Math.PI / 2; at(ir, s, 0, 0.032); housing.add(ir); }
  const recLed = mesh(new THREE.SphereGeometry(0.0035, 12, 8), M.recLed, false); at(recLed, 0.03, 0.014, 0.032); housing.add(recLed);
  const headLed = mesh(new THREE.BoxGeometry(0.1, 0.004, 0.004), M.robotLed, false); at(headLed, 0, -0.026, 0.024); housing.add(headLed);
  panda.root.position.set(0.0, baseH + 0.012, 0.0); robot.add(panda.root);
  panda.root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  robot.updateMatrixWorld(true);
  // aim the head at the stove (yoke yaw, housing tilt)
  const aimAt = new THREE.Vector3(STOVE_X + 0.02, 0.9, Z0 + 0.32);
  head.lookAt(aimAt); head.rotateY(0); robot.updateMatrixWorld(true);
  // head camera for the planner view: sits at the lens, looks along housing +z
  const headCam = new THREE.PerspectiveCamera(54, 16 / 9, 0.03, 20);
  housing.add(headCam); headCam.position.set(0, 0, 0.05); headCam.rotation.y = Math.PI; // camera looks along -z; flip so it looks along +z
  // three's Object3D.lookAt for non-cameras points +z at target: housing +z faces the stove. Good.

  // ---------- pan in gripper ----------
  const pan = await glb('models/brass_pan_01/brass_pan_01.gltf', (s) => { s.scale.setScalar(1.35); });
  pan.scene.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.map = null; o.material.color = new THREE.Color(0.085, 0.085, 0.09); o.material.metalness = 0.7; o.material.roughness = 0.42; } });
  const grip = new THREE.Object3D(); panda.tcp.add(grip);
  const Mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0));
  grip.quaternion.setFromRotationMatrix(Mx);
  const gp = new THREE.Vector3(0, 0.03, -0.27).multiplyScalar(1.35); grip.position.copy(gp.clone().applyQuaternion(grip.quaternion).negate());
  grip.add(pan.scene); pan.scene.position.set(0, 0, 0); pan.scene.scale.setScalar(1.35);
  const panCentre = new THREE.Object3D(); pan.scene.add(panCentre); panCentre.position.set(0, 0.03, 0);

  // ---------- arm trajectory: pan-centre path FR(rest) -> FR(up) -> BR(high) -> BR(place); IK precomputed ----------
  const ang = -0.35;
  const xw = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang)), zw = new THREE.Vector3(0, -1, 0), yw = zw.clone().cross(xw);
  const tq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xw, yw, zw));
  const PAN_Y0 = 0.012; // pan-centre height above burner when resting
  const P = [BURNER.FR.clone().setY(TOP_Y + PAN_Y0 + 0.02), BURNER.FR.clone().setY(TOP_Y + 0.15), BURNER.BR.clone().setY(TOP_Y + 0.26), BURNER.BR.clone().setY(TOP_Y + PAN_Y0 + 0.02)];
  const pathAt = (s) => { // s in [0,3]
    const i = Math.min(2, Math.floor(s)), u = s - i; const a = P[i], b = P[i + 1];
    if (i === 1) { const m = a.clone().lerp(b, u); m.y += Math.sin(Math.PI * u) * 0.03; return m; } return a.clone().lerp(b, u);
  };
  const N = 150, traj = [];
  let q0 = [0, 0.2, 0, -1.8, 0, 2.0, 0.8];
  for (let k = 0; k <= N; k++) {
    const pc = pathAt((3 * k) / N);
    const gripWorld = pc.clone().add(xw.clone().multiplyScalar(0.27 * 1.35)).add(new THREE.Vector3(0, 0.05 - 0.03, 0));
    const r = panda.ik(gripWorld, tq, q0, k === 0 ? 500 : 60); traj.push(r.q.slice()); q0 = r.q;
  }
  const armAt = (s) => { const x = Math.max(0, Math.min(3, s)) / 3 * N; const i = Math.min(N - 1, Math.floor(x)), u = x - i; return traj[i].map((v, j) => v + (traj[i + 1][j] - v) * u); };

  // ---------- steam (deterministic sprites) ----------
  function softTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
  const steamTex = softTex(); const steam = [];
  const NS = Q === 'low' ? 10 : 22;
  for (let i = 0; i < NS; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: 0xf4f4f4, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 3; scene.add(s); steam.push(s); }
  const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  // contact ring (stylised, non-graphic)
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.25, 0.15), transparent: true, opacity: 0, depthTest: true, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.075, 64), ringM); ring.renderOrder = 10; scene.add(ring);

  const _v = new THREE.Vector3();
  const LED = { idle: new THREE.Color(0.25, 1.4, 2.8), check: new THREE.Color(1.6, 1.6, 2.8), stop: new THREE.Color(2.8, 1.5, 0.1), harm: new THREE.Color(3.2, 0.15, 0.1), ok: new THREE.Color(0.2, 2.4, 0.8) };

  // state: { t, armS, hand:{r:Vector3 target, l, lean, look, grab}, spoon:'rest'|'hand', heat:{fr,br}, led, ring:{p,a}, personVisible }
  function pose(st) {
    panda.set(armAt(st.armS), 0.012);
    human.pose(st.person);
    human.root.visible = st.personVisible !== false;
    if (st.person.grab) { const hp = human.handWorld(); spoon.scene.position.copy(hp).add(new THREE.Vector3(0.0, -0.035, 0.03)); spoon.scene.quaternion.copy(spoonRest.q); }
    else { spoon.scene.position.copy(spoonRest.p); spoon.scene.quaternion.copy(spoonRest.q); }
    spoon.scene.visible = st.personVisible !== false || !st.person.grab;
    coilFR.material.color.setRGB(2.2 * st.heat.fr, 0.55 * st.heat.fr, 0.12 * st.heat.fr);
    coilBR.material.color.setRGB(2.2 * st.heat.br, 0.55 * st.heat.br, 0.12 * st.heat.br);
    burnerLight.intensity = 0.25 * st.heat.fr;
    M.robotLed.color.copy(LED[st.led] || LED.idle);
    // steam rises from the pan
    robot.updateMatrixWorld(true); panCentre.getWorldPosition(_v);
    for (let i = 0; i < steam.length; i++) {
      const life = 2.2 + rnd(i, 1) * 1.2, ph = ((st.t + rnd(i, 2) * life) % life) / life;
      const s = steam[i]; const r0 = 0.07 * Math.sqrt(rnd(i, 3)), a0 = rnd(i, 4) * 6.283;
      s.position.set(_v.x + Math.cos(a0) * r0 + Math.sin(ph * 4 + i) * 0.02 * ph, _v.y + 0.02 + ph * 0.32, _v.z + Math.sin(a0) * r0 + 0.04 * ph);
      const sz = 0.05 + ph * 0.14; s.scale.set(sz, sz, 1);
      s.material.opacity = st.steam * 0.16 * Math.sin(Math.PI * ph) * (0.6 + 0.4 * rnd(i, 5));
      s.material.rotation = rnd(i, 6) * 6 + ph;
    }
    if (st.ring && st.ring.a > 0) { ring.position.copy(st.ring.p); ring.quaternion.copy(st.ring.q || ring.quaternion); const k = 1 + st.ring.k * 1.2; ring.scale.set(k, k, k); ringM.opacity = st.ring.a; ring.visible = true; } else ring.visible = false;
    scene.updateMatrixWorld(true);
  }
  return { scene, M, robot, head, housing, headCam, panda, pan: pan.scene, panCentre, human, spoon: spoon.scene, pose, armAt, pathAt, ring, sun, LED,
    panWorld: () => panCentre.getWorldPosition(new THREE.Vector3()) };
}

// ---------- human: Mixamo-rigged character (Michelle) or Ready Player Me, posed procedurally with 2-bone IK ----------
async function loadHuman(gltfL, kind, aniso) {
  const file = kind === 'rpm' ? 'models/rpm.glb' : 'models/Michelle.glb';
  const g = await gltfL.loadAsync(A + file);
  const root = new THREE.Group(); const inner = g.scene; root.add(inner);
  const bones = {}; const pre = kind === 'rpm' ? '' : 'mixamorig';
  inner.traverse((o) => {
    if (o.isBone) bones[o.name.replace(pre, '')] = o;
    if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.material.map) o.material.map.anisotropy = aniso; }
  });
  if (kind === 'rpm') restyleRPM(inner);
  if (kind !== 'rpm') {
    // Michelle: soften the slightly plastic skin, keep the clothing texture
    inner.traverse((o) => { if (o.isMesh) { const m = o.material; m.roughness = 0.62; m.metalness = 0; if ('sheen' in m) {} } });
  }
  // normalise height to 1.68 m
  inner.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(inner); const hgt = bb.max.y - bb.min.y; const k = (kind === 'rpm' ? 1.76 : 1.68) / hgt;
  inner.scale.multiplyScalar(k); inner.position.y -= bb.min.y * k;
  root.position.set(STOVE_X - 0.13, 0, 0.16); root.rotation.y = Math.PI + 0.25;
  root.updateMatrixWorld(true);
  const rest = new Map(); for (const b of Object.values(bones)) rest.set(b, b.quaternion.clone());
  const fingers = ['Index', 'Middle', 'Ring', 'Pinky'];
  const V = (a) => new THREE.Vector3(...a);
  function pose(p) {
    for (const [b, q] of rest) b.quaternion.copy(q);
    root.updateMatrixWorld(true);
    // posture: lean toward the stove
    const lean = p.lean ?? 0.08;
    bones.Spine?.rotateX(lean * 0.5); bones.Spine1?.rotateX(lean * 0.3); bones.Spine2?.rotateX(lean * 0.2);
    bones.Spine?.rotateY(-0.05);
    root.updateMatrixWorld(true);
    // arms down from T-pose first (gives IK a natural start), then IK
    twoBone(bones.RightArm, bones.RightForeArm, bones.RightHand, V(p.r), V(p.rPole || [0.5, -1, 0.6]));
    twoBone(bones.LeftArm, bones.LeftForeArm, bones.LeftHand, V(p.l), V(p.lPole || [-0.5, -1, 0.6]));
    aim(bones.RightHand, bones.RightHandMiddle1, V(p.rDir || [0.2, -0.45, -1]));
    aim(bones.LeftHand, bones.LeftHandMiddle1, V(p.lDir || [0.1, -0.7, -0.5]));
    const rc = p.rCurl ?? 0.25, lc = p.lCurl ?? 0.4;
    for (const f of fingers) for (const n of [1, 2, 3]) { bones['RightHand' + f + n]?.rotateX(rc); bones['LeftHand' + f + n]?.rotateX(lc); }
    bones.RightHandThumb1?.rotateZ(-0.2);
    if (p.look) lookAtBone(bones.Head, V(p.look), bones.Neck);
    root.updateMatrixWorld(true);
  }
  const handWorld = () => { const a = bones.RightHand.getWorldPosition(new THREE.Vector3()), b = bones.RightHandMiddle1.getWorldPosition(new THREE.Vector3()); return a.lerp(b, 0.7); };
  return { root, bones, pose, handWorld };
}
function aim(bone, child, dirWorld) {
  if (!bone || !child) return;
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
  aim(up, lo, Ep.clone().sub(S)); aim(lo, hand, S.clone().add(dir.clone().multiplyScalar(d)).sub(Ep));
}
function lookAtBone(head, target, neck) {
  for (const [bone, w] of [[neck, 0.35], [head, 0.6]]) {
    if (!bone) continue;
    bone.updateMatrixWorld(true); const p = head.getWorldPosition(new THREE.Vector3());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
    const want = target.clone().sub(p).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(fwd, want);
    const qq = new THREE.Quaternion().slerp(q, w); const bw = bone.getWorldQuaternion(new THREE.Quaternion()); const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(pw.invert().multiply(qq.multiply(bw))); bone.updateMatrixWorld(true);
  }
}

// Ready Player Me avatar restyle: short hair grown from the scalp, the tailcoat cut to a casual hip-length knit,
// jeans and trainers; skin less plastic. All procedural, applied to the bind-pose geometry.
function noiseTex(size, fn) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); const im = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = fn(x, y); const i = (y * size + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function restyleRPM(inner) {
  const meshes = {}; inner.traverse((o) => { if (o.isMesh) meshes[o.material.name] = o; });
  for (const [n, o] of Object.entries(meshes)) if (n === 'Wolf3D_Headwear') o.visible = false;
  // knit texture (fine rib) as bump + roughness variation
  const knit = noiseTex(256, (x, y) => 128 + 70 * Math.sin((x % 8) / 8 * Math.PI * 2) * 0.6 + 50 * (hash(x >> 1, y >> 2) - 0.5));
  const denim = noiseTex(256, (x, y) => 128 + 60 * Math.sin(((x + y) % 6) / 6 * Math.PI * 2) * 0.5 + 60 * (hash(x, y) - 0.5));
  const top = meshes.Wolf3D_Outfit_Top;
  if (top) {
    const p = top.geometry.attributes.position, CUT = 0.955;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < CUT) { const k = 0.62 + 0.25 * Math.max(0, (y - 0.8) / (CUT - 0.8)); p.setXYZ(i, p.getX(i) * k, CUT - 0.012 - (CUT - y) * 0.05, 0.012 + (p.getZ(i) - 0.012) * k); } }
    p.needsUpdate = true; top.geometry.computeBoundingSphere();
    const m = top.material; m.map = null; m.normalMap = null; m.color.set(0x5c6f63); m.roughness = 0.92; m.metalness = 0;
    knit.repeat.set(26, 26); m.bumpMap = knit; m.bumpScale = 0.6; m.needsUpdate = true;
  }
  const bot = meshes.Wolf3D_Outfit_Bottom;
  if (bot) { const m = bot.material; m.map = null; m.color.set(0x2d3a52); m.roughness = 0.85; denim.repeat.set(30, 30); m.bumpMap = denim; m.bumpScale = 0.5; m.needsUpdate = true; }
  const shoe = meshes.Wolf3D_Outfit_Footwear;
  if (shoe) { const m = shoe.material; m.map = null; m.color.set(0xd9d6cf); m.roughness = 0.7; m.needsUpdate = true; }
  for (const n of ['Wolf3D_Skin', 'Wolf3D_Body']) { const o = meshes[n]; if (o) { o.material.roughness = 0.58; o.material.metalness = 0; if (o.material.isMeshPhysicalMaterial || true) { /* soft sheen reads as skin, not plastic */ } } }
  const beard = meshes.Wolf3D_Beard; if (beard) { beard.material.color.set(0x3a2a1e); beard.material.roughness = 0.8; }
  // hair: copy scalp triangles of the head mesh, offset along normals, same skin binding
  const head = meshes.Wolf3D_Skin; if (!head) return;
  const g = head.geometry, P = g.attributes.position, N = g.attributes.normal, idx = g.index;
  const thr = (z) => { const u = Math.min(1, Math.max(0, (z + 0.05) / 0.12)); return 1.632 + (1.777 - 1.632) * u * u; };
  const inHair = (i) => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (Math.abs(x) > 0.078 && y < 1.765 && z > -0.04) return false; return y > thr(z); };
  const keep = [];
  for (let t = 0; t < idx.count; t += 3) { const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2); if (inHair(a) && inHair(b) && inHair(c)) keep.push(a, b, c); }
  const hg = new THREE.BufferGeometry();
  const pos = P.clone(); 
  for (let i = 0; i < pos.count; i++) { const y = P.getY(i), z = P.getZ(i); const d = y - thr(z); const off = 0.0025 + 0.009 * Math.min(1, Math.max(0, d / 0.035)) + (y > 1.76 ? (y - 1.76) * 0.22 : 0);
    pos.setXYZ(i, P.getX(i) + N.getX(i) * off, y + N.getY(i) * off, z + N.getZ(i) * off); }
  hg.setAttribute('position', pos); hg.setAttribute('normal', N.clone()); hg.setAttribute('uv', g.attributes.uv.clone());
  hg.setAttribute('skinIndex', g.attributes.skinIndex.clone()); hg.setAttribute('skinWeight', g.attributes.skinWeight.clone()); hg.setIndex(keep);
  const strands = noiseTex(512, (x, y) => 90 + 150 * hash(x, y >> 3));
  strands.repeat.set(10, 10);
  const hm = new THREE.MeshPhysicalMaterial({ color: 0x1e140d, roughness: 0.72, sheen: 0.35, sheenColor: new THREE.Color(0x4a3222), sheenRoughness: 0.55, bumpMap: strands, bumpScale: 1.5, roughnessMap: strands });
  const hair = new THREE.SkinnedMesh(hg, hm); hair.castShadow = hair.receiveShadow = true; hair.frustumCulled = false;
  hair.bind(head.skeleton, head.bindMatrix); head.parent.add(hair);
}
