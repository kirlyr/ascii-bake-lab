// Alat uji: ganti tokoh dari contoh, atau tempel tautan Share Loadout dari Tavern. Di situs nanti tidak perlu, karena pilihan Tavern sudah
// terbaca dari browser yang sama.
import { SETS } from '../gate/sets.mjs';
import { SPIRITS } from './ride.mjs';
import { fromLink } from './wardrobe.mjs';

const bare = { hair: null, beard: null, helmet: null, torso: null, shoulder: null, legs: null, feet: null, back: null, weapon: null, offhand: null };
/** mount = roh tunggangan (ride.mjs); jenisnya bisa diganti di sini untuk diuji. onPick(loadout | undefined) memuat tokoh; undefined = pilihan yang tersimpan di browser ini. */
export function mountPicker(onPick, mount) {
  const box = document.createElement('div'), css = document.createElement('style'); box.id = 'hero-picker';
  css.textContent = '#hero-picker{position:fixed;right:24px;top:182px;z-index:2;display:flex;flex-direction:column;gap:8px;width:190px}#hero-picker select,#hero-picker input{font:inherit;color:var(--text);background:#141312cc;border:1px solid var(--line);border-radius:0;height:44px;padding:0 12px;width:100%}#hero-picker option{background:#141312}#hero-picker :focus-visible{outline:2px solid var(--gold);outline-offset:2px}#hero-picker p{margin:0;color:var(--muted);text-shadow:0 1px 6px #000}@media (max-width:720px){#hero-picker{right:16px;top:118px;width:160px}}';
  box.innerHTML = `<select aria-label="Hero"><option value="">Tavern hero</option>${['angel', 'reaper', 'knight', 'mixed'].map((k) => `<option value="${k}">${SETS[k].label}</option>`).join('')}</select><select aria-label="Spirit">${Object.entries(SPIRITS).map(([k, label]) => `<option value="${k}"${k === mount.kind ? ' selected' : ''}>Spirit: ${label.toLowerCase()}</option>`).join('')}</select><input type="text" aria-label="Share Loadout link" placeholder="Paste Tavern link" autocomplete="off"><p role="status"></p>`;
  document.head.append(css); document.body.append(box);
  const [select, kind] = box.querySelectorAll('select'), input = box.querySelector('input'), status = box.querySelector('p'); let queue = Promise.resolve();
  for (const type of ['keydown', 'keyup']) box.addEventListener(type, (e) => e.stopPropagation()); // huruf di kolom ini bukan tombol jalan
  const pick = (loadout) => { queue = queue.then(async () => { status.textContent = 'Dressing…'; try { await onPick(loadout); status.textContent = ''; } catch (e) { console.error(e); status.textContent = 'That hero could not be loaded.'; } }); };
  kind.onchange = () => { mount.stop(); mount.kind = kind.value; kind.blur(); };
  select.onchange = () => { const s = SETS[select.value]; pick(s && { ...s, equip: { ...bare, ...s.equip } }); select.blur(); };
  input.oninput = () => { if (!input.value.trim()) { status.textContent = ''; return; } const l = fromLink(input.value.trim()); if (!l) { status.textContent = 'Not a Tavern link.'; return; } input.value = ''; input.blur(); pick(l); };
}
