# Dunia 3D dari huruf

Dunia 3D sungguhan yang digambar langsung sebagai huruf (WebGL 2, tanpa Three.js di browser). Kamera berputar bebas, tokoh bisa berjalan
dan berlari ke mana saja. Renderer, kamera, gerakan, dan tokoh ada di sini dan dipakai semua peta; satu peta hanya berisi bentuk dan data.

- Buka: `npm run dev` lalu `/prototypes/open/?map=nave`
- Susun mesh: `node prototypes/open/build.mjs <nama>` (beberapa detik)
- Gambar periksa: `node prototypes/open/shot.cjs <nama> /tmp/a '[{"at":[0,120],"yaw":0,"dist":12,"pitch":4}]'` (yaw kamera: 0 = melihat ke utara, 90 = timur)
- Periksa: `node prototypes/open/check.mjs <nama>`
- Bake tokoh: `node prototypes/open/roam-cli.mjs` → `roam.hero`

## Menambah peta: tiga file di `maps/`, file inti tidak diubah

Tiap peta punya koordinat sendiri: titik tengah (0, 0), x ke timur, z ke selatan, y ke atas. Tokoh 2,75 unit. Peta bersambung lewat
kabut di tepi bundar (`LINKS` di main.mjs): keluar ke arah barat = tiba di tepi timur peta sebelah. Sisakan tanah kosong di tepi itu.

### `<nama>.map.mjs`: data saat bermain, tanpa Three.js
```js
export default {
  title: 'Rainhold', edge: 150,          // jari-jari jelajah, paling besar 200
  land: (x, z) => 0,                     // tinggi tanah, fungsi murni (tanpa acak), dipakai bake dan runtime
  cover: (x, z) => [M.snow, 1],          // opsional: bahan + terang tanah (M dari ../materials.mjs)
  grid: 2.2,                             // opsional: jarak titik tanah
  start: { x: 0, z: 120, yaw: 180, pitch: 6 },  // pitch = kamera menunduk (derajat); yaw 0 = menghadap selatan, 90 = timur, 180 = utara
  places: [['gerbang', 0, 10]],          // opsional: tempat yang harus bisa dicapai, diperiksa check.mjs
  moon: [0.13, 0.66, -0.74],             // arah KE bulan
  moonlight: [0.8, 0.86, 1.02], ambient: [0.15, 0.165, 0.205],
  fog: 1,                                // 2 = dua kali lebih tebal
  weather: 'none',                       // none | rain | snow | ash | sand
  zenith: [0.026, 0.032, 0.048],         // warna langit atas; clouds: warna awan; stars: 0 = tanpa bintang
  drop: 3,                               // tokoh tidak mau turun lebih dari ini sekali langkah (tepi jurang)
  base: { 24: [1, 0.5, 0.2] },           // opsional: warna dasar bahan (menimpa atau baru)
  letters: { 24: 4 },                    // opsional: baris huruf bahan (0 dinding, 1 tanah, 2 kayu, 3 kain, 4 batu halus, 5 logam mengilap, 6 besi, 8 daun, 9 air, 10 rumput)
  surface: `if(m==24){float c=smoothstep(.06,.0,abs(vn(p.xz*.4)-.5));d=.4;glow+=vec3(1.6,.5,.1)*c;}`,
  skyline: `float r=.02;return r;`,      // opsional, isi fungsi float skyline(float a): tinggi siluet cakrawala, a = 0 utara, + ke timur
  haze: `return vec3(.09,.10,.12);`,     // opsional, isi fungsi vec3 haze(vec3 d): warna kabut menurut arah pandang d
};
```
`surface` = GLSL yang dijalankan per titik setelah pola bahan bawaan. Yang boleh dibaca: `p` (posisi), `n` (normal), `dist`, `px`
(besar satu titik di dunia), `uTime`, `h21(vec2)`, `vn(vec2)`, `fbm(vec2)`. Yang boleh diubah: `m` (bahan, menentukan warna dan huruf), `d` (terang pola, ±.3..1.4), `hue` (vec3 pengali warna),
`glow` (vec3 cahaya sendiri, tidak terkena bayangan), `n`. Bahan 24–27 bebas dipakai tiap peta.

### `<nama>.scene.mjs`: bentuk, hanya untuk bake
`export function build()` mengembalikan salah satu atau gabungan:
- `scene`: `THREE.Scene` biasa. Tiap mesh `userData = { mat, tone, solid, double }`. `solid: false` = bisa ditembus; `double` = dua sisi.
  Nomor bahan **memakai `../materials.mjs`**, berbeda dari `M` di `gate/` dan `nave/`.
- hasil `kit(land)` dari `../bake.mjs`: `box`, `stand`, `fire`, `rubble`, tanpa Three.js. Contoh: `nave.scene.mjs`.
- `fires: [[x, y, z, besar]]`, `solids: [{ c, h, r | rot }]` (h = setengah ukuran) untuk tabrakan tambahan, `quads` untuk air. Penghalang tak terlihat: tambahkan `ghost: true` supaya kamera boleh lewat.

### Tabrakan dan lantai bertumpuk
- `BoxGeometry` = kotak tabrakan tepat, boleh diputar ke segala arah. Bentuk lain memakai kotak pembungkusnya; untuk lengkungan, pohon,
  tenda, atau dinding berlubang pakai `solid: false` lalu isi `solids`.
- Lantai = sisi atas kotak mana pun yang tidak lebih dari 0,7 di atas kaki tokoh, atau tanah. Jadi jembatan, tangga, dan berjalan di bawah
  lengkungan jalan sendiri tanpa fungsi `ground`. Anak tangga paling tinggi 0,7.

### Batas dan aturan bentuk
- Koordinat paling jauh ±255. Paling banyak ±150.000 segitiga dan ±1,2 MB per peta (termasuk tanah ±40.000). Sisi panjang dibelah otomatis.
- Sisi belakang segitiga dibuang, jadi muka harus menghadap ke luar dan bangunan punya semua sisi.
- Bayangan bulan dihitung saat bermain, cahaya langit dan api saat menyusun. Sampai 4 api terdekat menyala sekaligus.
- Kabut menutup penuh sekitar 350 unit. Bangunan raksasa boleh berdiri di luar `edge`, asal masih di dalam ±255.
