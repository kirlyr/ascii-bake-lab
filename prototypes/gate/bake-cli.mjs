// Bake ulang tanpa klik: node prototypes/gate/bake-cli.mjs [world|village|angel|reaper|knight|keeper ...]. Butuh playwright dan dev server.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.URL ?? 'http://127.0.0.1:5201', preview = process.env.PREVIEW;
const targets = process.argv.length > 2 ? process.argv.slice(2) : ['world', 'village', 'angel', 'reaper', 'knight', 'keeper'];
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
await Promise.all(targets.map(async (name) => {
  const page = await browser.newPage(), world = name === 'world' || name === 'village';
  page.on('console', (m) => m.type() === 'error' && console.log(m.text()));
  await page.goto(`${base}/prototypes/gate/${world ? 'bake.html' + (name === 'village' ? '?area=village' : '') : 'hero-bake.html?set=' + name}`);
  await page.waitForFunction(() => window.__worldBake || window.__heroBake || window.__worldError || window.__heroError, null, { timeout: 170000 });
  const error = await page.evaluate(() => window.__worldError || window.__heroError);
  if (error) throw new Error(error);
  await writeFile(new URL(world ? (name === 'village' ? 'village.world' : 'gate.world') : `${name}.hero`, import.meta.url), Buffer.from(await page.evaluate(() => window.__worldBake || window.__heroBake), 'base64'));
  console.log(await page.textContent('#status'));
  if (preview) await page.locator('canvas').screenshot({ path: `${preview}/bake-${name}.png` });
}));
await browser.close();
