# Castle Gate: environment yang di-bake

Contoh satu area (gerbang, api unggun, pedang, rumput saat hujan) untuk menguji gaya visual world. Beda dari
`prototypes/courtyard`: Three.js hanya dipakai saat bake. Runtime = WebGL2 polos + `gate.world` + satu `.hero`.

- Jalankan: `npm run dev`, buka `/prototypes/gate/index.html`. WASD/klik untuk jalan, scroll untuk zoom. Tombol kiri atas mengganti karakter;
  "old style" = bake karakter lama (`courtyard-hero.bake`) sebagai pembanding.
- Bake ulang: `URL=<url dev server> node prototypes/gate/bake-cli.mjs [world|angel|reaper|knight]` (kosong = semua).
- Cek: `node prototypes/gate/check.mjs` (dua skrip ini butuh Playwright; belum jadi dependency repo).

| File | Fungsi |
| --- | --- |
| `scene.mjs` | Scene Three.js, id material, posisi cahaya, collider, titik tetesan air |
| `bake.mjs` | Render material, detail, normal, depth, dan bayangan (langit, bulan, api, dua obor) per piksel peta |
| `sets.mjs` | Susunan equipment, warna, rune, dan aura tiap karakter |
| `hero-bake.mjs` | Bake karakter: part, normal, AO, depth; 8 arah, idle 6 + jalan 8 frame |
| `keeper.hero` | Penduduk desa (Maren), hanya idle, 8 arah |
| `format.mjs` | Baca/tulis `.world` (gzip, 8 byte per piksel, 24 piksel per unit) dan `.hero` |
| `scene-village.mjs` | Scene desa di balik gerbang (dev only), memakai alat `kit()` dari `scene.mjs`; hasilnya `village.world` |
| `cells.mjs` | Pembagian huruf dunia (dihitung saat peta dimuat): satu sel = satu benda = satu huruf utuh, huruf tepi dari bentuk isi sel |
| `shaders.mjs` | Glyph per material, cahaya, rumput/daun, hujan, api, karakter, partikel rune/aura |
| `world.mjs` | Input, collision lingkaran, kamera, render loop |

Cara bermain: WASD/klik tanah (mouse), atau analog bebas yang muncul di titik sentuh (HP; ketukan singkat = jalan ke sana). Satu tombol interaksi (E, Enter, atau tombol di layar)
untuk gerbang, tautan, percakapan, dan bacaan (`lines` di `PLACES`/`VILLAGE_PLACES`). `VISTAS` = titik pandang tempat kamera mundur pelan; jaraknya dibatasi ukuran peta.

Batasan: susunan karakter dipilih saat bake (item belum bisa diganti di runtime seperti Tavern), belum ada pathfinding, gerbang belum menuju area lain, label lokasi belum membuka halaman, FPS di perangkat nyata
belum diukur. Prototype ini tidak masuk build produksi.

Gerbang bisa dimasuki. Gerbang dan desa memakai satu koordinat pemain (`VILLAGE_Z` di `world.mjs`), jadi tidak ada pindah halaman: di dekat pintu kedua area digambar lalu digabung `DOOR_FRAG` (tembok depan memudar, luar menggelap, bingkai pintu tetap redup), selain itu hanya satu area yang digambar. Desa dimuat setelah gerbang tampil. Gerbang tertutup di awal dan dibuka/ditutup lewat tombol (atau Enter) dari kedua sisi; jerujinya digambar saat runtime (`BARS_FRAG`), tidak ikut di-bake. Jarak kamera sama di luar dan di dalam. Tempat di desa (`VILLAGE_PLACES`) menautkan ke halaman situs. Bake ulang: `node prototypes/gate/bake-cli.mjs village`.

Huruf dunia juga utuh, tetapi ukurannya sengaja lebih besar dari karakter. Garis luar (`OUTLINE` di `cells.mjs`) hanya untuk benda yang bentuknya perlu dikenali (tembok, bingkai, kayu, logam, atap). Jalan, batu, abu, dan kain memudar: huruf makin tipis ke tepi memakai jarak dari tepi (kanal A di `cells.mjs`). Warna isian juga ikut jarak itu, jadi tidak ada siluet piksel di belakang huruf. Hujan = huruf, dan tetes yang sama memercik di titik jatuhnya.

Huruf karakter selalu utuh: tiap sel dihitung sekali (15 sampel), tanpa garis luar; tepinya memakai huruf bahan yang sama tetapi lebih tipis dan tembus, dan pedang
lurus digambar dalam arahnya sendiri: dua mata bilah, alur tengah, ujung, pelindung tangan, gagang (`bladeAxis`). Zoom sampai 0,8 unit;
mulai 4,5 unit kamera bergeser mengikuti kursor. Batu, api unggun, dan gerbang belum memakai cara ini.

## Karakter per item (uji 30 Des)
- `layer-cli.mjs` mem-bake tiap item Tavern jadi satu file `layers/<item>.layer`; `layers.mjs` menumpuknya di browser (piksel terdekat menang, AO dihitung
  ulang). Buka demo dengan `?layers` untuk memakainya; tanpa itu tetap `.hero` satu paket.
- Susunan bawaan situs: 99,94% piksel punya bahan yang sama dengan `site.hero`, siluet identik. Ukuran 2,3 MB (paket: 1,4 MB), menumpuk ±0,6 detik di mesin uji.
- Belum: item lain di katalog (`layer-cli.mjs all`), badan perempuan, aura per slot, penumpukan di Web Worker.
