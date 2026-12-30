// Hanya untuk bake: scene Three.js semua wilayah. Tiap `regions/<nama>.scene.mjs` mengekspor AREAS seperti di ../scene-front.mjs.
import { AREAS as CORE } from '../scene-front.mjs';
import { REGIONS } from './index.mjs';
export const AREAS = { ...CORE };
for (const [path, m] of Object.entries(import.meta.glob('./*.scene.mjs', { eager: true }))) { const region = REGIONS.find((r) => r.name === path.slice(2, -10)); for (const [k, a] of Object.entries(m.AREAS)) AREAS[k] = { ...a, region }; }
