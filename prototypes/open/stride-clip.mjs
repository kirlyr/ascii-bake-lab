// Clip pembuka (dev only): langkah gagah yang pelan, lalu berhenti dan berdiri. Dibuat dari clip jalan dan pose diam, hanya dari belakang.
import * as THREE from 'three';
import { poseAt } from '/src/bake/bake.ts';
export const P = 1.75, LOOP = 48, HALT = 1.5, REST = 1.3, FPS = LOOP / P, AFTER = Math.round((HALT + REST) * FPS), T0 = 2 * P, TOTAL = 3 * P + HALT + REST; // siklus 0 dan 1 = pemanasan kain
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
/** Angin dari depan: penuh saat berjalan, reda setelah berhenti. */
export const breeze = (t) => 1.75 + 0.35 * Math.sin(t * 2.1) + (0.1 - 1.75 - 0.35 * Math.sin(t * 2.1)) * ease((t - 3 * P - 0.4) / 1.5);
export const settle = (t) => ease((t - 3 * P) / (HALT + 0.3));
const AMP = { thigh_l: 1.38, thigh_r: 1.38, calf_l: 1.2, calf_r: 1.2, upperarm_l: 1.35, spine_01: 1.5, spine_02: 1.3, spine_03: 1.4 };
export function addStride(ctx) {
  const N = 48, D = poseAt(ctx, 'walk', 0).duration, bones = []; ctx.root.traverse((b) => b.isBone && bones.push(b)); const byName = Object.fromEntries(bones.map((b) => [b.name, b]));
  const X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), pw = new THREE.Quaternion(), turn = (n, a) => { const b = byName[n]; b.parent.getWorldQuaternion(pw); b.quaternion.premultiply(pw.clone().invert().multiply(q.setFromAxisAngle(X, a)).multiply(pw)); b.updateMatrixWorld(true); };
  const take = () => bones.map((b) => [b.quaternion.clone(), b.position.clone()]), raw = Array.from({ length: N }, (_, i) => { poseAt(ctx, 'walk', (i * D) / N); return take(); });
  const mean = bones.map((_, k) => { const m = raw[0][k][0], s = new THREE.Vector4(); for (const f of raw) { const r = f[k][0], w = r.dot(m) < 0 ? -1 : 1; s.add(new THREE.Vector4(r.x * w, r.y * w, r.z * w, r.w * w)); } return new THREE.Quaternion(s.x, s.y, s.z, s.w).normalize(); });
  const table = raw.map((f) => { bones.forEach((b, k) => { const a = AMP[b.name] ?? 1; b.position.copy(f[k][1]); const d = mean[k].clone().invert().multiply(f[k][0]); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const s = Math.min(1, Math.hypot(d.x, d.y, d.z)); if (s > 1e-5) d.setFromAxisAngle(new THREE.Vector3(d.x, d.y, d.z).divideScalar(s), 2 * Math.asin(s) * a); b.quaternion.copy(mean[k]).multiply(d); }); ctx.root.updateMatrixWorld(true); turn('spine_02', -0.07); turn('neck_01', 0.04); return take(); });
  poseAt(ctx, 'idle', 0); const idle = take(), at = (ph, k) => { const x = (ph - Math.floor(ph)) * N, i = Math.floor(x) % N, a = table[i][k], b = table[(i + 1) % N][k], t = x - Math.floor(x); return [a[0].clone().slerp(b[0], t), a[1].clone().lerp(b[1], t)]; };
  const steps = Math.round(TOTAL * 60), times = [], keys = bones.map(() => [[], []]); let ph = 0;
  for (let i = 0; i <= steps; i++) { const t = (i / steps) * TOTAL, w = settle(t); times.push(t); bones.forEach((_, k) => { const [a, p] = at(ph, k); a.slerp(idle[k][0], w); p.lerp(idle[k][1], w); keys[k][0].push(...a.toArray()); keys[k][1].push(...p.toArray()); }); ph += (TOTAL / steps / P) * (1 - ease((t - 3 * P) / HALT)); }
  ctx.animations.push(new THREE.AnimationClip('enter', TOTAL, bones.flatMap((b, k) => [new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, keys[k][0]), new THREE.VectorKeyframeTrack(`${b.name}.position`, times, keys[k][1])])));
  // Maju per gambar = telapak yang menapak mundur sejauh itu, supaya kaki tidak meluncur di tanah.
  const count = LOOP + AFTER, foot = (s) => byName['foot_' + s].getWorldPosition(new THREE.Vector3()), go = []; let old = null;
  for (let f = 0; f <= count; f++) { poseAt(ctx, 'enter', Math.min(TOTAL - 1e-3, T0 + f / FPS)); const now = [foot('l'), foot('r')]; if (old) { const k = now.map((v, i) => Math.exp(-Math.min(v.y, old[i].y) * 60)), s = k[0] + k[1]; go.push(Math.max(0, now.reduce((a, v, i) => a + (k[i] / s) * (old[i].z - v.z), 0))); } old = now; }
  // Badan melaju tenang: dihaluskan, jumlahnya tetap.
  const near = (i) => (i < LOOP ? (j) => go[((j % LOOP) + LOOP) % LOOP] : (j) => go[Math.min(count - 1, j)]); return go.map((_, i) => { const g = near(i); let a = 0, n = 0; for (let j = -14; j <= 14; j++) { const w = Math.exp(-(j * j) / 72); a += g(i + j) * w; n += w; } return a / n; });
}
