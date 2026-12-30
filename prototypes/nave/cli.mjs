// node prototypes/nave/cli.mjs [scene] → nave.world, nave-near.scene, nave-far.scene. Butuh playwright dan dev server.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const run = async (html, file) => { const page = await browser.newPage(); page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 500))); await page.goto('http://127.0.0.1:5201/prototypes/nave/' + html); await page.waitForFunction(() => window.__worldBake || window.__worldError, null, { timeout: 280000 }); const e = await page.evaluate(() => window.__worldError); if (e) throw Error(e); await writeFile(new URL(file, import.meta.url), Buffer.from(await page.evaluate(() => window.__worldBake), 'base64')); console.log(file, await page.textContent('#status')); await page.close(); };
if (process.argv[2] !== 'scene') await run('bake.html', 'nave.world');
await Promise.all([run('export.html', 'nave-near.scene'), run('export.html?zoom=3.6', 'nave-far.scene')]);
await browser.close();
