// node prototypes/open/journey.mjs [area]: berlari menyusuri setiap jalan ke area tujuan dan kembali. Suasana harus berubah pelan, tanpa tersangkut.
import { createRequire } from 'node:module';
import { ROADS } from './world.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
await Promise.all(ROADS.filter((r) => !process.argv[2] || r.to === process.argv[2]).map(async ({ to, line }) => {
  const p = await browser.newPage({ viewport: { width: 320, height: 200 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  await p.goto(`${process.env.URL ?? 'http://127.0.0.1:5201'}/prototypes/open/`); await p.waitForFunction(() => window.__open?.ready, null, { timeout: 60000 }); await p.evaluate(async () => { await window.__open.whole; window.__open.halt(); });
  for (const way of [line, [...line].reverse()]) {
    const r = await p.evaluate(([way, i]) => {
      const o = window.__open, dt = 0.05; o.place({ x: way[0][0], z: way[0][1] }); o.view.idle = 0; o.step(1, dt); /* suasana titik awal dulu */ let t = 0, stuck = 0, jump = 0, begun = null, full = null, was = o.moods[i] ?? 0, error = 0, names = [];
      for (const [x, z] of way.slice(1)) for (let n = 0; Math.hypot(o.player.x - x, o.player.z - z) > 2.5; n++) {
        const a = { ...o.player }; o.go({ x, z }); o.player.breath = 1; const r = o.step(5, dt); t += 5 * dt; error ||= r.error; if (Math.hypot(o.player.x - a.x, o.player.z - a.z) < 0.4) stuck++; if (n > 200) return { lost: [o.player.x, o.player.z, x, z], t };
        const w = o.moods[i]; jump = Math.max(jump, Math.abs(w - was)); was = w; if (w > 0.06 && w < 0.94) { begun ??= t; full = t; } if (names.at(-1) !== o.here) names.push(o.here);
      } return { t, stuck, jump: jump * 4, change: full - begun, names, error };
    }, [way, ['rainhold', 'span', 'reach', 'ember'].indexOf(to)]);
    const fine = !r.lost && r.stuck < 4 && r.jump < 0.12 && r.change > 8 && !r.error && !errors.length; if (!fine) bad++;
    console.log(fine ? 'ok  ' : 'FAIL', to, way === line ? 'pergi ' : 'pulang', r.lost ? `tersangkut di ${r.lost.map(Math.round)}` : `${r.t.toFixed(0)} detik lari, suasana berubah selama ${r.change.toFixed(0)} detik (paling cepat ${(r.jump * 100).toFixed(0)}% per detik), ${r.names.join(' > ')}`, errors[0] ?? '');
  } await p.close();
}));
await browser.close(); process.exit(bad ? 1 : 0);
