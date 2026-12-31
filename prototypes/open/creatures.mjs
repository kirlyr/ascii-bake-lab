// Binatang: bentuk dari kode (tidak ada yang diunduh), digambar ke scene yang sama dengan bangunan, jadi ikut menjadi huruf. Perilakunya di flock.mjs.
import { flock } from './flock.mjs';
const WING = { crow: { s0: 0.1, elbow: 0.4 }, eagle: { s0: 0.07, elbow: 0.42 } }; // pangkal dan siku sayap
/** Satu burung, panjang badan ±1, menghadap +z. Per titik: letak, letak saat sayap terlipat, [jarak dari pangkal sayap, bagian, warna]. Bagian: 0 badan, 1 sayap, 2 kepala, 3 kaki. Warna: 0 badan, 1 pucat, 2 paruh. */
function shape(kind) {
  const eagle = kind === 'eagle', out = [], tri = (...v) => v.forEach((p) => out.push(...p)), v = (p, part = 0, tone = 0, f = p, s = 0) => [...p, ...f, s, part, tone], quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  const rings = eagle ? [[-0.3, 0, 0.05, 0.035, 0], [-0.12, -0.01, 0.10, 0.08, 0], [0.08, -0.01, 0.125, 0.105, 0], [0.24, 0.01, 0.095, 0.09, 0], [0.32, 0.03, 0.07, 0.07, 1], [0.40, 0.05, 0.066, 0.064, 1], [0.46, 0.05, 0.04, 0.042, 1]]
    : [[-0.3, -0.01, 0.045, 0.035, 0], [-0.12, -0.01, 0.12, 0.10, 0], [0.06, 0, 0.15, 0.135, 0], [0.20, 0.03, 0.12, 0.12, 0], [0.29, 0.08, 0.085, 0.085, 0], [0.37, 0.12, 0.09, 0.088, 0], [0.45, 0.12, 0.05, 0.05, 0]];
  const N = 7, ring = ([z, y, rx, ry, tone]) => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return v([Math.cos(a) * rx, y + Math.sin(a) * ry, z], z > 0.28 ? 2 : 0, tone); });
  for (let i = 1; i < rings.length; i++) { const a = ring(rings[i - 1]), b = ring(rings[i]); for (let k = 0; k < N; k++) quad(a[k], a[(k + 1) % N], b[(k + 1) % N], b[k]); }
  { const [z, y] = rings.at(-1), a = ring([z, y, 0.036, eagle ? 0.042 : 0.034, 2]), tip = v(eagle ? [0, y - 0.055, z + 0.085] : [0, y - 0.03, z + 0.17], 2, 2); for (let k = 0; k < N; k++) tri(a[k], a[(k + 1) % N], tip); }
  { const w = eagle ? 0.17 : 0.13, z = eagle ? -0.58 : -0.66; for (const q of [-1, 1]) { tri(v([0, 0.01, -0.2]), v([q * w, 0, z + 0.05], 0, +eagle), v([0, 0.01, z], 0, +eagle)); tri(v([0, 0.01, -0.2]), v([q * 0.05, 0, -0.2]), v([q * w, 0, z + 0.05], 0, +eagle)); } } // ekor
  // Sayap: [jarak dari pangkal, tepi depan z, tepi belakang z]. Terlipat = lempeng di sisi badan, ujungnya sampai ekor.
  const { s0 } = WING[kind], ribs = eagle ? [[0, 0.17, -0.14], [0.2, 0.21, -0.17], [0.42, 0.22, -0.16], [0.64, 0.17, -0.12], [0.8, 0.11, -0.10]] : [[0, 0.16, -0.14], [0.2, 0.19, -0.17], [0.4, 0.19, -0.15], [0.6, 0.12, -0.13], [0.72, 0.07, -0.12]], span = eagle ? 1.16 : 1.05;
  for (const q of [-1, 1]) {
    const at = (s, z, tone = 0) => { const t = s / span, c = (0.2 - z) / 0.4; return v([q * (s0 + s), 0.05 - Math.abs(z) * 0.05, z], 1, tone, [q * (0.155 - 0.10 * t * t), 0.11 - c * 0.17 * (1 - t * 0.6) - t * 0.05, 0.2 - t * 0.78 - c * 0.05], s); };
    for (let i = 1; i < ribs.length; i++) { const [s, a, b] = ribs[i - 1], [t, c, d] = ribs[i], m = (p, r) => p + (r - p) * 0.62; quad(at(s, a), at(t, c), at(t, m(c, d)), at(s, m(a, b))); quad(at(s, m(a, b)), at(t, m(c, d)), at(t, d, +eagle), at(s, b, +eagle)); }
    const [s, a, b] = ribs.at(-1), n = eagle ? 6 : 5; for (let i = 0; i < n; i++) { const z0 = a + ((b - a) * i) / n, z1 = a + ((b - a) * (i + 0.86)) / n, t = i / (n - 1), far = span - t * t * (eagle ? 0.2 : 0.17), z = a - 0.02 - t * (eagle ? 0.42 : 0.36); tri(at(s, z0), at(far, z), at(s, z1)); tri(at(far, z), at(far - 0.04, z - 0.035), at(s, z1)); } // bulu ujung
    if (!eagle) { const x = q * 0.055; for (const [dx, dz] of [[0.022, 0], [0, 0.022]]) quad(v([x - dx, -0.08, 0.02 - dz], 3, 2), v([x + dx, -0.08, 0.02 + dz], 3, 2), v([x + dx, -0.3, 0.02 + dz], 3, 2), v([x - dx, -0.3, 0.02 - dz], 3, 2)); }
  }
  return new Float32Array(out);
}
const SEE = 300, LEG = 0.3, COAT = { crow: [[0.20, 0.23, 0.31], [0.3, 0.34, 0.44], [0.42, 0.42, 0.44]], eagle: [[0.86, 0.63, 0.43], [1.5, 1.36, 1.12], [1.5, 0.98, 0.32]] };
/** Potongan shader bersama dari shaders.mjs. Sengaja kecil: tanpa peta bayangan dan tanpa bahan wilayah. */
export const creatureShaders = ({ COMMON, PLACE, PACKED, PACK }) => [`${COMMON}${PLACE}
layout(location=0) in vec3 aP;layout(location=1) in vec3 aF;layout(location=2) in vec3 aK;layout(location=3) in vec4 iAt;layout(location=4) in vec4 iTurn;layout(location=5) in vec4 iWing;uniform vec2 uBend;uniform vec3 uCoat[3];out vec3 vP;out vec3 vC;
vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(v.x*c-v.y*s,v.x*s+v.y*c);}
void main(){int part=int(aK.y+.5);vec3 p=aP;
  if(part==1){float s=min(aK.x,uBend.y),e=aK.x-s,q=sign(aP.x);p.x=q*(uBend.x+cos(iWing.x)*s+cos(iWing.x+iWing.y)*e);p.y+=sin(iWing.x)*s+sin(iWing.x+iWing.y)*e;p=mix(p,aF,iWing.z);}
  if(part==2)p.yz=rot(p.yz-vec2(.04,.26),iTurn.w)*vec2(1.)+vec2(.04,.26);
  if(part!=3){p.xy=rot(p.xy,iTurn.z);p.yz=rot(p.yz,iTurn.y);}else p.y=mix(-.08,p.y,iWing.w);
  p.y+=${LEG}*iWing.w;float c=cos(iTurn.x),s=sin(iTurn.x);p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s)*iAt.w+iAt.xyz;vP=p;vC=uCoat[int(aK.z+.5)];gl_Position=place(p);}`,
`${COMMON}in vec3 vP;in vec3 vC;uniform float uDark;${PACKED}
void draw(){gW=areas(vP.xz);vec3 v=normalize(uEye-vP),n=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(n,v)<0.)n=-n;
  // Dilihat dari atas (berlatar tanah) burung gelap seperti lubang di antara huruf; dilihat dari bawah (berlatar langit malam) lebih terang.
  float up=smoothstep(-.03,-.17,v.y);vec3 c=vC*light(vP,n,1.,vec2(1.),1.,.35)*mix(uDark,1.5,up)+haze(-v)*pow(1.-max(0.,dot(n,v)),2.)*.7*up;c=fog(c,vP);c/=max(1.,max(c.r,max(c.g,c.b))/1.8);o0=vec4(sqrt(clamp(c,0.,1.8)/1.8),6./255.);o1=vec4(n.xy*.5+.5,enc(packD(length(uEye-vP))));}
${PACK}`];
/** maps = [{ name, at, map }]. Kawanan sebuah area baru ada setelah bendanya dimuat (has(name)), karena tempat hinggapnya diukur dari benda itu. */
export function mountCreatures(gl, { maps, has, body, land, still }) {
  const F = 4, flocks = new Map(), kinds = ['crow', 'eagle'].map((kind) => {
    const mesh = shape(kind), vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), data = new Float32Array(12 * 48); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 9 * F, i * 3 * F); }
    gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 12 * F, i * 4 * F); gl.vertexAttribDivisor(3 + i, 1); } gl.bindVertexArray(null);
    return { kind, vao, ib, data, count: mesh.length / 9, bend: Object.values(WING[kind]), coat: COAT[kind].flat() };
  });
  const near = (p) => [...flocks.values()].flat().filter((f) => Math.hypot(f.mid.x - p.x, f.mid.z - p.z) < SEE);
  return {
    get birds() { return [...flocks.values()].flat().flatMap((f) => f.birds); },
    update(dt, hero) {
      for (const { name, at, map } of maps) if (map.creatures && !flocks.has(name) && has(name)) flocks.set(name, map.creatures.map((c) => flock(c, at, body, land)));
      if (!still) for (const f of near(hero)) f.update(dt, hero);
    },
    draw(u, hero) {
      const birds = near(hero).flatMap((f) => f.birds);
      for (const k of kinds) { let n = 0; for (const b of birds) if (b.kind === k.kind && n < 48) k.data.set([b.x, b.y, b.z, b.size, b.yaw, b.pitch, b.bank, b.head, b.a, b.b, b.fold, b.legs], 12 * n++); if (!n) continue; gl.bindBuffer(gl.ARRAY_BUFFER, k.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, k.data, 0, 12 * n); gl.uniform2fv(u.uBend, k.bend); gl.uniform3fv(u.uCoat, k.coat); gl.uniform1f(u.uDark, k.kind === 'crow' ? 0.38 : 1.5); gl.bindVertexArray(k.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, k.count, n); }
      gl.bindVertexArray(null);
    },
  };
}
