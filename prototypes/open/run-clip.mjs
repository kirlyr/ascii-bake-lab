// Clip lari untuk bake (dev only), dibuat dari clip jalan: langkah lebih lebar, lutut dan siku lebih menekuk, badan condong, dan ada saat melayang.
import * as THREE from 'three';
import { poseAt } from '/src/bake/bake.ts';

/** Angin saat lari untuk jubah dan rantai. */
export const windy = (list) => list.map((c) => ({ ...c, wind: { ...c.wind, run: 3.4 }, gust: c.gust && { ...c.gust, run: 1 } }));
export function addRun(ctx) {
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
