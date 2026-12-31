// Alat ukur, tidak ikut dikemas: apa yang membekukan layar selama dunia dibuka. Suntikkan sebelum halaman dimuat (Playwright: context.addInitScript({ path })),
// buka dunia, tunggu __open.ready, lalu baca window.__trace. Yang dicatat (ms sejak halaman dibuka):
//   frames = jeda antargambar > 150 ms; script = jeda pewaktu > 150 ms (halaman sendiri yang macet, bukan hanya layarnya);
//   calls = panggilan WebGL yang menahan halaman > 30 ms; programs = kapan tiap program selesai; steps = __open.log.
(() => {
  const T = (window.__trace = { frames: [], script: [], calls: [], programs: [], get steps() { return window.__open?.log; } }), now = () => Math.round(performance.now());
  let a = now(), b = a; const draw = () => { const n = now(); if (n - a > 150) T.frames.push([a, n - a]); a = n; requestAnimationFrame(draw); }; requestAnimationFrame(draw);
  setInterval(() => { const n = now(); if (n - b > 150) T.script.push([b, n - b]); b = n; }, 10);
  const P = WebGL2RenderingContext.prototype, order = new Map(), DONE = 0x91b1; let count = 0;
  for (const k of Object.getOwnPropertyNames(P)) {
    const d = Object.getOwnPropertyDescriptor(P, k); if (typeof d.value !== 'function') continue; const f = d.value;
    P[k] = function (...args) {
      const t = performance.now(), r = f.apply(this, args), ms = performance.now() - t; if (ms > 30) T.calls.push([Math.round(t), k, Math.round(ms)]);
      if (k === 'linkProgram') order.set(args[0], { n: count++, at: Math.round(t), size: this.getAttachedShaders(args[0]).reduce((s, x) => s + this.getShaderSource(x).length, 0) });
      if (k === 'getProgramParameter' && args[1] === DONE && r && order.has(args[0])) { const o = order.get(args[0]); order.delete(args[0]); T.programs.push([o.n, o.size, o.at, Math.round(t)]); } // urutan, panjang kode, dikirim, selesai
      return r;
    };
  }
})();
