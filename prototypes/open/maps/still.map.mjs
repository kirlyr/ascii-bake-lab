// Stillbell Peak: menara lonceng raksasa yang terbelah dua di ujung utara, dan loncengnya yang jatuh di salju. Tanpa Three.js.
// Berbagi suasana dan shader dengan The Broken Span (`kin` di world.mjs), jadi surface di bawah dipasang dari span.map.mjs.
import { M } from '../materials.mjs';
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const ridge = (x, z) => { let s = 0, a = 0.5; for (let i = 0, k = 1; i < 4; i++, k *= 2.07, a *= 0.5) s += a * (1 - Math.abs(vn(x * k + i * 17, z * k + 5) * 2 - 1)); return s; };
export const HIGH = 18; // tinggi dataran tempat menara berdiri
/** Celah menara searah cahaya bulan, jadi seberkas cahaya jatuh di jalan masuk. +v = selatan, ke arah orang datang. */
export const TURN = -Math.atan2(0.13, 0.74);
export const spot = (u, v) => [u * Math.cos(TURN) + v * Math.sin(TURN), -u * Math.sin(TURN) + v * Math.cos(TURN)];
export const BELL = { at: spot(86, 36), face: Math.atan2(-0.8, 0.6), r: 33, long: 68 }; // face = arah mulut lonceng
/** Jalan salju yang terinjak: dari The Broken Span, dari tenggara, ke mulut lonceng, dan lewat celah ke halaman utara. */
export const PATHS = [
  [[-56, 190], [-48, 146], [-27, 98], spot(0, 58), spot(0, 44)], [[52, 188], [46, 146], [18, 98], spot(0, 58)],
  [[18, 98], [BELL.at[0] - 38, BELL.at[1] + 28], [BELL.at[0] - 10, BELL.at[1] + 7]], [spot(0, -44), spot(0, -62), spot(4, -96)],
];
const WAYS = PATHS.flatMap((l) => l.slice(1).map((b, i) => [...l[i], ...b]));
export const away = (x, z) => Math.min(...WAYS.map(([ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); }));
export function land(x, z) {
  const r = Math.hypot(x, z), gate = smooth(9, 34, away(x, z)), climb = 2.6 + (HIGH - 2.6) * smooth(192, 78, r);
  const roll = ((vn(x * 0.04 + 3, z * 0.04) - 0.5) * 5 + (vn(x * 0.15, z * 0.15) - 0.5) * 0.9) * smooth(56, 84, r) * (0.35 + 0.65 * gate);
  const bowl = -2.2 * smooth(46, 20, Math.hypot(x - BELL.at[0], z - BELL.at[1])); // salju yang melesak di bawah lonceng
  return climb + roll + bowl + smooth(126, 184, r) * gate * (22 + ridge(x * 0.02 + 9, z * 0.022) * 84);
}
const cover = (x, z) => { const e = 0.8, up = 1 / Math.hypot(1, (land(x + e, z) - land(x - e, z)) / (2 * e), (land(x, z + e) - land(x, z - e)) / (2 * e)); return up > 0.74 + (vn(x * 0.3, z * 0.3) - 0.5) * 0.16 ? [M.own0, 1] : [M.rock, 1]; };
/** Bahan 24 = salju di sini, 26 = batu menara, 27 = perunggu lonceng. snow dan trail = GLSL bersama dari span.map.mjs. */
const FROM_SPAN = 'vec2(100.,-325.)'; // letak terhadap The Broken Span: corak saljunya bersambung
const joined = (glsl) => glsl.replace(/\bp\.xz/g, `(p.xz+${FROM_SPAN})`);
export const surface = (snow, trail) => `if(m==24){m=16;${joined(snow)}float k=9.;vec2 w=p.xz;vec4 W[${WAYS.length}]=vec4[](${WAYS.map((v) => `vec4(${v.map((n) => n.toFixed(1)).join()})`).join()});for(int i=0;i<${WAYS.length};i++){vec2 a=W[i].zw-W[i].xy,b=w-W[i].xy;k=min(k,length(b-a*clamp(dot(b,a)/dot(a,a),0.,1.))-1.9);}${joined(trail)}}
    else if(m==26){m=3;vec2 q=abs(n.y)>.6?p.xz:vec2(dot(p.xz,normalize(vec2(n.z,-n.x)+1e-5)),p.y);vec2 s=vec2(12.5,6.);float o=floor(q.y/s.y);q.x+=mod(o,2.)*s.x*.5+h21(vec2(o,3.))*2.;vec2 id=vec2(floor(q.x/s.x),o),r=fract(q/s);float e=min(min(r.x,1.-r.x)*s.x,min(r.y,1.-r.y)*s.y);
      d=(.66+.44*h21(id))*mix(.16,1.,smoothstep(.12,.42+px*1.4,e))*(.62+.62*fbm(q*vec2(.10,.022)))*(.86+.24*fbm(q*.6));hue=vec3(.92,.86,.90);glow=vec3(.034,.030,.040)*d*(.5+max(0.,n.z)+.3*abs(n.x))*smoothstep(-60.,170.,p.y);
      if(n.y>.6){float t=smoothstep(.30,.55,fbm(p.xz*.4+p.y*.3));d=mix(d,1.,t);hue=mix(hue,vec3(1.14,1.22,1.34),t);}}
    else if(m==27){m=20;float a=fbm(vec2(p.x+p.z,p.y*.4)*.16),g=smoothstep(.55,.75,fbm(p.zy*.21+4.));d=.36+.95*a+.2*vn(p.xy*2.)*smoothstep(.4,.08,px);hue=mix(vec3(1.15,1.02,.82),vec3(.52,.82,.78),g*.6);glow=vec3(.085,.058,.018)*d;if(n.y>.84){float t=smoothstep(.84,.97,n.y+(fbm(p.xz*.3)-.5)*.3);if(t>.5){m=16;d=.62;hue=vec3(.80,.84,.92);}}}`;
export default {
  title: 'Stillbell Peak', edge: 190, grid: 2.6, land, cover,
  start: { x: -54, z: 176, yaw: 180 }, moon: [0.13, 0.66, -0.74], weather: 'snow',
  base: { 6: [0.58, 0.53, 0.46] }, // kain pembungkus lonceng: linen, bukan merah
  places: [['celah menara', ...spot(0, 0)], ['mulut lonceng', BELL.at[0] - 22, BELL.at[1] + 16], ['tempat pertapa', ...spot(-24, 6)], ['lantai atas menara kanan', ...spot(40, 6)], ['ujung titian di atas', ...spot(55, 6.5)], ['halaman utara', ...spot(4, -90)]],
};
