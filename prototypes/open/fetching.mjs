// Unduhan awal: dihitung selama layar memuat masih tampil, supaya ada persentase yang jujur.
const seen = { got: 0, size: 0, steps: 0, done: 0, best: 0 };
let show = null;
const tell = () => { if (!show) return; const bytes = seen.size ? Math.min(1, seen.got / seen.size) : 0, work = seen.steps ? seen.done / seen.steps : 0; seen.best = Math.max(seen.best, bytes * 0.6 + work * 0.4); show(seen.best); };
/** Mulai menghitung. paint(k) dipanggil dengan 0..1; null = berhenti menghitung. */
export const watch = (paint) => { show = paint; };
/** Satu pekerjaan yang ikut dihitung (menyiapkan program gambar). */
export const step = (p) => { if (show) { seen.steps++; p.then(() => { seen.done++; tell(); }, () => {}); } return p; };
/** Isi satu berkas. */
export async function grab(url) {
  const res = await fetch(url); if (!res.ok) throw new Error(`${url} is missing.`); if (!show || !res.body) return new Uint8Array(await res.arrayBuffer());
  const size = +res.headers.get('content-length') || 0, reader = res.body.getReader(), parts = []; let n = 0; seen.size += size;
  for (;;) { const { value, done } = await reader.read(); if (done) break; parts.push(value); n += value.length; if (size) seen.got += value.length; tell(); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
