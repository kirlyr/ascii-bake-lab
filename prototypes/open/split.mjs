// Belah satu .layer (../gate/layers.mjs) saat dikemas: bagian awal = diam dan jalan, `rest` = lari, lompat, lelah yang menyusul setelah dunia tampil,
// ditambah gerak menunggang (wear/ride/) supaya jumlah berkasnya tidak bertambah. Loader melihat clip `sit` sudah ada, jadi berkas ride tidak diminta lagi.
import { gunzipSync, gzipSync } from 'node:zlib';
export const FIRST = ['idle', 'walk'];
const open = (file) => { const b = gunzipSync(file), l = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + l)); let n = 0; for (let f = 0; f < h.frames; f++) n += h.boxes[f * 4 + 2] * h.boxes[f * 4 + 3]; return { h, plane: (p) => b.subarray(4 + l + p * n, 4 + l + (p + 1) * n) }; };
/** Sambung dua .layer item yang sama: gambar b sesudah gambar a. */
export function joinLayers(a, b) {
  const [A, B] = [open(a), open(b)]; if (A.h.key !== B.h.key || `${A.h.parts}|${A.h.size}|${A.h.origin}` !== `${B.h.parts}|${B.h.size}|${B.h.origin}`) throw new Error(`${A.h.key}: the two layers do not match.`);
  const head = Buffer.from(JSON.stringify({ ...A.h, frames: A.h.frames + B.h.frames, boxes: [...A.h.boxes, ...B.h.boxes], clips: { ...A.h.clips, ...Object.fromEntries(Object.entries(B.h.clips).map(([k, c]) => [k, { ...c, start: c.start + A.h.frames }])) } })), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
  return gzipSync(Buffer.concat([len, head, ...[0, 1, 2, 3, 4].flatMap((p) => [A.plane(p), B.plane(p)])]), { level: 9 });
}
export function splitLayer(file, ride) {
  const b = gunzipSync(file), l = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + l)), px = [0]; for (let f = 0; f < h.frames; f++) px.push(px[f] + h.boxes[f * 4 + 2] * h.boxes[f * 4 + 3]);
  const cut = Math.max(...FIRST.map((k) => h.clips[k].start + h.clips[k].count * h.views.length)), late = Object.entries(h.clips).filter(([k]) => !FIRST.includes(k)); if (late.some(([, c]) => c.start < cut)) throw new Error(`${h.key}: the first clips must come first.`);
  const part = (a, z, clips, more) => { const head = Buffer.from(JSON.stringify({ ...h, ...more, frames: z - a, boxes: h.boxes.slice(a * 4, z * 4), clips: Object.fromEntries(clips.map(([k, c]) => [k, { ...c, start: c.start - a }])) })), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
    return gzipSync(Buffer.concat([len, head, ...[0, 1, 2, 3, 4].map((p) => b.subarray(4 + l + p * px[h.frames] + px[a], 4 + l + p * px[h.frames] + px[z]))]), { level: 9 }); };
  return [part(0, cut, FIRST.map((k) => [k, h.clips[k]]), { rest: true }), ride ? joinLayers(part(cut, h.frames, late, {}), ride) : part(cut, h.frames, late, {})];
}
