// Peta tabrakan otomatis dari bentuk bangunan: satu bit per petak 0,5 unit, terisi kalau ada benda di antara lutut dan kepala tokoh.
// Jadi orang bisa lewat di bawah lengkungan, dan batu rendah tidak menghalangi. bakeSolid hanya saat pembuatan; blocked dan slide untuk runtime.
export const CELL = 0.5;
export function bakeSolid(scene, height, half) {
  const N = Math.round((half * 2) / CELL), bits = new Uint8Array(Math.ceil((N * N) / 8)), A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];
  const at = (m, p, i, o) => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); o[0] = m[0] * x + m[4] * y + m[8] * z + m[12]; o[1] = m[1] * x + m[5] * y + m[9] * z + m[13]; o[2] = m[2] * x + m[6] * y + m[10] * z + m[14]; };
  const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  scene.traverse((o) => {
    if (!o.isMesh || !o.userData.solid) return; const g = o.geometry, p = g.attributes.position, idx = g.index, n = idx ? idx.count : p.count, m = o.matrixWorld.elements;
    for (let t = 0; t < n; t += 3) {
      [A, B, C].forEach((v, k) => at(m, p, idx ? idx.getX(t + k) : t + k, v)); const steps = Math.max(1, Math.ceil(Math.max(len(A, B), len(B, C), len(C, A)) / 0.22));
      for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) {
        const u = i / steps, v = j / steps, w = 1 - u - v, x = A[0] * w + B[0] * u + C[0] * v, z = A[2] * w + B[2] * u + C[2] * v, y = A[1] * w + B[1] * u + C[1] * v - height(x, z); if (y < 0.55 || y > 1.9) continue;
        const cx = Math.floor((x + half) / CELL), cz = Math.floor((z + half) / CELL); if (cx < 0 || cz < 0 || cx >= N || cz >= N) continue; const q = cz * N + cx; bits[q >> 3] |= 1 << (q & 7);
      }
    }
  });
  return { bits, N, half };
}
/** Apakah tokoh (jari-jari r) menyentuh benda di titik ini. */
export function blocked({ bits, N, half }, x, z, r = 0.3) {
  const a = Math.floor((x - r + half) / CELL), b = Math.floor((x + r + half) / CELL), c = Math.floor((z - r + half) / CELL), d = Math.floor((z + r + half) / CELL);
  for (let i = Math.max(0, c); i <= Math.min(N - 1, d); i++) for (let j = Math.max(0, a); j <= Math.min(N - 1, b); j++) { const q = i * N + j; if (bits[q >> 3] & (1 << (q & 7))) return true; } return false;
}
/** Melangkah dari p ke (x, z), menyusuri dinding kalau terhalang. Langkah paling panjang 0,3 unit supaya tidak menembus. */
export function slide(map, p, x, z) {
  const k = Math.max(1, Math.ceil(Math.hypot(x - p.x, z - p.z) / 0.3)), dx = (x - p.x) / k, dz = (z - p.z) / k; let free = !blocked(map, p.x, p.z);
  for (let i = 0; i < k; i++) { if (!free || !blocked(map, p.x + dx, p.z)) p.x += dx; if (!free || !blocked(map, p.x, p.z + dz)) p.z += dz; free ||= !blocked(map, p.x, p.z); } return p;
}
