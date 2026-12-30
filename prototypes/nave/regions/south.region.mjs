// Wilayah selatan: The Slag Road → The Ember Flats → The Cinderworks. Kamera menghadap selatan, jadi jalan naik ke atas layar.
import { SLAG, EMBER, CINDER, keepSlag, keepEmber, keepCinder } from './south-walk.mjs';
import { ashVert, bakeLight, liveLight, southCells, southSurface } from './south-glsl.mjs';
const at = ({ x, z }, dx, dz) => ({ x: x + dx, z: z + dz }), flat = () => 0;
const HIDDEN = [9e4, 9e4, 9e4, 9e4]; // tanpa tirai dari jauh (menutupi pemandangan), kabut hanya menebal saat tokoh mendekat
const ASH = { 9: [130, 0.05], 11: [460, 0.16], 13: [700, 0.22] }; // jumlah huruf abu, bagian yang membara
export default {
  gates: { south: { to: 'slag', ...at(SLAG.start, 1.2, 0) } },
  glsl: liveLight, bakeGlsl: (a) => bakeLight(a.area), cell: southCells, surface: (src, a) => southSurface(src, a.area),
  weather: { vert: ashVert, frag: 'mote', set: (gl, u, { shown, id }) => { gl.uniform2f(u.uKind, ASH[id][1], 0.0062 * shown + 0.05); return ASH[id][0]; } },
  maps: {
    slag: {
      url: new URL('../slag.cells', import.meta.url), name: 'The Slag Road', id: 9, edges: [22, 38], far: { h: 46, v: 13, up: 0.3, roam: [-22, 6] }, vista: { x: -8, z: 10, r: 7 },
      ground: flat, walk: keepSlag, fire: 'camp', power: [0, 1.7, 1.7], fires: 1, mist: [0.46, 0.45, 0.48],
      exits: [{ side: 'w', at: SLAG.start.x, to: 'south' }, { side: 'n', at: SLAG.end.z, lo: 0, hi: 7, rect: HIDDEN, to: 'ember', ...at(EMBER.start, 0, -1.2) }],
      signs: [[-50, 25, 8, '→ The Cinderworks']],
    },
    ember: {
      url: new URL('../ember.cells', import.meta.url), name: 'The Ember Flats', id: 11, edges: [22, 38], far: { h: 46, v: 13, up: 0.3, roam: [-14, 14] }, vista: { x: 4, z: 15, r: 7 },
      ground: flat, walk: keepEmber, fire: 'camp', power: [0, 1.7, 1.7], fires: 1, mist: [0.5, 0.4, 0.35],
      exits: [{ side: 's', at: EMBER.start.z, to: 'slag', ...at(SLAG.end, 0, 1.2) }, { side: 'n', at: EMBER.end.z, lo: 5, hi: 12, rect: HIDDEN, to: 'cinder', ...at(CINDER.start, 0, -1.2) }],
    },
    cinder: {
      url: new URL('../cinder.cells', import.meta.url), name: 'The Cinderworks', id: 13, edges: [32, 74], gain: [1.6, 2, 2.6, 2.6], far: { h: 118, v: 40, up: 0.3, roam: [2, 2] }, vista: { x: -26, z: 46, r: 9 },
      ground: flat, walk: keepCinder, fire: 'camp', power: [1.2, 1.5, 1.5], fires: 0, mist: [0.48, 0.35, 0.28],
      exits: [{ side: 's', at: CINDER.start.z, to: 'ember', ...at(EMBER.end, 0, 1.2) }],
      signs: [[-15, 6, 5, 'The fire keepers\u2019 door is not open yet']],
    },
  },
};
