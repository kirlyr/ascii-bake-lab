# The Buried Reach, dunia terbuka (3D)
- `ground.mjs`: `height(x, z)`, tinggi pasir. Tanpa Three.js. Tinggi 0 di jari-jari 110, jadi menyambung dari arah mana pun.
- `scene.mjs`: `build()` → THREE.Scene (hanya saat pembuatan). Tiap mesh `userData { mat, tone, solid }`, tanah `ground: true`. Juga `LIGHTS`, `SUN`.
- `solid.mjs`: `bakeSolid(scene, height, 110)` membuat peta tabrakan dari bentuknya sendiri; `blocked` dan `slide` untuk runtime.
- `node prototypes/nave/reach3d/check.mjs`: uji kecuraman, tabrakan, dan apakah semua tempat bisa dicapai. `preview.html`: lihat bentuk polosnya, `shot(x, z, arah, jarak)`.
