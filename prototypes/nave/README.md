# The Glass Nave
Jalan luar → lorong → aula suci dengan satu jendela mawar bergaris tengah ±40 unit (karakter 2,75). Buka `/prototypes/nave/` di dev server:
WASD/klik/analog, zoom scroll/tombol/cubit, kamera mundur sendiri di jalan luar, di lorong, dan di tengah aula.

- Tiga area, satu koordinat (milik aula): letak, batas ukuran huruf, dan titik pandang ada di `AREAS` (`main.mjs`). Pindah area = gambar lama memudar 1,1 detik.
  Area luar tampil dulu (0,9 MB), lorong, aula, dan jalan barat dimuat di belakang; karakter tertahan di pintu sampai selesai.
- Bake (dev server jalan): `node prototypes/nave/cli.mjs` (aula), `cli.mjs tunnel`, `cli.mjs road` lalu `cli.mjs front`. Hasil `*.world` tidak di-commit, `*.cells` di-commit:
  huruf, warna, dan depth tiap sel yang sudah diterangi. Tambahkan `cells` untuk hanya mengulang langkah huruf dan cahaya.
- `scene.mjs` = aula, `scene-front.mjs` = luar + lorong. `main.mjs` = runtime WebGL2 tanpa Three.js. `hero.mjs` = tokoh dari `../gate/layers`.
- `node prototypes/nave/check.mjs [url] [hall|touch|path|west|hold|still]` = uji gerak, tangga, tabrakan, perjalanan penuh, zoom, dan sentuhan.

## Jalan ke Rainhold
- Bercabang ke kiri dari jalan luar (antara dua pilon, z 79,5). Area `west` (1,2 MB): `cli.mjs lane`, lalu `cli.mjs west`. Bangunan The Glass Nave di ujung kanannya
  diambil dari `front()`, jadi kedua area menampilkan bangunan yang sama di letak yang sama.
- Dua peta sebelum Rainhold: `west` (±36 detik berjalan) lalu `marsh`, "The Drowned Road" (±34 detik). Tidak ada layar hitam: di tepi peta kabut huruf (`MIST_FRAG`)
  menebal menurut letak tokoh, dan peta diganti saat kabut menutup penuh (`EDGE`, `thick`, `cross`). Pola kabut, arah jalan, dan kamera menyambung.
- Rawa: `cli.mjs marshnear`, `cli.mjs marsh`, lalu `blades-cli.mjs` (rumput goresan → `marsh.blades`). Genangan = lubang di tanah, pantulannya = scene yang dicerminkan.
  Rawa (1,1 MB) baru dimuat saat pemain melewati separuh jalan barat, Rainhold saat pemain di tengah rawa.
- Di tepi barat rawa, Castle Gate + desa (`../gate/world.mjs`, fungsi `createGate`) dilanjutkan di dalam shadow root (`rainhold.mjs`) dan muncul dari balik kabut.
  Kedua runtime tetap terpisah karena sudut kameranya tertanam di bake (14° dan 34°); yang tidak tampil dijeda. Kembali: berjalan ke timur di jalan batu.

## Jalan ke Stillbell Peak
Tiga peta di `regions/north.*`: The Frost Steps (`steps`), The Broken Span (`span`), Stillbell Peak (`peak`). `north.land.mjs` = bentuk medan dan jalur yang bisa diinjak, dipakai bake dan runtime.
Bake: `cli.mjs stepsnear`, `cli.mjs steps`, begitu juga `span` dan `peak`. Kalau `north.land.mjs` berubah, bake ulang petanya.
