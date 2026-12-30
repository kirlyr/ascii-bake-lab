# Castle Gate: environment yang di-bake

Contoh satu area (gerbang, api unggun, pedang, rumput saat hujan) untuk menguji gaya visual world. Beda dari
`prototypes/courtyard`: Three.js hanya dipakai saat bake. Runtime = WebGL2 polos + `gate.world` + bake karakter courtyard.

- Jalankan: `npm run dev`, buka `/prototypes/gate/index.html`. WASD/klik untuk jalan, scroll untuk zoom.
- Bake ulang: buka `/prototypes/gate/bake.html` lalu simpan sebagai `gate.world`, atau `node prototypes/gate/bake-cli.mjs <url dev server>`.
- Cek: `node prototypes/gate/check.mjs` (dua skrip ini butuh Playwright; belum jadi dependency repo).

| File | Fungsi |
| --- | --- |
| `scene.mjs` | Scene Three.js, id material, posisi cahaya, collider, titik tetesan air |
| `bake.mjs` | Render material, detail, normal, depth, dan bayangan (langit, bulan, api, dua obor) per piksel peta |
| `format.mjs` | Baca/tulis `.world` (gzip, 8 byte per piksel, 24 piksel per unit) |
| `shaders.mjs` | Glyph per material, cahaya, rumput/daun, hujan, api, karakter |
| `main.mjs` | Input, collision lingkaran, kamera, render loop |

Batasan: belum ada pathfinding, gerbang belum menuju area lain, label lokasi belum membuka halaman, FPS di perangkat nyata
belum diukur. Prototype ini tidak masuk build produksi.
