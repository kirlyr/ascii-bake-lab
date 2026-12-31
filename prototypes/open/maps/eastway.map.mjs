// The Chronicle Road: jalan dari The Glass Nave ke The Buried Reach. Rumput di barat, makin berpasir ke timur. Tanahnya digambar mesin (world.mjs).
import { M } from '../materials.mjs';
export const DARK = M.ice; // rongga tudung: hitam (es tidak dipakai di jalan ini)
export const POSTS = [[137.5, 27], [266, 2]]; // letak papan arah, koordinat dunia
export default {
  title: 'The Chronicle Road', props: true,
  // Pasir tipis yang hanyut melintasi jalan dan rumput kering di bagian peralihan; k dan wet disediakan mesin.
  ground: `{float s=vn(p.xz*vec2(.16,.5)+vec2(0.,vn(p.xz*.07)*4.)),e=smoothstep(.05,.35,wet)*smoothstep(1.,.6,wet);if(m!=17&&s>1.-.42*e){m=17;hue=vec3(1.);glow=vec3(0.);d=.5+.4*fbm(p.xz*.4);}else if(m==11)hue*=mix(vec3(1.),vec3(1.3,1.02,.62),e);}`,
  base: { [M.wall]: [0.84, 0.76, 0.67], [M.trim]: [1.16, 1.06, 0.92], [M.carved]: [0.5, 0.41, 0.34], [M.rock]: [0.72, 0.65, 0.58], [M.wood]: [0.46, 0.37, 0.28], [M.cloth]: [0.52, 0.2, 0.14], [DARK]: [0.05, 0.045, 0.05] },
  signs: POSTS.flatMap(([x, z]) => [{ x, z, y: 3.6, r: 7, text: 'The Buried Reach →' }, { x, z, y: 2.9, r: 7, text: '← The Glass Nave' }]),
};
