// node prototypes/nave/check.mjs → uji gerak, tangga, tabrakan, titik pandang, zoom, dan sentuhan. Butuh playwright + dev server.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.argv[2] ?? 'http://127.0.0.1:5201/prototypes/nave/', browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
let bad = 0; const ok = (name, pass, info = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, info); };
const open = async (o) => { const page = await (await browser.newContext(o)).newPage(); page.on('pageerror', (e) => ok('no page error', false, String(e))); page.on('console', (m) => m.type() === 'error' && ok('no console error', false, m.text().slice(0, 300))); await page.goto(url); await page.waitForSelector('#loading.done', { state: 'attached', timeout: 80000 }); return page; };
const walk = (page, key, n, from) => page.evaluate(([key, n, from]) => { const N = window.__nave; if (from) N.set(from); N.keys.clear(); if (key) N.keys.add(key); const s = N.step(n); N.keys.clear(); return s; }, [key, n, from]);
await Promise.all([
  (async () => {
    const page = await open({ viewport: { width: 1000, height: 600 } });
    let s = await walk(page, 'w', 50); ok('walks to the window', s.z < 3 && s.moving, `z ${s.z.toFixed(1)}`);
    s = await walk(page, '', 120, { x: 0, z: 0 }); ok('vista pulls back', s.shown > 54 && s.lod === 2, `h ${s.shown.toFixed(1)}`);
    await page.click('#in'); s = await walk(page, '', 60); ok('manual zoom wins at the vista', s.shown < 45, `h ${s.shown.toFixed(1)}`);
    s = await walk(page, 'd', 60); s = await walk(page, 'a', 60); s = await walk(page, '', 160); ok('vista returns after leaving', s.shown > 54, `h ${s.shown.toFixed(1)}`);
    s = await walk(page, 'w', 160, { x: 0, z: -8 }); ok('climbs four steps, stops at the wall', Math.abs(s.y - 1.2) < 0.02 && s.z >= -14.71, `y ${s.y.toFixed(2)} z ${s.z.toFixed(2)}`);
    s = await walk(page, 'w', 120, { x: -17.5, z: -4 }); ok('brazier blocks', s.z > -6.3, `z ${s.z.toFixed(2)}`);
    s = await walk(page, 'd', 120, { x: 15, z: -3 }); ok('fallen wall blocks', s.x < 19.8, `x ${s.x.toFixed(2)}`);
    s = await walk(page, 'a', 400, { x: 0, z: 8 }); ok('stays inside the hall', s.x >= -26, `x ${s.x.toFixed(2)}`);
    let worst = 0, stuck = 0; for (let i = 0; i < 24; i++) { const a = await walk(page, 'wasd'[i % 4], 40, { x: ((i * 37) % 50) - 25, z: ((i * 23) % 28) - 13 }); if (!Number.isFinite(a.x + a.z + a.shown)) worst++; if (Math.abs(a.x) > 26 || a.z > 16) stuck++; } ok('random walks stay valid', !worst && !stuck);
    const seen = await page.evaluate(() => { const out = []; for (const h of [13, 21, 22, 19.5, 18, 37, 39, 35, 33]) { window.__nave.zoom(h); window.__nave.step(30); out.push(window.__nave.state.lod); } return out.join(''); }); ok('letter size switches with hysteresis', seen === '001101221', seen);
    await page.evaluate(() => { window.__nave.zoom(13); window.__nave.set({ x: 0, z: 10 }); }); await page.mouse.click(700, 330); await page.waitForTimeout(1500); s = await walk(page, '', 1); ok('click walks', s.x > 0.05, `x ${s.x.toFixed(2)}`); ok('no GL error', s.error === 0);
    await page.setViewportSize({ width: 1800, height: 500 }); await page.waitForTimeout(800); s = await walk(page, '', 120, { x: 0, z: 0 }); ok('resize to wide', s.shown > 50 && s.error === 0);
  })(),
  (async () => {
    const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), cdp = await page.context().newCDPSession(page), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await touch('touchStart', [[200, 600]]); await touch('touchMove', [[250, 560]]); await page.waitForTimeout(1500); let s = await walk(page, '', 0); ok('analog walks', !(await page.$eval('#stick', (e) => e.hidden)) && (s.x > 0.05), `x ${s.x.toFixed(2)}`);
    await touch('touchEnd', []); ok('analog hides', await page.$eval('#stick', (e) => e.hidden));
    await touch('touchStart', [[100, 300], [300, 500]]); for (let i = 1; i < 9; i++) await touch('touchMove', [[100 + i * 9, 300 + i * 9], [300 - i * 9, 500 - i * 9]]); await touch('touchEnd', []); s = await walk(page, '', 80); ok('pinch zooms out', s.shown > 25, `h ${s.shown.toFixed(1)}`);
    s = await walk(page, '', 160, { x: 0, z: 0 }); ok('phone vista shows the whole circle', (s.shown * 390) / 844 > 47, `h ${s.shown.toFixed(1)}`);
  })(),
  (async () => { const page = await open({ viewport: { width: 700, height: 420 }, reducedMotion: 'reduce' }), s = await walk(page, '', 2, { x: 0, z: 0 }); ok('reduced motion jumps without easing', s.shown > 54 && s.swap === 1); })(),
]);
await browser.close(); process.exit(bad ? 1 : 0);
