// Aula Kaca di belakang karakter Home. hall.scene (ascii-bake-lab prototypes/hall) menyimpan huruf, warna, dan depth tiap
// sel dengan cahaya yang sudah dihitung, jadi di sini cukup menempel huruf sekali ke canvas 2D: tanpa WebGL, ringan di HP.
// Yang bergerak hanya api dan debu di jalur cahaya (canvas kedua), dan itu mati saat prefers-reduced-motion.
interface SceneGrid { cols: number; rows: number; x0: number; y0: number; w: number }
interface SceneHeader { ratio: number; chars: string; grids: SceneGrid[]; box: number[]; fires: [number, number][]; hero: [number, number] }
interface Cells extends SceneGrid { glyph: Uint8Array; r: Uint8Array; g: Uint8Array; b: Uint8Array; depth: Uint8Array; fill: Uint8Array }
export interface HallScene { head: SceneHeader; grids: Cells[] }

const FONT = '700 100px "JetBrains Mono", monospace';
let cached: Promise<HallScene> | undefined;

export function loadHall(): Promise<HallScene> {
  return (cached ??= (async () => {
    const res = await fetch(`${import.meta.env.BASE_URL}baked/hall.scene`);
    if (!res.ok || !res.body) throw new Error('hall.scene unavailable');
    const buf = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const len = new DataView(buf.buffer).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len))) as SceneHeader;
    let o = 4 + len;
    // Tiap plane disimpan sebagai selisih horizontal.
    const plane = ({ cols, rows }: SceneGrid) => {
      const p = buf.subarray(o, (o += cols * rows));
      for (let y = 0; y < rows; y++) for (let x = 1; x < cols; x++) p[y * cols + x] += p[y * cols + x - 1];
      return p;
    };
    return { head, grids: head.grids.map((g) => ({ ...g, glyph: plane(g), r: plane(g), g: plane(g), b: plane(g), depth: plane(g), fill: plane(g) })) };
  })().catch((e) => {
    cached = undefined;
    throw e;
  }));
}

export interface HallView {
  /** px per unit peta. */
  scale: number;
  /** posisi titik (0, 0) peta di canvas, px. */
  x: number;
  y: number;
}

/** Gambar aula ke canvas seukuran width × height px CSS. Sel terjauh dulu, sel yang lebih dekat menimpanya. */
export function drawHall(canvas: HTMLCanvasElement, { head, grids }: HallScene, view: HallView, width: number, height: number) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = (canvas.width = Math.round(width * dpr));
  const H = (canvas.height = Math.round(height * dpr));
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const px = img.data;
  const k = view.scale * dpr;
  const order: number[][] = Array.from({ length: 256 }, () => []);
  // Indeks grid + sel digabung jadi satu angka. Grid pertama (huruf terkecil) ditaruh paling akhir supaya menang saat depth sama.
  const layers = grids.map((g) => {
    const cw = g.w * k;
    const ch = cw * head.ratio;
    return { g, cw, ch, w: Math.ceil(cw), h: Math.ceil(ch), left: view.x * dpr + g.x0 * cw, top: view.y * dpr - g.y0 * ch, ink: inkOf(head.chars, Math.ceil(cw), Math.ceil(ch)) };
  });
  for (let n = layers.length - 1; n >= 0; n--) {
    const { g, cw, ch, left, top } = layers[n];
    const c0 = Math.max(0, Math.floor(-left / cw) - 1), c1 = Math.min(g.cols, Math.ceil((W - left) / cw) + 1);
    const r0 = Math.max(0, Math.floor((top - H) / ch) - 1), r1 = Math.min(g.rows, Math.ceil(top / ch) + 1);
    for (let y = r0; y < r1; y++) for (let x = c0; x < c1; x++) {
      const i = y * g.cols + x;
      if (g.glyph[i]) order[g.depth[i]].push(i * 4 + n);
    }
  }
  for (let d = 255; d >= 0; d--) for (const id of order[d]) {
    const { g, cw, ch, w, h, left, top, ink } = layers[id & 3];
    const i = id >> 2;
    const x0 = Math.round(left + (i % g.cols) * cw), y0 = Math.round(top - (Math.floor(i / g.cols) + 1) * ch);
    const glyph = (g.glyph[i] - 1) * w * h, fill = g.fill[i] / 15;
    const r = (g.r[i] * 255) / 31, gr = (g.g[i] * 255) / 31, b = (g.b[i] * 255) / 31;
    for (let y = Math.max(0, -y0); y < h && y0 + y < H; y++) for (let x = Math.max(0, -x0); x < w && x0 + x < W; x++) {
      const a = fill + ((1 - fill) * ink[glyph + y * w + x]) / 255, o = ((y0 + y) * W + x0 + x) * 4;
      px[o] = r * a;
      px[o + 1] = gr * a;
      px[o + 2] = b * a;
      px[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Tinta semua huruf pada satu ukuran sel: w × h byte per huruf. */
function inkOf(chars: string, w: number, h: number): Uint8Array {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h * chars.length;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = FONT.replace('100px', `${h * 0.9}px`);
  [...chars].forEach((g, i) => {
    x.save();
    x.beginPath();
    x.rect(0, i * h, w, h);
    x.clip();
    x.fillText(g, w / 2, (i + 0.5) * h + h * 0.04);
    x.restore();
  });
  const d = x.getImageData(0, 0, c.width, c.height).data;
  return Uint8Array.from({ length: w * h * chars.length }, (_, i) => d[i * 4 + 3]);
}

interface Mote { fire: number; x: number; y: number; vx: number; vy: number; age: number; life: number; size: number }
const FLAME = '^*"\'A^&*';
const HOT = ['255,226,140', '255,170,60', '236,96,30', '130,36,14'];

/** Api di dua anglo dan debu di bawah jendela. Mengembalikan fungsi berhenti. */
export function animateHall(canvas: HTMLCanvasElement, { head }: HallScene, getView: () => HallView & { width: number; height: number }): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const ctx = canvas.getContext('2d')!;
  let motes: Mote[] = [];
  let raf = 0, last = 0, visible = true;
  const spawn = (fire: number): Mote => {
    const r = Math.random;
    if (fire < 0) return { fire, x: (r() - 0.5) * 9, y: 1 + r() * 8, vx: (r() - 0.5) * 0.1, vy: -0.08 - r() * 0.1, age: 0, life: 5 + r() * 5, size: 0.12 };
    const [x, y] = head.fires[fire];
    return { fire, x: x + (r() - 0.5) * 0.5, y: y - 0.1 + r() * 0.1, vx: (r() - 0.5) * 0.15, vy: 0.7 + r() * 0.6, age: 0, life: 0.5 + r() * 0.5, size: 0.19 };
  };
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (!visible || document.hidden || now - last < 40) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const v = getView();
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(v.width * dpr) || canvas.height !== Math.round(v.height * dpr)) {
      canvas.width = Math.round(v.width * dpr);
      canvas.height = Math.round(v.height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, v.width, v.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    motes = motes.filter((m) => (m.age += dt) < m.life);
    head.fires.forEach((_, i) => { for (let n = 0; n < 2; n++) if (Math.random() < dt * 14) motes.push(spawn(i)); });
    if (motes.filter((m) => m.fire < 0).length < 26) motes.push(spawn(-1));
    for (const m of motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const t = m.age / m.life;
      ctx.font = FONT.replace('100px', `${Math.max(6, m.size * v.scale * (m.fire < 0 ? 1 : 1.4 - t * 0.7))}px`);
      ctx.fillStyle = m.fire < 0 ? `rgba(240,220,180,${(0.4 * Math.sin(t * Math.PI)).toFixed(3)})` : `rgba(${HOT[Math.min(3, Math.floor(t * 4))]},${(1 - t * t).toFixed(3)})`;
      ctx.fillText(m.fire < 0 ? '.' : FLAME[Math.floor(t * FLAME.length)], v.x + m.x * v.scale, v.y - m.y * v.scale);
    }
  };
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(canvas);
  raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
  };
}
