// Bake karakter world per item (dev only): tiap layer Tavern jadi satu file .layer berisi part, normal, dan depth 12 bit,
// 8 arah (`?open` = versi dunia 3D: 16 arah + lari, lompat, dan lelah, kamera lebih rendah). Runtime (layers.mjs) menumpuk layer yang dipakai, jadi susunan bisa diganti tanpa bake ulang.
import * as THREE from 'three';
import { PRESETS } from '/src/bake/presets.ts';
import { loadModel, poseAt, setVisible } from '/src/bake/bake.ts';
import { b64encode } from '/src/shared/format.ts';
import { packLayer } from './layers.mjs';
import { SETS } from './sets.mjs';
import { addMoves, addRide, windy } from '../open/run-clip.mjs';
import { addStride, breeze, settle, AFTER, FPS, LOOP, T0 } from '../open/stride-clip.mjs';

const status = document.getElementById('status'), query = new URLSearchParams(location.search), OPEN = query.has('open'), ENTER = query.has('enter'), RIDE = query.has('ride');
const SCALE = 1.3, PPM = OPEN ? 58 : 84, PITCH = OPEN ? 0.25 : Math.atan2(15, 22), RANGE = 1.5; // unit dunia per meter, piksel per meter, rentang depth (m)
const RECT = { l: -1.8, r: 1.8, b: OPEN ? -0.6 : -0.8, t: 2.6 }, W = Math.round((RECT.r - RECT.l) * PPM), H = Math.round((RECT.t - RECT.b) * PPM);
const CLIPS = ENTER ? { enter: LOOP + AFTER } : RIDE ? { sit: 2, ridewalk: 4, ridetrot: 4, ridefast: 6 } : OPEN ? { idle: 4, walk: 8, run: 8, jump: 4, tired: 2, climb: 6 } : { idle: 6, walk: 8 }, VIEWS = ENTER ? [180] : Array.from({ length: OPEN ? 16 : 8 }, (_, i, n = OPEN ? 22.5 : 45) => i * n);

const VERT = `#include <common>
#include <skinning_pars_vertex>
uniform vec3 uAxis;varying vec3 vN;varying float vT;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  vT=dot(position,uAxis);
  #include <skinning_vertex>
  #include <project_vertex>
  vN=transformedNormal;
}`;
const FRAG = `uniform float uBelow,uAbove,uAt,uBias;varying vec3 vN;varying float vT;
void main(){
  vec3 n=normalize(vN);if(n.z<0.)n=-n;
  float id=vT<uAt?uBelow:uAbove,d=clamp(gl_FragCoord.z-uBias,0.,1.),v=floor(d*4063.+.5)+16.;
  gl_FragDepth=clamp(gl_FragCoord.z-uBias,0.,1.);
  gl_FragColor=vec4((id*16.+mod(v,16.))/255.,n.x*.5+.5,n.y*.5+.5,floor(v/16.)/255.);
}`;

async function run() {
  const preset = PRESETS[query.get('preset') ?? 'hero'], all = preset.layers;
  const every = query.get('all') ? Object.keys(all) : ['body', ...new Set(Object.values(ENTER ? { s: SETS.site } : SETS).flatMap((s) => Object.values(s.equip)))];
  const [part, of] = (query.get('part') ?? '0/1').split('/').map(Number), wanted = every.filter((_, i) => i % of === part); // dibagi ke beberapa halaman
  const air = ENTER ? (list) => list.map((c) => ({ ...c, wind: { ...c.wind, enter: breeze } })) : OPEN ? windy : (list) => list;
  const used = new Set(wanted.flatMap((k) => Object.values(all[k].parts).flat())), owners = new Set([...used].map((m) => m.split(':')[0]));
  const params = { ...preset, layers: Object.fromEntries(wanted.map((k) => [k, all[k]])), attachments: preset.attachments.filter((a) => owners.has(a.name)), cloth: air(preset.cloth.filter((c) => used.has(c.mesh))), flails: air(preset.flails.filter((f) => owners.has(f.name))), copies: preset.copies.filter((c) => used.has(c.name)) };
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0, 0);
  const ctx = await loadModel(params, renderer); const go = ENTER ? addStride(ctx) : null; if (RIDE) addRide(ctx); else if (OPEN && !ENTER) addMoves(ctx);
  // Nomor part sama untuk semua item, supaya layer bisa ditumpuk tanpa menerjemahkan.
  const parts = [...new Set(Object.values(all).flatMap((l) => [...Object.keys(l.parts), l.blade?.below, l.blade?.above]).filter(Boolean))];
  if (parts.length > 16) throw new Error('part maksimal 16: ' + parts.join(' '));
  const AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const layers = wanted.map((key) => {
    const layer = all[key], meshes = [];
    for (const [part, names] of Object.entries(layer.parts)) for (const name of names) {
      const mesh = ctx.meshes.get(name); if (!mesh || preset.hidden.includes(name)) continue;
      const split = layer.blade?.mesh === name ? layer.blade : null;
      meshes.push([mesh, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uAxis: { value: new THREE.Vector3(...AXIS[split?.axis ?? 'y']) }, uAt: { value: split?.at ?? 0 }, uBelow: { value: parts.indexOf(split?.below ?? part) }, uAbove: { value: parts.indexOf(split?.above ?? part) }, uBias: { value: 0 } } }), name]);
    }
    return { key, layer, meshes, names: new Set(meshes.map((m) => m[2])), frames: [] };
  });
  const cam = new THREE.OrthographicCamera(RECT.l, RECT.r, RECT.t, RECT.b, 20 - RANGE, 20 + RANGE);
  const target = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const clips = {}, d = new Uint8Array(W * H * 4); let index = 0;
  for (const [clip, count] of Object.entries(CLIPS)) {
    const duration = poseAt(ctx, clip, 0).duration;
    clips[clip] = { start: index, count, fps: ENTER ? FPS : count / duration, ...(ENTER && { loop: LOOP, go: go.map((v) => +(v * SCALE).toFixed(4)) }) };
    for (const yaw of VIEWS) {
      status.textContent = `${clip} ${yaw}°`; await new Promise((f) => setTimeout(f));
      const a = (yaw * Math.PI) / 180, back = Math.max(0, -Math.cos(a));
      const aim = (PITCH) => { cam.position.set(Math.sin(a) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(a) * Math.cos(PITCH)).multiplyScalar(20);
      cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); }; aim(PITCH);
      for (let f = 0; f < count; f++, index++) {
        if (ENTER) aim(0.02 + (PITCH - 0.02) * settle(T0 + f / FPS)); poseAt(ctx, clip, ENTER ? Math.min(duration - 1e-3, T0 + f / FPS) : (f * duration) / count);
        for (const { layer: l, meshes, names, frames } of layers) {
          // Item punggung menang atas torso saat dilihat dari belakang (field `over` di layer).
          for (const [mesh, m] of meshes) { mesh.material = m; m.uniforms.uBias.value = ((l.bias ?? 0) + (l.over?.torso ?? 0) * back) / (2 * RANGE); }
          setVisible(ctx, names);
          renderer.setRenderTarget(target); renderer.clear(); renderer.render(ctx.scene, cam); renderer.readRenderTargetPixels(target, 0, 0, W, H, d);
          let x0 = W, y0 = H, x1 = 0, y1 = 0;
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
          const w = Math.max(0, x1 - x0), h = Math.max(0, y1 - y0), px = new Uint8Array(w * h * 4);
          for (let y = 0; y < h; y++) px.set(d.subarray(((y + y0) * W + x0) * 4, ((y + y0) * W + x0 + w) * 4), y * w * 4);
          frames.push({ box: [x0, y0, w, h], px });
        }
      }
    }
  }
  const k = SCALE / PPM, base = { views: VIEWS, clips, parts, size: [W, H], origin: [RECT.l * SCALE, RECT.b * SCALE], unit: k, range: RANGE * SCALE };
  window.__layers = {}; const report = [];
  for (const { key, layer, frames } of layers) {
    const gz = new Uint8Array(await new Response(new Blob([packLayer({ ...base, key, slot: layer.slot ?? null, hides: layer.hides ?? [] }, frames)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    window.__layers[key] = b64encode(gz); report.push(`${key} ${Math.round(gz.length / 1024)}`);
  }
  // Katalog semua item (slot, hides, fx), dipakai runtime untuk membaca loadout sebelum mengunduh apa pun.
  window.__catalog = { parts, layers: Object.fromEntries(Object.entries(all).map(([k, { slot, hides, fx, unequipped }]) => [k, { slot, hides, fx, unequipped }])) };
  status.textContent = `Complete (KB): ${report.join(', ')} | parts ${parts.join(' ')}`; window.__heroBake = 'layers';
}
run().catch((e) => { status.textContent = window.__heroError = String(e.stack ?? e); console.error(e); });
