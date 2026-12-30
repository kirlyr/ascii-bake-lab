// Shader runtime. Semua posisi dunia didapat dari depth hasil bake, tanpa mesh.
const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D uA,uB;
uniform vec4 uMap;      // u0, v0, lebar, tinggi (unit)
uniform vec4 uProj;     // sin, cos, near, far
uniform vec4 uView;     // pusat kamera u, v, piksel per unit, waktu
uniform vec2 uRes;
uniform vec3 uMoon,uPlayer,uLight[5],uCol[5]; // api, obor, obor, rune, aura
uniform float uPower[5];
uniform vec3 uBack;     // lebar grid glyph, wet, wind
const float PI=3.14159265;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
vec3 world(vec2 m,float d01){float d=mix(uProj.z,uProj.w,d01);return vec3(m.x,m.y*uProj.y-d*uProj.x,-m.y*uProj.x-d*uProj.y);}
float depth01(vec3 p){return((-p.y*uProj.x-p.z*uProj.y)-uProj.z)/(uProj.w-uProj.z);}
vec2 toMap(vec3 p){return vec2(p.x,p.y*uProj.y-p.z*uProj.x);}
vec4 clip(vec2 m,float d01){return vec4((m-uView.xy)*uView.z*2./uRes,d01*2.-1.,1.);}
struct S{int mat;float detail;vec3 n;float d;float sky;float moon;vec3 vis;};
S fetchS(vec2 m){
  vec2 t=(m-uMap.xy)/uMap.zw;ivec2 z=textureSize(uA,0);ivec2 p=clamp(ivec2(t*vec2(z)),ivec2(0),z-1);
  ivec4 a=ivec4(texelFetch(uA,p,0)*255.+.5),b=ivec4(texelFetch(uB,p,0)*255.+.5);
  S s;s.mat=a.r>>4;s.moon=float(a.r&15)/15.;s.detail=float(a.g)/252.;
  vec2 v=vec2(a.ba)/255.*2.-1.;float nz=sqrt(max(0.,1.-dot(v,v)));
  s.n=normalize(vec3(v.x,v.y*uProj.y+nz*uProj.x,-v.y*uProj.x+nz*uProj.y));
  s.d=float(b.r*256+b.g)/65535.;s.sky=float(b.b>>4)/15.;s.vis=vec3(float(b.b&15),float(b.a>>4),float(b.a&15))/15.;
  return s;
}
// Cahaya: langit malam, bulan, api unggun, dua obor. wrap untuk daun/rumput.
// Bayangan karakter: garis dari lampu ke titik melewati badan (silinder) di posisi pemain.
float heroShadow(vec3 l,vec3 p){
  vec2 d=p.xz-l.xz;float t=clamp(dot(uPlayer.xz-l.xz,d)/max(dot(d,d),1e-4),0.,1.);
  if(t>.97||t<.03)return 1.;float y=mix(l.y,p.y,t);
  return mix(1.,smoothstep(.12,.42,length(l.xz+d*t-uPlayer.xz)),.85*smoothstep(2.5,1.9,y));
}
const float K=4.2553,CY=21.4;uniform float uFar;
const float TAB[9]=float[9](4.7,6.2,5.8,7.3,6.7,8.,6.8,6.3,4.7);const vec3 NIGHT=vec3(.50,.62,.90);
float sky_=0.;
vec3 glass(vec2 q){sky_=0.;vec2 w=q;q=(q-vec2(0.,CY))/K+vec2(0.,10.9); // jendela mawar: lima cincin, dominan ambar pucat dengan aksen biru dan merah
  q-=vec2(0.,10.9);float r=length(q),an=atan(q.y,q.x),tt=(an-.4)/.9*8.;
  if(tt>0.&&tt<8.){int i=int(tt);float hi=mix(TAB[i],TAB[i+1],fract(tt)),lo=3.0+1.1*abs(fract(tt*.75+.2)-.5)*2.+.5*sin(tt*2.);if(r>hi)return vec3(0.);if(r>lo||r>4.7){sky_=1.;return NIGHT*(.75+.35*vn(q*.7));}}
  if(r>4.7)return vec3(0.);
  float a=atan(q.x,q.y)/6.28318+.5,ring=r<.55?0.:r<1.35?1.:r<2.45?2.:r<3.75?3.:4.,n=ring<.5?1.:ring<1.5?8.:ring<2.5?16.:ring<3.5?16.:32.,k=a*n+(ring==2.?.5:0.),id=floor(k),f=fract(k);
  float edge=min(min(f,1.-f)*r*6.28318/n,min(min(abs(r-.55),abs(r-1.35)),min(min(abs(r-2.45),abs(r-3.75)),4.7-r)));if(ring<.5)edge=.55-r;
  float g=h21(vec2(mod(id,n)*3.1+ring*7.,ring+2.)),m=mod(id,2.);
  vec3 amber=vec3(1.3,.80,.34),pale=vec3(1.15,1.0,.78),blue=vec3(.14,.34,1.05),red=vec3(1.05,.13,.09);
  vec3 c=ring<.5?pale:ring<1.5?(m<.5?red:amber):ring<2.5?(m<.5?blue:pale*.8):ring<3.5?(m<.5?amber:blue*.8):(mod(id,4.)<1.?red:mod(id,4.)<2.5?amber*.8:pale*.6);
  if(h21(vec2(id+ring*31.,ring*5.+2.))<.13&&ring>.5){sky_=1.;return NIGHT*.9*smoothstep(.03,.075,edge);}
  vec2 v=w/vec2(1.5,1.9),c0=floor(v),sid=c0;float s1=9.,s2=9.; // tiap bidang besar tersusun dari pecahan kecil
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=c0+vec2(x,y),e=o+.5+(vec2(h21(o+3.),h21(o+11.))-.5)*.85;float d=length((v-e)*vec2(1.5,1.9));if(d<s1){s2=s1;s1=d;sid=o;}else s2=min(s2,d);}
  float sg=h21(sid+5.),odd=h21(sid+23.);vec3 chip=mix(c,odd<.35?amber:odd<.62?blue:odd<.8?red:pale,step(.74,h21(sid+41.))*(1.-uFar*.75));
  float lead=mix(mix(.07,1.,smoothstep(.05,.15,s2-s1)),1.,uFar);
  return chip*mix(.5+.85*sg,.75+.45*sg,uFar)*lead*(.75+.4*g)*mix(.28+1.05*vn(w*1.1+sg*40.),.45+.8*vn(w*.22+9.),uFar)*smoothstep(.018,.045,edge);
}
vec3 sunAt(vec3 p){float t=(-16.-p.z)/uMoon.z;if(p.z<-15.4)return vec3(0.);return t<0.?vec3(0.):glass((p+uMoon*t).xy);}
vec3 beam(vec3 p){ // cahaya di udara antara permukaan dan kamera
  vec3 v=vec3(0.,uProj.x,uProj.y),s=vec3(0.);for(int i=0;i<16;i++){vec3 q=p+v*(float(i)+.5)*2.4;s+=sunAt(q)*exp(-max(0.,q.z+16.)*.03);}
  return s/16.;
}
vec3 shade(vec3 p,vec3 n,float sky,float moon,vec3 vis,float wrap,bool self){
  float far=smoothstep(4.,-16.,p.z);vec3 c=vec3(.13,.145,.18)*(.25+.75*sky)*(.5+.5*n.y)*mix(.85,1.,far)+vec3(.20,.185,.20)*far*far*(.45+.55*smoothstep(0.,45.,p.y));c+=vec3(.07,.075,.095)*(1.-far)*(.5+.5*n.z)+vec3(0.)*step(4.5,p.x)*smoothstep(.1,.3,p.y)*step(-9.5,p.z)*smoothstep(7.,3.,p.y)*smoothstep(15.,12.,p.x)*max(0.,dot(n,normalize(vec3(-.5,.8,.2))));if(self)c+=vec3(.42,.38,.36)+beam(p);
  vec2 sd=normalize(uMoon.xz),sq=uPlayer.xz-p.xz;float along=dot(sq,sd),sh=self?1.:1.-.93*step(0.,along)*(1.-smoothstep(.2,.34,length(sq-sd*along)))*step(p.y+along*uMoon.y/length(uMoon.xz),1.75);
  c+=sunAt(p)*sh*3.1*moon*max(0.,mix(dot(n,uMoon),.62,wrap));
  for(int i=0;i<5;i++){
    if(uPower[i]<=0.)continue;
    vec3 q=uLight[i]-p;float r2=dot(q,q);float l=max(0.,mix(dot(n,q)/sqrt(r2),.6,i>2&&self?.75:wrap));
    float k=i==0?.16:i<3?.3:1.1;float reach=i==0?9.5:i<3?6.:4.;
    float v=i<3?vis[i]*(self?1.:heroShadow(uLight[i],p)):self&&i==4?.3:1.;
    c+=uCol[i]*uPower[i]*v*l/(1.+r2*k)*smoothstep(reach,reach*.35,sqrt(r2));
  }
  c*=mix(.10,1.,smoothstep(46.,20.,length((p-vec3(0.,CY-4.,-16.))*vec3(1.,.85,.35))));
  if(!self)c*=1.-.62*exp(-dot((p.xz-uPlayer.xz)*vec2(1.,1.2),(p.xz-uPlayer.xz)*vec2(1.,1.2))*4.5)*step(p.y,.35);
  // Kabut gelap di balik tembok dan di tepi peta.
  return c;
}
`;

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

// Warna, huruf, dan depth tiap sel, dihitung sekali untuk file .scene.
export const CELL_FRAG = `${COMMON}
uniform sampler2D uCell;uniform vec4 uGrid;layout(location=0) out vec4 o;layout(location=1) out vec4 o2; // uGrid: asal sel x, y, lebar huruf
const vec3 BASE[16]=vec3[16](vec3(0),vec3(.30,.46,.38),vec3(.92,.92,.98),vec3(1.02,.98,1.0),vec3(1.22,1.16,1.12),vec3(.70,.54,.40),vec3(.26,.42,.35),vec3(1.3,1.35,1.5),vec3(.86,.88,.96),vec3(.5,.4,.36),vec3(1),vec3(1.7,1.85,2.1),vec3(.74,.56,.50),vec3(.62,.52,.46),vec3(1.7,1.2,.45),vec3(.80,.34,.24));
void main(){ // satu piksel target = satu sel huruf
  ivec2 t0=ivec2(gl_FragCoord.xy);vec4 e=texelFetch(uCell,t0,0);int own=int(e.r*255.+.5),edge=int(e.g*255.+.5);o=vec4(0.);o2=vec4(0.);if(own==0)return;
  float q=floor(e.b*255.+.5),inner=e.a;vec2 cs=vec2(uGrid.z,uGrid.z*1.62),cell=vec2(t0)+uGrid.xy,mid=(cell+(vec2(mod(q,3.),floor(q/3.))+.5)/vec2(3.,5.))*cs;
  S s=fetchS(mid);bool has=true;vec3 p=world(mid,s.d),light=shade(p,s.n,s.sky,s.moon,s.vis,0.,false);
  vec3 c=BASE[own]*light*(own==2?.1+1.45*s.detail*s.detail+.25*s.detail:.25+1.05*s.detail);
  if(own==2)c*=.45+.95*vn(p.xz*.9+20.);
  float t=uView.w,r=h21(cell+float(own)*17.);
  if(own==2){ // batu basah: genangan memantulkan cahaya api
    float w=smoothstep(.52,.72,vn(p.xz*.8+3.))*uBack.y;
    float rip=vn(p.xz*vec2(5.,9.)+vec2(0.,t*1.3));
    c=mix(c,c*.55+vec3(.045,.065,.12)*(.4+rip),w);
    for(int i=0;i<3;i++){vec3 q=uLight[i]-p;c+=vec3(1.,.42,.12)*uPower[i]*s.vis[i]*w*exp(-abs(q.x)*1.6)*exp(-abs(q.z)*.32)*rip*.55;}
  }
  if(own==10){c=glass(p.xy)*.8+.01;if(sky_>.5){float cl=vn(p.xy*vec2(.5,.9)+uView.w*.05);c=mix(vec3(.035,.05,.085),vec3(.13,.17,.25),cl*cl)*step(.02,c.b);}}
  else if(own>0)c+=beam(p)*.95*(.45+.55*s.detail);
  float lum=dot(c,vec3(.3,.55,.15));
  if(own==7)lum=max(lum,.02);
  float lv=clamp(pow(lum*1.55,.5),0.,1.);
  if(has&&(own==2||own==8||own==15)){float f=smoothstep(-.3,.62,inner+(r-.5)*.2);lv*=mix(.16,1.,f);c*=mix(.4,1.,f);lum*=mix(.4,1.,f);}
  float row=own==2?1.:own==5||own==13?2.:own==15?3.:own==4||own==8?4.:own==11||own==14?5.:own==7?6.:0.;
  float level=floor(clamp(lv*8.+(r-.5)*.4,0.,7.99)),var=own==2||own==3?floor(h21(cell+3.7)*4.):mod(cell.x+cell.y,2.);
  if(edge<255){row=15.;level=0.;var=float(edge);c=c*1.3+vec3(.018,.022,.034);lum=dot(c,vec3(.3,.55,.15));lv=clamp(pow(lum*1.55,.5),0.,1.);}
  else if(own==4||own==5||own==13){ // benda di depan benda lain dari bahan yang sama
    float dl=fetchS(mid-vec2(cs.x,0.)).d-s.d,dr=fetchS(mid+vec2(cs.x,0.)).d-s.d,e=.55/(uProj.w-uProj.z);
    if(dl>e||dr>e){row=7.;level=0.;var=dl>e?0.:1.;c=c*1.35+vec3(.018,.022,.034);}
  }
  vec3 col=c/(lum+.05)*mix(.05,1.,lv)*(.55+.45*lv)*1.12,bg=c*.09*smoothstep(.3,1.,inner)+(own==10?c*.1:vec3(0.))+beam(p)*.05;
  vec3 sum=col+bg;sum/=max(1.,max(sum.r,max(sum.g,sum.b)));o=vec4(sum,1.);o2=vec4((level*4.+var)/255.,row/255.,s.d,clamp(dot(bg,vec3(1.))/max(dot(col+bg,vec3(1.)),.001),0.,1.));
}`;

// Bentuk isi sel (3x5, baris atas dulu) dan huruf yang mewakilinya di tepi siluet.
const SHAPE_LIST = [
  ['/', '001 001 010 100 100', '001 011 011 111 111', '111 111 110 110 100', '000 001 011 111 111', '111 110 110 100 000', '000 001 010 110 100'],
  ['\\', '100 100 010 001 001', '100 110 110 111 111', '111 111 011 011 001', '000 100 110 111 111', '111 011 011 001 000', '000 100 010 011 001'],
  ['|', '010 010 010 010 010', '110 110 110 110 110', '011 011 011 011 011', '100 100 100 100 100', '001 001 001 001 001'],
  ['_', '000 000 000 000 111', '000 000 000 111 111'], ['-', '000 000 111 000 000', '000 111 111 000 000', '000 000 111 111 000'],
  ['"', '111 111 000 000 000', '111 000 000 000 000'], ['u', '000 000 111 111 111'], ['*', '111 111 111 000 000', '010 111 111 010 000'],
  ['.', '000 000 000 010 010', '000 000 000 000 011'], [',', '000 000 000 110 100', '000 000 000 011 010'], ["'", '010 010 000 000 000', '011 011 000 000 000', '110 110 000 000 000'],
  ['^', '010 111 101 000 000', '000 010 111 101 000'], ['A', '010 010 111 111 111', '000 010 010 111 111'], ['V', '111 111 111 010 010', '111 111 010 010 000'], ['v', '000 000 111 111 010'],
  ['<', '001 011 111 011 001'], ['>', '100 110 111 110 100'], ['#', '111 111 111 111 111'],
];
export const SHAPES = SHAPE_LIST.flatMap(([, ...m], g) => m.map((v) => [v.split(' ').reverse().reduce((n, row, j) => n | ([...row].reduce((b, c, i) => b | (+c << i), 0) << (j * 3)), 0), g]));
export const BLADE_AT = SHAPE_LIST.length;
export const SHAPE_ROW = [...SHAPE_LIST.map((e) => e[0]), '=', '%', '/', '>', '#', 'x', 'o', '-'];

