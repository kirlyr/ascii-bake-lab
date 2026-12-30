// node prototypes/nave/cli.mjs [cells] → nave.world, nave.cells. Butuh playwright dan dev server.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const run = async (html, file) => { const page = await browser.newPage(); page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 500))); await page.goto('http://127.0.0.1:5201/prototypes/nave/' + html); await page.waitForFunction(() => window.__worldBake || window.__worldError, null, { timeout: 580000 }); const e = await page.evaluate(() => window.__worldError); if (e) throw Error(e); await writeFile(new URL(file, import.meta.url), Buffer.from(await page.evaluate(() => window.__worldBake), 'base64')); console.log(file, await page.textContent('#status')); await page.close(); };
// Luar memakai dua peta: node cli.mjs road, lalu front. Jalan ke barat: lane, lalu west.
const area = process.argv.slice(2).find((a) => a !== 'cells'), q = area ? '?area=' + area : '', name = area ?? 'nave';
if (!process.argv.includes('cells')) await run('bake.html' + q, name + '.world');
if (area !== 'road' && area !== 'lane' && area !== 'holdnear' && area !== 'marshnear' && !/^(chronicle|drift|reach)near$/.test(area)) await run('export.html' + q, name + '.cells');
await browser.close();
