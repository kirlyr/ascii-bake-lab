// node prototypes/nave/blades-cli.mjs → marsh.blades dari marsh.world (setelah cli.mjs marsh). Tidak butuh browser.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { unpackWorld } from './format.mjs';
import { packBlades } from './grass.mjs';
const at = (f) => new URL(f, import.meta.url), out = gzipSync(packBlades(unpackWorld(new Uint8Array(gunzipSync(readFileSync(at('./marsh.world'))))), 420000), { level: 9 });
writeFileSync(at('./marsh.blades'), out); console.log('marsh.blades', Math.round(out.length / 1024), 'KB');
