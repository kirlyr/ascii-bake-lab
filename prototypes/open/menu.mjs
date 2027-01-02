// Satu menu untuk semua tombol, supaya layar hanya memuat Map dan Menu. Tombolnya ada di index.html; yang dibuat modul lain dipindahkan ke sini.
/** busy() = layar lain (peta, denah, pembuka) sedang terbuka, jadi Esc bukan untuk menu. */
export function mountMenu(busy) {
  const $ = (id) => document.getElementById(id), root = $('menu'), button = $('open');
  $('bar').prepend($('chart')); $('testing').append(...$('views').children, $('hero-picker')); $('views').remove(); $('plain').dataset.key = 'V'; $('plan').dataset.key = 'B';
  const show = (on) => { if (on === !root.hidden) return; root.hidden = !on; button.setAttribute('aria-expanded', on); if (on) root.focus(); else if (root.contains(document.activeElement) || document.activeElement === button) document.activeElement.blur(); }; // blur: spasi sesudahnya untuk melompat, bukan menekan tombol
  button.onclick = () => show(root.hidden); $('stage').addEventListener('pointerdown', () => show(false)); for (const id of ['chart', 'plan', 'spirit']) $(id).addEventListener('click', () => show(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.repeat && !busy()) { show(root.hidden); e.stopPropagation(); } else if ((e.key === 'm' || e.key === 'b') && !/^(INPUT|SELECT)$/.test(e.target.tagName)) show(false); }, true);
}
