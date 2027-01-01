// Rainhold: medan, jalan, air, dan data peta. Dipakai saat menyusun mesh dan saat bermain, tanpa Three.js.
// Semua angka di bawah memakai koordinat peta lama: gerbang selatan di (0, -8.5), alun-alun di (0, -26). Peta 3D digeser OZ supaya kastil di tengah.
import { M } from '../materials.mjs';
import { along } from './ways.mjs';
export const OZ = 22, EDGE = 132, WATER = -0.7;
export const RING = { x: 27, z0: -50, z1: -8.5 }; // garis tengah tembok
export const LAKE = { x: -68, z: -58, rx: 38, rz: 44 };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z) {
  const i = Math.floor(x), k = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - k);
  return mix(mix(hash(i, k), hash(i + 1, k), u), mix(hash(i, k + 1), hash(i + 1, k + 1), u), v);
}
const rect = (x, z, x0, z0, x1, z1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));

// Jalan (papan kayu di luar tembok, batu di dalam): [setengah lebar, titik, titik, ...]. Hanya petunjuk arah; semua tanah di luar jalan juga bisa dijelajahi.
export const ROADS = [
  [1.3, [0, 135], [4, 90], [0, 64], [1.5, 44], [-1, 24], [0, 8], [0, -26], [0, -36]],          // selatan → gerbang → alun-alun → perpustakaan
  [1.7, [160, 14], [120, 12], [96, 10], [70, 7], [44, 9], [21, 5.2], [9, 2.9], [0, 2]],           // timur, dari arah The Glass Nave
  [1.0, [44, 9], [40, -6], [36, -20], [27, -26], [12, -26], [0, -26]],      // cabang ke gerbang timur
  [0.7, [0, 1.6], [-4, 1.1]], [0.7, [0, 1.6], [4.2, 1.3]],                  // api unggun, pedang
  [0.9, [0, -26], [-10.5, -27]], [0.8, [0, -30], [9, -35], [11.2, -36.2]], [0.7, [0, -23], [5, -22]],
  [0.8, [-4, -28], [-14, -35], [-15, -44], [-15, -50], [-15, -58], [-4, -68], [6, -78], [6, -104], [16, -122], [30, -180]], // gerbang kecil utara → lengkungan tembok penampung
  [0.8, [-1, 24], [-20, 16], [-38, 4], [-52, -3], [-58, -6]],               // barat, ke tepi waduk
];
function toSegment(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}
/** Jarak ke tepi jalan: negatif = di atas jalan. */
export function pathMask(x, z) {
  let d = Math.hypot(x / 1.2, z + 26) - 4.6; // alun-alun
  for (const [w, ...p] of ROADS) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], far = d + w; if (Math.min(ax, bx) - x > far || x - Math.max(ax, bx) > far || Math.min(az, bz) - z > far || z - Math.max(az, bz) > far) continue; d = Math.min(d, toSegment(x, z, p[i - 1], p[i]) - w); } // ruas yang pasti lebih jauh dilewati
  return d + (noise(x * 0.9, z * 0.9) - 0.5) * 0.9;
}
/** < 1 = di dalam waduk. */
export const lake = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + (noise(x * 0.09, z * 0.09) - 0.5) * 0.1;

/** Tinggi tanah. Rata di kastil dan halaman depan, berbukit di luar, meninggi di tepi kecuali di jalan masuk. */
export function height(x, z) {
  const yard = smooth(1, 20, rect(x, z, -30, -53, 30, 8)), way = smooth(0, 9, pathMask(x, z)), r = Math.hypot(x, z + OZ) || 1;
  const hills = (noise(x * 0.035 + 7, z * 0.035) - 0.36) * 11 + (noise(x * 0.1, z * 0.1 + 9) - 0.5) * 1.8;
  const land = Math.max(hills, -0.35) * yard * mix(0.35, 1, way) + smooth(112, 158, r) * (3 + 17 * noise(x * 0.04, z * 0.04 + 5)) * mix(0.08, 1, smooth(2, 22, pathMask(x, z))) * smooth(0.75, 0.15, x / r); // timur terbuka ke The Drowned Road
  const q = lake(x, z), shore = smooth(1.3, 1.0, q);
  return mix(land, -0.15, shore) - smooth(1.03, 0.78, q) * 6;
}

/** k = jarak ke tepi jalan, s = panjang sepanjang jalan, dari ROADS yang sama. */
const ROAD_GLSL = `float k=length(vec2(p.x/1.2,p.z+${(26 - OZ).toFixed(2)}))-4.6,s=0.;{vec2 w=p.xz;${along(ROADS.map(([w, ...l]) => [w, ...l.map(([x, z]) => [x, z + OZ])]))}}bool town=abs(p.x)<27.&&p.z>${(RING.z0 + OZ).toFixed(1)}&&p.z<${(RING.z1 + OZ).toFixed(1)};`;

/**
 * Tanah basah, dipakai juga oleh jalan ke Rainhold (westway.map.mjs) supaya polanya menyambung. Membaca w = letak di dunia, k = jarak ke tepi
 * jalan, s = panjang sepanjang jalan, town = di dalam tembok (lantai batu), wet = 0 kering .. 1 hujan deras. Di luar tembok jalannya papan kayu basah. Urutannya: rumput mengambil alih kerikil, lalu genangan membesar dan beriak.
 */
const RAIN_GROUND = `
    float e=k+(vn(w*.9)-.5)*1.1,grow=smoothstep(.06,.5,wet+(vn(w*.13+40.)-.5)*.6*min(1.,wet*5.)*(1.-wet));
    if(town){if(e<0.){if(grow>.5){m=2;vec2 g=w*vec2(1.5,1.75),c=floor(g),id=c;float a=9.,b=9.;
      for(int y=-1;y<=MANY(1);y++)for(int x=-1;x<=MANY(1);x++){vec2 o=c+vec2(x,y),q=o+.5+(vec2(h21(o),h21(o+9.))-.5)*.7;float r=length(g-q);if(r<a){b=a;a=r;id=o;}else b=min(b,r);}
      d=(.45+.75*h21(id+3.))*mix(mix(.2,1.,smoothstep(.03,.2,b-a)),.85,smoothstep(.05,.25,px))*(.55+.45*smoothstep(0.,-.6,e));
      glow+=vec3(.035,.045,.06)*wet*step(.6,h21(id+7.));}}}
    if(!town&&k<.35){float b=floor(s/.62),f=fract(s/.62)*.62,h=h21(vec2(b,3.)),z=k+(h-.5)*.5;e=z;if(z<0.&&grow>.35&&h21(vec2(b,11.))>.07){m=5;float g=min(f,.62-f);d=(.50+.42*h21(vec2(b,7.)))*mix(mix(.25,1.,smoothstep(.02,.07,g)),.86,smoothstep(.05,.22,px))*(.82+.3*vn(vec2(s*9.,k*1.5+b*3.)));
      hue=mix(vec3(1.05,1.10,1.15),vec3(.80,1.05,.82),smoothstep(.55,.8,vn(w*.5+8.)));glow+=vec3(.035,.045,.06)*wet*step(.45,h);}else if(z<0.){d*=.45;}}
    if(e>=0.){float f=fbm(w*.55),gd=.3+1.15*f*mix(vn(w*vec2(5.,3.)),.55,smoothstep(.05,.3,px));vec3 gh=mix(vec3(.74,.84,.76),vec3(1.,.92,.70),smoothstep(.45,.7,vn(w*.16+5.)));
      d=mix(d,gd,grow);hue=mix(hue,gh,grow);if(grow>.5&&n.y>.8)m=11;}
    float pool=vn(w*.17+3.)*.62+vn(w*.6)*.38,edge=mix(1.02,.715,smoothstep(.15,.95,wet))+(e<0.?.05:0.);
    if(pool>edge&&n.y>.97){vec2 g=w*1.3,id=floor(g);float t=fract(uTime*.8+h21(id)),r=length(fract(g)-.5-(vec2(h21(id+3.),h21(id+5.))-.5)*.4),near=smoothstep(.2,.05,px);
      m=8;hue=vec3(1.);d=.12;glow+=vec3(.05,.066,.09)*(.7+.8*vn(w*vec2(.5,1.6)+uTime*.25))+vec3(.16,.20,.26)*smoothstep(.09,.0,abs(r-t*.42))*(1.-t)*near*wet*(1.-uClear);}
    else if(pool>edge-.05&&n.y>.97)d*=.6;`;

// Tempat berinteraksi (koordinat peta 3D). Renderer belum memakainya.
export const PLACES = [
  { name: 'Castle Gate', x: 0, z: 13.5, r: 3.4, tag: [0, 9.4, 15.1] },
  { name: 'Quest Board', x: 6, z: 0.3, r: 1.9, tag: [7, 3.4, 1], page: 'Work', text: 'See the projects', href: '/quests' },
  { name: 'Tavern', x: -10, z: -5.4, r: 2.1, tag: [-11, 5.4, -5], page: 'Customize', text: 'Customize the hero', href: '/tavern' },
  { name: 'The Library', x: 0, z: -16.6, r: 2, tag: [0, 4.2, -18.6], page: 'About', text: 'Read the lore', href: '/lore' },
  { name: 'Raven Tower', x: 10.6, z: -13.8, r: 2, tag: [11.4, 7.2, -14.5], page: 'Contact', text: 'Send a raven', href: '/raven' },
  { name: 'Maren', npc: 'keeper', x: -2.9, z: 8.6, r: 1.8, act: 'Talk', text: 'Gatekeeper' },
  { name: 'Campfire', x: -5.2, z: 22.6, r: 2.3, act: 'Look', text: 'Still warm' },
  { name: 'Sword in the Stone', x: 5.3, z: 22.6, r: 2.3, act: 'Read', text: 'Something is carved here' },
];

export default {
  title: 'Rainhold', edge: EDGE, water: WATER,
  land: (x, z) => height(x, z - OZ),
  cover: (x, z) => [M.grass, 0.75 + 0.5 * noise(x * 0.12, z * 0.12)],
  grid: 3,
  start: { x: 3.7, z: 2.8, yaw: 181, pitch: -8 }, // alun-alun, di depan perpustakaan
  places: [['gate', 0, 13.5], ['plaza', 3.2, -3], ['east gate', 27, -4], ['north postern', -15, -28], ['south breach', 15, 13.5], ['west breach', -27, 5], ['quest board', 6, 0.3], ['tavern', -10, -5.4], ['library', 0, -13.4], ['map table', 0, -16.6], ['great wall arch', 6, -70], ['behind the great wall', 8, -90], ['maker\'s gate', 66, 30], ['raven tower', 10.6, -13.8], ['reservoir', -62, 18]],
  moon: [0.13, 0.66, -0.74], moonlight: [0.68, 0.76, 0.96], ambient: [0.36, 0.41, 0.50], fog: 1.15,
  weather: 'rain',
  creatures: [ // gagak: alun-alun, luar gerbang, dan menara raven
    { kind: 'crow', n: 7, ground: [-2.2, 0.8, 2.6], perches: [[7, 1, 3.08], [13, -16, 14], [9.6, 7.4, 6.02], [21, 5.5, 6.02], [21.3, -11.6, 6.02], [-14, -5, 7.88], [-19.5, 6.5, 6.02], [-6.5, 3, 2.7], [5.35, 11.3, 11.67], [-5.35, 11.3, 11.67], [-20.5, -15.5, 6]] },
    { kind: 'crow', n: 6, ground: [4, 25, 4], perches: [[4.2, 15.6, 11.67], [-4.2, 15.6, 11.67], [-24.9, -25.9, 13.77], [-19.5, 6.5, 6.02]] }, { kind: 'crow', n: 3, circle: [0, 3, 9, 19] },
    { kind: 'cat', n: 1, home: [-3, -14.5, 4] }, // di perpustakaan
  ],
  base: { 24: [0.05, 0.05, 0.06], 25: [1, 0.66, 0.28], 26: [1.4, 1.27, 0.98], 27: [0.8, 0.9, 1.05] }, letters: { 24: 0, 25: 4, 26: 4, 27: 9 }, // 24 = lubang gelap, 25 = jendela menyala, 26 = kertas, 27 = air terjun
  /** Tanah basah dipakai di dua tempat; dengan `rain()` keduanya hanya menitipkan nilai, lalu digambar sekali. Kalau ditulis dua kali, shader-nya dua kali lebih lama dikompilasi. */
  shared: { setup: `vec4 gRain=vec4(0.);float gWet=0.;bool gTown=false;void rain(vec2 w,float k,float s,bool town,float wet){gRain=vec4(w,k,s);gTown=town;gWet=wet;}`, when: 'gWet>0.', draw: `vec2 w=gRain.xy;float k=gRain.z,s=gRain.w,wet=gWet;bool town=gTown;${RAIN_GROUND}` },
  surface: `if(m==11&&n.y>.8){
    ${ROAD_GLSL}rain(p.xz-vec2(430.,0.),k,s,town,1.);
  }else if(m==3||m==4){ // batu kastil lebih kecil daripada balok para pembuat; lumut di kaki tembok
    if(p.z>-45.&&p.x>-34.){vec2 q=abs(n.y)>.6?p.xz:vec2(dot(p.xz,normalize(vec2(vN.z,-vN.x)+1e-5)),p.y),s=m==4?vec2(1.3,.62):vec2(1.7,.8);float row=floor(q.y/s.y);q.x+=mod(row,2.)*s.x*.5;
      vec2 id=vec2(floor(q.x/s.x),row),r=fract(q/s);float e=min(min(r.x,1.-r.x)*s.x,min(r.y,1.-r.y)*s.y),w=max(.05,px*1.5);
      d=(.6+.55*h21(id))*mix(mix(.3,.8,smoothstep(.1,.6,px)),1.,smoothstep(w*.4,w*1.3,e))*(.65+.6*fbm(q*.5));if(abs(n.y)<.6)d*=.75+.4*vn(vec2(q.x*2.2,p.y*.3));}
    hue=mix(vec3(1.),vec3(.74,.92,.72),smoothstep(3.4,-.3,p.y)*smoothstep(.35,.65,vn(p.xz*.7+p.y)));
  }else if(m==26){if(p.y<2.5){d=.8;glow+=vec3(.95,.92,.74);} // peta kosong di meja; yang digantung luntur oleh hujan
    else{float r=vn(vec2((p.x+p.z)*3.,p.y*.7)),q=vn(vec2(p.x+p.z,p.y)*2.2+9.);d=.95-.75*smoothstep(.5,.75,q)*(.4+.6*r)-.25*smoothstep(.6,.8,r);hue=mix(vec3(1.),vec3(.6,.75,1.),smoothstep(.5,.8,q));}
  }else if(m==27){float r=vn(vec2(p.x*2.4,p.y*.16+uTime*2.5));d=.5+r;glow+=vec3(.26,.32,.40)*r*r*2.;
  }else if(m==16){d=.8;glow+=vec3(.13,.12,.12);
  }else if(m==24)d=.3;else if(m==25){d=.7;glow+=vec3(1.5,.72,.17)*LAMP*(.8+.3*vn(p.xz*2.+p.y*3.));}`,
  // Timur: The Glass Nave. Utara: Stillbell Peak. Barat rendah, arah laut.
  haze: `return vec3(.115,.145,.19)+smoothstep(-.2,1.,d.z)*vec3(.07,.09,.115)+smoothstep(.2,1.,d.x)*vec3(.15,.125,.10);`,
};
