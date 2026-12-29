# Castle Courtyard — log pengembangan

Prototype world map untuk portfolio Atsal, dimulai 23 Desember 2026. Tujuannya membuktikan eksplorasi ASCII dark medieval dengan karakter baked yang sudah ada, sebelum integrasi ke `ascii-portfolio`.

Branch `codex/courtyard-world-prototype` dibuat dari `ascii-bake-lab/main` commit `5530348`.

## Cara menjalankan

Dari root `ascii-bake-lab`:

```powershell
npm install
npm run dev -- --host 127.0.0.1 --port 5201 --strictPort
```

- [Prototype utama](http://127.0.0.1:5201/prototypes/courtyard/index.html) — renderer karakter asli.
- [Unified glyph comparison](http://127.0.0.1:5201/prototypes/courtyard/unified.html) — eksperimen pembanding; user memilih karakter asli.
- [Movement bake tool](http://127.0.0.1:5201/prototypes/courtyard/movement.html) — generate ulang animasi demo bila perlu.

Kontrol: klik tanah atau WASD/arrow untuk bergerak, klik label lokasi untuk berjalan dan masuk, E untuk interaksi, scroll atau +/- untuk zoom, Rain untuk toggle cuaca, Reset untuk kembali ke titik awal.

## Keputusan hingga 23 Desember 2026

1. Pilih Castle Courtyard dari tiga mockup (Kingdom Map, Courtyard, Travel Map), kamera orthographic dari belakang dan sedikit di atas, dapat follow dan zoom.
2. Karakter memakai rig, equipment, material dan depth compositor asli Bake Lab. Bake baru 90 rows, pitch 34°, 8 arah, masing-masing 5 frame idle dan 5 frame walk. Loadout demo knight berjubah merah. Skala karakter diperkecil agar proporsional dengan rumah; kecepatan jalan 4,4 unit/detik, walk 8,5 fps. Kamera awal zoom 28, rentang 7–38.
3. Click-to-walk memakai raycast ke bidang tanah dan marker tujuan. Klik tanah, keyboard, dan tombol arah memakai batas jalan yang sama. Kamera dibatasi ke dalam terrain. Zoom-out maksimum menyesuaikan lebar viewport.
4. Eksperimen menyamakan glyph karakter dengan environment tersedia di `unified.html`. Detail equipment dan warna menurun pada zoom jauh; user memilih renderer karakter asli untuk versi utama.
5. Mulai dari Castle Approach dengan campfire di kiri, Sword in the Stone di kanan, Castle Gate di depan. Gerbang menuju courtyard dalam yang berisi:
   - Great Hall (Home)
   - Guild Hall (Work)
   - Tavern (Customize)
   - Library (About)
   - Raven Tower (Contact)
   - Castle Gate (Exit)
6. Portcullis terangkat dan karakter berjalan melewati gerbang dengan kecepatan normal. Layar meredup singkat di ambang saat scene berganti. Kedua sisi memakai koordinat relatif gerbang yang sama supaya kamera dan karakter tetap searah. Zoom dipertahankan saat masuk dan keluar. Klik label, E, dan berjalan langsung tetap memicu perpindahan. Reduced motion langsung mengganti scene dengan zoom yang sama.

## Peta kode

| File | Fungsi |
| --- | --- |
| `index.html` | UI prototype utama dan kontrol |
| `unified.html` | Halaman visual pembanding (mode glyph seragam) |
| `world.mjs` | Scene Three.js prosedural, terrain, rumah, kastil, prop campfire/sword, metadata lokasi dan gerbang |
| `main.mjs` | Input, kamera, renderer environment luminance → glyph atlas, avatar dari runtime `src/shared/`, animasi, cuaca, state dua zone dan transisi gate |
| `movement.mjs`, `movement.html` | Preset subset equipment dan generator bake 8 arah |
| `courtyard-hero.bake` | Aset gzip ASB3 demo 366.930 byte |
| `check.mjs` | Smoke check Chrome DevTools Protocol dan pembuatan bake |

Environment dirender Three.js pada dev server, lalu disampling ke grid ASCII Canvas. Karakter utama menggunakan `AsciiCanvas` dan compositor baked yang sama dengan Tavern. Scene cache memakai satu WebGLRenderer. Prototype ini tidak termasuk input build produksi Vite.

## Verifikasi dan cara melanjutkan

- Build existing Bake Lab: `npm run build`.
- Untuk smoke browser, jalankan Chrome dengan remote debugging port 9227 menggunakan profil lokal terpisah, misalnya:

```powershell
& 'C:/Program Files/Google/Chrome/Application/chrome.exe' --headless=new --remote-debugging-port=9227 --user-data-dir="$PWD/.local/chrome-courtyard" --enable-unsafe-swiftshader --use-angle=swiftshader --window-size=1440,1000 about:blank
```

Dengan Vite masih aktif di port 5201, jalankan `node --experimental-websocket prototypes/courtyard/check.mjs` (Node 20). Screenshot QA disimpan di `.local/workflow/courtyard-prototype/`. Flag `--preview` mengecek render awal, `--unified` menguji halaman pembanding, `--bake` menghasilkan ulang aset demo.

Pemeriksaan browser mencakup ukuran karakter, click-to-walk sampai titik tujuan, keyboard, zoom, toggle rain, campfire dan sword, masuk gerbang dengan posisi karakter melewati z=-12 selama fade, eksplorasi Guild Hall, keluar, masuk langsung lewat WASD, serta layout mobile 412 px.

Hasil 23 Desember 2026 pada path prototype yang dilacak Git: build, `node scripts/check-female.mjs`, `node scripts/check-aot.mjs`, smoke browser utama dan preview unified lulus. Bake lokal dan bake yang disimpan di branch cocok SHA-256. Pengujian memakai Chrome headless dan viewport mobile simulasi.

## Pekerjaan berikutnya

- User ingin kualitas visual environment mendekati detail renderer karakter. Eksperimen selanjutnya dapat menerapkan shape matching, tekstur material, grass, dan pencahayaan pada satu area dahulu.
- Detail bangunan/terrain masih prosedural sederhana. Navigasi memakai batas persegi dan jalan lurus, belum memakai pathfinding atau occlusion karakter terhadap bangunan. Campfire/sword dan tujuan portfolio masih memakai dialog demo.
- Bake avatar hanya satu subset loadout pria untuk prototype. Katalog male/female penuh, aura dan integrasi loadout portfolio masih perlu dikerjakan.
- Halaman utama portfolio sekarang tetap memakai alur intro lama. Saat integrasi disetujui, rancang bake environment yang ringan dan runtime produksi tanpa Three.js, hubungkan lokasi ke route yang sudah ada. Performa perangkat nyata belum diukur.

Referensi visual pengguna dan screenshot iterasi sebelumnya berada pada folder lokal `.local/workflow/references/` di `ascii-portfolio` dan folder screenshot QA di lab. File referensi dan profil browser tidak disimpan di Git.
