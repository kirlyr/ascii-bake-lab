// Rainhold = Castle Gate + desa (../gate), dipasang di shadow root supaya id dan CSS-nya tidak bertabrakan dengan halaman ini.
// Sudut kameranya berbeda (34° vs 14°, tertanam di bake), jadi pergantiannya disembunyikan di dalam terowongan gelap.
import page from '../gate/index.html?raw';
import { createGate } from '../gate/world.mjs';

// Gaya v2: abu batu, satu garis tipis, tanpa bingkai ganda dan tanpa pilihan tokoh.
const STYLE = `:host{--text:#e6dfd2;--muted:#a59d90;--border:#ffffff2e;position:fixed;inset:0;font:13px/1.5 "JetBrains Mono",monospace;color:var(--text)}
#sets{display:none}#tools{top:20px;right:24px;gap:0;background:#141312cc;border:1px solid var(--border)}#tools button{background:none;border:0}#tools button+button{border-left:1px solid var(--border)}
#help{left:24px;bottom:20px}#card,#talk{outline:0;background:#141312f2}#tags a{background:#141312d9}
@media (max-width:720px){#tools{right:16px;top:auto;bottom:24px}#help{left:16px;bottom:36px;right:190px}#enter,#door,#next{outline:0}}`;

export function mountRainhold(host, opts) {
  const root = host.attachShadow({ mode: 'open' }), css = page.match(/<style>([\s\S]*?)<\/style>/)[1].replace(':root{', ':host{'), body = page.slice(page.indexOf('<main'), page.indexOf('<script'));
  root.innerHTML = `<style>${css}${STYLE}</style>${body}`;
  return createGate(root, { set: 'site', paused: true, ...opts });
}
