// Bake karakter versi world (dev only): satu set equipment → part, normal, AO, dan depth per piksel, 8 arah.
// Beda dari .bake: tidak ada huruf dan cahaya yang tersimpan; keduanya dipilih shader world saat runtime.
import * as THREE from 'three';
import { PRESETS } from '/src/bake/presets.ts';
import { loadModel, poseAt, setVisible } from '/src/bake/bake.ts';
import { b64encode } from '/src/shared/format.ts';
import { packFrames } from './format.mjs';
import { SETS } from './sets.mjs';

const status = document.getElementById('status'), key = new URLSearchParams(location.search).get('set') ?? 'angel';
const SCALE = 1.3, PPM = 84, PITCH = Math.atan2(15, 22), RANGE = 1.5; // unit dunia per meter, piksel per meter, rentang depth (m)
const RECT = { l: -1.8, r: 1.8, b: -0.8, t: 2.6 }, W = Math.round((RECT.r - RECT.l) * PPM), H = Math.round((RECT.t - RECT.b) * PPM);
const CLIPS = SETS[key].npc ? { idle: 6 } : { idle: 6, walk: 8 }, VIEWS = [0, 45, 90, 135, 180, 225, 270, 315];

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
  float id=vT<uAt?uBelow:uAbove,d=gl_FragCoord.z;
  gl_FragDepth=clamp(d-uBias,0.,1.);
  gl_FragColor=vec4((id*16.)/255.,n.x*.5+.5,n.y*.5+.5,(1.+floor(d*253.+.5))/255.);
}`;

async function run() {
  const set = SETS[key], preset = PRESETS.hero, equipped = Object.values(set.equip);
  const hides = new Set(equipped.flatMap((k) => preset.layers[k].hides ?? []));
  const names = ['body', ...equipped.filter((k) => !hides.has(preset.layers[k].slot))];
  const layers = Object.fromEntries(names.map((k) => [k, preset.layers[k]]));
  const used = new Set(names.flatMap((k) => Object.values(preset.layers[k].parts).flat())), owner = (m) => m.split(':')[0];
  const owners = new Set([...used].map(owner));
  const params = { ...preset, layers, attachments: preset.attachments.filter((a) => owners.has(a.name)), cloth: preset.cloth.filter((c) => used.has(c.mesh)), flails: preset.flails.filter((f) => owners.has(f.name)), copies: preset.copies.filter((c) => used.has(c.name)) };
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0, 0);
  const ctx = await loadModel(params, renderer);

  const parts = [], id = (p) => (parts.includes(p) ? parts.indexOf(p) : parts.push(p) - 1);
  const materials = [];
  const AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  for (const layer of Object.values(layers)) for (const [part, meshes] of Object.entries(layer.parts)) for (const name of meshes) {
    const mesh = ctx.meshes.get(name); if (!mesh) continue;
    const split = layer.blade?.mesh === name ? layer.blade : null;
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { uAxis: { value: new THREE.Vector3(...AXIS[split?.axis ?? 'y']) }, uAt: { value: split?.at ?? 0 }, uBelow: { value: id(split?.below ?? part) }, uAbove: { value: id(split?.above ?? part) }, uBias: { value: 0 } } });
    mesh.material = m; materials.push([m, layer]);
  }
  if (parts.length > 16) throw new Error('part maksimal 16');
  const visible = new Set([...used].filter((m) => !preset.hidden.includes(m)));
  setVisible(ctx, visible);
  const cam = new THREE.OrthographicCamera(RECT.l, RECT.r, RECT.t, RECT.b, 20 - RANGE, 20 + RANGE);
  const target = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });

  const raw = [], clips = {};
  let box = [W, H, 0, 0], index = 0;
  for (const [clip, count] of Object.entries(CLIPS)) {
    const duration = poseAt(ctx, clip, 0).duration;
    clips[clip] = { start: index, count, fps: count / duration };
    for (const [vi, yaw] of VIEWS.entries()) {
      status.textContent = `${set.label}: ${clip} ${yaw}°`; await new Promise((f) => setTimeout(f));
      const a = (yaw * Math.PI) / 180, back = Math.max(0, -Math.cos(a));
      cam.position.set(Math.sin(a) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(a) * Math.cos(PITCH)).multiplyScalar(20);
      cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
      // Item punggung menang atas torso saat dilihat dari belakang (field `over` di layer).
      for (const [m, l] of materials) m.uniforms.uBias.value = ((l.bias ?? 0) + (l.over?.torso ?? 0) * back) / (2 * RANGE);
      for (let f = 0; f < count; f++) {
        poseAt(ctx, clip, (f * duration) / count);
        renderer.setRenderTarget(target); renderer.clear(); renderer.render(ctx.scene, cam);
        const d = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(target, 0, 0, W, H, d);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3]) { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x + 1); box[3] = Math.max(box[3], y + 1); }
        raw.push(d); index++;
      }
    }
  }
  // AO dari depth: piksel sekitar yang lebih dekat ke kamera menggelapkan lipatan dan celah.
  const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0, out = new Uint8Array(w * h * 4 * raw.length);
  const ring = [3, 7, 12].flatMap((r) => Array.from({ length: 8 }, (_, i) => [Math.round(Math.cos(i * 0.785 + r) * r), Math.round(Math.sin(i * 0.785 + r) * r)]));
  raw.forEach((d, n) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = ((y + y0) * W + x + x0) * 4, o = (n * h * w + y * w + x) * 4, z = d[s + 3];
      if (!z) continue;
      let occ = 0;
      for (const [dx, dy] of ring) { const X = x + x0 + dx, Y = y + y0 + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const q = d[(Y * W + X) * 4 + 3], c = q ? z - q : 0; if (c > 2) occ += c < 28 ? Math.min(1, c / 9) : 0.25; }
      out[o] = d[s] | Math.round(15 * Math.max(0, 1 - (occ / ring.length) * 1.5));
      out[o + 1] = d[s + 1] & 0xf8; out[o + 2] = d[s + 2] & 0xf8; out[o + 3] = z;
    }
  });
  const k = SCALE / PPM;
  const header = { set: key, width: w, height: h, frames: raw.length, views: VIEWS, clips, parts, box: [RECT.l * SCALE + x0 * k, RECT.b * SCALE + y0 * k, w * k, h * k], range: RANGE * SCALE };
  const gz = new Uint8Array(await new Response(new Blob([packFrames(header, out)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  window.__heroBake = b64encode(gz);
  const save = document.getElementById('save'); save.download = `${key}.hero`; save.href = URL.createObjectURL(new Blob([gz])); save.hidden = false;
  status.textContent = `Complete: ${set.label}, ${w}×${h} × ${raw.length}, ${Math.round(gz.length / 1024)} KB, parts ${parts.join(' ')}`;
  const c = document.createElement('canvas'); c.width = w * 4; c.height = h * 2; const g = c.getContext('2d');
  [0, 2, 4, 6, 1, 3, 5, 7].forEach((v, i) => { const im = g.createImageData(w, h), n = (clips.walk ?? clips.idle).start + v * (CLIPS.walk ?? CLIPS.idle); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (n * h * w + y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, ao = (out[s] & 15) / 15; im.data[o] = out[s + 1] * ao; im.data[o + 1] = out[s + 2] * ao; im.data[o + 2] = (out[s] >> 4) * 16; im.data[o + 3] = 255; } g.putImageData(im, (i % 4) * w, i > 3 ? h : 0); });
  document.body.append(c);
}
run().catch((e) => { status.textContent = window.__heroError = String(e.stack ?? e); console.error(e); });
