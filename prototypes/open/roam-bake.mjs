// Bake tokoh untuk kamera yang berputar (dev only): 16 arah, diam + jalan + lari. Hasil: roam.hero (format sama dengan ../gate/*.hero).
// Clip lari dibuat dari clip jalan: langkah lebih lebar, lutut dan siku lebih menekuk, badan condong, dan ada saat melayang.
import * as THREE from 'three';
import { PRESETS } from '/src/bake/presets.ts';
import { loadModel, poseAt, setVisible } from '/src/bake/bake.ts';
import { b64encode } from '/src/shared/format.ts';
import { packFrames } from '../gate/format.mjs';
import { SETS } from '../gate/sets.mjs';

const status = document.getElementById('status'), TEST = new URLSearchParams(location.search).has('test');
const SCALE = 1.3, PPM = TEST ? 100 : 58, PITCH = 0.25, RANGE = 1.5, RECT = { l: -1.8, r: 1.8, b: -0.6, t: 2.6 }, W = Math.round((RECT.r - RECT.l) * PPM), H = Math.round((RECT.t - RECT.b) * PPM);
const CLIPS = TEST ? { run: 8 } : { idle: 4, walk: 8, run: 8 }, VIEWS = TEST ? [90, 0] : Array.from({ length: 16 }, (_, i) => i * 22.5);
const VERT = `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vN=transformedNormal;
}`;
const FRAG = `uniform float uId,uBias;varying vec3 vN;
void main(){vec3 n=normalize(vN);if(n.z<0.)n=-n;float d=gl_FragCoord.z;gl_FragDepth=clamp(d-uBias,0.,1.);gl_FragColor=vec4((uId*16.)/255.,n.x*.5+.5,n.y*.5+.5,(1.+floor(d*253.+.5))/255.);}`;

function addRun(ctx) {
  const src = poseAt(ctx, 'walk', 0), N = 24, D = src.duration, OUT = D * 0.62, bones = []; ctx.root.traverse((b) => b.isBone && bones.push(b));
  const frames = Array.from({ length: N }, (_, i) => { poseAt(ctx, 'walk', (i * D) / N); return bones.map((b) => [b.quaternion.clone(), b.position.clone()]); });
  const mean = bones.map((_, k) => { const m = frames[0][k][0].clone(), s = new THREE.Vector4(); for (const f of frames) { const q = f[k][0], w = q.dot(m) < 0 ? -1 : 1; s.add(new THREE.Vector4(q.x * w, q.y * w, q.z * w, q.w * w)); } return new THREE.Quaternion(s.x, s.y, s.z, s.w).normalize(); });
  const at = Object.fromEntries(bones.map((b, i) => [b.name, i])), amp = { thigh_l: 1.75, thigh_r: 1.75, calf_l: 1.5, calf_r: 1.5, foot_l: 1.2, foot_r: 1.2, upperarm_l: 1.9, spine_01: 1.4, spine_03: 1.4 }, X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), pw = new THREE.Quaternion();
  const turn = (name, angle) => { const b = bones[at[name]]; b.parent.getWorldQuaternion(pw); b.quaternion.premultiply(pw.clone().invert().multiply(q.setFromAxisAngle(X, angle)).multiply(pw)); b.updateMatrixWorld(true); }; // putar di sumbu samping dunia
  const keys = bones.map(() => [[], []]), times = [];
  for (let i = 0; i <= N; i++) {
    const f = frames[i % N], ph = (i / N) * Math.PI * 2; poseAt(ctx, 'walk', ((i % N) * D) / N);
    bones.forEach((b, k) => { const a = amp[b.name] ?? 1; b.position.copy(f[k][1]); if (a !== 1) { const d = mean[k].clone().invert().multiply(f[k][0]); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const s = Math.min(1, Math.hypot(d.x, d.y, d.z)), ang = 2 * Math.asin(s) * a; if (s > 1e-5) d.setFromAxisAngle(new THREE.Vector3(d.x, d.y, d.z).divideScalar(s), ang); b.quaternion.copy(mean[k]).multiply(d); } });
    ctx.root.updateMatrixWorld(true);
    turn('spine_01', 0.1); turn('spine_02', 0.05); turn('neck_01', -0.08);
    // Lutut menekuk saat kaki terayun ke belakang; siku kiri menekuk.
    for (const s of ['l', 'r']) { const th = bones[at['thigh_' + s]], k = bones[at['calf_' + s]], a = th.getWorldPosition(new THREE.Vector3()), c = k.getWorldPosition(new THREE.Vector3()), back = Math.max(0, Math.min(1, 0.45 + (a.z - c.z) * 1.6)); turn('calf_' + s, 0.25 + 0.75 * back); turn('thigh_' + s, -0.16); }
    turn('lowerarm_l', -0.95);
    const lift = 0.05 * Math.abs(Math.sin(ph + 0.4)) - 0.035; times.push((i / N) * OUT);
    bones.forEach((b, k) => { keys[k][0].push(...b.quaternion.toArray()); const p = b.position.clone(); if (b.name === 'pelvis') { b.parent.getWorldQuaternion(pw); p.add(new THREE.Vector3(0, lift, 0).applyQuaternion(pw.invert())); } keys[k][1].push(...p.toArray()); });
  }
  ctx.animations.push(new THREE.AnimationClip('run', OUT, bones.flatMap((b, k) => [new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, keys[k][0]), new THREE.VectorKeyframeTrack(`${b.name}.position`, times, keys[k][1])])));
}

async function run() {
  const preset = PRESETS.hero, equipped = Object.values(SETS.site.equip), hides = new Set(equipped.flatMap((k) => preset.layers[k].hides ?? []));
  const names = ['body', ...equipped.filter((k) => !hides.has(preset.layers[k].slot))], layers = Object.fromEntries(names.map((k) => [k, preset.layers[k]]));
  const used = new Set(names.flatMap((k) => Object.values(preset.layers[k].parts).flat())), owners = new Set([...used].map((m) => m.split(':')[0]));
  const windy = (list) => list.map((c) => ({ ...c, wind: { ...c.wind, run: 3.4 }, gust: c.gust && { ...c.gust, run: 1 } }));
  const params = { ...preset, layers, attachments: preset.attachments.filter((a) => owners.has(a.name)), cloth: windy(preset.cloth.filter((c) => used.has(c.mesh))), flails: windy(preset.flails.filter((f) => owners.has(f.name))), copies: preset.copies.filter((c) => used.has(c.name)) };
  const renderer = new THREE.WebGLRenderer({ antialias: false }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0, 0);
  const ctx = await loadModel(params, renderer), parts = [], id = (p) => (parts.includes(p) ? parts.indexOf(p) : parts.push(p) - 1), materials = [];
  addRun(ctx);
  const weapon = [];
  for (const [key, layer] of Object.entries(layers)) for (const [part, meshes] of Object.entries(layer.parts)) for (const name of meshes) { const mesh = ctx.meshes.get(name); if (!mesh) continue; const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uId: { value: id(part) }, uBias: { value: 0 } } }); mesh.material = m; materials.push([m, layer]); if (key === SETS.site.equip.weapon && part === 'blade') weapon.push(name); }
  setVisible(ctx, new Set([...used].filter((m) => !preset.hidden.includes(m))));
  const cam = new THREE.OrthographicCamera(RECT.l, RECT.r, RECT.t, RECT.b, 20 - RANGE, 20 + RANGE), target = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const raw = [], clips = {}, box = [W, H, 0, 0], heads = []; let index = 0; const v = new THREE.Vector3();
  for (const [clip, count] of Object.entries(CLIPS)) {
    const duration = poseAt(ctx, clip, 0).duration; clips[clip] = { start: index, count, fps: count / duration };
    for (const yaw of VIEWS) {
      status.textContent = `${clip} ${yaw}°`; await new Promise((f) => setTimeout(f));
      const a = (yaw * Math.PI) / 180, back = Math.max(0, -Math.cos(a)); cam.position.set(Math.sin(a) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(a) * Math.cos(PITCH)).multiplyScalar(20); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
      for (const [m, l] of materials) m.uniforms.uBias.value = ((l.bias ?? 0) + (l.over?.torso ?? 0) * back) / (2 * RANGE);
      for (let f = 0; f < count; f++, index++) {
        poseAt(ctx, clip, (f * duration) / count); renderer.setRenderTarget(target); renderer.clear(); renderer.render(ctx.scene, cam);
        const d = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(target, 0, 0, W, H, d); raw.push(d);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x + 1); box[3] = Math.max(box[3], y + 1); }
        const bs = new THREE.Box3(), one = new THREE.Box3(); for (const n of weapon) bs.union(one.setFromObject(ctx.meshes.get(n), true)); bs.getCenter(v); heads.push(...v.toArray().map((c) => +(c * SCALE).toFixed(3))); // letak senjata, untuk partikel rune
      }
    }
  }
  const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0, out = new Uint8Array(w * h * 4 * raw.length), ring = [2, 5, 8].flatMap((r) => Array.from({ length: 8 }, (_, i) => [Math.round(Math.cos(i * 0.785 + r) * r), Math.round(Math.sin(i * 0.785 + r) * r)]));
  raw.forEach((d, n) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((y + y0) * W + x + x0) * 4, o = (n * h * w + y * w + x) * 4, z = d[s + 3]; if (!z) continue; let occ = 0;
    for (const [dx, dy] of ring) { const X = x + x0 + dx, Y = y + y0 + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const q = d[(Y * W + X) * 4 + 3], c = q ? z - q : 0; if (c > 2) occ += c < 28 ? Math.min(1, c / 9) : 0.25; }
    out[o] = d[s] | Math.round(15 * Math.max(0, 1 - (occ / ring.length) * 1.5)); out[o + 1] = d[s + 1] & 0xf0; out[o + 2] = d[s + 2] & 0xf0; out[o + 3] = z; } });
  const k = SCALE / PPM, header = { width: w, height: h, frames: raw.length, views: VIEWS, clips, parts, box: [RECT.l * SCALE + x0 * k, RECT.b * SCALE + y0 * k, w * k, h * k], range: RANGE * SCALE, heads };
  const gz = new Uint8Array(await new Response(new Blob([packFrames(header, out)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  const c = document.createElement('canvas'), n = clips.run.count; c.width = w * n; c.height = h * VIEWS.length; const g = c.getContext('2d'); // lembar periksa
  VIEWS.forEach((_, v) => { for (let f = 0; f < n; f++) { const im = g.createImageData(w, h), i = clips.run.start + v * n + f; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (i * h * w + y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4; im.data.set([out[s + 1], out[s + 2], (out[s] >> 4) * 16, 255], o); } g.putImageData(im, f * w, v * h); } }); document.body.append(c);
  status.textContent = `Complete: ${w}×${h} × ${raw.length}, ${Math.round(gz.length / 1024)} KB, parts ${parts.join(' ')}`; window.__heroBake = b64encode(gz);
}
run().catch((e) => { status.textContent = window.__heroError = String(e.stack ?? e); console.error(e); });
