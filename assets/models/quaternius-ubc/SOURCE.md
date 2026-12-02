# Sumber aset

- **Universal Base Characters (Standard, gratis)** oleh Quaternius: `Superhero_Male_FullBody.gltf` + `.bin` + tekstur.
  Halaman: https://quaternius.itch.io/universal-base-characters
- **Universal Animation Library (Standard, gratis)** oleh Quaternius: `UAL_subset.glb` = `UAL1_Standard.glb` yang
  dipangkas ke clip `Idle_Loop`, `Walk_Loop`, dan `Sword_Idle` saja (mesh, material, tekstur mannequin dibuang)
  dengan gltf-transform.
- Lisensi keduanya: CC0 1.0 Universal (`License_Standard.txt` di paket Standard).
- Diunduh 2026-11-26 dari mirror publik GitHub karena situs Quaternius/itch.io tidak bisa diakses dari cloud:
  base character dari `kirbycope/godot-3d-player-controller-v2` (`assets/universal_base_characters/Base Characters/`),
  animasi dari `webgl-games/opencity` (`assets/characters/UAL1_Standard.glb`). Verifikasi ulang dengan unduhan resmi
  kalau sempat.
- Rig: UE mannequin (`root`, `pelvis`, `Head`, `hand_r`, ...), sama dengan Modular Character Outfits.
- Rambut (2026-11-27): `Hair_SimpleParted`, `Hair_Buzzed`, `Hair_Long`, `Hair_Beard` (versi Rigged) + `T_Hair_2_*` dari
  paket Standard yang sama (`Hairstyles/Rigged/` di mirror `kirbycope/godot-3d-player-controller-v2`). Di-bind ulang
  ke skeleton badan seperti outfit. Warna dari pewarna part `hair` (bawaan hitam).
- `Superhero_Female_FullBody` dan tiga teksturnya berasal dari paket Standard CC0 yang sama, lewat direktori
  `Base Characters/` pada tree mirror `133933697eb8d966462a13a14a4219de6987fdc2`.
