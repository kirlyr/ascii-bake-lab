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
await place(-3.2, 1.6); await page.waitForFunction(() => __gate.card === 'Campfire', null, { timeout: 10000 });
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
// Desa: tembok menahan, gerbang tembus, kartu tempat, keluar lagi.
const town = await open({ viewport: { width: 960, height: 600 } });
await town.waitForFunction(() => __gate.village, null, { timeout: 30000 });
const go = (x, z) => town.evaluate(([x, z]) => { Object.assign(__gate.player, { x, z }); Object.assign(__gate.follow, { x, z }); }, [x, z]);
const spot = () => town.evaluate(() => ({ ...__gate.player, inside: __gate.inside, card: __gate.card }));
const hold = async (key, test) => { await town.keyboard.down(key); await town.waitForFunction(test, null, { timeout: 25000 }); await town.keyboard.up(key); };
// Gerbang tertutup di awal: menahan pemain sampai dibuka.
await go(0.2, -4.6); await town.keyboard.down('w'); await town.waitForTimeout(2000); await town.keyboard.up('w');
p = await spot(); assert.ok(p.z > -6.7 && !p.inside && p.card === 'Castle Gate', 'closed gate blocks ' + JSON.stringify(p));
if (out) await town.screenshot({ path: `${out}/gate-closed.png` });
const zoom = await town.evaluate(() => __gate.zoom);
await town.click('#door'); await town.waitForFunction(() => __gate.lift === 1, null, { timeout: 20000 });
await hold('w', () => __gate.inside && __gate.player.z < -9);
assert.equal(await town.evaluate(() => __gate.zoom), zoom, 'camera distance stays the same inside');
if (out) await town.screenshot({ path: `${out}/village-door.png` });
for (const [name, x, z, href] of [['Quest Board', 5.2, 3.6, '/quests'], ['Tavern', -8.7, -0.9, '/tavern'], ['The Library', 0, -4.4, '/lore'], ['Raven Tower', 9.6, -1.6, '/raven']]) {
  await go(x, z - 16); await town.waitForFunction((n) => __gate.card === n, name, { timeout: 10000 });
  assert.ok((await town.getAttribute('#enter', 'href')).endsWith(href), name + ' link');
}
// Bicara dengan penduduk lewat tombol E, lalu pergi menutup percakapan. Penduduk tidak bisa ditembus.
await go(-2.7, -12.4); await town.waitForFunction(() => __gate.card === 'Maren', null, { timeout: 10000 });
await town.keyboard.press('e'); const first = await town.evaluate(() => __gate.talk); assert.ok(first, 'E starts a talk');
await town.keyboard.press('e'); const second = await town.evaluate(() => __gate.talk); assert.ok(second && second !== first, 'E shows the next line');
if (out) await town.screenshot({ path: `${out}/talk.png` });
await town.keyboard.down('w'); await town.waitForTimeout(1200); await town.keyboard.up('w');
p = await spot(); assert.ok(p.z > -13.4, 'villager blocks the hero ' + JSON.stringify(p));
await go(3, -9); await town.waitForFunction(() => __gate.talk === null, null, { timeout: 10000 });
// Titik pandang: kamera mundur, lalu kembali ke jarak semula.
await go(9.2, -15.8); await town.waitForFunction((z) => __gate.shown > z * 1.2, zoom, { timeout: 20000 });
if (out) await town.screenshot({ path: `${out}/vista.png` });
await go(3, -9); await town.waitForFunction((z) => __gate.shown < z * 1.03, zoom, { timeout: 25000 });
await go(0, -20.4); await town.keyboard.down('w'); await town.waitForTimeout(2500); await town.keyboard.up('w');
p = await spot(); assert.ok(p.z > -21.8, 'library blocks the hero ' + JSON.stringify(p));
await go(4, -9); await town.keyboard.down('s'); await town.waitForTimeout(2500); await town.keyboard.up('s');
p = await spot(); assert.ok(p.z < -7.5 && p.inside, 'castle wall blocks from inside ' + JSON.stringify(p));
// Ditutup dari dalam: tidak bisa keluar sampai dibuka lagi dengan Enter.
await go(0.2, -8.8); await town.waitForFunction(() => __gate.card === 'Castle Gate' && !__gate.moving, null, { timeout: 10000 });
await town.click('#door'); await town.waitForFunction(() => __gate.lift === 0, null, { timeout: 20000 });
await town.keyboard.down('s'); await town.waitForTimeout(2000); await town.keyboard.up('s');
p = await spot(); assert.ok(p.z <= -7.7 && p.inside, 'closed gate blocks from inside ' + JSON.stringify(p));
if (out) await town.screenshot({ path: `${out}/gate-closed-inside.png` });
await town.evaluate(() => document.activeElement.blur()); await town.keyboard.press('Enter'); await town.waitForFunction(() => __gate.lift === 1, null, { timeout: 20000 });
await hold('s', () => !__gate.inside && __gate.player.z > -5);
assert.equal(await town.evaluate(() => __gate.error()), 0, 'village has no GL error');
await town.close();
const phone = await open({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'phone fits');
await phone.waitForTimeout(800); if (out) await phone.screenshot({ path: `${out}/phone.png` });
await phone.waitForFunction(() => __gate.village, null, { timeout: 30000 });
await phone.evaluate(() => { Object.assign(__gate.player, { x: 5.2, z: -12.4 }); Object.assign(__gate.follow, { x: 5.2, z: -12.4 }); });
await phone.waitForFunction(() => __gate.card === 'Quest Board', null, { timeout: 15000 }); await phone.waitForTimeout(2500);
assert.ok(await phone.evaluate(() => { const r = document.getElementById('card').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), 'phone card fits');
if (out) await phone.screenshot({ path: `${out}/phone-village.png` });
// Analog bebas: geser miring = jalan miring, lepas = berhenti.
await phone.evaluate(() => { Object.assign(__gate.player, { x: 4, z: -8.6 }); });
const touch = await phone.context().newCDPSession(phone), finger = (type, x, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
await finger('touchStart', 100, 620); await finger('touchMove', 150, 595); await phone.waitForTimeout(1500);
const moved = await phone.evaluate(() => ({ ...__gate.player })); await finger('touchEnd'); await phone.waitForTimeout(300);
const ratio = (moved.x - 4) / (-8.6 - moved.z); assert.ok(ratio > 1.5 && ratio < 2.5, 'analog moves in any direction ' + JSON.stringify(moved));
assert.equal(await phone.evaluate(() => __gate.moving), false, 'analog stops on release');
await phone.close();
const still = await open({ viewport: { width: 960, height: 600 }, reducedMotion: 'reduce' });
await still.waitForTimeout(500); assert.equal(await still.evaluate(() => __gate.error()), 0, 'no GL error');
const shot = async () => (await still.screenshot()).toString('base64');
assert.ok(await shot() === (await still.waitForTimeout(700), await shot()), 'reduced motion is still');
await still.waitForFunction(() => __gate.village, null, { timeout: 30000 });
await still.evaluate(() => { Object.assign(__gate.player, { x: 0.2, z: -11 }); }); await still.waitForFunction(() => __gate.inside, null, { timeout: 10000 }); await still.waitForTimeout(500);
assert.ok(await shot() === (await still.waitForTimeout(700), await shot()), 'reduced motion village is still');
assert.deepEqual(errors, []);
await browser.close(); console.log('Gate: walk, collision, click, rain, characters, village, phone and reduced motion passed.');
