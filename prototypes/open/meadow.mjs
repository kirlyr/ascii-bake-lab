// Percobaan ?grass=1 (helai tipis seperti Castle Gate) dan ?grass=2 (goresan pendek tebal yang searah, warna rata, bunga kecil dari huruf) dan ?grass=3 (rumpun dari karakter utuh: | bertingkat, / \ saat condong, - saat rebah): tumbuh di tanah yang bahannya rumput, rebah saat diinjak lalu tegak lagi seperti pegas.
// Digambar di layar setelah huruf. Warna dan cahaya tiap helai dibaca dari gambar kecil di titik tumbuhnya, jadi bayangan dan kabut ikut tanpa dihitung ulang.
import { RAMPS } from './letters.mjs';
const PRINTS = 24, BLADES = 110;
export const STEPS = 28, RINGS = 12; // jejak kaki di salju, pasir, abu; riak di air
/** Letak satu huruf di atlas, sebagai vec2 GLSL. */
export const glyph = (ch) => { const r = RAMPS.findIndex((l) => l.join('').includes(ch)); return `vec2(${RAMPS[r].join('').indexOf(ch)}.,${r}.)`; };
// ?grass=4 = ?grass=3 ditambah tanah wilayah lain: salju butiran jarang, pasir riak yang mengikuti angin, abu serpihan. Batang kering hanya di beberapa tempat.
export const meadowShaders = ({ COMMON }, SX, SY) => [`${COMMON}
layout(location=0) in vec4 aT;layout(location=1) in vec4 aW;/* area, bahan, kemiringan x z */ uniform highp usampler2D uG;uniform vec4 uView;uniform vec2 uRes;uniform float uSide,uStyle;uniform vec3 uTrod[${PRINTS}];/* x, z, seberapa rebah */ out vec3 vC;out float vD;flat out vec2 vG;/* huruf bunga, atau -1 */ out vec2 vU;out vec2 vX;/* letak melintang, tebal dalam piksel */
void main(){
  gl_Position=vec4(0.,0.,-9.,1.);vC=vec3(0.);vD=0.;bool text=uStyle>2.5;int per=text?6:9,b=gl_VertexID/per,k=gl_VertexID%per;
  {float far=length(aT.xyz-uEye);if(far>54.)return;float s=dot(aT.xyz-uHero,uFwd);if(s*uSide>1.5||(text&&float(b/3)*4.3/${BLADES}.>clamp(15./max(far-1.5,1.),.12,1.)&&b>=30))return;vec4 e=uVP*vec4(aT.xyz,1.);if(far>6.&&(e.w<0.||abs(e.x)>e.w*1.15+2.5||e.y>e.w+2.))return;} // murah dulu: terlalu jauh, atau pasti di sisi lain tokoh
  float id=float(text?b/3:b),h=h21(aT.xz*7.+id*1.37),h2=h21(aT.zx*5.+id*2.11),h3=h21(aT.xz*3.+id*.73);
  vec3 p=aT.xyz;vec2 o=(vec2(h,h2)-.5)*1.9;p.xz+=o;p.y+=dot(o,aW.zw);float dist=length(p-uEye);if(dist>52.||id*(text?4.3:1.)/${BLADES}.>clamp(15./dist,.12,1.)||(dot(p-uHero,uFwd)<0.?1.:-1.)!=uSide)return;
  vec4 c=uVP*vec4(p,1.);if(c.w<.4)return;vec2 n=c.xy/c.w;if(abs(n.x)>1.15||n.y>1.||n.y<-1.6)return;
  bool inside=abs(n.x)<1.&&n.y>-1.;ivec2 q=clamp(ivec2(((n*.5+.5)*uRes+uView.xy)/uView.zw*vec2(${SX}.,${SY}.)),ivec2(0),textureSize(uG,0)-1);uvec2 u=texelFetch(uG,q,0).rg;vec4 a=open4(u.r);
  int mat=int(a.a*255.+.5),land_=uStyle<3.5?0:mat==16?1:mat==17?2:mat==18||mat==41?3:0;float dry=0.;
  if(land_>0){
    if(inside&&abs(dec(open4(u.g).ba)-dist)>.7+.06*dist)return;
    dry=step(.80,h21(aT.xz*1.9+4.))*step(.50,vn(aT.xz*.11+21.)); // rumpun kering: jarang, bergerombol
    if(dry<.5||b>=9){if(k>5||b>=(land_==1?15:land_==2?30:22))return;
      float side=k==0||k==2||k==3?-1.:1.,s=k==0||k==1||k==4?0.:1.,px=dist*uLens.y*2./uRes.y,z=max(land_==2?.21:.19,px*10.),near=0.,seed=h21(aT.xz*9.+float(b)*3.31);
      for(int i=0;i<${PRINTS};i++){float r=length(p.xz-uTrod[i].xy);near=max(near,clamp(uTrod[i].z,0.,1.)*smoothstep(.95,.25,r));}
      float show=step(seed,clamp(pow((land_==2?15.:12.)/dist,1.5),.05,1.))*(1.-.6*smoothstep(20.,50.,dist)),tone=1.;
      if(land_==1){vG=seed*7.>6.?G_STAR:h>.45?G_DOT:G_TICK;tone=mix(1.5,2.4,h2);z*=mix(.7,1.,h3);show*=1.-near;}
      else if(land_==2){ // ke puncak riak terdekat; arah hurufnya mengikuti riak itu di layar
        float f=p.x*1.7+p.z*2.6+vn(p.xz*.35)*7.,off=(mod(f-1.5708+3.14159,6.28318)-3.14159)/3.1;vec2 g=normalize(vec2(1.7,2.6));p.xz-=g*off;p.y-=dot(g*off,aW.zw);
        vec4 a0=uVP*vec4(p,1.),a1=uVP*vec4(p+vec3(g.y,0.,-g.x)*.3,1.);vec2 e=(a1.xy/a1.w-a0.xy/a0.w)*uRes;e*=sign(e.x+1e-6);float k=e.y/max(e.x,1e-4);vG=abs(k)<1.1?(h>.5?G_WAVE:G_DASH):k>0.?G_SLASH:G_BACK;
        tone=mix(1.15,1.5,h2)*mix(.8,1.,vn(p.xz*.6));show*=(1.-near)*step(abs(k),2.6)*step(.33,vn(p.xz*.21+3.));}
      else{vG=seed*5.>4.?G_TICK:h>.5?G_DOT:G_COMMA;tone=mix(1.3,2.2,h2);p.y+=near*(.25+.9*h3);p.xz+=(vec2(h,h2)-.5)*near*.9;}
      if(show<.02)return;vec3 base=a.rgb*a.rgb*1.8;base=pow(base/(1.+.25*base),vec3(.92));
      vC=base*(uPaper>.5&&land_==2?mix(1.12,.92,h3):tone)*show;if(land_==3)vC+=vec3(1.5,.46,.10)*near*(.35+.65*h2);vC=min(vC,vec3(1.));
      vU=vec2(side*.5+.5,s);vec3 q=p+vec3(0.,land_==2?.05:.08,0.);vX=vec2(0.);vD=length(q-uEye)-.1;gl_Position=uVP*vec4(q+uRight*side*z*.31+uUp*(s-.5)*z,1.);return;}
  }
  if((mat!=11&&dry<.5)||(inside&&abs(dec(open4(u.g).ba)-dist)>.7+.06*dist))return;
  vG=vec2(-1.);vU=vec2(0.);bool stub=uStyle>1.5&&!text,bloom=stub&&b<1&&h3>.55&&vn(aT.xz*.21+3.)>.5;if(stub&&(b>=100||k>5))return;
  float s=k==0||k==1||k==4?0.:k==8?1.:.5,side=k==0||k==2||k==3||k==6?-1.:k==8?0.:1.,len=mix(.42,.95,h3)*(.65+.7*vn(p.xz*.5))*mix(.25,1.,smoothstep(2.5,7.,dist));
  float g=h*40.,gust=(vn(p.xz*.35-vec2(uTime*.55,uTime*.15))-.35)*(.5+.5*gW.x)+sin(uTime*1.5+h*6.+p.x*.8)*.03;vec2 lean=vec2(cos(g),sin(g))*mix(.15,.75,h2)+vec2(gust,gust*.35)*.8;
  if(stub){s=k==0||k==1||k==4?0.:1.;side=k==0||k==2||k==3?-1.:1.;float f=vn(p.xz*.10+7.)*8.+vn(p.xz*.35)*.9;len=mix(.32,.46,h3)*max(1.,dist/22.)*mix(.5,1.,smoothstep(2.5,6.,dist));lean=vec2(cos(f),sin(f))*.36+(vec2(h,h2)-.5)*.30+vec2(gust,gust*.35)*.7;}
  if(text){if(k>5)return;s=k==0||k==1||k==4?0.:1.;side=k==0||k==2||k==3?-1.:1.;lean=vec2(cos(g),sin(g))*mix(.0,.42,h2*h2)+vec2(gust,gust*.35)*.55;}
  float down=0.;if(length(p.xz-uHero.xz)<15.){vec2 push=vec2(0.);for(int i=0;i<${PRINTS};i++){vec2 d=p.xz-uTrod[i].xy;float r=length(d),w=uTrod[i].z*smoothstep(1.05,.2,r);push+=d/(r+.05)*w;down=max(down,abs(w));}float l=length(push);if(l>1.)push/=l;lean=mix(lean,push*1.25,min(1.,down*1.1));}
  if(text){ // satu rumpun = tiga karakter: dua bertingkat + satu di sampingnya, atau tiga bertingkat
    float px=dist*uLens.y*2./uRes.y,flatness=clamp(down,0.,1.),z=max(.20,px*12.)*mix(.5,1.,smoothstep(2.,5.,dist)),wide=z*.62;int j=b%3;bool tall=h3>.68;float row=j==2?(tall?2.:0.):float(j),col=j==2&&!tall?(h>.5?1.:-1.):0.;
    vec2 tilt=vec2(dot(vec3(lean.x,0.,lean.y),uRight),mix(1.,.12,flatness));float slope=tilt.x/max(tilt.y,.2);vec3 up=vec3(0.,1.,0.);
    int sign=flatness>.6?2:abs(slope)<.24+.14*h?0:1;vG=sign==0?vec2(2.,2.):sign==2?vec2(4.,0.):slope>0.?vec2(12.,8.):vec2(14.,8.);
    float stepX=sign==0?slope*.5:sign==1?(slope>0.?.62:-.62):(tilt.x<0.?-1.:1.)*.62,rise=sign==2?.0:1.14;
    vec3 at=p+uRight*(col*wide*.72+stepX*row*z*.8)+up*(row*rise*z+z*mix(.42,.16,flatness));vU=vec2(side*.5+.5,s);p=at+uRight*side*wide*.5+uUp*(s-.5)*z;
    vec3 base=a.rgb*a.rgb*1.8;base=pow(base/(1.+.25*base),vec3(.92));float tip=(row+.6)/(tall?3.:2.);
    vC=base*mix(vec3(.9,1.05,.9),vec3(1.05,1.,.8),h2)*mix(.7,mix(2.1,1.7,uPaper),tip)*(.7+.6*h*h2+.3*h3)*mix(1.,1.35,uPaper)*(1.-.3*flatness);vC=min(mix(vC,base*1.15*mix(1.,1.3,uPaper),.5*smoothstep(9.,40.,dist)),vec3(1.));
    if(dry>.5)vC=mix(land_==3?vec3(.10,.09,.09):vec3(.30,.24,.15),land_==3?vec3(.30,.27,.26):vec3(.72,.60,.40),tip)*mix(.55,1.,uPaper+.5*(1.-uPaper))*(.8+.4*h2);
    vD=length(at-uEye);vX=vec2(0.);gl_Position=uVP*vec4(p,1.);return;}
  float bend=length(lean),up=sqrt(max(.03,1.-min(.97,bend*bend*.55)));p.xz+=lean*len*(s*.35+s*s*.65);p.y+=len*s*mix(up,.10,clamp(down,0.,1.));
  float px=dist*uLens.y*2./uRes.y,w=max(.018,px*1.3)*(1.-.6*s);vec3 at=p;vX=vec2(side*(w/px+1.2)*.5,k==8?0.:w/px*.5);p+=uRight*side*(w+1.2*px)*.5;
  vec3 base=a.rgb*a.rgb*1.8;base=pow(base/(1.+.25*base),vec3(.92));float pale=step(.9,h3)*.5+smoothstep(.62,.8,vn(aT.xz*.55+11.))*.35;
  vC=base*mix(vec3(.9,1.05,.9),vec3(1.05,1.,.8),h2)*mix(.5,mix(1.9,1.6,uPaper),s)*(.62+.75*h*h2+.3*h3)*mix(1.,1.45,uPaper)*(1.-.35*clamp(down,0.,1.)*(1.-s));vC=mix(vC,vec3(dot(vC,vec3(.33)))*1.35,pale*s);if(stub){w=max(.026,px*1.8);if(k<6)p=at+uRight*side*(w+1.2*px)*.5;vX=vec2(side*(w/px+1.2)*.5,w/px*.5);float tone=floor(h*4.)/3.;vC=base*mix(vec3(.88,1.04,.92),vec3(1.05,.98,1.02),vn(aT.xz*.3))*mix(.66,mix(1.5,1.35,uPaper),tone*tone*.6+tone*.4)*mix(1.,1.15,uPaper)*(1.-.3*clamp(down,0.,1.));
    if(bloom){float z=max(.20,px*9.);vec3 top=aT.xyz+vec3(o.x,dot(o,aW.zw)+.52*(1.-.8*clamp(down,0.,1.)),o.y);at=top;vU=vec2(side*.5+.5,s);p=top+uRight*side*z*.5+uUp*(s-.5)*z*1.6;vG=h2>.5?vec2(10.,5.):vec2(17.,4.);vC=mix(vec3(.80,.84,.86),base*3.,.25);}}
  vC=min(mix(vC,base*1.05*mix(1.,1.3,uPaper),.65*(stub?.55:1.)*(vG.x<0.?1.:.0)*smoothstep(9.,40.,dist)),vec3(1.));
  vD=length(at-uEye);gl_Position=uVP*vec4(p,1.);
}`.replace(/G_[A-Z]+/g, (k) => glyph({ G_STAR: '*', G_DOT: '.', G_TICK: "'", G_COMMA: ',', G_WAVE: '~', G_DASH: '-', G_SLASH: '/', G_BACK: '\\' }[k])).replace('void main(){\n  gl_Position', 'vec4 open4(uint v);float dec(vec2 v);\nvoid main(){gW=areas(aT.xz);\n  gl_Position'), `${COMMON}uniform highp usampler2D uG;uniform vec4 uView;in vec3 vC;in float vD;in vec2 vX;in vec2 vU;flat in vec2 vG;uniform sampler2D uAtlas;out vec4 o;
void main(){ivec2 g=ivec2((gl_FragCoord.xy+uView.xy)/uView.zw*vec2(${SX}.,${SY}.));if(dec(open4(texelFetch(uG,g,0).g).ba)<vD-.45)discard;if(vG.x>=0.){float k=texture(uAtlas,vec2(vG.x+vU.x,vG.y+1.-vU.y)/vec2(32.,16.)).r;o=vec4(vC*k,k);return;}float a=clamp(vX.y+.5-abs(vX.x),0.,1.)*min(1.,vX.y*2.);o=vec4(vC*a,a);}`];

/** Jejak kaki: tiap jejak punya pegas sendiri. Diinjak = rebah penuh, ditinggal = tegak lagi pelan dengan sedikit ayunan. */
export function trod() {
  const prints = [], data = new Float32Array(PRINTS * 3); let last = null;
  return { data, step(x, y, z, low, dt) {
    const on = y - low < 0.5; if (on && (!last || Math.hypot(x - last[0], z - last[1]) > 0.45)) { prints.unshift({ x, z, s: prints[0] ? 0.6 : 1, v: 0, rest: 1 }); last = [x, z]; if (prints.length > PRINTS) prints.pop(); }
    prints.forEach((p, i) => { const here = on && i === 0 && Math.hypot(x - p.x, z - p.z) < 0.5; p.rest = here ? 1 : p.rest * Math.exp(-dt / 0.9); for (let n = Math.ceil(dt / 0.02), h = dt / n; n--;) { p.v += ((p.rest - p.s) * 60 - p.v * (here ? 14 : 5)) * h; p.s += p.v * h; } });
    data.fill(0); prints.forEach((p, i) => data.set([p.x, p.z, p.s], i * 3));
  } };
}
/** Jejak kaki kiri-kanan (x, z, arah, umur) dan riak air (x, z, umur, kuat), yang terbaru dulu. */
export function tracks() {
  const steps = [], rings = [], a = new Float32Array(STEPS * 4), b = new Float32Array(RINGS * 4); let last = null, side = 1;
  return { steps: a, rings: b, span: (x, z) => Math.max(0, ...steps.filter((s) => s[3] < 16).map((s) => Math.hypot(s[0] - x, s[1] - z))), step(x, z, grounded, dt) {
    for (const s of steps) s[3] += dt; for (const r of rings) r[2] += dt;
    const dx = last ? x - last[0] : 0, dz = last ? z - last[1] : 1, far = Math.hypot(dx, dz);
    if (grounded && (!last || far > 0.72)) { const t = Math.atan2(dx, dz); side = -side; if (last && far < 4) { steps.unshift([x + Math.cos(t) * 0.17 * side, z - Math.sin(t) * 0.17 * side, t, 0]); rings.unshift([x, z, 0, 1]); } last = [x, z]; }
    steps.length = Math.min(steps.length, STEPS); rings.length = Math.min(rings.length, RINGS);
    a.fill(0); b.fill(0); for (let i = 0; i < STEPS; i++) a.set(steps[i] ?? [0, 0, 0, 1e3], i * 4); for (let i = 0; i < RINGS; i++) b.set(rings[i] ?? [0, 0, 1e3, 0], i * 4);
  } };
}
/** Jumlah titik sudut per rumpun. bare = petak tanpa rumput (salju, pasir, abu): hurufnya jauh lebih sedikit. */
export const sprouts = (style, d, bare) => { const k = Math.max(0.12, Math.min(1, 15 / Math.max(d, 1))); return style < 3 ? 9 * Math.ceil(BLADES * k) : 6 * (bare && style > 3 ? 30 : Math.max(style > 3 ? 30 : 0, 3 * Math.ceil((BLADES / 4.3) * k))); };
export { BLADES };
