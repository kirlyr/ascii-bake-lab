# Memasang wilayah baru
Taruh dua file di folder ini, tanpa mengubah file inti (`main.mjs`, `shaders.mjs`, `bake.mjs`, `export.mjs`, `cli.mjs`, `cells.mjs`). Keduanya ditemukan otomatis.

## `<nama>.region.mjs`: runtime, tanpa Three.js
```js
import { lanes } from './index.mjs';
export default {
  // Gerbang pusat: east (side, x 96 z 105,5), north (side, x 72 z 25), south (front, jalan sudah menikung ke kanan, x 42 z 132).
  gates: { south: { to: 'slag', x: -58, z: 25 } }, // peta dan titik tiba (koordinat peta tujuan)
  glsl: `vec3 regionShade(vec3 p,vec3 n,float sky,float moon,vec3 vis,float wrap,bool self){…}`, // cahaya, plus fungsi pembantu apa pun
  bakeGlsl: (AREA) => `…`,             // opsional: pengganti glsl saat bake (misalnya dengan garis lahar)
  cell: (src, AREA) => src.replace(…), // opsional: ubah CELL_FRAG (langit, warna bahan) saat bake
  surface: (src, AREA) => src.replace(…), // opsional: ubah shader permukaan di bake.mjs (salju, pasir, retakan)
  weather: { vert: (LIT) => `${LIT}…`, frag: 'mote', set: (gl, u, { shown, id, time }) => jumlahInstance }, // frag: 'mote' (vC, vG) atau 'rain' (vA, vG); set mengisi uKind
  maps: {
    slag: {
      url: new URL('../slag.cells', import.meta.url), name: 'The Slag Road',
      id: 9,                       // uArea, ganjil (= di luar) dan ≥ 9. Boleh sama dengan wilayah lain: shader dikompilasi per wilayah
      edges: [22, 40], gain: [1.6, 2, 2.6, 2.6], // batas tinggi layar antar ukuran huruf, penguat cahaya tokoh
      far: { h: 47, v: 13, up: 0.3, roam: [-30, 30] }, // bidikan saat zoom terjauh; max: () => tinggi (opsional)
      vista: { x: 0, z: 10, r: 8 }, // opsional: kamera mundur sendiri
      ground: (x, z, y) => 0,       // tinggi tanah; y = tinggi tokoh sekarang (untuk tangga bertumpuk)
      walk: lanes([[-60, 21, -20, 29]]), // (p, from) → p, dipanggil tiap langkah ≤ 0,3 unit juga pada laju ×6. Batu (`colliders`, `boxes` dari scene) sudah ditangani sebelumnya
      exits: [
        { side: 'w', at: -60, to: 'south' },                          // kembali ke gerbang pusat: pakai nama gerbangnya
        { side: 'n', at: -40, lo: -2, hi: 6, to: 'ember', x: 0, z: 56 }, // w e n s; lo..hi = lebar jalan; wide: [x0, x1] = lebar tirai n/s; high = tinggi tirai; x/z kosong = tetap; y (tinggi tiba) dan yaw opsional
      ],
      mist: [0.5, 0.42, 0.36],      // warna kabut tepi
      fire: 'camp', power: [0, 1.7, 1.7], fires: 1, // 'camp' (kecil) | 'brazier' (bawaan) | 'none'; power tiap lampu; fires = lampu pertama yang berkedip
      env: [0.7, 0.5],              // opsional: langit dan bulan untuk tokoh
      dim: 1,                       // opsional: tanah berpola huruf jenis 9 (pasir, salju) lebih gelap di sekitar tokoh, mis. 0.45
      blades: undefined,            // opsional: rumput goresan (blades-cli.mjs)
      signs: [[0, 0, 8, '↑ The Cinderworks']],
    },
  },
};
```
Semua angka memakai koordinat peta itu sendiri. Peta dimuat saat pemain ±80 unit dari pintunya, dilepas saat sudah jauh, dan diganti saat kabut menutup penuh (jarak ke tepi 0).
`walk` harus mengizinkan tokoh sampai tepat di `at`. Titik tiba minimal 1 unit di dalam tepi. Usahakan tiap `.cells` ≤ 1,3 MB.

## `<nama>.scene.mjs`: hanya untuk bake
```js
export const AREAS = { slag: { map, ppu, near, far, sun, lights, build, area: 9, slab, parts, moon, soft }, slagnear: { … } };
```
Bentuknya sama dengan `AREAS` di `../scene-front.mjs`. Nama berakhiran `near` hanya menghasilkan `.world`. Tambahan: `moon` = arah cahaya, `soft` = tanah, batu, dan jalan satu grid huruf.
Lalu `node prototypes/nave/cli.mjs slagnear` dan `cli.mjs slag`. `*.cells` di-commit, `*.world` tidak.

## Mencoba
Di console: `__nave.set({ map: 'slag', x: 0, z: 25 })` setelah `await __nave.load('slag')`, `__nave.zoom(47)`, `__nave.step(20)`. Tombol "Walk ×6" untuk berjalan cepat.
Uji: `node prototypes/nave/check.mjs [url] regions` berjalan melewati semua pintu wilayah yang terpasang.
