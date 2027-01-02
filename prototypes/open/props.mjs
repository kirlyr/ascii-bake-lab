// Batu, pohon, dan semak yang digambar huruf (?grass=9): papan menghadap kamera, gambarnya dipilih dari 16 arah dan beberapa ukuran supaya hurufnya selalu utuh dan terbaca.
// Gambar disusun props-bake.mjs (props/props.bin), letaknya maps/<peta>.props.json. Jaring 3D-nya tetap dipakai untuk bayangan dan tabrakan.
import { SX, SY } from './shaders.mjs';
const LISTS = import.meta.glob('./maps/*.props.json', { import: 'default' }), TAU = Math.PI * 2, clamp = (v) => Math.max(0, Math.min(1, v));
export const listOf = async (name) => (await LISTS[`./maps/${name}.props.json`]?.()) ?? [];
/** Untuk cluster(): apakah segitiga ini (bahan, titik tengah) bagian dari benda yang digambar huruf? */
export function inside(list) {
  const grid = new Map(), key = (x, z) => Math.round(x / 8) * 4096 + Math.round(z / 8); for (const p of list) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(p[1] + i * 8, p[3] + j * 8); grid.has(k) ? grid.get(k).push(p) : grid.set(k, [p]); }
  return (m, x, y, z) => (m === 14 || m === 12 || m === 5) && !!grid.get(key(x, z))?.some(([kind, a, b, c, r, h]) => { const d = Math.hypot(x - a, z - c), v = y - b; return kind === 'rock' ? m === 14 && Math.hypot(d, v) < r * 1.05 : kind === 'tree' ? (m === 12 ? d < r * 1.6 && v > 1 : m === 5 && d < 1.5 && v > -1 && v < h + 1.6) : m === 12 && d < r * 1.7 && v > -0.5 && v < r * 2; });
}
export const propShaders = (S) => {
  const vert = (out, shade = '') => `${S.COMMON}${S.PLACE}layout(location=0) in vec4 aAt;/* letak, ukuran */layout(location=1) in vec4 aBox;/* bawah, atas, lebar, campuran */layout(location=2) in vec4 aA;layout(location=3) in vec4 aB;/* kotak di tekstur */layout(location=4) in vec2 aTint;uniform vec2 uKeyed;/* bulan, matahari sedang bersinar */
out vec2 vQ;out vec3 vP;flat out vec4 vA;flat out vec4 vB;flat out vec3 vMix;flat out vec2 vSh;
void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vQ=vec2(c.x,1.-c.y);vA=aA;vB=aB;vMix=vec3(aBox.w,aTint);vP=aAt.xyz+aAt.w*(uRight*(c.x-.5)*aBox.z+uUp*mix(aBox.x,aBox.y,c.y));vSh=vec2(1.);${shade}gl_Position=${out};}`;
  const read = `uniform sampler2D uLetters;in vec2 vQ;in vec3 vP;flat in vec4 vA;flat in vec4 vB;flat in vec3 vMix;flat in vec2 vSh;
ivec4 cell(vec4 r,vec2 q){return ivec4(texelFetch(uLetters,ivec2(r.xy)+ivec2(min(q*r.zw,r.zw-1.)),0)*255.+.5);}
bool full(ivec4 a){return a.b>>4>5;}`;
  return {
    propDepth: [vert('place(vP)'), `${S.COMMON}${read}layout(location=0) out highp uvec4 o;void main(){if(!full(cell(vMix.x>.5?vB:vA,vQ)))discard;o=uvec4(pack4(vec4(.2,.2,.2,47./255.)),pack4(vec4(.5,.5,enc(packD(length(vP-uEye))))),0u,0u);}`],
    propInk: [vert('uVP*vec4(vP,1.)', 'vec3 up=vec3(0.,1.,0.),top=aAt.xyz+up*aAt.w*aBox.y*.9;/* kena bulan atau matahari? dilihat di atas bendanya sendiri */if(uKeyed.x>0.)vSh.x=moonlit(top+uMoon*aAt.w*.5,up);if(uKeyed.y>0.)vSh.y=sunlit(top+uSunny*aAt.w*.5,up);'), `${S.COMMON}${read}uniform sampler2D uAtlas;uniform highp usampler2D uG;uniform vec4 uView;uniform vec3 uBase3[3];out vec4 o;
vec3 tone_(vec3 c){float l=dot(c,vec3(.3,.55,.15)),v=clamp(sqrt(l*1.55),0.,1.);c=c/(l+.05)*mix(.05,1.,v)*(.55+.45*v)*1.12;return c/max(1.,max(c.r,max(c.g,c.b)));}
vec4 one(vec4 r){vec2 f=fract(vQ*r.zw);ivec4 a=cell(r,vQ);if(a.b==0)return vec4(0.);vec2 v=vec2(a.a>>4,a.a&15)/15.*2.-1.;vec3 n=normalize(uRight*v.x+uUp*v.y-uFwd*sqrt(max(.05,1.-dot(v,v))));
  int part=vMix.y<.5?0:(a.b&8)>0?1:2;float t=float(a.g)/255.,day=smoothstep(.62,.80,uPaper);vec3 c=fog(uBase3[part]*light(vP,n,.8,vSh,1.,part==1?.4:.1)*(part==1?1.1:1.05),vP);c=tone_(c);
  float g=float(a.r),ink=textureLod(uAtlas,vec2(mod(g,32.)+f.x,13.+floor(g/32.)+f.y)/vec2(32.,16.),clamp(log2(32.*r.z/vMix.z),0.,3.)).r;
  float fill=full(a)?1.:0.;vec3 back=c*mix(.20,.60,day)*(.55+.6*t),top=min(c*(.62+.95*t)*mix(.74,1.05,day)+.03,vec3(1.));float k=min(1.,ink*1.15);return vec4(mix(back*fill,top,k),max(fill,k));}
void main(){gW=areas(vP.xz);ivec2 g=ivec2((gl_FragCoord.xy+uView.xy)/uView.zw*vec2(${SX}.,${SY}.));if(dec(open4(texelFetch(uG,g,0).g).ba)<length(vP-uEye)-.6)discard;
  vec4 c=vMix.x<.999?one(vA):vec4(0.);if(vMix.x>.001)c=mix(c,one(vB),vMix.x);if(c.a<.01)discard;o=c;}`] };
};
export async function mountProps(gl, url, gunzip, texture) {
  const buf = await gunzip(url), n = new DataView(buf.buffer, buf.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + n))), [W, H] = head.size, N = W * H, px = new Uint8Array(N * 4), at = 4 + n; for (let i = 0; i < N; i++) for (let c = 0; c < 4; c++) px[i * 4 + c] = buf[at + c * N + i];
  const tex = texture(13, gl.RGBA8, W, H); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const vao = gl.createVertexArray(), vbo = gl.createBuffer(), MAX = 512, F = 18, data = new Float32Array(MAX * F); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); [4, 4, 4, 4, 2].reduce((o, s, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, F * 4, o * 4); gl.vertexAttribDivisor(i, 1); return o + s; }, 0); gl.bindVertexArray(null);
  const { dirs: D, levels: LV, shapes } = head;
  /** Ubah daftar peta menjadi benda: gambar yang cocok, ukuran, dan putarannya sendiri. */
  const ready = (list, [ox, oz]) => list.map(([kind, x, y, z, r, h], i) => { const shape = kind === 'rock' ? shapes[h / r < 0.62 ? 'rock2' : i % 2 ? 'rock0' : 'rock1'] : kind === 'tree' ? shapes[i % 2 ? 'tree0' : 'tree1'] : shapes.bush0, s = kind === 'tree' ? (h * 0.72 + 2.3 * r) / 3.85 : kind === 'bush' ? r * 1.25 : r; return { kind: +(kind !== 'rock'), at: [x + ox, kind === 'rock' ? y - r * 0.3 : y, z + oz], s, shape, spin: (i * 0.618) % 1 * D, far: s * 4 }; });
  /** Isi data gambar untuk yang terlihat, dari jauh ke dekat. fl = piksel per satuan di jarak 1. */
  function fill(items, eye, fwd, fl, letter, seen) {
    const show = []; for (const q of items) { const d = (q.at[0] - eye[0]) * fwd[0] + (q.at[1] - eye[1]) * fwd[1] + (q.at[2] - eye[2]) * fwd[2]; if (d > 0.4 && d < 420 && seen([q.at[0], q.at[1] + q.s * q.shape.hi / 2, q.at[2]], q.far)) show.push([d, q]); } show.sort((a, b) => b[0] - a[0]); if (show.length > MAX) show.splice(0, show.length - MAX);
    show.forEach(([d, { at, s, shape, spin, kind }], i) => {
      const { lo, hi, wide, cells } = shape, px = ((s * (hi - lo)) / cells[0][3]) * 0.6154 * (fl / d), x = Math.log2(letter / px), u = x - Math.floor(x); let a = Math.max(0, Math.min(LV - 1, Math.ceil(x))), b = a, w = 0; if (x > 0 && x < LV - 1 && u < 0.3) { a = Math.floor(x); b = a + 1; w = u / 0.3; }
      const t = (((Math.atan2(eye[0] - at[0], eye[2] - at[2]) / TAU) * D + spin) % D + D) % D, near = Math.floor(t), e = t - near; let p = Math.round(t) % D, q = p; if (a === b && e > 0.38 && e < 0.62) { p = near; q = (near + 1) % D; w = clamp((e - 0.38) / 0.24); }
      data.set([...at, s, lo, hi, wide, w, ...cells[p * LV + a], ...cells[q * LV + b], kind, (s * wide * fl) / d], i * F);
    }); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, show.length * F)); return show.length;
  }
  return { glyphs: [...head.set], tex, ready, fill, draw(n) { gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null); } };
}
