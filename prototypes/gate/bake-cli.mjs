// Bake ulang tanpa klik: node prototypes/gate/bake-cli.mjs [url dev server]. Butuh playwright.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://127.0.0.1:5201';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const page = await browser.newPage();
page.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await page.goto(`${base}/prototypes/gate/bake.html`);
await page.waitForFunction(() => window.__worldBake || window.__worldError, null, { timeout: 170000 });
const error = await page.evaluate(() => window.__worldError);
if (error) throw new Error(error);
await writeFile(new URL('gate.world', import.meta.url), Buffer.from(await page.evaluate(() => window.__worldBake), 'base64'));
console.log(await page.textContent('#status'));
if (process.argv[3]) await page.locator('canvas').screenshot({ path: process.argv[3] });
await browser.close();
