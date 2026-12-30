// node prototypes/nave/check.mjs → uji gerak, tangga, tabrakan, titik pandang, zoom, dan sentuhan. Butuh playwright + dev server.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
// Argumen kedua = hanya grup itu: hall, touch, path, west, still.
const only = process.argv[3], url = process.argv[2] || 'http://127.0.0.1:5201/prototypes/nave/', browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
let bad = 0; const ok = (name, pass, info = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, info); };
const open = async (o) => { const page = await (await browser.newContext(o)).newPage(); page.on('pageerror', (e) => ok('no page error', false, String(e))); page.on('console', (m) => m.type() === 'error' && ok('no console error', false, m.text().slice(0, 300))); await page.goto(url); await page.waitForSelector('#loading.done', { state: 'attached', timeout: 80000 }); await page.waitForFunction(() => window.__nave.ready, null, { timeout: 60000 }); return page; };
const walk = (page, key, n, from) => page.evaluate(([key, n, from]) => { const N = window.__nave; if (from) N.set(from); N.keys.clear(); if (key) N.keys.add(key); const s = N.step(n); N.keys.clear(); return s; }, [key, n, from]);
await Promise.all(Object.entries({
  hall: async () => {
    const page = await open({ viewport: { width: 1000, height: 600 } });
    let s = await walk(page, 'w', 50, { x: 0, z: 10.5 }); ok('walks to the window', s.z < 3 && s.moving, `z ${s.z.toFixed(1)}`);
    s = await walk(page, '', 120, { x: 0, z: 0 }); ok('vista pulls back', s.shown > 54 && s.lod === 2, `h ${s.shown.toFixed(1)}`);
    await page.click('#in'); s = await walk(page, '', 60); ok('manual zoom wins at the vista', s.shown < 45, `h ${s.shown.toFixed(1)}`);
    s = await walk(page, 'd', 60); s = await walk(page, 'a', 60); s = await walk(page, '', 160); ok('vista returns after leaving', s.shown > 54, `h ${s.shown.toFixed(1)}`);
    s = await walk(page, 'w', 160, { x: 0, z: -8 }); ok('climbs four steps, stops at the wall', Math.abs(s.y - 1.2) < 0.02 && s.z >= -14.71, `y ${s.y.toFixed(2)} z ${s.z.toFixed(2)}`);
    s = await walk(page, 'w', 120, { x: -17.5, z: -4 }); ok('brazier blocks', s.z > -6.3, `z ${s.z.toFixed(2)}`);
    s = await walk(page, 'd', 120, { x: 15, z: -3 }); ok('fallen wall blocks', s.x < 19.8, `x ${s.x.toFixed(2)}`);
    s = await walk(page, 'a', 400, { x: 0, z: 8 }); ok('stays inside the hall', s.x >= -26, `x ${s.x.toFixed(2)}`);
    let worst = 0, stuck = 0; for (let i = 0; i < 24; i++) { const a = await walk(page, 'wasd'[i % 4], 40, { x: ((i * 37) % 50) - 25, z: ((i * 23) % 28) - 13 }); if (!Number.isFinite(a.x + a.z + a.shown)) worst++; if (Math.abs(a.x) > 26 || a.z > 30) stuck++; } ok('random walks stay valid', !worst && !stuck);
    const seen = await page.evaluate(() => { const out = []; for (const h of [13, 21, 22, 19.5, 18, 37, 39, 35, 33]) { window.__nave.zoom(h); window.__nave.step(30); out.push(window.__nave.state.lod); } return out.join(''); }); ok('letter size switches with hysteresis', seen === '001101221', seen);
    await page.evaluate(() => { window.__nave.zoom(13); window.__nave.set({ x: 0, z: 10 }); }); await page.waitForTimeout(300); await page.mouse.click(700, 330); await page.waitForTimeout(1500); s = await walk(page, '', 1); ok('click walks', s.x > 0.05, `x ${s.x.toFixed(2)}`); ok('no GL error', s.error === 0);
    await page.setViewportSize({ width: 1800, height: 500 }); await page.waitForTimeout(800); s = await walk(page, '', 120, { x: 0, z: 0 }); ok('resize to wide', s.shown > 50 && s.error === 0);
  },
  touch: async () => {
    const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), cdp = await page.context().newCDPSession(page), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await walk(page, '', 0, { x: 0, z: 10 }); await touch('touchStart', [[200, 600]]); await touch('touchMove', [[250, 560]]); await page.waitForTimeout(1500); let s = await walk(page, '', 0); ok('analog walks', !(await page.$eval('#stick', (e) => e.hidden)) && (s.x > 0.05), `x ${s.x.toFixed(2)}`);
    await touch('touchEnd', []); ok('analog hides', await page.$eval('#stick', (e) => e.hidden));
    await touch('touchStart', [[100, 300], [300, 500]]); for (let i = 1; i < 9; i++) await touch('touchMove', [[100 + i * 9, 300 + i * 9], [300 - i * 9, 500 - i * 9]]); await touch('touchEnd', []); s = await walk(page, '', 80); ok('pinch zooms out', s.shown > 25, `h ${s.shown.toFixed(1)}`);
    s = await walk(page, '', 160, { x: 0, z: 0 }); ok('phone vista shows the whole circle', (s.shown * 390) / 844 > 47, `h ${s.shown.toFixed(1)}`);
  },
  path: async () => { // perjalanan penuh dari jalan luar ke aula dan kembali
    const page = await open({ viewport: { width: 900, height: 560 } }); let s = await walk(page, '', 1), seen = '', far = 0, jump = 0;
    ok('starts outside', s.area === 1 && s.y === -2);
    // Satu putaran di dalam halaman: catat urutan area, tinggi layar terjauh, dan lompatan kamera saat pindah area.
    const go = async (key, n) => { const r = await page.evaluate(([key, n]) => { const N = window.__nave; let seen = '', far = 0, jump = 0, prev = null, s; N.keys.clear(); N.keys.add(key); for (let i = 0; i < n; i++) { s = N.step(1); if (seen.at(-1) !== String(s.area)) seen += s.area; if (s.area === 1) far = Math.max(far, s.shown); if (prev && prev.area !== s.area) jump = Math.max(jump, Math.abs(s.cam[1] - prev.cam[1]) / s.shown); prev = s; } N.keys.clear(); return { seen, far, jump, s }; }, [key, n]); ({ seen, s } = r); far = Math.max(far, r.far); jump = Math.max(jump, r.jump); };
    await go('w', 675); ok('walks road, passage, hall', seen === '120' && s.z < 10, `${seen} z ${s.z.toFixed(1)}`); ok('road vista pulls back', far > 95, `h ${far.toFixed(0)}`); ok('camera does not jump between areas', jump < 0.03, jump.toFixed(3));
    await go('s', 800); ok('walks back out', seen === '021' && s.z > 90, `${seen} z ${s.z.toFixed(1)}`); ok('no GL error on the way', s.error === 0);
    s = await walk(page, 'w', 120, { x: 8, z: 72 }); ok('facade blocks beside the door', s.z >= 58.39, `z ${s.z.toFixed(1)}`); ok('steps rise to the threshold', Math.abs(s.y) < 0.02, `y ${s.y.toFixed(2)}`);
    s = await walk(page, 's', 120, { x: 12, z: 14 }); ok('hall front wall blocks', s.z <= 22.21, `z ${s.z.toFixed(1)}`);
    s = await walk(page, 'd', 80, { x: 0, z: 31 }); ok('passage wall blocks', s.x < 5.1, `x ${s.x.toFixed(1)}`);
    s = await walk(page, 'd', 80, { x: 5, z: 73 }); ok('pylon blocks', s.x < 8.6, `x ${s.x.toFixed(1)}`);
    for (let i = 0; i < 16; i++) { s = await walk(page, i % 2 ? 'w' : 's', 3, { x: 0, z: i % 2 ? 56.3 : 56.1 }); } ok('turning back at the door is safe', s.error === 0 && Number.isFinite(s.shown));
  },
  west: async () => { // jalan ke barat → terowongan → Rainhold dan kembali
    const page = await open({ viewport: { width: 640, height: 400 } }); let s = await walk(page, 'a', 60, { x: -20, z: 100 }); ok('no way west beside the road', s.x >= -23.01 && s.area === 1, `x ${s.x.toFixed(1)}`);
    const r = await page.evaluate(() => { const N = window.__nave; let jump = 0, prev, far = 0, s; N.set({ x: -4, z: 79.5 }); N.keys.add('a'); for (let i = 0; i < 800; i++) { s = N.step(1); if (prev && prev.area !== s.area) jump = Math.max(jump, Math.hypot(s.cam[0] - prev.cam[0], s.cam[1] - prev.cam[1]) / s.shown); if (s.x < -60) far = Math.max(far, s.shown); prev = s; } N.keys.clear(); return { s, jump, far }; });
    ok('walks to the cliff', r.s.area === 3 && r.s.x < -138, `x ${r.s.x.toFixed(1)}`); ok('camera does not jump to the west road', r.jump < 0.03, r.jump.toFixed(3)); ok('aqueduct vista pulls back', r.far > 52, `h ${r.far.toFixed(0)}`);
    s = await walk(page, 'w', 60, { x: -60, z: 80 }); ok('verge blocks', s.z >= 73.89, `z ${s.z.toFixed(1)}`); s = await walk(page, 'd', 700, { x: -110, z: 80 }); ok('walks back to the main road', s.area === 1 && s.x > -20, `x ${s.x.toFixed(1)}`);
    const go = async (key, away) => { await page.keyboard.down(key); await page.waitForFunction((v) => window.__nave.away === v && !window.__nave.passing, away, { timeout: 25000 }); await page.keyboard.up(key); };
    await page.evaluate(() => window.__nave.set({ x: -132, z: 64 })); await go('w', true); let g = await page.evaluate(() => ({ ...window.__gate.player, set: window.__gate.set, e: window.__gate.error(), title: document.title })); ok('tunnel leads to Rainhold', g.set === 'site' && g.z > 5 && g.e === 0 && g.title === 'Rainhold', `z ${g.z.toFixed(1)}`);
    await page.waitForTimeout(600); await go('s', false); await page.waitForTimeout(1500); s = await walk(page, '', 0); ok('south road leads back', s.area === 3 && s.z > 60 && s.error === 0, `z ${s.z.toFixed(1)}`);
    await page.evaluate(() => window.__nave.set({ x: -132, z: 63 })); await go('w', true); ok('second trip works', await page.evaluate(() => window.__gate.error() === 0));
  },
  still: async () => { const page = await open({ viewport: { width: 700, height: 420 }, reducedMotion: 'reduce' }), s = await walk(page, '', 2, { x: 0, z: 0 }); ok('reduced motion jumps without easing', s.shown > 54 && s.swap === 1); },
}).map(([name, run]) => !only || only === name ? run() : null));
await browser.close(); process.exit(bad ? 1 : 0);
