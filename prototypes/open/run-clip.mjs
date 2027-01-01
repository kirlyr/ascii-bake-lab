// Clip lari, lompat, lelah, dan menunggang untuk bake (dev only). Lari dibuat dari clip jalan: langkah lebih lebar, lutut dan siku lebih menekuk, badan condong,
// dan ada saat melayang. Lompat dan lelah dibuat dari pose diam.
import * as THREE from 'three';
import { poseAt } from '/src/bake/bake.ts';

/** Angin saat lari dan lompat untuk jubah dan rantai. */
export const windy = (list) => list.map((c) => ({ ...c, wind: { ...c.wind, run: 3.4, jump: 1.6, sit: 0.5, ridewalk: 1.5, ridetrot: 3, ridefast: 5.5 }, gust: c.gust && { ...c.gust, run: 1, ridewalk: 0.5, ridetrot: 0.9, ridefast: 1.3 } }));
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

/** Gerak menunggang, satu putaran = satu putaran langkah binatang (fase 0 = steed.mjs). Panggul naik-turun meredam pantulan; lutut dan tumit mengikuti, telapak tetap di tempatnya.
 *  lean = badan condong, rock = ayunan badan, n = ayunan per putaran, at = fase puncaknya, rise = panggul lepas dari pelana (m), lift = naik-turunnya, roll = goyang kiri-kanan, arm = ayunan lengan. */
const RIDES = { sit: { lean: 0.06, rock: 0.025, n: 1, at: 0, rise: 0, lift: 0.004, roll: 0, arm: 0.03, reach: 0, secs: 2.4 }, ridewalk: { lean: 0.1, rock: 0.055, n: 2, at: 0.1, rise: 0, lift: 0.012, roll: 0.07, arm: 0.1, reach: 0.06, secs: 1.02 },
  ridetrot: { lean: 0.27, rock: 0.07, n: 2, at: 0.1, rise: 0.022, lift: 0.03, roll: 0.03, arm: 0.12, reach: 0.18, secs: 0.72 }, ridefast: { lean: 0.5, rock: 0.13, n: 1, at: 0.97, rise: 0.03, lift: 0.032, roll: 0.02, arm: 0.26, reach: 0.34, secs: 0.56 } };
export function addRide(ctx) {
  const AX = { y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }, q = new THREE.Quaternion(), pw = new THREE.Quaternion(), bones = [], by = {}; ctx.root.traverse((b) => b.isBone && (bones.push(b), (by[b.name] = b)));
  const turn = turner(ctx), side = (n, a, ax = 'y') => { const b = by[n]; b.parent.getWorldQuaternion(pw); b.quaternion.premultiply(pw.clone().invert().multiply(q.setFromAxisAngle(AX[ax], a)).multiply(pw)); b.updateMatrixWorld(true); }, KEYS = 16, L2 = 0.86;
  for (const [name, R] of Object.entries(RIDES)) {
    const times = [], keys = bones.map(() => [[], []]);
    for (let i = 0; i <= KEYS; i++) {
      const w = (i / KEYS) * Math.PI * 2, c = Math.cos((w - R.at * Math.PI * 2) * R.n), late = Math.cos((w - (R.at + 0.14 / R.n) * Math.PI * 2) * R.n), s1 = Math.sin(w), up = R.rise - R.lift * c;
      poseAt(ctx, 'idle', 0); times.push((i / KEYS) * R.secs);
      const lean = R.lean + R.rock * late; turn('pelvis', lean * 0.25); turn('spine_01', lean * 0.35); turn('spine_02', lean * 0.25 + R.rock * 0.3 * c); turn('spine_03', lean * 0.15); turn('neck_01', -lean * 0.72 - R.rock * 0.25 * c);
      side('spine_01', R.roll * s1, 'z'); side('spine_03', -R.roll * 0.9 * s1, 'z'); side('spine_02', R.roll * 0.8 * Math.cos(w));
      const D = Math.min(L2 * 0.992, L2 * Math.cos(0.4) + up), bend = 2 * Math.acos(D / L2), pel = lean * 0.25;
      for (const [s, x] of [['l', 1], ['r', -1]]) { turn('thigh_' + s, -0.72 - pel - (bend - 0.8) / 2); side('thigh_' + s, x * 0.5); turn('calf_' + s, bend); turn('foot_' + s, -0.15 - (bend - 0.8) * 0.5 - R.lean * 0.25); }
      turn('upperarm_l', -0.45 - R.reach + R.arm * 0.6 * late); turn('lowerarm_l', -0.7 + R.reach * 0.7 - R.arm * late); turn('upperarm_r', R.reach * 0.5 - lean * 0.5 + R.arm * late); turn('lowerarm_r', -R.reach * 0.7 - R.arm * 0.7 * c); side('upperarm_r', -R.reach * 0.35, 'z');
      bones.forEach((b, n) => { const at = b.position.clone(); if (b.name === 'pelvis') { b.parent.getWorldQuaternion(pw); at.add(new THREE.Vector3(0, up, 0).applyQuaternion(pw.invert())); } keys[n][0].push(...b.quaternion.toArray()); keys[n][1].push(...at.toArray()); });
    }
    ctx.animations.push(new THREE.AnimationClip(name, R.secs, bones.flatMap((b, n) => [new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, keys[n][0]), new THREE.VectorKeyframeTrack(`${b.name}.position`, times, keys[n][1])])));
  }
}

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
