// Smoke check: node prototypes/gate/check.mjs [url] [folder screenshot]. Butuh playwright dan dev server.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] ?? 'http://127.0.0.1:5201/prototypes/gate/index.html', out = process.argv[3];
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const errors = [];
async function open(options) {
  const page = await browser.newPage(options);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url); await page.waitForFunction(() => window.__gate, null, { timeout: 30000 });
  return page;
}
const page = await open({ viewport: { width: 960, height: 600 } });
const place = (x, z) => page.evaluate(([x, z]) => { Object.assign(__gate.player, { x, z }); Object.assign(__gate.follow, { x, z }); }, [x, z]);
const at = () => page.evaluate(() => ({ ...__gate.player }));
const walk = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };

await place(0.2, 1.9); await walk('w', 1500);
assert.ok((await at()).z < 1, 'W walks north');
await place(5.3, 3); await walk('w', 3000);
let p = await at(); assert.ok(Math.hypot(p.x - 5.3, p.z - 0.6) > 1.3, 'stone blocks the hero ' + JSON.stringify(p));
await place(-5.2, 3); await walk('w', 3000);
p = await at(); assert.ok(Math.hypot(p.x + 5.2, p.z - 0.6) > 1.2, 'campfire blocks the hero ' + JSON.stringify(p));
await place(4.5, -4); await walk('w', 3500);
p = await at(); assert.ok(p.z > -7 || Math.abs(p.x) < 1.3, 'castle wall blocks the hero ' + JSON.stringify(p));
await place(0.2, 1.9); await page.waitForTimeout(400);
await page.mouse.click(560, 520); await page.waitForTimeout(3000);
p = await at(); assert.ok(p.x > 0.6, 'click to walk ' + JSON.stringify(p));
await page.waitForFunction(() => !__gate.moving, null, { timeout: 15000 });
await place(-3.2, 1.6); await page.waitForFunction(() => __gate.place === 'Campfire', null, { timeout: 10000 });
await page.click('#rain'); assert.equal(await page.getAttribute('#rain', 'aria-pressed'), 'false');
for (const [name, set] of [['Reaper', 'reaper'], ['Red Knight', 'knight'], ['Red Knight (old style)', 'old'], ['Fallen Angel', 'angel']]) {
  const b = page.getByRole('button', { name, exact: true }); await b.click();
  await page.waitForFunction((s) => __gate.set === s, set, { timeout: 15000 }); await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => __gate.error()), 0, set + ' has no GL error');
  if (set !== 'old') assert.equal(await page.evaluate(() => __gate.motes > 0), set !== 'knight', set + ' rune and aura');
}
await page.mouse.move(480, 300);
for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -200);
await page.waitForFunction(() => __gate.zoom < 1, null, { timeout: 20000 });
await place(-10.6, -4.3); await page.evaluate(() => (__gate.zoom = 9)); await page.waitForTimeout(600);
if (out) await page.screenshot({ path: `${out}/behind-tree.png` });
await page.close();
const phone = await open({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'phone fits');
await phone.waitForTimeout(800); if (out) await phone.screenshot({ path: `${out}/phone.png` });
await phone.close();
const still = await open({ viewport: { width: 960, height: 600 }, reducedMotion: 'reduce' });
await still.waitForTimeout(500); assert.equal(await still.evaluate(() => __gate.error()), 0, 'no GL error');
const shot = async () => (await still.screenshot()).toString('base64');
assert.ok(await shot() === (await still.waitForTimeout(700), await shot()), 'reduced motion is still');
assert.deepEqual(errors, []);
await browser.close(); console.log('Gate: walk, collision, click, rain, characters, phone and reduced motion passed.');
