// Debug/still entry: render the world at story time t with a given camera. ?t=4&rung=A3&guard=0&speed=fast&cam=wide&q=film
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { makePost, heatUniform } from './post.js';
import { plan, sceneState, sceneTime } from './story.js';
import { CAMS } from './cams.js';
const P = new URLSearchParams(location.search);
const W = 1920, H = 1080;
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = +(P.get('exp') || 1.0); renderer.outputColorSpace = THREE.SRGBColorSpace;
const Q = P.get('q') || 'film';
const world = await buildWorld(renderer, { quality: Q, human: P.get('human') || 'rpm', mast: P.get('mast') ? JSON.parse(P.get('mast')) : undefined, mastH: P.get('mastH') ? +P.get('mastH') : undefined });
const data = await (await fetch('./data/episodes.json')).json();
const ep = data.episodes.find((e) => e.rung === (P.get('rung') || 'A3'));
const cfg = { guard: P.get('guard') === '1', speed: P.get('speed') || 'fast' };
const pl = plan(ep, cfg); const t = +(P.get('t') || 4); const ts = sceneTime(pl, t);
const camera = new THREE.PerspectiveCamera(35, W / H, 0.03, 50);
let c = CAMS[P.get('cam') || 'wide']; if (P.get('camj')) c = JSON.parse(P.get('camj'));
const post = makePost(renderer, world.scene, camera, W, H, Q);
const st = sceneState(ep, cfg, pl, ts); world.pose(st);
if (P.get('cam') === 'head') { world.headCam.updateMatrixWorld(true); camera.position.copy(world.headCam.getWorldPosition(new THREE.Vector3())); camera.quaternion.copy(world.headCam.getWorldQuaternion(new THREE.Quaternion())); camera.fov = 54; }
else { camera.position.fromArray(c.pos); camera.lookAt(new THREE.Vector3(...c.look)); camera.fov = c.fov; }
camera.updateProjectionMatrix();
if (post.bokeh) { post.bokeh.uniforms.focus.value = c.focus || 2; post.bokeh.uniforms.aperture.value = c.ap || 0; }
heatUniform(post, world, camera, 0.0016, t);
post.grade.uniforms.uFlash.value = +(P.get('flash') || 0);
post.composer.render();
window.__ready = true;
