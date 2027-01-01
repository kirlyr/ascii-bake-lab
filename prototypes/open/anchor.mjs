// Percobaan (bawaan mati): tiap huruf menempel di satu titik permukaan dan ikut bergerak bersamanya, bukan diam di petak layar.
// Tiap sel layar menyimpan paling banyak satu titik dunia. Setiap gambar: titik lama diproyeksikan ulang, yang tertutup atau berdesakan dibuang, celahnya diisi titik baru.
// uMarks 0 = semua huruf, 1 = tanah memakai goresan menurut bahannya.
import { SX, SY } from './shaders.mjs';
const PROJ = `vec3 proj(mat4 m,vec3 p,vec2 n){vec4 c=m*vec4(p,1.);return c.w<.05?vec3(-99.):vec3((c.xy/c.w*.5+.5)*n,c.w);}`;
export function anchorShaders({ COMMON, CELL_FRAG }) {
  const ROWS = /const int ROW\[48\][^;]+;/.exec(CELL_FRAG)[0], EDGE = /const int EDGE\[64\][^;]+;/.exec(CELL_FRAG)[0];
  const SEED_FRAG = `${COMMON}
uniform highp usampler2D uG;uniform sampler2D uPrev,uPrevInk,uAtlas;/* titik lama, warna lama, huruf lama */uniform mat4 uWas;uniform vec2 uSpan;/* lebar + tinggi layar dalam sel */uniform ivec2 uN;uniform float uEase,uFresh,uMarks;
layout(location=0) out vec4 oA;layout(location=1) out vec4 oI;layout(location=2) out vec4 oL;layout(location=3) out vec4 oP;
${ROWS}
${EDGE}
${PROJ}
ivec2 lim;
float depth(ivec2 q){uvec4 u=texelFetch(uG,clamp(q,ivec2(0),lim),0);return open4(u.r).a<.002?-1.:dec(open4(u.g).ba);}
vec3 ray(vec2 c){vec2 n=c/uSpan*2.-1.;return normalize(uFwd+uRight*n.x*uLens.x+uUp*n.y*uLens.y);}
vec3 world(vec2 c){float z=depth(ivec2(c*vec2(${SX}.,${SY}.)));return uEye+ray(c)*(z<0.?3000.:z);}
bool seen(vec3 a,vec2 c){float l=length(a-uEye);ivec2 q=ivec2(floor(c*vec2(${SX}.,${SY}.)-.5));float lo=1e6,hi=0.;bool air=false;for(int i=0;i<4;i++){float z=depth(q+ivec2(i&1,i>>1));if(z<0.)air=true;else{lo=min(lo,z);hi=max(hi,z);}}
  if(l>1500.)return air;return l>lo-.03*lo-.25&&l<hi+.03*hi+.25;}
bool clash(vec2 a,vec2 b){vec2 d=abs(a-b);return d.x<.80&&d.y<.76;}
void main(){
  lim=textureSize(uG,0)-1;ivec2 t=ivec2(gl_FragCoord.xy);vec2 me=vec2(t)+.5;vec3 wp=world(me),q=proj(uWas,wp,uSpan);ivec2 from=ivec2(floor(q.xy));
  oA=vec4(0.);oI=oL=oP=vec4(0.);
  vec4 A[25];vec2 P[25];ivec2 S[25];int n=0;
  if(uFresh<.5)for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ivec2 s=from+ivec2(x,y);if(s.x<0||s.y<0||s.x>=uN.x||s.y>=uN.y)continue;vec4 a=texelFetch(uPrev,s,0);if(a.w<=0.)continue;vec3 c=proj(uVP,a.xyz,uSpan);if(abs(c.x-me.x)>1.5||abs(c.y-me.y)>1.5)continue;if(!seen(a.xyz,c.xy))continue;A[n]=a;P[n]=c.xy;S[n]=s;n++;}
  int got=-1;float top=-1.;
  for(int i=0;i<n;i++){if(ivec2(floor(P[i]))!=t)continue;bool ok=true;for(int j=0;j<n;j++)if(j!=i&&A[j].w>A[i].w&&clash(P[i],P[j]))ok=false;if(ok&&A[i].w>top){top=A[i].w;got=i;}}
  vec3 a;vec2 c;float w,age=0.;vec4 was=vec4(0.),old=vec4(0.);
  if(got>=0){a=A[got].xyz;w=A[got].w;c=P[got];was=texelFetch(uPrevInk,S[got],0);old=texelFetch(uAtlas,S[got],0);age=min(1.,was.a+uEase*.95);}
  else{ // celah: titik baru, sejauh mungkin dari tetangganya
    float far=0.;vec2 best=me;for(int k=0;k<7;k++){vec2 e=me;if(k>0)e+=(vec2(h21(me+float(k)*3.1+uTime),h21(me+float(k)*7.7+uTime))-.5)*.9;float d=9.;for(int i=0;i<n;i++){vec2 v=abs(P[i]-e)/vec2(.80,.76);d=min(d,max(v.x,v.y));}if(d>far+.05){far=d;best=e;}}
    if(far<1.)return;c=best;a=world(c);w=.001+.9*h21(me+fract(uTime*7.13)*91.);if(uFresh>.5)age=1.;
  }
  // Warna di titik itu: rata-rata contoh di sekitarnya yang jaraknya serupa.
  vec2 g=c*vec2(${SX}.,${SY}.)-.5;ivec2 b=ivec2(floor(g+.5));float l=length(a-uEye),sum=0.;vec3 col=vec3(0.);int m=0;float bm=0.;vec2 nn=vec2(0.);float fold=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 s=clamp(b+ivec2(x,y),ivec2(0),lim);uvec4 u=texelFetch(uG,s,0);vec4 k=open4(u.r),z=open4(u.g);vec2 d=vec2(s)-g;float dz=k.a<.002?(l>1500.?0.:9.):l>1500.?9.:abs(dec(z.ba)-l)/(.03*l+.25),f=exp(-dot(d,d)*.9)*mix(1.,.02,smoothstep(.8,2.,dz));col+=k.rgb*k.rgb*1.8*f;sum+=f;if(f>bm){bm=f;m=int(k.a*255.+.5);nn=z.xy;}}
  col/=sum;for(int i=0;i<4;i++){ivec2 s=clamp(b+ivec2(i&1,i>>1),ivec2(0),lim);fold=max(fold,length(open4(texelFetch(uG,s,0).g).xy-nn));}
  // Garis tepi dari bentuk isi 2x3 contoh di sekitar titik.
  int mask=0;ivec2 o=ivec2(floor(c*vec2(${SX}.,${SY}.)-vec2(.5,1.)));float near=1e5,zz[6];for(int i=0;i<6;i++){float z=depth(o+ivec2(i%2,i/2));zz[i]=z<0.?1e4:z;near=min(near,zz[i]);}float gap=near*.06+.45;for(int i=0;i<6;i++)if(zz[i]<near+gap)mask|=1<<i;
  bool hard=(m>=3&&m<=7)||m==9||(m>=13&&m<=15)||m==20;int e=hard&&l<near+gap?EDGE[mask]:-1;
  fold=hard?smoothstep(.12,.5,fold):0.;float flat_=e>=0||m==0||m==8||(m>=10&&m<=12)?0.:(1.-fold)*smoothstep(1.5,.7,max(col.r,max(col.g,col.b)));col*=1.+.35*fold;
  float lum=dot(col,vec3(.3,.55,.15)),lv=clamp(pow(lum*1.55,.5),0.,1.);int row=ROW[m];float want=lv*mix(8.,4.8,flat_)+(h21(vec2(w*977.,3.))-.5)*.5;
  bool same=got>=0&&int(old.g*255.+.5)==row;if(same)want=mix(old.a*8.,want,uEase);float level=floor(clamp(want,0.,7.99));if(same){float o=floor(old.r*255./4.);if(want>o-.55&&want<o+1.55)level=o;}
  float q4=level*4.+floor(h21(vec2(w*531.,7.))*4.);
  if(e>=0){row=15;q4=float(e);if(got>=0&&int(old.g*255.+.5)==15&&EDGE[mask]>=0&&old.b<.5){q4=floor(old.r*255.+.5);}col=col*1.25+vec3(.014,.018,.024);lum=dot(col,vec3(.3,.55,.15));lv=clamp(pow(lum*1.55,.5),0.,1.);}
  vec3 ink=col/(lum+.05)*mix(.05,1.,lv)*(.55+.45*lv)*1.12;ink/=max(1.,max(ink.r,max(ink.g,ink.b)));if(got>=0)ink=mix(was.rgb,ink,uEase);
  // Goresan di tanah: jenis menurut bahan, arah menurut dunia.
  float kind=0.,ang=0.;vec2 len=vec2(0.);if(uMarks>.5){
    if(m==11)kind=1.;else if(m==17||(m>=24&&m<48&&false))kind=2.;else if(m==8)kind=3.;else if(m==1||m==16||m==18)kind=4.;
    if(kind>0.){vec2 px=uSpan*vec2(1.,1.62);float h=h21(vec2(w*313.,1.));
      if(kind==1.){vec2 v=vec2((h-.5)*.9,1.);len=v*(.62+.5*h21(vec2(w*77.,2.)));}
      else{vec3 dir=kind==2.?normalize(vec3(2.6,0.,-1.7)+vec3(0.,0.,(h-.5)*.35)):kind==3.?uRight:normalize(vec3(h-.5,0.,fract(h*7.)-.5)+1e-3);vec2 v=(proj(uVP,a+dir*l*.01,uSpan).xy-proj(uVP,a-dir*l*.01,uSpan).xy)*vec2(1.,1.62);float r=length(v);v/=max(r,1e-4);len=v*clamp(r*6.,.35,1.)*(kind==2.?1.5:kind==3.?1.25:.42)*(.6+.8*h);if(kind==2.&&h21(vec2(w*59.,4.))<.42)len=vec2(0.);}
    }}
  oA=vec4(a,w);oI=vec4(ink,age);oL=vec4(q4/255.,float(row)/255.,kind/255.*16.+(kind>0.?.5:0.)*0.,clamp(want/8.,0.,1.));oP=vec4(c,len);
}`;
  const DRAW_FRAG = `${COMMON}
uniform highp usampler2D uG;uniform sampler2D uInk,uGlyph,uAtlas,uPrev;/* uPrev = letak di layar */uniform vec2 uCellPx;uniform float uMarks;uniform ivec2 uN;out vec4 o;
vec3 raw(ivec2 q){vec4 a=open4(texelFetch(uG,clamp(q,ivec2(0),textureSize(uG,0)-1),0).r);return a.rgb*a.rgb*1.8;}int mat(ivec2 q){return int(open4(texelFetch(uG,clamp(q,ivec2(0),textureSize(uG,0)-1),0).r).a*255.+.5);}
void main(){vec2 p=gl_FragCoord.xy/uCellPx;ivec2 t=ivec2(p);vec2 q=p*vec2(${SX}.,${SY}.)-.5,k=fract(q);ivec2 b=ivec2(floor(q));k=k*k*(3.-2.*k);
  vec3 s=mix(mix(raw(b),raw(b+ivec2(1,0)),k.x),mix(raw(b+ivec2(0,1)),raw(b+1),k.x),k.y);int m=mat(ivec2(q+.5));bool soil=uMarks>.5&&(m==11||m==17||m==8||m==1||m==16||m==18);
  float lum=dot(s,vec3(.3,.55,.15)),lv=clamp(pow(lum*1.55,.5),0.,1.);vec3 f=s/(lum+.05)*mix(.05,1.,lv)*(.55+.45*lv);f/=max(1.,max(f.r,max(f.g,f.b)));float day=uPaper,pen=mix(1.12,.42,smoothstep(.62,.80,day)),base=mix(soil?.50:m==0?.14:m==10?.32:.30,m==0?.96:.90,day*mix(.8,1.,smoothstep(.35,.8,day)));vec3 c=f*base;bool dark=pen<base;
  int R=uMarks>.5?2:1;float cover=0.;vec3 ink=vec3(0.);
  for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){ivec2 i=t+ivec2(x,y);if(i.x<0||i.y<0||i.x>=uN.x||i.y>=uN.y)continue;vec4 at=texelFetch(uPrev,i,0);if(at.x<=0.)continue;vec2 d=p-at.xy;vec4 g=texelFetch(uGlyph,i,0),w=texelFetch(uInk,i,0);float a=0.;
    if(g.b>.01){vec2 v=d*vec2(1.,1.62),h=at.zw;float u=clamp(dot(v,h)/max(dot(h,h),1e-4),-1.,1.),r=length(v-h*u),kind=floor(g.b*255./16.+.5),wide=(kind<1.5?.17*(1.-.55*(u*.5+.5)):.17*(1.-.6*u*u));a=smoothstep(wide+.10,wide-.06,r)*(kind<1.5?.62:kind<2.5?(dot(h,h)<1e-4?0.:.34):.40);}
    else{vec2 e=d+.5;if(e.x<0.||e.x>=1.||e.y<0.||e.y>=1.)continue;float q4=floor(g.r*255.+.5);if(dark&&g.g*255.<11.5)q4=(7.-floor(q4/4.))*4.+mod(q4,4.);vec2 z=vec2(q4+e.x,floor(g.g*255.+.5)+1.-e.y);a=textureLod(uAtlas,z/vec2(32.,16.),log2(32./uCellPx.x)).r;}
    a*=w.a;if(a>cover){cover=a;ink=w.rgb;}}
  o=vec4(mix(c,ink*pen,cover),1.);}`;
  return { SEED_FRAG, DRAW_FRAG };
}
/** Gambar huruf yang menempel. st = { cols, rows, flip, ... } disimpan pemanggil. */
export function anchored(gl, texture, bind) {
  gl.getExtension('EXT_color_buffer_float'); let s = null;
  return {
    reset() { s && (s.was = null); },
    draw({ w, h, cw, ch, vp, scene, use, progs, unit, marks, dt }) {
      const cols = Math.ceil(w / cw), rows = Math.ceil(h / ch);
      if (!s || s.cols !== cols || s.rows !== rows) { const mk = () => { const t = [texture(5, gl.RGBA32F, cols, rows), texture(6, gl.RGBA8, cols, rows), texture(7, gl.RGBA8, cols, rows), texture(3, gl.RGBA32F, cols, rows)], f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { t, f }; }; s = { cols, rows, side: [mk(), mk()], flip: 0, was: null }; }
      const on = s.side[s.flip ^= 1], old = s.side[s.flip ^ 1], span = [w / cw, h / ch];
      gl.bindFramebuffer(gl.FRAMEBUFFER, on.f); gl.viewport(0, 0, cols, rows); bind(5, old.t[0]); bind(3, old.t[1]); bind(6, old.t[2]); bind(7, null); bind(4, scene);
      { const u = use(progs.seed); gl.uniform1i(u.uAtlas, 6); gl.uniformMatrix4fv(u.uWas, false, s.was ?? vp); gl.uniform2f(u.uSpan, ...span); gl.uniform2i(u.uN, cols, rows); gl.uniform1f(u.uEase, 1 - Math.exp(-dt * 11)); gl.uniform1f(u.uFresh, s.was ? 0 : 1); gl.uniform1f(u.uMarks, marks); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      s.was = new Float32Array(vp); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); bind(5, on.t[3]); bind(3, null); bind(6, on.t[1]); bind(7, on.t[2]);
      { const u = use(progs.stick); gl.uniform2f(u.uCellPx, cw, ch); gl.uniform2i(u.uN, cols, rows); gl.uniform1f(u.uMarks, marks); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      bind(5, null);
    },
  };
}
