// node prototypes/hall/bake-cli.mjs → hall.world (geometri) lalu hall.scene (huruf + warna, dipakai portfolio). Butuh playwright dan dev server.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.URL ?? 'http://127.0.0.1:5201', browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
for (const [html, file] of [['bake.html', 'hall.world'], ['export.html', 'hall.scene']].slice(process.argv.includes('scene') ? 1 : 0)) {
  const page = await browser.newPage();
  await page.goto(`${base}/prototypes/hall/${html}`);
  await page.waitForFunction(() => window.__worldBake || window.__worldError, null, { timeout: 170000 });
  const error = await page.evaluate(() => window.__worldError); if (error) throw new Error(error);
  await writeFile(new URL(file, import.meta.url), Buffer.from(await page.evaluate(() => window.__worldBake), 'base64'));
  console.log(file, await page.textContent('#status')); await page.close();
}
await browser.close();
