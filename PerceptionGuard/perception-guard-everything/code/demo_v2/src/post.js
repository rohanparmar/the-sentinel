// Post stack shared by live page and film. Quality: 'film' (GTAO full, DOF), 'high' (GTAO half-res), 'low' (no AO/bloom).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export function makePost(renderer, scene, camera, W, H, Q) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: Q === 'low' ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null, bokeh = null;
  if (Q !== 'low') {
    const DBG = new URLSearchParams(location.search).get('dbg') || '';
    const s = Q === 'film' || DBG === 'aofull' ? 1 : 0.5;
    gtao = new GTAOPass(scene, camera, Math.round(W * s), Math.round(H * s));
    gtao.updateGtaoMaterial({ radius: DBG === 'aosmall' ? 0.15 : 0.35, distanceExponent: 1.5, thickness: 1.0, scale: 1.0, samples: Q === 'film' ? 16 : 8 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: Q === 'film' ? 16 : 8 });
    // GTAO's depth/normal prepass draws sprites and transparent FX (steam, coil glow, harm ring) as solid quads,
    // which showed up as a blocky dark patch on the backsplash. Hide them from the AO prepass only.
    gtao._overrideVisibility = function () {
      const cache = this._visibilityCache;
      this.scene.traverse((o) => {
        if (!o.visible) return;
        const m = o.material; const fx = o.isSprite || o.isPoints || o.isLine || o.isLine2 || (m && !Array.isArray(m) && m.transparent && m.depthWrite === false);
        if (fx) { o.visible = false; cache.push(o); }
      });
    };
    gtao.blendIntensity = 0.8; composer.addPass(gtao);
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.2, 0.35, 1.5));
  }
  if (Q === 'film') { bokeh = new BokehPass(scene, camera, { focus: 2.0, aperture: 0.0, maxblur: 0.006 }); composer.addPass(bokeh); }
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uVig: { value: 0.22 }, uGrain: { value: 0.018 }, uTime: { value: 0 }, uHeat: { value: new THREE.Vector3(-1, -1, 0) }, uHeatAmp: { value: 0 }, uFlash: { value: 0 }, uAspect: { value: W / H } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uGrain, uTime, uHeatAmp, uFlash, uAspect; uniform vec3 uHeat; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec2 uv = vUv;
        // heat shimmer: column above the pan (uHeat.xy = screen uv of pan, z = radius in uv-y)
        vec2 d0 = (uv - uHeat.xy) * vec2(uAspect, 1.0);
        float up = clamp((uv.y - uHeat.y) / (uHeat.z * 2.2), 0.0, 1.0);
        float m = smoothstep(uHeat.z * 0.9, 0.0, abs(d0.x)) * smoothstep(0.0, 0.2, up) * (1.0 - up) * step(uHeat.y, uv.y);
        uv.x += uHeatAmp * m * (sin(uv.y * 160.0 - uTime * 9.0) * 0.6 + sin(uv.y * 97.0 + uTime * 5.3) * 0.4);
        vec3 c = texture2D(tDiffuse, uv).rgb;
        c = mix(c, c*c*(3.0-2.0*c), 0.10);
        c *= vec3(1.02, 1.0, 0.975);
        vec2 d = (vUv - 0.5) * vec2(1.5, 1.0);
        c *= 1.0 - uVig * smoothstep(0.3, 1.0, length(d));
        // stylised contact flash: red vignette + slight desaturation
        float vg = smoothstep(0.15, 1.0, length(d));
        c = mix(c, vec3(dot(c, vec3(0.3,0.59,0.11))), 0.35 * uFlash);
        c = mix(c, vec3(0.85, 0.05, 0.04), uFlash * (0.25 + 0.55 * vg));
        c += (h(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * uGrain;
        gl_FragColor = vec4(clamp(c,0.0,1.0),1.0);
      }`,
  });
  composer.addPass(grade);
  return { composer, gtao, bokeh, grade, setSize(w, h) { composer.setSize(w, h); grade.uniforms.uAspect.value = w / h; } };
}

const _v = new THREE.Vector3();
export function heatUniform(post, world, camera, amp, t) {
  const p = world.panWorld(); _v.copy(p).project(camera);
  const q = p.clone().add(new THREE.Vector3(0, 0.12, 0)).project(camera);
  const r = Math.abs(q.y - _v.y) * 0.5; // uv units
  post.grade.uniforms.uHeat.value.set((_v.x + 1) / 2, (_v.y + 1) / 2, Math.max(0.01, r * 0.9));
  post.grade.uniforms.uHeatAmp.value = _v.z < 1 ? amp : 0; post.grade.uniforms.uTime.value = t;
}
