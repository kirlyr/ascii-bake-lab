// node prototypes/open/journey.mjs [gambar]: menyeberang dari The Glass Nave ke empat arah dan kembali, lewat kabut.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), shot = process.argv[2], browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
await Promise.all([['n', 'span', 0, -1], ['e', 'reach', 1, 0], ['s', 'ember', 0, 1], ['w', 'rainhold', -1, 0]].map(async ([k, name, x, z]) => {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  await p.goto(`${process.env.URL ?? 'http://127.0.0.1:5201'}/prototypes/open/`); await p.waitForFunction(() => window.__open?.ready, null, { timeout: 60000 }); await p.evaluate(() => window.__open.halt());
  const leg = async (dx, dz, to) => { // lari lurus sampai peta berganti, lalu 2,5 detik lagi
    await p.evaluate(([dx, dz]) => { const o = window.__open, R = o.map.edge - 50; if (o.here === 'nave' && !o.near.length && Math.hypot(o.player.x, o.player.z) < 170) o.place({ x: dx * R + dz * 5, z: dz * R + dx * 14 }); o.view.yaw = Math.atan2(dx, -dz); o.view.idle = -99; o.keys.add('w'); o.keys.add('shift'); o.step(2); }, [dx, dz]);
    await p.waitForFunction((to) => window.__open.near.includes(to), to, { timeout: 60000 });
    return p.evaluate(([to, dx, dz]) => { const o = window.__open; let n = 0; while (o.here !== to && n++ < 500) o.step(1); const at = [o.player.x, o.player.z], m = o.mist; const r = o.step(50); return { n, here: o.here, mist: m, at, moved: (o.player.x - at[0]) * dx + (o.player.z - at[1]) * dz, end: o.mist, error: r.error }; }, [to, dx, dz]);
  };
  const go = await leg(x, z, name); if (shot) await p.screenshot({ path: `${shot}${k}.png` }); const fine = (r, to) => r.here === to && r.moved > 8 && r.mist > 0.9 && !r.error; if (!fine(go, name)) bad++;
  const back = await leg(-x, -z, 'nave'); if (!fine(back, 'nave')) bad++; if (errors.length) bad++;
  console.log(fine(go, name) && fine(back, 'nave') && !errors.length ? 'ok  ' : 'FAIL', name, JSON.stringify(go), JSON.stringify(back), errors[0] ?? ''); await p.close();
}));
await browser.close(); process.exit(bad ? 1 : 0);
