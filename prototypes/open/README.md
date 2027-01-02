# Dunia 3D dari huruf

Dunia 3D sungguhan yang digambar langsung sebagai huruf (WebGL 2, tanpa Three.js di browser). Kamera berputar bebas, tokoh bisa berjalan
dan berlari ke mana saja. Renderer, kamera, gerakan, dan tokoh ada di sini dan dipakai semua peta; satu peta hanya berisi bentuk dan data.

Tombol F ("Far letters", bawaan mati): yang jauh (18–40 unit) tampak sebagai bentuk 3D dengan huruf samar; `uSoft` di SCREEN_FRAG.
Tombol G ("Soft motion", bawaan menyala): selama kamera bergerak kontras huruf melembut (`uMove`), saat diam tegas lagi, dan kamera tidak berputar sendiri ke belakang tokoh.
Tanah baru (`meadow.mjs`, bawaan `?grass=4` menyala, tombol "New ground" / N, `?grass=0` mematikan). `?grass=1`: rumput goresan seperti Castle Gate di tanah berbahan rumput, rebah saat diinjak lalu tegak lagi dengan pegas per jejak. `?grass=2` goresan tebal, `?grass=3` rumpun dari karakter, `?grass=4` = 3 + salju, pasir, abu berjejak kaki + air polos yang hanya beriak (dari karakter) saat diinjak atau terkena hujan. `?grass=5` (percobaan, belum bawaan) = 4 + huruf yang menempel di batu, jalan, kayu, dan daun (`surface` di `SCREEN_FRAG`, letaknya dari `tile` di `meshFrag`; letak huruf tetap, jenisnya dipilih dari terang di titik itu lewat tangga `INK` dan berganti dengan memudar) + pantulan di air. `?grass=6` (percobaan) = 5, tetapi hurufnya membentuk bendanya (`shape`): rapat di tengah balok, batu, atau gerombol daun, menipis sampai kosong di tepi, tegak menghadap kamera; jumlah huruf per ubin dihitung di `tile` (`gFit`). Kelancaran di kartu grafis sungguhan belum diukur.

Semua area berada di **satu daratan** tanpa pergantian peta. `world.mjs` menetapkan letak area, jalan, tinggi tanah, dan bobot suasana
(`weights`): langit, kabut, cahaya, tanah, dan cuaca bercampur menurut letak tokoh, jadi hujan, salju, pasir, dan abu datang pelan-pelan.
Tanah di antara area dibuat saat bermain (`makeTile` di main.mjs). Peta dunia (tombol M) dan kompas: `chart.mjs`, `compass.mjs`.

- Buka: `npm run dev` lalu `/prototypes/open/` (`?map=rainhold` = mulai di Rainhold)
- Susun mesh: `node prototypes/open/build.mjs <nama>` (beberapa detik)
- Gambar periksa: `node prototypes/open/shot.cjs <nama> /tmp/a '[{"at":[0,120],"yaw":0,"dist":12,"pitch":4}]'` (yaw kamera: 0 = melihat ke utara, 90 = timur)
- Periksa: `node prototypes/open/check.mjs <nama>`
- Periksa semua jalan antararea, pergi dan pulang: `node prototypes/open/journey.mjs [area]`
- Bake item tokoh: `node prototypes/gate/layer-cli.mjs all open` dan `... all open female` → `wear/` (±1,5 menit masing-masing)

## Tokoh dari Tavern
`wardrobe.mjs` membaca susunan pengunjung (tautan `?loadout=`, lalu localStorage Tavern `ascii-hero-loadout`, lalu `SETS.site`), mengunduh hanya
item yang dipakai (±3,5–4 MB), menumpuknya di Web Worker, dan menggambar rune + aura. Kalau item Tavern bertambah atau berubah, bake ulang.
`hero-picker.mjs` hanya alat uji di demo.

Unduhan: sebelum dunia tampil hanya peta awal dan gerakan diam + jalan yang diunduh (`fetching.mjs` menghitung kemajuannya; adegan memuat: lihat Pembuka).
Lari, lompat, dan lelah menyusul (`.layer` dibelah `split.mjs` saat dikemas; sampai tiba, `INSTEAD` di wardrobe.mjs memakai jalan/diam). Wilayah lain
diunduh oleh `approach()` di main.mjs saat hampir terlihat. Dalam pemeriksaan, `await __open.whole` memuat seluruh dunia.

## Gerakan
Binatang roh (`ride.mjs` = memanggil, menunggang, turun; `steed.mjs` = bentuk yang disusun ulang tiap gambar dari titik sendi; gambar dan warnanya di `creatures.mjs`): R atau tombol "Call your spirit"
memanggil dan melepas. Panggilan pertama 6 detik, berikutnya 2,5 detik, dan 1 detik di udara (jatuh lebih dari 3 unit). Jenisnya (rusa hitam atau unicorn) acak sekali lalu disimpan di `vastholm-spirit`; kotak "Spirit" hanya untuk uji.
Roh tidak masuk ke `indoors: [[x0, z0, x1, z1]]` di peta, di bawah atap lebar, di titian sempit, dan di celah yang hanya muat untuk tokoh: ia bubar dan tokoh turun sendiri. Gerak penunggang di-bake ke `wear/ride/`:
`node prototypes/gate/layer-cli.mjs all open ride`, lalu sekali lagi dengan `female`; diunduh paling akhir. Periksa: `node prototypes/open/ride.check.mjs`.

`moves.mjs` = tenaga (`LAST` detik lari, `REST` detik pulih), lompat (Space), dan pilihan clip; periksa dengan `node prototypes/open/moves.check.mjs`. Kolam beku di wilayah salju (`ICE`, `icy` di `world.mjs`, gambarnya `ice()` di `shaders.mjs`) licin lewat `skate`; roh tunggangan tidak tergelincir. Clip `run`, `jump`, `tired`, dan `climb` dibuat di
`run-clip.mjs` lalu ikut di-bake ke tiap item. 

`travel()` = tokoh bergerak dengan gravitasi: melompati pagar, meraih tepi benda yang paling tinggi 3 unit di atas pijakannya (`HIGH`; atap rumah = lewat peti atau tong) dengan clip `climb`, jatuh dari tepi setinggi apa pun tanpa cedera,
memanjat lereng lebih curam dari `STEEP` dengan tenaga, dan meluncur di sana kalau diam atau lelah. Air dalam mengembalikan tokoh ke pijakan kering terakhir. Aturannya
`bold` di `solid.mjs`; hewan, blueprint, dan cek jangkauan tetap memakai `walkable` (jalan kaki biasa). Atap yang bisa diinjak perlu kotak padat miring (`L.slab` di `rain-kit.mjs`).
"Walk ×6" tidak memakai tenaga.

## Menambah peta: tiga file di `maps/`, file inti tidak diubah

Tiap peta punya koordinat sendiri: titik tengah (0, 0), x ke timur, z ke selatan, y ke atas. Tokoh 2,75 unit. Letaknya di
dunia ada di `AREAS`. Yang menerima koordinat lokal: `land`, `cover`, dan `p` di `surface`. Bulan sama untuk semua area; The Buried Reach
memakai matahari (`moon` miliknya). Setelah `land`, jalan, atau letak area berubah, susun ulang mesh-nya.

Penghubung (`LINKS`, contoh `maps/westway.*`) hanya berisi benda: `<nama>.map.mjs` = `{ title, ground, signs }`. `ground` = GLSL seperti `surface`
untuk tanah liar di sekitarnya, dengan `p` koordinat dunia, `k` = jarak ke tepi jalan, `wet` = bobot area tujuan (0..1).
`signs` = tulisan papan arah yang muncul saat tokoh dekat.

**Jalan penunjuk arah** memakai bahan khas tiap area, bukan lempeng batu: pecahan kaca (sekitar The Glass Nave, `roads` di `shaders.mjs`), papan kayu basah
(Rainhold, `RAIN_GROUND`), jejak di salju + tongkat berkain merah (The Broken Span, `TRAIL`), tikar anyaman (The Buried Reach) dan aliran terak beku
(The Ember Flats), dua yang terakhir lewat `way: { w, to, draw }` di file peta: `to` = lanjutan jalan di dalam area (lokal), `draw` = GLSL dengan `k`, `s`
(panjang sepanjang jalan), `u` (jarak dari tengah), dan `on`. Lantai dan tangga yang bagian dari bangunan tetap batu, juga jalan di dalam tembok Rainhold.

### `<nama>.map.mjs`: data saat bermain, tanpa Three.js
```js
export default {
  title: 'Rainhold', edge: 150,          // jari-jari jelajah, paling besar 200
  land: (x, z) => 0,                     // tinggi tanah, fungsi murni (tanpa acak), dipakai bake dan runtime
  cover: (x, z) => [M.snow, 1],          // opsional: bahan + terang tanah (M dari ../materials.mjs)
  grid: 2.2,                             // opsional: jarak titik tanah
  start: { x: 0, z: 120, yaw: 180, pitch: 6 },  // pitch = kamera menunduk (derajat); yaw 0 = menghadap selatan, 90 = timur, 180 = utara
  places: [['gerbang', 0, 10]],          // opsional: tempat yang harus bisa dicapai, diperiksa check.mjs
  creatures: [{ kind: 'crow', n: 6, ground: [4, 25, 4], perches: [[7, 1, 3.08]] }], // opsional: burung (flock.mjs), koordinat lokal; tempat hinggap = [x, z, tinggi permukaan yang terlihat]. { kind: 'eagle', n: 1, circle: [x, z, jari-jari, tinggi], looks: jarak } = melayang. { kind: 'deer', n: 5, home: [x, z, jari-jari] } = berkaki empat (herd.mjs): cat, deer, fox, lizard
  moon: [0.13, 0.66, -0.74],             // arah KE bulan
  moonlight: [0.8, 0.86, 1.02], ambient: [0.15, 0.165, 0.205],
  fog: 1,                                // 2 = dua kali lebih tebal
  weather: 'none',                       // none | rain | snow | ash | sand
  zenith: [0.026, 0.032, 0.048],         // warna langit atas; clouds: warna awan; stars: 0 = tanpa bintang
  drop: 3,                               // tokoh tidak mau turun lebih dari ini sekali langkah (tepi jurang)
  base: { 24: [1, 0.5, 0.2] },           // opsional: warna dasar bahan (menimpa atau baru)
  letters: { 24: 4 },                    // opsional: baris huruf bahan (0 dinding, 1 tanah, 2 kayu, 3 kain, 4 batu halus, 5 logam mengilap, 6 besi, 8 daun, 9 air, 10 rumput)
  surface: `if(m==24){float c=smoothstep(.06,.0,abs(vn(p.xz*.4)-.5));d=.4;glow+=vec3(1.6,.5,.1)*c;}`,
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

## Suara

`sound.mjs` = cuaca, api, langkah kaki, dan musik. Dihitung browser (Web Audio), kecuali langkah di batu dan papan kayu: delapan rekaman Kenney (CC0) di `sound/steps.mjs`. Bawaannya mati;
AudioContext baru dibuat setelah tombol Sound ditekan. Bahan bunyi ada di `sound/buffers.mjs`, musik di `sound/score.mjs`.

```js
const sound = mountSound();
sound.update({ x, y, z, yaw, moods, gait, phase, fires }); // tiap gambar; moods = weights(x, z), phase = player.phase, fires = [[x, y, z, besar]] terdekat (paling banyak 4)
```
- Cuaca mengikuti `moods`, jadi berubah pelan seperti gambarnya. Jenis langkah dipilih `groundAt` (batu, papan, kerikil, rumput, salju, pasir, abu, basah).
- Musik: satu tema (`THEME`). The Glass Nave memainkannya utuh, tipis, dan teredam dari luar temboknya. Wilayah lain hanya sepotong lalu diam lama; di jalan tanpa musik.
- Menilai tanpa dunia 3D: `npm run dev` lalu `/prototypes/open/listen.html` (geser penanda di peta, atur keras tiap lapisan).

## Alat periksa (survey.mjs)
- **V** = dunia tanpa huruf (cahaya siang rata), **B** = blueprint tiap area dari atas. Bentuknya mesh yang sama dengan dunia huruf.
- Blueprint: "Cut height" memotong benda pada ketinggian itu; isi krem = kotak tabrakan yang terpotong. "Mark ground the hero cannot reach" menandai merah petak yang tidak bisa didatangi dengan berjalan dari titik mulai area. Klik = pin + koordinat lokal area (sama dengan angka di `maps/*.scene.mjs`), "Put hero here" memindahkan tokoh.
- Header mesh punya `soil: [awal, jumlah]` = indeks tanah, supaya potongan tidak menghapus bukit.

## Area yang meminjam shader (`kin`)

Stillbell Peak (`still`) memakai nomor, suasana, dan program The Broken Span (`kin: true` di `world.mjs`), karena shader hanya menampung empat wilayah luar. Permukaannya dipasang dari `span.map.mjs`, dan bahannya memakai nomor 24, 26, 27 supaya tidak bertabrakan. Batas dunia bukan lingkaran lagi: pakai `rim(x, z)` terhadap `LIMIT`, bukan jarak ke pusat.

## Siang dan malam

`hours.mjs` menyimpan warna tiap area untuk siang, senja, fajar, dan malam. Satu hari = 20 menit (fajar 2,5 · siang 9 · senja 2,5 · malam 6, lihat
`MINUTES`), dihitung dari UTC supaya sama untuk semua orang. Tombol "Time" (T) menggantinya ke jam di perangkat pengunjung.
`tick()` di main.mjs menghitung waktu, `follow()` menggambar ulang peta bayangan setiap matahari bergeser 0,25°, paling banyak satu potongan per gambar.
Malam memakai kabut dari peta areanya; bulan diam, jadi celah Stillbell Peak dan jendela mawar tetap terkena cahayanya. Lampu buatan di peta dikalikan
`LAMP` supaya redup di siang hari. Untuk gambar contoh: `?hour=dawn|day|dusk|night`.

## Pembuka
`opening.mjs` menampilkan adegan memuat (huruf jadi dari `opening/*.mesh` + hujan dan api di canvas 2D, dipilih menurut jam dunia), lalu tokoh melangkah melewati kamera
dan kamera mundur ke posisi bermain. Tombol atau klik apa pun melewatinya; tidak diputar dengan `?map=` atau saat gerak dikurangi. Adegannya disalin dari dunia asli:
jalankan `node prototypes/open/opening-bake.mjs` lagi kalau alun-alun Rainhold, rumput, batu, tanah, cahaya (`hours.mjs`), atau `SHOT` berubah. Langkahnya (`stride-clip.mjs`, 48 gambar per siklus +
berhenti, hanya dari belakang) di-bake per item ke `wear/enter/`: `node prototypes/gate/layer-cli.mjs all open enter`, lalu sekali lagi dengan `female`. Periksa: `opening.check.mjs`.

## Batu, pohon, dan tanah yang digambar huruf (bawaan, tombol "Drawn rocks" / K, `?grass=4` = tampilan sebelumnya)
- `props-bake.mjs` (dev) menyusun satu jaring 3D rinci per jenis dari rumus: `shapes` menulis `props/props.bin`, `list <peta>` menulis letaknya (`maps/<peta>.props.json`).
- `props.mjs` menggambar jaring itu ke titik contoh, lalu tiap kotak huruf (menempel di benda) memilih huruf yang paling mirip dengan 6 titik di dalamnya. Cahayanya dihitung dari arah matahari atau bulan, jadi bentuk tidak berganti saat diputari. Jaring lama di peta disembunyikan, tetapi tetap membuat bayangan dan tabrakan.
- Baru Rainhold, The Slag Road, dan The Chronicle Road. `westway.mesh` lebih tua dari `westway.scene.mjs`, jadi susun ulang jaringnya sebelum membuat daftarnya.
- Tanah: satu warna (`plain_`), huruf hanya di batas dua warna (`blend_`), di `shaders.mjs`.
