// Bake item karakter world: node prototypes/gate/layer-cli.mjs [all] [female] [open]. Tanpa `all` = item yang dipakai di sets.mjs; `female` → layers/female/. `open` → ../open/wear/ untuk dunia 3D. Butuh playwright dan dev server.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.URL ?? 'http://127.0.0.1:5201', female = process.argv.includes('female'), open = process.argv.includes('open');
const dir = new URL((open ? '../open/wear/' : './layers/') + (female ? 'female/' : '') + (process.argv.includes('enter') ? 'enter/' : ''), import.meta.url);
const PAGES = Number(process.env.PAGES ?? 4), all = (process.argv.includes('all') ? 'all=1&' : '') + (female ? 'preset=hero-female&' : '') + (open ? 'open&' : '') + (process.argv.includes('enter') ? 'enter&' : '');
await mkdir(dir, { recursive: true });
await Promise.all(Array.from({ length: PAGES }, async (_, i) => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] }), page = await browser.newPage();
  await page.goto(`${base}/prototypes/gate/layer-bake.html?${all}part=${i}/${PAGES}`);
  const log = setInterval(() => page.textContent('#status').then((t) => console.log(i, t.slice(0, 80))).catch(() => {}), 15000);
  await page.waitForFunction(() => window.__heroBake || window.__heroError, null, { timeout: 1500000 }); clearInterval(log);
  const error = await page.evaluate(() => window.__heroError); if (error) throw new Error(error);
  for (const key of await page.evaluate(() => Object.keys(window.__layers))) await writeFile(new URL(key + (process.argv.includes('enter') ? '.enter' : '') + '.layer', dir), Buffer.from(await page.evaluate((k) => window.__layers[k], key), 'base64'));
  if (open && !i && !process.argv.includes('enter')) await writeFile(new URL('items.json', dir), JSON.stringify(await page.evaluate(() => window.__catalog)));
  console.log(await page.textContent('#status')); await browser.close();
}));
