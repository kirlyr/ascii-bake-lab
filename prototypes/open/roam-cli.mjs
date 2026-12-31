// node prototypes/open/roam-cli.mjs [test gambar.png] → roam.hero. Butuh playwright dan dev server (URL=http://127.0.0.1:5201).
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright'), test = process.argv[2] === 'test', base = process.env.URL ?? 'http://127.0.0.1:5201';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] }), page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto(`${base}/prototypes/open/roam-bake.html${test ? '?test' : ''}`); await page.waitForFunction(() => window.__heroBake || window.__heroError, null, { timeout: 560000 });
const error = await page.evaluate(() => window.__heroError); if (error) throw new Error(error); console.log(await page.textContent('#status'));
if (process.argv[3]) await page.locator('canvas').screenshot({ path: process.argv[3] }); if (!test) await writeFile(new URL('./roam.hero', import.meta.url), Buffer.from(await page.evaluate(() => window.__heroBake), 'base64')); await browser.close();
