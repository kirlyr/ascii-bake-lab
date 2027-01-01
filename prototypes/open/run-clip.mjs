// Clip lari, lompat, dan lelah untuk bake (dev only). Lari dibuat dari clip jalan: langkah lebih lebar, lutut dan siku lebih menekuk, badan condong,
// dan ada saat melayang. Lompat dan lelah dibuat dari pose diam.
import * as THREE from 'three';
import { poseAt } from '/src/bake/bake.ts';

/** Angin saat lari dan lompat untuk jubah dan rantai. */
export const windy = (list) => list.map((c) => ({ ...c, wind: { ...c.wind, run: 3.4, jump: 1.6 }, gust: c.gust && { ...c.gust, run: 1 } }));
/** Memutar tulang di sumbu samping dunia: + = bagian atas condong ke depan, atau anggota yang menggantung ke belakang. */
function turner(ctx) {
  const X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), pw = new THREE.Quaternion(), bones = {}; ctx.root.traverse((b) => b.isBone && (bones[b.name] = b));
  return (name, angle) => { const b = bones[name]; b.parent.getWorldQuaternion(pw); b.quaternion.premultiply(pw.clone().invert().multiply(q.setFromAxisAngle(X, angle)).multiply(pw)); b.updateMatrixWorld(true); };
}
// Satu pose: lean = badan condong, head = kepala, l dan r = [paha, betis, telapak], armL dan armR = [lengan atas, lengan bawah], down = panggul turun (m).
const JUMP = [
  { lean: 0.42, head: -0.3, l: [-0.95, 1.7, -0.75], r: [-0.95, 1.7, -0.75], armL: [0.75, -0.5], armR: [0.55, 0], down: 0.24 }, // ancang-ancang
  { lean: 0.1, head: -0.15, l: [-0.95, 1.35, 0.35], r: [0.3, 0.45, 0.65], armL: [-1.0, -0.8], armR: [-0.35, 0], down: 0 }, // naik
  { lean: 0.2, head: 0.05, l: [-0.7, 0.85, 0.1], r: [-0.1, 0.65, 0.35], armL: [-0.5, -0.6], armR: [-0.55, 0], down: 0 }, // turun
  { lean: 0.55, head: -0.35, l: [-1.1, 1.75, -0.65], r: [-0.75, 1.6, -0.85], armL: [0.1, -0.7], armR: [0.25, 0], down: 0.27 }, // mendarat
];
const TIRED = [0, 1].map((k) => ({ lean: 0.62 + 0.1 * k, head: -0.1 + 0.12 * k, l: [-0.4, 0.7, -0.3], r: [-0.4, 0.7, -0.3], armL: [-0.35, -0.35], armR: [-0.2 + 0.05 * k, 0], down: 0.055 + 0.012 * k })); // terengah: tarik dan buang napas
// Memanjat: dua gambar merayap di tebing (kiri dan kanan bergantian), lalu meraih tepi, menarik badan, menekan dengan dua tangan, dan satu kaki naik.
const CRAWL = { lean: 0.55, head: -0.55, l: [-1.45, 1.75, -0.2], r: [-0.25, 0.55, 0.2], armL: [-1.5, -0.35], armR: [-2.45, -0.2], down: 0.02 };
const CLIMB = [
  CRAWL, { ...CRAWL, l: CRAWL.r, r: CRAWL.l, armL: CRAWL.armR, armR: CRAWL.armL },
  { lean: 0.05, head: -0.35, l: [-0.45, 0.95, 0.5], r: [0.05, 0.45, 0.6], armL: [-2.5, -0.35], armR: [-2.4, -0.35], down: 0 },
  { lean: 0.35, head: -0.35, l: [-0.95, 1.6, 0.3], r: [0.05, 0.6, 0.6], armL: [-1.35, -1.25], armR: [-1.3, -1.2], down: 0 },
  { lean: 0.75, head: -0.55, l: [-1.75, 2, -0.1], r: [0.15, 0.35, 0.6], armL: [-0.35, -0.3], armR: [-0.3, -0.3], down: 0 },
  { lean: 0.8, head: -0.5, l: [-1.6, 1.9, -0.35], r: [-0.55, 1.35, 0.1], armL: [-0.55, -0.25], armR: [-0.5, -0.25], down: 0.2 },
];
function addPoses(ctx, name, poses, seconds) {
  const bones = [], turn = turner(ctx), pw = new THREE.Quaternion(), times = [], keys = []; ctx.root.traverse((b) => b.isBone && bones.push(b)); bones.forEach(() => keys.push([[], []]));
  [...poses, poses[0]].forEach((p, i) => {
    poseAt(ctx, 'idle', 0); times.push((i / poses.length) * seconds);
    turn('spine_01', p.lean * 0.6); turn('spine_02', p.lean * 0.4); turn('neck_01', p.head);
    for (const s of ['l', 'r']) ['thigh_', 'calf_', 'foot_'].forEach((b, k) => turn(b + s, p[s][k]));
    turn('upperarm_l', p.armL[0]); turn('lowerarm_l', p.armL[1]); turn('upperarm_r', p.armR[0]); turn('lowerarm_r', p.armR[1]);
    bones.forEach((b, k) => { keys[k][0].push(...b.quaternion.toArray()); const at = b.position.clone(); if (b.name === 'pelvis') { b.parent.getWorldQuaternion(pw); at.add(new THREE.Vector3(0, -p.down, 0).applyQuaternion(pw.invert())); } keys[k][1].push(...at.toArray()); });
  });
  ctx.animations.push(new THREE.AnimationClip(name, seconds, bones.flatMap((b, k) => [new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, keys[k][0]), new THREE.VectorKeyframeTrack(`${b.name}.position`, times, keys[k][1])])));
}
/** climb: 6 gambar, dipilih moves.mjs. jump: 4 gambar (ancang-ancang, naik, turun, mendarat), dipilih moves.mjs. tired: 2 gambar, berulang. */
export function addMoves(ctx) { addRun(ctx); addPoses(ctx, 'jump', JUMP, 0.8); addPoses(ctx, 'tired', TIRED, 1.4); addPoses(ctx, 'climb', CLIMB, 1.5); }

export function addRun(ctx) {
  const src = poseAt(ctx, 'walk', 0), N = 24, D = src.duration, OUT = D * 0.62, bones = []; ctx.root.traverse((b) => b.isBone && bones.push(b));
  const frames = Array.from({ length: N }, (_, i) => { poseAt(ctx, 'walk', (i * D) / N); return bones.map((b) => [b.quaternion.clone(), b.position.clone()]); });
  const mean = bones.map((_, k) => { const m = frames[0][k][0].clone(), s = new THREE.Vector4(); for (const f of frames) { const q = f[k][0], w = q.dot(m) < 0 ? -1 : 1; s.add(new THREE.Vector4(q.x * w, q.y * w, q.z * w, q.w * w)); } return new THREE.Quaternion(s.x, s.y, s.z, s.w).normalize(); });
  const at = Object.fromEntries(bones.map((b, i) => [b.name, i])), amp = { thigh_l: 1.75, thigh_r: 1.75, calf_l: 1.5, calf_r: 1.5, foot_l: 1.2, foot_r: 1.2, upperarm_l: 2.4, spine_01: 1.4, spine_03: 1.4 }, pw = new THREE.Quaternion();
  const turn = turner(ctx);
  const keys = bones.map(() => [[], []]), times = [];
  for (let i = 0; i <= N; i++) {
    const f = frames[i % N], ph = (i / N) * Math.PI * 2; poseAt(ctx, 'walk', ((i % N) * D) / N);
    bones.forEach((b, k) => { const a = amp[b.name] ?? 1; b.position.copy(f[k][1]); if (a !== 1) { const d = mean[k].clone().invert().multiply(f[k][0]); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w); const s = Math.min(1, Math.hypot(d.x, d.y, d.z)), ang = 2 * Math.asin(s) * a; if (s > 1e-5) d.setFromAxisAngle(new THREE.Vector3(d.x, d.y, d.z).divideScalar(s), ang); b.quaternion.copy(mean[k]).multiply(d); } });
    ctx.root.updateMatrixWorld(true);
    turn('spine_01', 0.24); turn('spine_02', 0.12); turn('neck_01', -0.26); turn('upperarm_r', 0.3 + 0.35 * Math.cos(ph));
    // Lutut menekuk saat kaki terayun ke belakang; siku kiri menekuk.
    for (const s of ['l', 'r']) { const th = bones[at['thigh_' + s]], k = bones[at['calf_' + s]], a = th.getWorldPosition(new THREE.Vector3()), c = k.getWorldPosition(new THREE.Vector3()), back = Math.max(0, Math.min(1, 0.45 + (a.z - c.z) * 1.6)); turn('calf_' + s, 0.25 + 0.75 * back); turn('thigh_' + s, -0.16); }
    turn('lowerarm_l', -0.95);
    const lift = 0.08 * Math.abs(Math.sin(ph + 0.4)) - 0.045; times.push((i / N) * OUT);
    bones.forEach((b, k) => { keys[k][0].push(...b.quaternion.toArray()); const p = b.position.clone(); if (b.name === 'pelvis') { b.parent.getWorldQuaternion(pw); p.add(new THREE.Vector3(0, lift, 0).applyQuaternion(pw.invert())); } keys[k][1].push(...p.toArray()); });
  }
  ctx.animations.push(new THREE.AnimationClip('run', OUT, bones.flatMap((b, k) => [new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, keys[k][0]), new THREE.VectorKeyframeTrack(`${b.name}.position`, times, keys[k][1])])));
}
