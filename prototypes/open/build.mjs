// node prototypes/open/build.mjs <nama peta> → maps/<nama>.mesh
import { writeFileSync } from 'node:fs';
import { bake } from './bake.mjs';
import { AREAS, LINKS } from './world.mjs';
const name = process.argv[2] ?? 'nave', at = (f) => new URL(`./maps/${name}.${f}`, import.meta.url), t = performance.now();
const { default: map } = await import(at('map.mjs')), { build } = await import(at('scene.mjs')), { file, note } = bake(map, build(), { at: (AREAS[name] ?? LINKS[name]).at, ground: !!AREAS[name] });
writeFileSync(at('mesh'), file); console.log(`${name}: ${note}, ${Math.round(file.length / 1024)} KB, ${Math.round(performance.now() - t)} ms`);
