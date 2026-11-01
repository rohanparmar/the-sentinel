// Franka Emika Panda built from MuJoCo Menagerie visual meshes (Apache-2.0), kinematics from panda.xml.
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';

const q = (w, x, y, z) => new THREE.Quaternion(x, y, z, w).normalize();
export async function buildPanda(base, mats) {
  const tree = await (await fetch(base + 'panda.json')).json();
  const loader = new OBJLoader();
  const cache = {};
  const load = (m) => (cache[m] ??= loader.loadAsync(base + m + '.obj'));
  const joints = {};
  async function mk(b) {
    const g = new THREE.Group(); g.name = b.name;
    g.position.fromArray(b.pos); g.quaternion.copy(q(...b.quat));
    const jointNode = new THREE.Group(); g.add(jointNode); // rotates about joint axis
    jointNode.userData.rest = new THREE.Quaternion();
    if (b.joint) joints[b.joint.name] = { node: jointNode, axis: new THREE.Vector3().fromArray(b.joint.axis), type: b.joint.type, value: 0 };
    for (const geo of b.geoms) {
      const obj = (await load(geo.mesh)).clone();
      obj.traverse((o) => { if (o.isMesh) { o.material = mats[geo.mat] || mats.white; o.castShadow = true; o.receiveShadow = true; } });
      obj.position.fromArray(geo.pos); obj.quaternion.copy(q(...geo.quat));
      jointNode.add(obj);
    }
    for (const c of b.children) jointNode.add(await mk(c));
    if (b.name === 'hand') joints.__hand = jointNode;
    return g;
  }
  const root = new THREE.Group();
  const zup = new THREE.Group(); zup.rotation.x = -Math.PI / 2; root.add(zup);
  zup.add(await mk(tree));
  const names = ['joint1', 'joint2', 'joint3', 'joint4', 'joint5', 'joint6', 'joint7'];
  function set(qs, finger = 0.03) {
    names.forEach((n, i) => { const j = joints[n]; j.value = qs[i]; j.node.quaternion.setFromAxisAngle(j.axis, qs[i]); });
    for (const n of ['finger_joint1', 'finger_joint2']) { const j = joints[n]; j.node.position.copy(j.axis).multiplyScalar(finger); }
    root.updateMatrixWorld(true);
  }
  // tool frame: between fingertips
  const tcp = new THREE.Object3D(); tcp.position.set(0, 0, 0.105); joints.__hand.add(tcp);
  // damped least squares IK on position + orientation (target matrix in world)
  function ik(targetPos, targetQuat, q0, iters = 400) {
    let qs = q0.slice();
    const lim = [[-2.89, 2.89], [-1.76, 1.76], [-2.89, 2.89], [-3.07, -0.07], [-2.89, 2.89], [-0.02, 3.75], [-2.89, 2.89]];
    const err = () => {
      set(qs); const p = new THREE.Vector3(), qq = new THREE.Quaternion(); tcp.getWorldPosition(p); tcp.getWorldQuaternion(qq);
      const dq = targetQuat.clone().multiply(qq.clone().invert()); if (dq.w < 0) { dq.x *= -1; dq.y *= -1; dq.z *= -1; dq.w *= -1; }
      const r = new THREE.Vector3(dq.x, dq.y, dq.z).multiplyScalar(2 * 0.35);
      const e = targetPos.clone().sub(p);
      return [e.x, e.y, e.z, r.x, r.y, r.z];
    };
    for (let it = 0; it < iters; it++) {
      const e0 = err(); const J = [];
      for (let k = 0; k < 7; k++) { const h = 1e-4; qs[k] += h; const e1 = err(); qs[k] -= h; J.push(e0.map((v, i) => -(e1[i] - v) / h)); }
      // dq = J^T (J J^T + l^2 I)^-1 e
      const A = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => J.reduce((s, c) => s + c[i] * c[j], 0) + (i === j ? 0.01 : 0)));
      const x = solve(A, e0.slice());
      for (let k = 0; k < 7; k++) { qs[k] += 0.5 * J[k].reduce((s, v, i) => s + v * x[i], 0); qs[k] = Math.min(lim[k][1], Math.max(lim[k][0], qs[k])); }
    }
    const e = err(); set(qs);
    return { q: qs, err: Math.hypot(e[0], e[1], e[2]) };
  }
  return { root, joints, set, ik, tcp, hand: joints.__hand };
}
function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let m = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
    [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]];
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; }
  return x;
}
