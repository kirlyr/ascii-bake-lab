# The Glass Nave
Jalan luar → lorong → aula suci dengan satu jendela mawar bergaris tengah ±40 unit (karakter 2,75). Buka `/prototypes/nave/` di dev server:
WASD/klik/analog, zoom scroll/tombol/cubit, kamera mundur sendiri di jalan luar, di lorong, dan di tengah aula.

- Tiga area, satu koordinat (milik aula): letak, batas ukuran huruf, dan titik pandang ada di `AREAS` (`main.mjs`). Pindah area = gambar lama memudar 1,1 detik.
  Area luar tampil dulu (0,9 MB), lorong dan aula (1,5 MB) dimuat di belakang; karakter tertahan di pintu sampai selesai.
- Bake (dev server jalan): `node prototypes/nave/cli.mjs` (aula), `cli.mjs tunnel`, `cli.mjs road` lalu `cli.mjs front`. Hasil `*.world` tidak di-commit, `*.cells` di-commit:
  huruf, warna, dan depth tiap sel yang sudah diterangi. Tambahkan `cells` untuk hanya mengulang langkah huruf dan cahaya.
- `scene.mjs` = aula, `scene-front.mjs` = luar + lorong. `main.mjs` = runtime WebGL2 tanpa Three.js. `hero.mjs` = tokoh dari `../gate/layers`.
- `node prototypes/nave/check.mjs [url] [hall|touch|path|still]` = uji gerak, tangga, tabrakan, perjalanan penuh, zoom, dan sentuhan.

Gambar contoh jalan ke Rainhold (belum tersambung): `cli.mjs west`, buka `/prototypes/nave/?peek=west` lalu
`__nave.peek({ cam: [18, 18.5], h: 54, lod: 1, p: { x: 20, z: 11, yaw: 90 } })` atau `{ cam: [-36, 6.5], h: 25, lod: 0, p: { x: -36, z: 8, yaw: 180 } }`.
