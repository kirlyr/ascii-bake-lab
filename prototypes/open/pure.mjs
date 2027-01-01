// Percobaan (bawaan mati, ?ink=6): ASCII art murni. Tiap sel memakai huruf yang bentuknya paling mirip isi selnya, berbaris di petak, di atas latar hampir hitam.
// Bidang datar hampir kosong; tepi, lipatan, dan cahaya yang digambar.
import { SX, SY } from './shaders.mjs';
const CHARS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).filter((c) => !'`'.includes(c)).join(''), N = CHARS.length, K = 32, KH = 52;
export const PURE_FRAG = (C) => `${C}
uniform highp usampler2D uG;uniform sampler2D uPrev,uShape;uniform ivec4 uCells;uniform float uKeep;uniform vec4 uGrid;uniform ivec2 uBase;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
ivec2 lim;float lumAt(ivec2 q){vec4 a=open4(texelFetch(uG,clamp(q,ivec2(0),lim),0).r);vec3 c=a.rgb*a.rgb*1.8;return dot(c,vec3(.3,.55,.15));}
float tone(float l){return l/(l+mix(.16,.42,uPaper));}
void main(){lim=textureSize(uG,0)-1;ivec2 t=ivec2(gl_FragCoord.xy),cellId=t+uBase,b=t*ivec2(${SX},${SY});float v[6],z[6],near=1e5,far=0.,mean=0.;vec2 nn[6];vec3 c=vec3(0.);int m=0,mt[6];
  for(int i=0;i<6;i++){uvec4 u=texelFetch(uG,b+ivec2(i%2,i/2),0);vec4 a=open4(u.r),g=open4(u.g);vec3 k=a.rgb*a.rgb*1.8;c+=k/6.;v[i]=tone(dot(k,vec3(.3,.55,.15)));mt[i]=int(a.a*255.+.5);z[i]=mt[i]==0?900.:dec(g.ba);nn[i]=g.xy;if(z[i]<near){near=z[i];m=mt[i];}far=max(far,z[i]);}
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++)mean+=tone(lumAt(b+ivec2(1,1)+ivec2(x*3,y*4)))/25.;
  bool soil=m==0||m==8||m==11||m==12||(m>=16&&m<=18)||m==1||m>=24;float own=(v[0]+v[1]+v[2]+v[3]+v[4]+v[5])/6.;
  // Nada dasar tipis, lalu beda dari sekitarnya: yang datar hilang, yang berbentuk tinggal.
  float low=mix(.26,.36,uPaper),full=mix(.80,.66,uPaper),shade=smoothstep(low,full,own),flat_=m==0?0.:soil?0.:.02+.25*shade,gain=m==0?0.:soil?2.2:2.5;for(int i=0;i<6;i++)v[i]=clamp(flat_+gain*(v[i]-mean),0.,1.);
  if(soil&&m!=0&&m!=12){float red=smoothstep(2.1,3.,c.r/max(.01,c.g));for(int i=0;i<6;i++)v[i]=max(v[i],.42*red);} // jalan bertepi merah tetap terbaca
  // Tepi benda dan lipatan: sisi yang dekat digambar.
  float gap=near*.05+.5;for(int i=0;i<6;i++){ivec2 q=b+ivec2(i%2,i/2);float e=0.;for(int k=0;k<4;k++){ivec2 d=ivec2(k<2?k*2-1:0,k<2?0:k*2-5);uvec4 u=texelFetch(uG,clamp(q+d,ivec2(0),lim),0);vec4 a=open4(u.r),g=open4(u.g);float zz=a.a<.002?900.:dec(g.ba);if(zz>z[i]+gap){uvec4 o=texelFetch(uG,clamp(q-d,ivec2(0),lim),0);float zo=dec(open4(o.g).ba);if(zz-z[i]>3.*abs(z[i]-zo))e=1.;}/* tanah yang melandai jauh bukan tepi */else if(!soil&&abs(zz-z[i])<gap)e=max(e,.8*smoothstep(.25,.6,length(g.xy-nn[i])));}
    bool thin=mt[i]==12||mt[i]==11;v[i]=max(v[i],e*(thin?.35:.9)*mix(1.,.45,smoothstep(60.,260.,z[i])));}
  int best=0;float err=1e9,held=1e9;ivec2 w=t+uCells.zw;int had=-1;if(uKeep>.5&&w.x>=0&&w.y>=0&&w.x<uCells.x&&w.y<uCells.y)had=int(texelFetch(uPrev,w,0).r*255.+.5);
  float top=0.;for(int i=0;i<6;i++)top=max(top,v[i]);
  if(top>(soil?.20:.11))for(int g=0;g<${N};g++){vec3 p=texelFetch(uShape,ivec2(g,0),0).rgb,q=texelFetch(uShape,ivec2(g,1),0).rgb;float e=0.,d;
    d=p.x-v[0];e+=d*d;d=p.y-v[1];e+=d*d;d=p.z-v[2];e+=d*d;d=q.x-v[3];e+=d*d;d=q.y-v[4];e+=d*d;d=q.z-v[5];e+=d*d;e+=.035*h21(vec2(cellId)+float(g)*7.3);if(g==had)held=e;if(e<err){err=e;best=g;}}
  if(had>=0&&held<err+.10)best=had;
  // Tanah: tanda kecil menurut bahannya, tetap di tempatnya di dunia dan jatuh di petak terdekat.
  if(soil&&m!=0&&m!=12&&top<.45){vec2 n=(vec2(t)+.5-vec2(0.))/vec2(uCells.xy)*2.-1.;n=(n-uGrid.zw)/uGrid.xy;vec3 p=uEye+normalize(uFwd+uRight*n.x*uLens.x+uUp*n.y*uLens.y)*near;
    float s=(m==17?.95:.62)*exp2(floor(log2(max(1.,near/14.)))),h;vec2 g=floor(p.xz/s);h=h21(g+3.);vec2 at=(g+.2+.6*vec2(h21(g+11.),h21(g+17.)))*s;vec4 q=uVP*vec4(at.x,p.y,at.y,1.);vec2 u=((q.xy/q.w*uGrid.xy+uGrid.zw)*.5+.5)*vec2(uCells.xy);
    float many=(m==11?.30:.18)+.60*smoothstep(.40,.66,vn(at*.11+5.));if(h<many&&ivec2(floor(u))==t){float k=h21(g+29.);int code=m==11?(k<.34?34:k<.6?118:k<.8?124:44):m==17?(k<.55?126:k<.85?45:46):m==8?(k<.5?126:45):(k<.5?46:k<.8?44:58);best=code<96?code-32:code-33;top=max(top,.55);}}
  float l=dot(c,vec3(.3,.55,.15)),lv=clamp(pow(l*1.9,.45),0.,1.);vec3 ink=c/max(.02,max(c.r,max(c.g,c.b)))*mix(.42,1.,max(lv,top*.8));
  o0=vec4(ink,1.);o1=vec4(float(best)/255.,1.,0.,0.);}`;
export const PAGE_FRAG = `#version 300 es
precision highp float;uniform sampler2D uInk,uGlyph,uFont;uniform vec4 uCell;out vec4 o;
void main(){vec2 p=(gl_FragCoord.xy+uCell.zw)/uCell.xy;ivec2 t=ivec2(p);vec2 f=fract(p);float g=floor(texelFetch(uGlyph,t,0).r*255.+.5);vec3 c=texelFetch(uInk,t,0).rgb;
  float a=textureLod(uFont,vec2((g+f.x)/${N}.,1.-f.y),log2(${K}./uCell.x)).r;o=vec4(mix(vec3(.030,.026,.024),c*1.15,min(1.,a*1.15)),1.);}`;
/** Gambar tiap huruf, lalu seberapa penuh keenam bagiannya (baris bawah dulu, sama dengan urutan contoh). */
export function font(gl) {
  const cv = document.createElement('canvas'); cv.width = N * K; cv.height = KH; const x = cv.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, KH); x.fillStyle = '#fff'; x.font = `700 ${Math.round(K / 0.6)}px "JetBrains Mono", monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; [...CHARS].forEach((c, i) => x.fillText(c, (i + 0.5) * K, KH * 0.52));
  const d = x.getImageData(0, 0, cv.width, KH).data, s = new Float32Array(N * 2 * 4); let max = 0;
  for (let g = 0; g < N; g++) for (let i = 0; i < 6; i++) { const cx = (i % 2 + 0.5) / 2, cy = 1 - (Math.floor(i / 2) + 0.5) / 3; let sum = 0, n = 0; for (let py = 0; py < KH; py++) for (let px = 0; px < K; px++) { const u = (px / K - cx) * 2, v = (py / KH - cy) * 3, w = Math.max(0, 1 - Math.hypot(u, v) / 0.95); sum += w * d[(py * cv.width + g * K + px) * 4] / 255; n += w; } const q = sum / n; max = Math.max(max, q); s[((i < 3 ? 0 : 1) * N + g) * 4 + (i % 3)] = q; }
  for (let i = 0; i < s.length; i++) s[i] /= max;
  const t = gl.createTexture(), h = gl.createTexture(); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, h); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, 2, 0, gl.RGBA, gl.FLOAT, s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
}
