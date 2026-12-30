// Bake environment (dev only): scene Three.js → material, detail, normal, depth, dan visibilitas cahaya per piksel peta.
import * as THREE from 'three';
import { buildScene, FIRE, TORCHES } from './scene.mjs';
import { AREAS } from './scene-front.mjs';
import { packWorld, PLANES } from './format.mjs';
import { b64encode } from '/src/shared/format.ts';

// bake.html = gerbang, bake.html?area=village = desa.
const inVillage = false, AREA = AREAS[new URLSearchParams(location.search).get('area')];
const status = document.getElementById('status');
// Peta dalam unit layar kamera ortografik (u = kanan, v = atas). 24 piksel per unit.
const MAP = AREA?.map ?? { u0: -54, v0: -12, u1: 54, v1: 74 }, PPU = AREA?.ppu ?? 24, SUN = AREA?.sun ?? 75, SLAB = AREA?.slab ?? [3.2, 1.5], LIGHTS = AREA?.lights ?? [FIRE, ...TORCHES];
const W = (MAP.u1 - MAP.u0) * PPU, H = Math.round((MAP.v1 - MAP.v0) * PPU);
const PITCH = 0.245, S = Math.sin(PITCH), C = Math.cos(PITCH);
const NEAR = AREA?.near ?? -60, FAR = AREA?.far ?? 60; // rentang depth sepanjang arah kamera

// Jarak ke jalan batu (negatif = jalan).
const PATH_GATE = `float pathMask(vec2 p){ // jalan utama berkelok, cabang ke api unggun dan pedang
  float d=abs(p.x-sin(p.y*.42)*.55)-1.25;
  d=min(d,seg(p,vec2(0.,1.6),vec2(-4.,1.1))-.62);d=min(d,seg(p,vec2(0.,1.6),vec2(4.2,1.3))-.62);
  d=min(d,length((p-vec2(0.,-6.2))/vec2(1.5,1.))-1.9);`;
const PATH_VILLAGE = `float pathMask(vec2 p){ // alun-alun, lalu cabang ke tiap tempat
  float d=length((p-vec2(0.,.8))/vec2(1.25,1.))-3.;
  d=min(d,seg(p,vec2(0.,3.),vec2(0.,14.))-1.25);d=min(d,seg(p,vec2(0.,0.),vec2(0.,-5.))-1.15);
  d=min(d,seg(p,vec2(-2.,.5),vec2(-8.7,-.7))-.95);d=min(d,seg(p,vec2(2.,.5),vec2(9.6,-1.2))-.85);d=min(d,seg(p,vec2(2.,2.),vec2(5.2,3.6))-.9);`;
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h21(vec2 p){return h31(vec3(p,7.7));}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.1)*.3+vn(p*4.3)*.2;}
`;
const VERT = `varying vec3 vP;varying vec3 vN;
void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(transpose(inverse(modelMatrix)))*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
const SURFACE = `
uniform int mat;uniform float tone;varying vec3 vP;varying vec3 vN;
${NOISE}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
${inVillage ? PATH_VILLAGE : PATH_GATE}
  return d+(fbm(vec3(p*1.1,2.))-.5)*1.9;
}
// Genangan = lubang di tanah, dipakai semua langkah (warna, depth, cahaya).
float pool(vec2 g){return fbm(vec3(g*vec2(.055,.10),5.))+.10*fbm(vec3(g*.6,8.))-.10*smoothstep(4.5,2.,abs(g.y-11.))+.05*smoothstep(-10.,-40.,g.y)-.3*smoothstep(-60.+6.*vn(vec3(g.x*.12,1.,1.)),-66.,g.y);}
void hole(){${AREA?.water ? 'if(mat==8&&abs(vP.y)<.001&&pool(vP.xz)>.49)discard;' : ''}}
void surface(out int m,out float detail,out vec3 n){
  m=mat;n=normalize(vN);if(!gl_FrontFacing)n=-n;
  float f=fbm(vP*2.3);detail=.55+.45*f;
${AREA?.water ? '  if(mat==8&&abs(vP.y)<.001){float w=pool(vP.xz);detail=.3+.6*f;if(w>.405+.05*vn(vec3(vP.xz*1.7,3.))&&vP.z>-45.)m=1;}\n' : ''}  if(mat==1){
    ${AREA?.castle ? `vec2 gp=vP.xz-vec2(${AREA.castle.map((v) => v.toFixed(1))});float d=pathMask(gp);if(gp.y>9.5||gp.y<-9.)d=9.;` : 'float d=pathMask(vP.xz);'}
    ${AREA?.castle ? 'if(d>=0.&&length(gp*vec2(1.,1.35)-vec2(0.,1.))+fbm(vec3(gp*.5,3.))*9.>25.||gp.y<-9.){m=8;detail=.35+.5*f;}else ' : ''}if(d<0.){
      m=2;vec2 g=vP.xz*vec2(1.7,2.1);vec2 c=floor(g);float a=9.,b=9.;vec2 id=c;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=c+vec2(x,y);vec2 q=o+.5+(vec2(h21(o),h21(o+9.))-.5)*.7;float r=length(g-q);if(r<a){b=a;a=r;id=o;}else b=min(b,r);}
      float joint=smoothstep(.03,.2,b-a);
      detail=(.35+.65*h21(id+3.))*mix(.18,1.,joint);
      n=normalize(vec3((h21(id)-.5)*.5,1.,(h21(id+5.)-.5)*.5));
      detail*=smoothstep(0.,-.5,d)*.55+.45;
    }else detail=.35+.65*fbm(vec3(vP.xz*.7,4.));
  }else if(mat==2){vec2 g=vP.xz/vec2(2.4,1.9);g.x+=mod(floor(g.y),2.)*.5;vec2 id=floor(g),q=fract(g);float e=min(min(q.x,1.-q.x)*2.4,min(q.y,1.-q.y)*1.9);detail=(.6+.3*h21(id))*mix(.3,1.,smoothstep(.03,.12,e))*(.75+.35*f);
  }else if(mat==3||mat==4||mat==12){
    vec2 q;if(abs(n.y)>.6)q=vP.xz;else q=vec2(dot(vP.xz,normalize(vec2(n.z,-n.x)+1e-5)),vP.y);
    vec2 s=mat==4?vec2(1.6,.8):vec2(${SLAB.map((v) => v.toFixed(2))});${AREA?.castle ? 'if(vP.z>-16.&&vP.x<-10.&&vP.x>-62.&&vP.y<13.)s=mat==4?vec2(.8,.5):vec2(.92,.44);' : ''}float row=floor(q.y/s.y);q.x+=mod(row,2.)*s.x*.5+h21(vec2(row,3.))*.2;
    vec2 id=vec2(floor(q.x/s.x),row),r=fract(vec2(q.x/s.x,q.y/s.y));
    float e=min(min(r.x,1.-r.x)*s.x,min(r.y,1.-r.y)*s.y);
    float brick=.72+.28*h21(id);
    float moss=smoothstep(1.2,0.,vP.y)*fbm(vP*1.7);
    detail=brick*mix(.22,1.,smoothstep(.02,.075,e))*(.7+.5*f)*(1.-moss*.55);
    if(abs(n.y)<.6)detail*=.78+.22*vn(vec3(q.x*3.,vP.y*.35,1.)); // bekas aliran air
    n=normalize(n+(vec3(h21(id),h21(id+4.),h21(id+8.))-.5)*.22);
  }else if(mat==5||mat==13)detail=.4+.6*vn(vP*vec3(9.,2.2,9.));
  else if(mat==6){detail=.35+.65*fbm(vP*2.);n=normalize(n+(vec3(vn(vP*4.),vn(vP*4.+7.),vn(vP*4.+13.))-.5)*1.1);}
  else if(mat==15)detail=.6+.4*vn(vP*vec3(7.,1.,7.));
${AREA?.north ? `
  if(m!=0&&m!=10&&m!=14){ // salju di semua permukaan yang menghadap ke atas
    vec3 g=normalize(vN);if(!gl_FrontFacing)g=-g;
    float cov=${AREA.area === 9 ? 'smoothstep(-3.,21.,vP.y)' : '1.'},s=fbm(vP*vec3(.55,.9,.55)+3.)*.6+f*.4;
    float need=mix(1.12,m==8?${AREA.area === 9 ? '.72' : '.62'}:.6,cov)+(s-.5)*mix(1.5,.75,cov);if(m==2)need=mix(1.2,1.08,cov)+(s-.5)*.7;
    if(g.y>need){m=9;detail=.55+.45*vn(vec3(vP.x*.5+vP.z*.2,2.,vP.z*2.1));n=normalize(g+vec3(vn(vP*1.3)-.5,0.,vn(vP*1.3+9.)-.5)*.35);}
    ${AREA.area === 9 ? 'else if(mat==8&&g.y>.8&&vP.y<3.&&fbm(vec3(vP.xz*.35,6.))>.5){m=1;detail=.3+.5*f;}' : ''}
  }` : ''}
  detail=clamp(detail*tone,0.,1.);
}`;
const make = (body, extra = {}) => new THREE.ShaderMaterial({
  uniforms: { mat: { value: 0 }, tone: { value: 1 }, ...extra }, vertexShader: VERT, fragmentShader: SURFACE + body.replace('void main(){', 'void main(){hole();'), side: THREE.DoubleSide,
});

async function run() {
  const { scene, colliders, drips, boxes = [] } = (AREA?.build ?? buildScene)();
  const meshes = []; scene.traverse((o) => o.isMesh && meshes.push(o));
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0, 0);
  const cam = new THREE.OrthographicCamera(MAP.u0, MAP.u1, MAP.v1, MAP.v0, NEAR, FAR);
  cam.rotation.x = -PITCH; cam.updateMatrixWorld();
  const target = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const read = () => { const d = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(target, 0, 0, W, H, d); return d; };

  const variants = new Map();
  function draw(material, to, camera, casters = false) {
    let set = variants.get(material);
    if (!set) variants.set(material, (set = meshes.map((m) => { const c = material.clone(); for (const k in material.uniforms) if (k !== 'mat' && k !== 'tone') c.uniforms[k] = material.uniforms[k]; if (c.uniforms.mat) { c.uniforms.mat.value = m.userData.mat; c.uniforms.tone.value = m.userData.tone; } return c; })));
    meshes.forEach((m, i) => { m.material = set[i]; m.visible = casters ? m.userData.shadow : !m.userData.ghost; });
    renderer.setRenderTarget(to); renderer.clear(); renderer.render(scene, camera);
  }

  // Normal disimpan sebagai arah di ruang kamera (x, y); z selalu menghadap kamera.
  draw(make(`void main(){int m;float d;vec3 n;surface(m,d,n);vec3 v=mat3(viewMatrix)*n;gl_FragColor=vec4(float(m)/255.,d,v.x*.5+.5,v.y*.5+.5);}`), target, cam);
  const A = read();
  draw(make(`void main(){float d=gl_FragCoord.z*65535.;float hi=floor(d/256.);gl_FragColor=vec4(hi/255.,floor(d-hi*256.)/255.,0.,1.);}`), target, cam);
  const B = read();

  // Visibilitas: rata-rata dari banyak shadow map (langit, bulan) dan shadow cube (api, obor).
  const size = 2048;
  const floatTarget = { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const shadow = new THREE.WebGLRenderTarget(size, size, floatTarget);
  const sun = new THREE.OrthographicCamera(-SUN, SUN, SUN, -SUN, 1, 320);
  const sunDepth = make(`void main(){gl_FragColor=vec4(gl_FragCoord.z,0.,0.,1.);}`);
  const sunU = { map: { value: shadow.texture }, vp: { value: new THREE.Matrix4() }, dir: { value: new THREE.Vector3() } };
  const sunTest = make(`uniform sampler2D map;uniform mat4 vp;uniform vec3 dir;
    void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float l=mat==6?1.:step(0.,dot(n,dir));vec3 p=(vp*vec4(vP+n*.07,1.)).xyz*.5+.5;float z=texture2D(map,p.xy).r;gl_FragColor=vec4(vec3(l*((z==0.||p.z-.0009<z)?1.:0.)),1.);}`, sunU);
  const accumulate = (sum, k) => { const d = read(); for (let i = 0; i < sum.length; i++) sum[i] += d[i * 4] * k; };
  function light(dir, sum, k) {
    sun.position.copy(dir).multiplyScalar(150); sun.up.set(0, 1, 0); if (Math.abs(dir.y) > 0.98) sun.up.set(0, 0, 1);
    sun.lookAt(0, 0, 0); sun.updateMatrixWorld();
    draw(sunDepth, shadow, sun, true);
    sunU.vp.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse); sunU.dir.value.copy(dir);
    draw(sunTest, target, cam); accumulate(sum, k);
  }
  const sky = new Float32Array(W * H), moon = new Float32Array(W * H), SKY = 40;
  for (let i = 0; i < SKY; i++) {
    const y = 0.08 + 0.92 * ((i + 0.5) / SKY), a = i * 2.39996, r = Math.sqrt(1 - y * y);
    light(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), sky, 1 / SKY);
    if (i % 12 === 0) { status.textContent = `Sky ${i}/${SKY}`; await new Promise((f) => setTimeout(f)); }
  }
  const moonDir = new THREE.Vector3(0.13, 0.66, -0.74).normalize();
  for (let i = 0; i < 10; i++) light(moonDir.clone().add(new THREE.Vector3(Math.cos(i * 2.4), Math.sin(i * 1.7), Math.sin(i * 2.4)).multiplyScalar(0.018 * Math.sqrt(i))).normalize(), moon, 0.1);

  const cube = new THREE.WebGLCubeRenderTarget(512, floatTarget);
  const cubeCam = new THREE.CubeCamera(0.05, 60, cube);
  const cubeU = { at: { value: new THREE.Vector3() }, env: { value: cube.texture } };
  const dist = make(`uniform vec3 at;void main(){gl_FragColor=vec4(distance(vP,at),0.,0.,1.);}`, { at: cubeU.at });
  const cubeTest = make(`uniform vec3 at;uniform samplerCube env;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 q=vP+n*.06-at;float z=textureCube(env,vec3(-q.x,q.y,q.z)).r;float z2=length(q);gl_FragColor=vec4(vec3((z==0.||z2-.06<z)?1.:0.),1.);}`, cubeU);
  const points = [];
  for (const [li, at] of LIGHTS.entries()) {
    status.textContent = `Light ${li + 1}/3`; await new Promise((f) => setTimeout(f));
    const sum = new Float32Array(W * H), N = 8;
    for (let i = 0; i < N; i++) {
      cubeU.at.value.set(at[0] + Math.cos(i * 2.4) * 0.11, at[1] + 0.15 + (i / N) * 0.3, at[2] + Math.sin(i * 2.4) * 0.11);
      draw(dist, null, cam, true); // siapkan material untuk cube camera
      cubeCam.position.copy(cubeU.at.value); cubeCam.updateMatrixWorld(true); cubeCam.update(renderer, scene);
      draw(cubeTest, target, cam); accumulate(sum, 1 / N);
    }
    points.push(sum);
  }

  const data = new Uint8Array(W * H * PLANES), q4 = (v) => Math.min(15, Math.round(v / 17));
  for (let i = 0; i < W * H; i++) {
    const o = i * PLANES, s = i * 4;
    data[o] = (A[s] << 4) | q4(moon[i]);
    data[o + 1] = A[s + 1] & 0xfc; data[o + 2] = A[s + 2] & 0xfc; data[o + 3] = A[s + 3] & 0xfc;
    data[o + 4] = B[s]; data[o + 5] = B[s + 1];
    data[o + 6] = (q4(sky[i]) << 4) | q4(points[0][i]);
    data[o + 7] = (q4(points[1][i]) << 4) | q4(points[2][i]);
  }
  const header = { width: W, height: H, ppu: PPU, u0: MAP.u0, v0: MAP.v0, sin: S, cos: C, near: NEAR, far: FAR, moon: moonDir.toArray(), lights: LIGHTS, colliders, boxes, drips };
  const gz = new Uint8Array(await new Response(new Blob([packWorld(header, data)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  window.__worldBake = b64encode(gz);
  const save = document.getElementById('save'); save.href = URL.createObjectURL(new Blob([gz])); save.hidden = false;
  status.textContent = `Complete: ${W}×${H}, ${Math.round(gz.length / 1024)} KB`;
  // Pratinjau debug: detail × langit, bulan, api.
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { const i = y * W + X, o = ((H - 1 - y) * W + X) * 4; const d = A[i * 4 + 1] / 255; im.data[o] = d * (points[0][i] * 0.6 + points[1][i] * 0.3 + points[2][i] * 0.3); im.data[o + 1] = d * moon[i]; im.data[o + 2] = sky[i]; im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); document.body.append(c);
}
run().catch((e) => { status.textContent = window.__worldError = String(e.stack ?? e); console.error(e); });
