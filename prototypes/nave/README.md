# The Glass Nave
Jalan luar → lorong → aula suci dengan satu jendela mawar bergaris tengah ±40 unit (karakter 2,75). Buka `/prototypes/nave/` di dev server:
WASD/klik/analog, zoom scroll/tombol/cubit, kamera mundur sendiri di jalan luar, di lorong, dan di tengah aula.

- Tiga area, satu koordinat (milik aula): letak, batas ukuran huruf, dan titik pandang ada di `AREAS` (`main.mjs`). Pindah area = gambar lama memudar 1,1 detik.
  Area luar tampil dulu (0,9 MB), lorong, aula, dan jalan barat dimuat di belakang; karakter tertahan di pintu sampai selesai.
- Bake (dev server jalan): `node prototypes/nave/cli.mjs` (aula), `cli.mjs tunnel`, `cli.mjs road` lalu `cli.mjs front`. Hasil `*.world` tidak di-commit, `*.cells` di-commit:
  huruf, warna, dan depth tiap sel yang sudah diterangi. Tambahkan `cells` untuk hanya mengulang langkah huruf dan cahaya.
- `scene.mjs` = aula, `scene-front.mjs` = luar + lorong. `main.mjs` = runtime WebGL2 tanpa Three.js. `hero.mjs` = tokoh dari `../gate/layers`.
- `node prototypes/nave/check.mjs [url] [hall|touch|path|west|still]` = uji gerak, tangga, tabrakan, perjalanan penuh, zoom, dan sentuhan.

## Jalan ke Rainhold
- Bercabang ke kiri dari jalan luar (antara dua pilon, z 79,5). Area `west` (1,2 MB): `cli.mjs lane`, lalu `cli.mjs west`. Bangunan The Glass Nave di ujung kanannya
  diambil dari `front()`, jadi kedua area menampilkan bangunan yang sama di letak yang sama.
- Di mulut terowongan layar menggelap, lalu Castle Gate + desa (`../gate/world.mjs`, fungsi `createGate`) dilanjutkan di dalam shadow root (`rainhold.mjs`).
  Kedua runtime tetap terpisah karena sudut kameranya tertanam di bake (14° dan 34°); yang tidak tampil dijeda. Rainhold disiapkan saat pemain berjalan ke barat.
- Kembali: berjalan ke selatan melewati tepi jalan di depan gerbang.

Gambar contoh Rainhold yang menyatu dengan jalan (DITOLAK user 31 Des: kastil terlalu dekat dengan The Glass Nave): `cli.mjs holdnear`, `cli.mjs hold`, buka `/prototypes/nave/?peek=hold`, lalu
`__nave.peek({ wide: 1, h: 70, lod: 2, cam: [-12, 26], p: { x: 14, z: 11, yaw: 90 } })` atau `{ h: 24, lod: 0, cam: [-36, 10], p: { x: -35.6, z: 5.4, yaw: 180 } }`.
Gambar contoh peta 2, rawa berkabut di antara jalan saluran air dan Rainhold (belum bisa dijalani): `cli.mjs marshnear`, `cli.mjs marsh`, buka `/prototypes/nave/?peek=marsh`, lalu
`__nave.peek({ h: 47, lod: 1, cam: [0, 12.5] })` atau `{ h: 21, lod: 0, cam: [-13, 5.6] }`.

## Rute timur ke The Buried Reach (gambar contoh, belum bisa dijalani)
- Tiga adegan di `scene-east.mjs`: `chronicle` (peta 1), `drift` (peta 2), `reach` (tujuan). Untuk tiap nama: `cli.mjs <nama>near`, `cli.mjs <nama>`, buka `/prototypes/nave/?peek=<nama>`, lalu misalnya
  `__nave.peek({ wide: 1, h: 47, lod: 1, cam: [7, 13], p: { x: -10, z: 10.5, y: 0.2, yaw: -90 } })`. `p.y` = tinggi pasir di titik itu (`build().height(x, z)`). `*.cells` rute ini tidak di-commit.
- Denah dari atas: `/prototypes/nave/plan-east.html`, digambar dari scene yang sama.
- Cabang timur keluar dari jalan luar di z 105,5 (koordinat aula); peta 1 mulai di sekitar x 96.
