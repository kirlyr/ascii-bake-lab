// Batu, pohon, dan semak yang digambar huruf (?grass=9). Bentuknya satu jaring 3D rinci (props-bake.mjs), jadi tidak pernah berganti saat diputari; cahayanya diam di dunia,
// jadi sisi yang menghadap matahari terang dan sisi sebaliknya gelap. Kisi hurufnya menempel di benda: tiap kotak melihat 6 titik bentuk itu, lalu memakai huruf yang paling mirip.
// Letaknya maps/<peta>.props.json. Jaring lama di peta tetap dipakai untuk bayangan dan tabrakan.
import { SX, SY } from './shaders.mjs';
const LISTS = import.meta.glob('./maps/*.props.json', { import: 'default' }), TAU = Math.PI * 2, clamp = (v) => Math.max(0, Math.min(1, v));
export const listOf = async (name) => (await LISTS[`./maps/${name}.props.json`]?.()) ?? [];
/** Untuk cluster(): apakah segitiga ini (bahan, titik tengah) bagian dari benda yang digambar huruf? */
export function inside(list) {
  const grid = new Map(), key = (x, z) => Math.round(x / 8) * 4096 + Math.round(z / 8); for (const p of list) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(p[1] + i * 8, p[3] + j * 8); grid.has(k) ? grid.get(k).push(p) : grid.set(k, [p]); }
  return (m, x, y, z) => (m === 14 || m === 12 || m === 5) && !!grid.get(key(x, z))?.some(([kind, a, b, c, r, h]) => { const d = Math.hypot(x - a, z - c), v = y - b; return kind === 'rock' ? m === 14 && Math.hypot(d, v) < r * 1.05 : kind === 'tree' ? (m === 12 ? d < r * 1.6 && v > 1 : m === 5 && d < 1.5 && v > -1 && v < h + 1.6) : m === 12 && d < r * 1.7 && v > -0.5 && v < r * 2; });
}
export const propShaders = (S) => {
  const solidVert = `${S.COMMON}${S.PLACE}layout(location=0) in vec3 aP;layout(location=1) in vec2 aM;layout(location=2) in vec3 aN;layout(location=3) in vec4 aAt;/* letak, ukuran */layout(location=4) in vec4 aTint;/* jenis, putaran, nomor, ukuran kotak huruf */layout(location=5) in vec4 aBox;
flat out vec3 vTop;out vec3 vO;out vec3 vP;out vec3 vN;out vec2 vM;flat out vec4 vT;
void main(){float s=sin(aTint.y),c=cos(aTint.y);mat3 r=mat3(c,0.,-s,0.,1.,0.,s,0.,c);vO=aP/8000.;vP=aAt.xyz+r*vO*aAt.w;vN=r*aN;vM=aM;vT=vec4(aTint.xyz,aAt.w);vTop=aAt.xyz+vec3(0.,aBox.z*.9,0.);gl_Position=place(vP);}`;
  const solidFrag = `${S.COMMON}uniform vec2 uKeyed;/* bulan, matahari sedang bersinar */flat in vec3 vTop;in vec3 vO;in vec3 vP;in vec3 vN;in vec2 vM;flat in vec4 vT;layout(location=0) out highp uvec4 o;
void main(){float dist=length(vP-uEye),px=dist*uLens.y*.006/vT.w;bool rock=vT.x<.5;/* px = jarak antartitik contoh dalam satuan benda; pola yang lebih kecil dari itu dihilangkan supaya tidak berkedip */
  float e=mix(vM.x*vM.x,vM.x,.4),a=vn3(vO*3.1)*.6+vn3(vO*6.3)*.4,fine=smoothstep(.16,.04,px);e*=.62+.7*mix(.5,a,smoothstep(.35,.12,px));
  if(rock){float k=min(abs(vn3(vO*1.5+3.)-.5),abs(vn3(vO*2.3+11.)-.5)*1.5);e=mix(.5,1.5,smoothstep(.3,.72,a))*mix(.5,1.,vM.x)*mix(1.,.38,(1.-smoothstep(.012,.045,k))*fine);}
  else if(vM.y>.5)e*=mix(1.,.55+.95*vn3(vO*9.5),fine);else e*=mix(1.,.6+.8*vn(vec2(atan(vO.z,vO.x)*4.,vO.y*1.6)),fine);
  /* Kena bulan atau matahari? Dilihat di atas bendanya sendiri. Dihitung di sini, bukan di vertex shader inkVert: di Windows (Direct3D 11) itu gagal dikompilasi, konteks WebGL hilang, dan layar jadi putih. */
  vec3 up=vec3(0.,1.,0.);float moon=uKeyed.x>0.?moonlit(vTop+uMoon*vT.w*.5,up):1.,sun=uKeyed.y>0.?sunlit(vTop+uSunny*vT.w*.5,up):1.;
  o=uvec4(pack4(vec4(.2,.2,.2,47./255.)),pack4(vec4(.5,.5,enc(packD(dist)))),pack4(vec4(normalize(vN)*.5+.5,vT.z/255.)),uint(min(e,1.25)*200.)|(rock?0u:vM.y>.5?1u:2u)<<8|uint(clamp(moon,0.,1.)*63.)<<10|uint(clamp(sun,0.,1.)*63.)<<16);}`;
  const inkVert = `${S.COMMON}layout(location=3) in vec4 aAt;layout(location=4) in vec4 aTint;layout(location=5) in vec4 aBox;/* setengah lebar, bawah, atas, piksel per satuan */
out vec2 vQ;out vec3 vP;flat out vec4 vT;flat out float vPpu;flat out float vR;
void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vQ=vec2(mix(-aBox.x,aBox.x,c.x),mix(aBox.y,aBox.z,c.y));vT=aTint;vPpu=aBox.w;vR=aBox.x;vP=aAt.xyz+uRight*vQ.x+uUp*vQ.y;gl_Position=uVP*vec4(vP,1.);}`;
  const inkFrag = `${S.COMMON}uniform sampler2D uAtlas,uPick;uniform highp usampler2D uG;uniform vec4 uView;uniform vec3 uBase3[3];uniform vec2 uKeyed;in vec2 vQ;in vec3 vP;flat in vec4 vT;flat in float vPpu;flat in float vR;out vec4 o;
vec3 tone_(vec3 c){float l=dot(c,vec3(.3,.55,.15)),v=clamp(sqrt(l*1.55),0.,1.);c=c/(l+.05)*mix(.05,1.,v)*(.55+.45*v)*1.12;return c/max(1.,max(c.r,max(c.g,c.b)));}
bool mine(uvec4 u){return int(u.r>>24)==47&&int(u.b>>24)==int(vT.z+.5);}
/** Satu kotak huruf selebar w: 2 x 3 titik bentuk di dalamnya, masing-masing diterangi dari arah matahari atau bulan. */
vec4 one(float w,bool own){
  vec2 cs=vec2(w,w*1.62),cell=floor(vQ/cs),f=vQ/cs-cell,here=(gl_FragCoord.xy+uView.xy)/uView.zw,mean=vec2(0.);vec3 key=uKeyed.y>0.?uSunny:uMoon,ns=vec3(0.);vec2 lit=vec2(1.);float sum=0.,parts[3]=float[3](0.,0.,0.);int code=0,m=1,cov=0;
  for(int i=0;i<6;i++){vec2 q=(cell+vec2((float(i&1)+.5)/2.,1.-(float(i>>1)+.5)/3.))*cs;uvec4 u=texelFetch(uG,ivec2(floor((here+(q-vQ)*vPpu/uView.zw)*vec2(${SX}.,${SY}.))),0);float t=0.;
    if(mine(u)){vec3 n=normalize(open4(u.b).rgb*2.-1.);lit=vec2(u.a>>10&63u,u.a>>16&63u)/63.;float sh=.45+.55*(uKeyed.y>0.?lit.y:lit.x);t=float(u.a&255u)/200.*(.17+.22*max(0.,n.y)+1.25*sh*smoothstep(-.15,.9,dot(n,key)));ns+=n;cov++;parts[int(u.a>>8&3u)]+=1.;}
    t*=parts[0]>0.?1.12:1.;sum+=t;code+=m*int(clamp(t*4.+.5,0.,4.99));m*=5;}
  if(cov==0)return vec4(0.);int part=parts[0]>0.?0:parts[1]>=parts[2]?1:2;float t=min(sum/float(cov),1.05),day=smoothstep(.62,.80,uPaper),g=floor(texelFetch(uPick,ivec2(code%125,code/125),0).r*255.+.5);
  vec3 c=tone_(fog(uBase3[part]*light(vP,normalize(ns+1e-4),.9,max(lit,vec2(.18)),1.,.7)*(part==1?1.25:part==0?.95:1.1),vP));
  float ink=textureLod(uAtlas,vec2(mod(g,32.)+f.x,14.+floor(g/32.)-f.y)/vec2(32.,16.),clamp(log2(32./(w*vPpu)),0.,3.)).r,fill=cov>4||own?1.:0.,q=min(1.,ink*1.15);
  vec3 back=c*mix(.20,.52,day)*(.55+.9*t),top=min(c*(.6+1.05*t)*mix(.8,1.1,day)+.02,vec3(1.));return vec4(mix(back*fill,top,q),max(fill,q));}
void main(){uvec4 u=texelFetch(uG,ivec2((gl_FragCoord.xy+uView.xy)/uView.zw*vec2(${SX}.,${SY}.)),0);if(!mine(u)&&dec(open4(u.g).ba)<length(vP-uEye)-.35*vR)discard;
  gW=areas(vP.xz);float k=log2(vT.w),n=floor(k),b=smoothstep(.72,1.,k-n);/* ukuran huruf berlipat dua menurut jarak, pergantiannya memudar */vec4 c=b<.999?one(exp2(n),mine(u)):vec4(0.);if(b>.001)c=mix(c,one(exp2(n+1.),mine(u)),b);if(c.a<.01)discard;o=c;}`;
  return { propSolid: [solidVert, solidFrag], propInk: [inkVert, inkFrag] };
};
export async function mountProps(gl, url, gunzip, texture) {
  const buf = await gunzip(url), n = new DataView(buf.buffer, buf.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + n))), a = 4 + n, b = a + head.vertices * 12, c = b + head.indices * 4, { shapes } = head;
  const pick = texture(14, gl.R8, 125, 125); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 125, 125, gl.RED, gl.UNSIGNED_BYTE, buf.subarray(c, c + 15625));
  const vao = gl.createVertexArray(), vbo = gl.createBuffer(), F = 12; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(a, b), gl.STATIC_DRAW); [[3, gl.SHORT, false, 0], [2, gl.UNSIGNED_BYTE, true, 6], [3, gl.BYTE, true, 8]].forEach(([s, t, u, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, t, u, 12, o); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, buf.subarray(b, c), gl.STATIC_DRAW); for (const i of [3, 4, 5]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  const from = (i) => { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); [3, 4, 5].forEach((k, j) => gl.vertexAttribPointer(k, 4, gl.FLOAT, false, F * 4, (i * F + j * 4) * 4)); };
  /** Ubah daftar peta menjadi benda: bentuk, ukuran, dan putarannya sendiri. */
  const ready = (list, [ox, oz]) => list.map(([kind, x, y, z, r, h], i) => ({ kind: +(kind !== 'rock'), at: [x + ox, kind === 'rock' ? y - r * 0.3 : y, z + oz], s: kind === 'tree' ? (h * 0.72 + 2.3 * r) / 3.85 : kind === 'bush' ? r * 1.25 : r, shape: kind === 'rock' ? (h / r < 0.62 ? 'rock2' : i % 2 ? 'rock0' : 'rock1') : kind === 'tree' ? (i % 2 ? 'tree0' : 'tree1') : 'bush0', spin: i * 2.4 }));
  /** Yang terlihat, dari jauh ke dekat. fl = piksel per satuan di jarak 1, letter = lebar huruf terkecil (piksel). tag membedakan benda yang bertumpuk di layar. */
  function see(items, eye, fwd, fl, letter, seen, tag) {
    const show = []; for (const q of items) { const { lo, hi, wide } = shapes[q.shape], d = (q.at[0] - eye[0]) * fwd[0] + (q.at[1] - eye[1]) * fwd[1] + (q.at[2] - eye[2]) * fwd[2]; if (d > 0.4 && d < 420 && seen([q.at[0], q.at[1] + q.s * hi / 2, q.at[2]], q.s * 3)) show.push({ q, d, lod: +(d / q.s > 16), box: [q.s * wide * 1.12, q.s * lo * 2 - q.s * wide * 0.4, q.s * hi * 1.08, fl / d], tag: tag() }); }
    return show.map((v) => ({ ...v, row: [...v.q.at, v.q.s, v.q.kind, v.q.spin, v.tag, (letter * v.d) / fl, ...v.box] }));
  }
  const send = (l) => { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l.flatMap((v) => v.row)), gl.STREAM_DRAW); };
  return { glyphs: [...head.set], pick, ready, see,
    solid(list) { const l = [...list].sort((p, q) => (p.q.shape + p.lod < q.q.shape + q.lod ? -1 : 1)); if (!l.length) return; send(l); for (let i = 0, j; i < l.length; i = j) { j = i + 1; while (j < l.length && l[j].q.shape === l[i].q.shape && l[j].lod === l[i].lod) j++; from(i); const { at, n: count } = shapes[l[i].q.shape].lods[l[i].lod]; gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, at * 4, j - i); } gl.bindVertexArray(null); },
    ink(list) { if (!list.length) return; send([...list].sort((p, q) => q.d - p.d)); from(0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length); gl.bindVertexArray(null); } };
}
