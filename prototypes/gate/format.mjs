// Format .world: gzip( u32 panjang header | header JSON | 8 plane byte, tiap plane delta horizontal ).
// Plane: material<<4|bulan, detail, normalX, normalY, depthHi, depthLo, langit<<4|api, oborKiri<<4|oborKanan
export const PLANES = 8;

export function packWorld(header, data) {
  const { width: w, height: h } = header, n = w * h;
  const head = new TextEncoder().encode(JSON.stringify(header));
  const out = new Uint8Array(4 + head.length + n * PLANES);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  let o = 4 + head.length;
  for (let p = 0; p < PLANES; p++) for (let y = 0; y < h; y++) {
    let prev = 0;
    for (let x = 0; x < w; x++) { const v = data[(y * w + x) * PLANES + p]; out[o++] = v - prev; prev = v; }
  }
  return out;
}

/** Kembalikan header + dua tekstur RGBA8 (4 plane per tekstur). */
export function unpackWorld(buf) {
  const len = new DataView(buf.buffer, buf.byteOffset).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len)));
  const { width: w, height: h } = header, n = w * h;
  const a = new Uint8Array(n * 4), b = new Uint8Array(n * 4);
  let o = 4 + len;
  for (let p = 0; p < PLANES; p++) {
    const t = p < 4 ? a : b, c = p & 3;
    for (let y = 0; y < h; y++) {
      let v = 0;
      for (let x = 0; x < w; x++) { v = (v + buf[o++]) & 255; t[(y * w + x) * 4 + c] = v; }
    }
  }
  return { header, a, b };
}
