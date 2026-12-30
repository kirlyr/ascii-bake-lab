# The Glass Nave
Aula suci dengan satu jendela mawar bergaris tengah ±40 unit (karakter 2,75). Dekat = hanya kaca berwarna, jauh = lingkarannya utuh.
Buka `/prototypes/nave/` di dev server: WASD/klik/analog, zoom scroll/tombol/cubit, kamera mundur sendiri di tengah aula (0, 0).

- `node prototypes/nave/cli.mjs` (dev server jalan) membuat `nave.world` (peta, tidak di-commit) lalu `nave.cells` (1,2 MB, di-commit): huruf, warna,
  dan depth tiap sel yang sudah diterangi, untuk tiga ukuran huruf (×1, ×1,9, ×3,6). `cli.mjs cells` hanya mengulang langkah kedua.
- `main.mjs` = runtime WebGL2 tanpa Three.js. `hero.mjs` = tokoh dari `../gate/layers`. Shader runtime ada di bagian bawah `shaders.mjs`.
- Batas ukuran huruf: 20 dan 36 unit tinggi layar (`EDGES`), berganti per petak dengan jeda ±6% supaya tidak bolak-balik.
- `node prototypes/nave/check.mjs` = uji gerak, tangga, tabrakan, titik pandang, zoom, dan sentuhan.
