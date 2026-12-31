// node prototypes/nave/check.mjs → uji gerak, tangga, tabrakan, titik pandang, zoom, dan sentuhan. Butuh playwright + dev server.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
// Argumen kedua = hanya grup itu: hall, touch, path, west, hold, side, regions, still.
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
  find: async () => { // zoom keluar mentok di HP: tokoh tetap di tengah layar dan cukup besar, di semua peta
    const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const bad = await page.evaluate(async () => { const N = window.__nave, bad = [], C = Math.cos(0.245), S = Math.sin(0.245); for (const [k, a] of Object.entries(N.AREAS)) { await N.load(k); for (const e of a.exits.filter((e) => e.side === 'w' || e.side === 'e').concat({ side: 'w', at: (a.vista?.x ?? 0) - 12 })) { N.set({ map: k, x: e.side === 'w' ? e.at + 12 : e.at - 12, z: e.lo ? (e.lo + e.hi) / 2 : a.vista?.z ?? 0 }); N.zoom(999); const s = N.step(60), x = (s.x - s.cam[0]) / ((s.shown * 390) / 844), y = (s.y * C - s.z * S - s.cam[1]) / s.shown; if (Math.abs(x) > 0.25 || y < -0.4 || y > 0.3 || (1.75 * 844) / s.shown < 17.5) bad.push(`${k} ${x.toFixed(2)} ${y.toFixed(2)} h${s.shown.toFixed(0)}`); } } return bad; });
    ok('hero stays findable at the farthest zoom', !bad.length, bad.join(', '));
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
  west: async () => { // jalan ke barat → kabut → rawa, bolak-balik
    const page = await open({ viewport: { width: 640, height: 400 } }); let s = await walk(page, 'a', 60, { x: -20, z: 100 }); ok('no way west beside the road', s.x >= -23.01 && s.area === 1, `x ${s.x.toFixed(1)}`);
    const go = (key, n, from) => page.evaluate(([key, n, from]) => { const N = window.__nave; let jump = 0, prev, far = 0, s, veil = 1, at = 0, seen = ''; if (from) N.set(from); N.keys.clear(); N.keys.add(key); for (let i = 0; i < n; i++) { const t = N.thick(); s = N.step(1); if (seen.at(-1) !== String(s.area)) seen += s.area; if (prev && prev.area !== s.area) { if (Math.abs(s.x - prev.x) > 50) { veil = Math.min(veil, t, N.thick()); at = i; jump = Math.max(jump, Math.abs(s.cam[0] - s.x - prev.cam[0] + prev.x) / s.shown); } else jump = Math.max(jump, Math.hypot(s.cam[0] - prev.cam[0], s.cam[1] - prev.cam[1]) / s.shown); } far = Math.max(far, s.shown); prev = s; } N.keys.clear(); return { s, jump, far, veil, at, seen }; }, [key, n, from]);
    let r = await go('a', 840, { x: -4, z: 79.5 }); ok('road ends in the mist', r.s.x <= -141.9 || r.s.x < -260, `x ${r.s.x.toFixed(1)}`); ok('camera does not jump to the west road', r.jump < 0.03, r.jump.toFixed(3)); ok('aqueduct vista pulls back', r.far > 52, `h ${r.far.toFixed(0)}`);
    await page.waitForFunction(() => window.__nave.loaded('marsh'), null, { timeout: 40000 });
    r = await go('a', 60, { x: -139, z: 84 }); ok('crosses into the marsh behind full mist', r.seen === '37' && r.veil === 1 && r.jump < 0.03 && r.s.error === 0, `${r.seen} veil ${r.veil} jump ${r.jump.toFixed(3)}`);
    r = await go('a', 600); ok('marsh vista pulls back', r.far > 44, `h ${r.far.toFixed(0)}`); ok('half a minute across the marsh', r.s.area === 7 && r.s.x < -370, `x ${r.s.x.toFixed(1)}`);
    s = await walk(page, 'w', 60, { x: -330, z: 79.5 }); ok('causeway edge blocks', s.z >= 77.49 && s.area === 7, `z ${s.z.toFixed(1)}`);
    r = await go('d', 60, { x: -275, z: 79.5 }); ok('walks back to the aqueduct', r.seen === '73' && r.veil === 1 && r.s.x > -142, `${r.seen} x ${r.s.x.toFixed(1)}`);
    r = await go('d', 760); ok('walks back to the main road', r.s.area === 1 && r.s.x > -23, `x ${r.s.x.toFixed(1)}`);
    r = await page.evaluate(() => { const N = window.__nave; N.set({ x: -141, z: 79.5 }); let s, n = 0; for (let i = 0; i < 40; i++) { N.keys.clear(); N.keys.add(i % 2 ? 'a' : 'd'); s = N.step(12); if (!Number.isFinite(s.x + s.shown)) n++; } N.keys.clear(); return { n, e: s.error }; }); ok('turning around in the mist is safe', !r.n && !r.e);
  },
  hold: async () => { // rawa → Rainhold dan kembali, waktu nyata
    const page = await open({ viewport: { width: 480, height: 300 } }); await page.evaluate(() => window.__nave.load('marsh')); await page.waitForFunction(() => window.__nave.loaded('marsh'), null, { timeout: 40000 });
    const go = async (key, away) => { await page.keyboard.down(key); await page.waitForFunction((v) => window.__nave.away === v && !window.__nave.passing, away, { timeout: 40000 }); await page.keyboard.up(key); };
    await page.evaluate(() => window.__nave.set({ x: -385, z: 79.5 })); await go('a', true); await page.waitForTimeout(2500); let g = await page.evaluate(() => ({ ...window.__gate.player, set: window.__gate.set, e: window.__gate.error(), title: document.title }));
    ok('marsh leads to Rainhold', g.set === 'site' && g.e === 0 && g.title === 'Rainhold', g.title); ok('arrives from the east, still walking west', g.x < 13.3 && g.x > 5 && g.yaw === 90, `x ${g.x.toFixed(1)} yaw ${g.yaw}`);
    await go('d', false); await page.waitForTimeout(800); let s = await walk(page, '', 0); ok('east road leads back', s.area === 7 && s.x > -387.5 && s.error === 0, `x ${s.x.toFixed(1)}`);
    await page.evaluate(() => window.__nave.set({ x: -386, z: 79.5 })); await go('a', true); ok('second trip works', await page.evaluate(() => window.__gate.error() === 0));
  },
  side: async () => { // cabang timur + pertigaan utara, dan laju x6
    const page = await open({ viewport: { width: 640, height: 400 } }); const go = (key, n, from) => page.evaluate(([key, n, from]) => { const N = window.__nave; let jump = 0, prev, s, far = 0, seen = ''; if (from) N.set(from); N.keys.clear(); N.keys.add(key); for (let i = 0; i < n; i++) { s = N.step(1); if (seen.at(-1) !== String(s.area)) seen += s.area; if (prev && prev.area !== s.area) jump = Math.max(jump, Math.hypot(s.cam[0] - prev.cam[0], s.cam[1] - prev.cam[1]) / s.shown); far = Math.max(far, s.shown); prev = s; } N.keys.clear(); return { s, jump, far, seen }; }, [key, n, from]);
    let r = await go('d', 440, { x: 0, z: 105.5 }); ok('east branch leaves the road', r.seen === '15' && r.s.x > 65 && r.jump < 0.03, `${r.seen} x ${r.s.x.toFixed(1)} jump ${r.jump.toFixed(3)}`);
    r = await go('w', 420, { x: 72, z: 105.5 }); ok('north road runs along the ruin', r.s.z < 40 && r.s.area >= 5, `z ${r.s.z.toFixed(1)}`); ok('no GL error', r.s.error === 0);
    r = await go('a', 200, { x: 72, z: 60 }); ok('verge blocks', r.s.x >= 67.7, `x ${r.s.x.toFixed(1)}`);
    r = await go('a', 420, { x: 72, z: 105.5 }); ok('walks back to the main road', r.s.area === 1, `x ${r.s.x.toFixed(1)}`);
    r = await go('d', 300, { x: 0, z: 116 }); ok('no way east beside the branches', r.s.x <= 23.05, `x ${r.s.x.toFixed(1)}`);
    r = await go('d', 180, { x: 0, z: 132 }); ok('south road bends east', r.s.x > 29, `x ${r.s.x.toFixed(1)}`);
    await page.click('#pace'); r = await go('a', 60, { x: 0, z: 79.5 }); ok('test speed is six times', r.s.x < -55 && r.s.x > -64, `x ${r.s.x.toFixed(1)}`);
    r = await go('d', 60, { x: 0, z: 73 }); ok('stones still block at test speed', r.s.x < 8.6, `x ${r.s.x.toFixed(1)}`); r = await go('w', 90, { x: 8, z: 72 }); ok('facade still blocks at test speed', r.s.z >= 58.39, `z ${r.s.z.toFixed(1)}`);
  },
  regions: async () => { // setiap pintu antar peta wilayah, bolak-balik
    const page = await open({ viewport: { width: 480, height: 300 } }), list = await page.evaluate(() => Object.values(window.__nave.AREAS).flatMap((a) => a.exits.filter((e) => e.to && e.to !== 'rainhold' && (a.region || window.__nave.AREAS[e.to]?.region)).map((e) => ({ from: a.key, ...e }))));
    for (const e of list) {
      const r = await page.evaluate(async (e) => { const N = window.__nave, A = N.AREAS[e.from]; await N.load(e.from); await N.load(e.to); const back = { w: [3, 0], e: [-3, 0], n: [0, 3], s: [0, -3] }[e.side], core = A.region ? null : 1, mid = e.lo === undefined ? undefined : (e.lo + e.hi) / 2, home = N.AREAS[e.to].exits.find((q) => q.to === e.from);
        const x = e.side === 'w' || e.side === 'e' ? e.at + back[0] : mid ?? home?.x ?? 0, z = e.side === 'w' || e.side === 'e' ? mid ?? home?.z ?? 0 : e.at + back[1];
        N.set({ map: e.from, x, z }); N.keys.add({ w: 'a', e: 'd', n: 'w', s: 's' }[e.side]); let s, veil = 1, n = 0; for (; n < 60; n++) { const t = N.thick(); s = N.step(1); if (s.map !== e.from) { veil = Math.min(t, N.thick()); break; } } N.keys.clear(); s = N.step(3); return { map: s.map, error: s.error, veil, bad: !Number.isFinite(s.x + s.y + s.z + s.shown) }; }, e);
      ok(`${e.from} → ${e.to}`, r.map === e.to && r.veil > 0.99 && !r.error && !r.bad, JSON.stringify(r));
    }
  },
  still: async () => { const page = await open({ viewport: { width: 700, height: 420 }, reducedMotion: 'reduce' }), s = await walk(page, '', 2, { x: 0, z: 0 }); ok('reduced motion jumps without easing', s.shown > 54 && s.swap === 1); },
}).map(([name, run]) => !only || only === name ? run() : null));
await browser.close(); process.exit(bad ? 1 : 0);
