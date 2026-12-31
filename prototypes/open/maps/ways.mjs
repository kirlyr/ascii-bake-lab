// Jalan penunjuk arah: tiap area memakai bahan khasnya, bukan lempeng batu. Bentuknya di shader; file ini memberi letak titik terhadap jalan.
/**
 * GLSL yang mengisi `k` (jarak ke tepi jalan, negatif = di atasnya) dan `s` (panjang sepanjang jalan) untuk titik `w`.
 * lines = [[setengah lebar, [x, z], [x, z], ...], ...]. k dan s harus sudah ada.
 */
export function along(lines) {
  const f = (v) => v.toFixed(2), segs = lines.flatMap(([w, ...p]) => { let s = 0; return p.slice(1).map((b, i) => { const a = p[i], v = [a, b, w, s]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); return v; }); }), n = segs.length;
  return `{const vec4 R[${n}]=vec4[${n}](${segs.map(([a, b]) => `vec4(${[...a, ...b].map(f)})`)});const vec2 Q[${n}]=vec2[${n}](${segs.map(([, , w, s]) => `vec2(${f(w)},${f(s)})`)});
    for(int i=0;i<MANY(${n});i++){vec2 a=w-R[i].xy,b=R[i].zw-R[i].xy;float l=length(b),t=clamp(dot(a,b)/(l*l),0.,1.),r=length(a-b*t)-Q[i].x;if(r<k){k=r;s=Q[i].y+t*l;}}}`;
}
/** Sudut jalan dipotong pendek (3 unit), supaya papan dan tikar tidak patah di tikungan tetapi jalannya tidak bergeser dari benda di tepinya. */
export const smoothLine = (p) => p.flatMap((b, i) => { if (!i || i === p.length - 1) return [b]; return [p[i - 1], p[i + 1]].map((a) => { const t = Math.min(0.4, 3 / Math.hypot(a[0] - b[0], a[1] - b[1])); return [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t]; }); });
