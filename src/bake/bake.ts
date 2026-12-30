// Inti bake: render model 3D → grid sel (shade level + part id + depth) per layer per frame.
// Three.js hanya dipakai di sini (dev). Output = BakeFile JSON v2.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { b64encode, EMPTY_DEPTH, MAX_PARTS, MAX_SHADES, packCell, type BakeFile, type BladeSocket, type FrameData, type SocketPoint } from '../shared/format';
import { buildGlyphSet, makeMatcher, DIMS, REG_X, REG_Y } from './glyphs';
import { Cloth, type ClothSpec } from './cloth';
import { Flail, type FlailSpec } from './flail';

export interface LayerDef {
  label: string;
  /**
   * Slot equipment (mis. `helmet`, `weapon`). Layer dengan slot sama = varian yang saling menggantikan;
   * player memasang maksimal satu per slot. Tanpa slot = selalu tampil (badan).
   */
  slot?: string;
  /** slot lain yang disembunyikan selama layer ini terpasang (helm menutup rambut). */
  hides?: string[];
  /** true = slot ini kosong di susunan bawaan (mis. perisai). Hanya berlaku di layer pertama slot. */
  unequipped?: boolean;
  /** part yang memancarkan aura/rune (lihat LayerData.fx). */
  fx?: string[];
  /** hanya layer senjata: split hilt/blade + sumber socket blade. */
  blade?: BladeSplit;
  /** Kanal vertex color merah dan biru memilih part aksen pada mesh kain. Merah diprioritaskan. */
  painted?: { mesh: string; red: string; blue: string };
  /** meter. Layer ini menang atas layer yang lebih dekat ≤ jarak ini (lihat LayerData.bias). */
  bias?: number;
  /** meter. Bias tambahan hanya terhadap layer di slot ini (lihat LayerData.over). */
  over?: Record<string, number>;
  /** part → mesh. Part menentukan material di runtime (lihat src/shared/materials.ts). */
  parts: Record<string, string[]>;
}

/**
 * Bagi satu mesh senjata jadi dua part di sepanjang sumbu lokalnya (mis. hilt | blade),
 * sekaligus sumber socket blade: pangkal = titik potong, ujung = ujung sumbu.
 */
export interface BladeSplit {
  mesh: string;
  axis: 'x' | 'y' | 'z';
  /** posisi potong di koordinat lokal mesh. */
  at: number;
  /** part di sisi < at dan >= at. Ujung blade = sisi `above`. */
  below: string;
  above: string;
}

/**
 * Aksesori (helm, pedang, dll.) dari file terpisah yang dipasang ke tulang model saat bake.
 * Mesh-nya terdaftar sebagai `<name>:<nama material>`, jadi part bisa dipetakan per material.
 */
export interface Attachment {
  name: string;
  url: string;
  /** nama tulang, tanpa ':' (mis. `mixamorigHead`). */
  bone: string;
  /** offset di ruang tulang. rotation dalam derajat (XYZ). */
  position: [number, number, number];
  rotation: [number, number, number];
  /** angka = seragam; [x, y, z] = per sumbu ruang tulang (mis. zirah dibuat lebih tebal). */
  scale: number | [number, number, number];
  /** derajat. Putar aksesori di sumbu panjangnya (Y setelah node -90° X) sebelum `rotation`. */
  spin?: number;
  /**
   * Posisi genggaman di sumbu panjang mesh (koordinat lokal mesh, sumbu z), atau [z, x] kalau gagang tidak di x = 0
   * (Kapak Ganda). Digeser ke origin = tangan.
   */
  grip?: number | [number, number];
  /** true = position/rotation/scale di ruang model saat rest pose (atau `restClip`), bukan ruang tulang; tetap ikut tulang. */
  rest?: boolean;
  /**
   * Dengan `rest`: pakai pose frame 0 clip ini sebagai ruang model, bukan rest pose. Untuk benda panjang kaku
   * (sayap): kemiringan tulang di rest pose ikut membesar di ujungnya, jadi bentuknya dibuat di pose yang terlihat.
   */
  restClip?: string;
  /** Fit a rest-space item around its original bone anchor, along model axes. */
  restFit?: [number, number, number];
  /** true = metalness 0. Tanpa env map, logam hanya menggelapkan diffuse: benda kecil seperti mahkota jadi glyph redup. */
  matte?: boolean;
}

export interface PoseOverlay {
  /** `url#NamaClip` sumber pose. */
  from: string;
  /** detik di clip sumber yang diambil. */
  at: number;
  /** nama tulang yang ditimpa (dibandingkan tanpa non-alfanumerik). */
  bones: string[];
  /** rotasi tambahan per tulang (derajat XYZ, ruang lokal), dikalikan setelah pose sumber. */
  adjust?: Record<string, [number, number, number]>;
}

const layerMeshes = (l: LayerDef) => Object.values(l.parts).flat();

export interface BakeParams {
  modelUrl: string;
  modelName: string;
  /** Original rig for the rest-space attachments when switching body proportions. */
  attachmentRig?: string;
  rows: number;
  cellAspect: number;
  /** 0 = otomatis dari lebar silhouette. */
  cols: number;
  /** sub-pixel per sel (horizontal). Vertikal = SUB / cellAspect. */
  sub: number;
  fps: number;
  /** derajat. 0 = kamera di depan model, -90 = samping (model hadap kanan). */
  yaw: number;
  /**
   * Bake beberapa arah sekaligus (derajat, menggantikan `yaw`). Framing dikunci bersama dan grid dipusatkan
   * ke origin model. Arah sebaliknya dibuat player dengan mirror, jadi cukup 0..-180.
   */
  views?: number[];
  /**
   * Jumlah frame tetap per clip, diambil merata sepanjang clip (mis. 4 = napas idle untuk putar karakter).
   * Tanpa ini: clip di-bake penuh di `fps`. fps output file = stillFrames / durasi clip pertama.
   */
  stillFrames?: number;
  /** arah hadap model di hasil bake (tergantung orientasi model + yaw). */
  facing: 'left' | 'right';
  /** derajat, kamera sedikit dari atas. */
  pitch: number;
  clips: Record<string, string>; // nama output → nama clip di glb
  layers: Record<string, LayerDef>;
  /** clip dari file terpisah: nama clip → `url` (clip pertama) atau `url#NamaClip`. */
  animations?: Record<string, string>;
  /**
   * Timpa rotasi tulang tertentu di clip dengan pose diam dari clip lain (mis. lengan kanan dari `Sword_Idle`),
   * supaya tangan menggenggam senjata tanpa ikut ayunan. Kunci = nama clip (setelah `animations`).
   */
  overlays?: Record<string, PoseOverlay>;
  attachments?: Attachment[];
  /** mesh kain yang disimulasikan saat bake (lihat cloth.ts). */
  cloth?: ClothSpec[];
  /** rantai flail yang disimulasikan saat bake (lihat flail.ts). */
  flails?: FlailSpec[];
  /**
   * Outfit skinned dengan rig yang sama (mis. Quaternius Modular Outfits di atas Universal Base Characters).
   * Mesh-nya di-bind ulang ke skeleton model utama, jadi ikut animasi yang sama.
   */
  outfits?: string[];
  /**
   * meter. Outfit digelembungkan sepanjang normal sebelum skinning, supaya badan yang lebih besar
   * (Superhero vs tubuh Regular untuk outfit Ranger) tidak menembus.
   */
  outfitInflate?: number;
  /**
   * Salinan mesh skinned (mis. tunik Peasant → chainmail): geometri + material sendiri, ikut skeleton yang sama.
   * `inflate` (m) = digelembungkan lagi sepanjang normal; `mail` (m) = periode pola cincin rantai yang dilukis di
   * fragment shader dari posisi bind (menempel di permukaan, tidak berenang saat animasi).
   */
  copies?: { from: string; name: string; inflate?: number; mail?: number }[];
  /**
   * Outfit dipas ke badan (pose rest): verteks outfit yang tenggelam di dalam `body` didorong keluar sepanjang
   * normalnya sampai `margin` (m) di luar kulit, kalau kulitnya ≤ `reach` (m). Untuk badan Superhero yang jauh lebih
   * besar dari outfit di punggung dan pundak (bias compose tidak cukup tanpa menimpa lengan). `spread` = iterasi
   * perambatan dorongan ke verteks tetangga.
   */
  fit?: { meshes: string[]; body: string; margin: number; reach: number; spread: number };
  /** mesh yang selalu disembunyikan. */
  hidden: string[];
  /** ramp gelap → terang. Index glyph hasil shape matching = shade level. */
  charset: string;
  /**
   * 0..1. Porsi warna tekstur di shade level. 0 = hanya pencahayaan (albedo putih), 1 = tekstur penuh.
   * Tekstur gelap (celana hijau tua, kulit samak) membuat glyph terlalu jarang; warna part datang dari material.
   */
  albedo: number;
  /** kecerahan minimum area tertutup (0..1), supaya bagian gelap tetap rapat. */
  minLight: number;
  gamma: number;
  /** eksponen kontras shape vector. >1 = tepi lebih tajam. */
  sharpness: number;
  /** cakupan minimum sel (0..1) agar dianggap terisi. */
  minCoverage: number;
  /** intensitas lampu: ambient (hemisphere), key (depan-atas), rim (belakang). */
  ambient: number;
  keyLight: number;
  rimLight: number;
  /**
   * Kuantisasi depth (unit 0..254). 4 ≈ 1,8 cm untuk hero: cukup untuk compose, dan gzip hero.json
   * turun ±30% karena noise depth 8-bit hilang.
   */
  depthStep: number;
  /** padding grid di sekitar bounding box, dalam sel. */
  pad: number;
}

const Q = '/assets/models/quaternius';
const UBC = '/assets/models/quaternius-ubc';
const UAL = `${UBC}/UAL_subset.glb`;
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'].flatMap((f) => [1, 2, 3].map((i) => `${f}_0${i}_r`));
// Helm Knight Pack berbagi origin dan skala.
const helm = (name: string, url: string): Attachment => ({ name, url, bone: 'Head', position: [0, 0.095, 0.0], rotation: [0, 0, 0], scale: 0.165 });
// Pakai titik kepalan kanan saat idle. Sumbu +Y senjata diangkat ke depan, dan sisi lebar bilah tetap tegak.
const RIGHT_GRIP: Attachment['position'] = [-0.506, 0.913, -0.107];
const WEAPON_SPIN = 65;
const weapon = (name: string, url: string, grip: NonNullable<Attachment['grip']>, scale = 0.18): Attachment => ({
  name, url, bone: 'hand_r', position: RIGHT_GRIP, rotation: [45, 0, 12], spin: WEAPON_SPIN, grip, scale, rest: true, restClip: 'idle',
});
// Perisai: dirancang di ruang model pada pose idle (lengan kiri tergantung), muka ke luar (+X), ikut miring lengan bawah.
const shield = (name: string, url: string): Attachment => ({ name, url, bone: 'lowerarm_l', position: [0.4, 1.03, -0.03], rotation: [-18, 90, 0], scale: 0.24, rest: true, restClip: 'idle' });
// Modular Weapons Pack + Ultimate RPG Pack (CC0): konvensi node sama dengan Knight Pack, ukuran sedikit lebih besar.
const W = '/assets/models/quaternius-weapons';
const O = '/assets/models/quaternius-outfits';
const surveyAttachment = (name: string, model: string, bone: string, position: Attachment['position'] = [0, 0, 0]): Attachment =>
  ({ name, url: `/assets/models/survey-corps/${model}.glb`, bone, position, rotation: [0, 0, 0], scale: 1, rest: true });
const regimentJacket = (label: string, crest: string, accentMesh?: string, accentPart?: string): LayerDef => ({
  label, slot: 'torso', bias: 0.05,
  parts: {
    leather: ['survey_jacket:Body', 'survey_jacket:Sleeves', 'survey_jacket:Leather'],
    wool: ['survey_jacket:Straps', `${crest}:Patch`],
    helmet: ['survey_jacket:Buckle', `${crest}:Rim`],
    plume: [`${crest}:Ivory`],
    ...(accentPart && accentMesh ? { [accentPart]: [`${crest}:${accentMesh}`] } : {}),
  },
});
const longCloaks = [
  { key: 'survey_long_cloak', model: 'SurveyLongCloak', label: 'Survey Corps Long Cloak', accent: 'feather' },
  { key: 'police_long_cloak', model: 'PoliceLongCloak', label: 'Military Police Long Cloak', accent: 'cloth' },
  { key: 'garrison_long_cloak', model: 'GarrisonLongCloak', label: 'Garrison Long Cloak', accent: 'gem' },
];
const SWORD_ARM: PoseOverlay = { from: `${UAL}#Sword_Idle`, at: 0, bones: ['clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', ...FINGERS] };

// Karakter utama: badan Quaternius Universal Base Characters (Superhero_Male, proporsi realistis),
// armor = outfit Ranger (rig sama), helm + pedang dari Quaternius Animated Knight Pack. Semua CC0.
// Rig UE mannequin (`Head`, `hand_r`). Animasi dari Universal Animation Library (dipangkas ke 2 clip).
export const DEFAULT_PARAMS: BakeParams = {
  modelUrl: `${UBC}/Superhero_Male_FullBody.gltf`,
  modelName: 'Quaternius Universal Base Characters / Superhero_Male + Ranger outfit',
  cols: 0,
  rows: 90,
  cellAspect: 0.5,
  sub: 6,
  fps: 12,
  yaw: -90,
  facing: 'right',
  pitch: 8,
  animations: { idle: `${UAL}#Idle_Loop`, walk: `${UAL}#Walk_Loop` },
  // Animasi idle/walk gratis tidak menggenggam senjata: lengan kanan + jari dikunci ke pose `Sword_Idle`
  // (kepalan), jadi pedang tetap di tangan dan tidak terayun ke belakang saat walk.
  overlays: { idle: SWORD_ARM, walk: SWORD_ARM },
  clips: { idle: 'idle', walk: 'walk' },
  // Jubah disimulasikan sebagai kain wol berat: 2 baris atas dipaku di garis bahu, sisanya bebas (tarikan bentuk
  // sangat kecil). Walk in-place → angin semu 1,3 m/s. Kapsul = badan, lengan, kaki (kaki menendang ujung jubah).
  cloth: [
    ...longCloaks.map(({ key }): ClothSpec => ({
      mesh: `${key}:Cloth`, cols: 41, pinRows: 3, shape: 0.07, drag: 1.1,
      wind: { walk: 1.3 }, gust: { idle: 1.1, walk: 0.9 },
      colliders: [
        { from: 'pelvis', to: 'spine_01', radius: 0.19 },
        { from: 'spine_01', to: 'spine_03', radius: 0.17 },
        { from: 'spine_03', to: 'neck_01', radius: 0.145 },
        { from: 'upperarm_l', to: 'upperarm_r', radius: 0.09 },
        ...(['l', 'r'] as const).flatMap((s) => [
          { from: `upperarm_${s}`, to: `lowerarm_${s}`, radius: 0.08 },
          { from: `lowerarm_${s}`, to: `hand_${s}`, radius: 0.065 },
          { from: `thigh_${s}`, to: `calf_${s}`, radius: 0.145 },
          { from: `calf_${s}`, to: `foot_${s}`, radius: 0.095 },
        ]),
      ],
    })),
    {
      mesh: 'survey_cloak:Cloth', cols: 41, pinRows: 2, shape: 0.12, drag: 1.1,
      wind: { walk: 1.3 }, gust: { idle: 0.7, walk: 1.4 },
      colliders: [
        { from: 'spine_02', to: 'spine_03', radius: 0.18 },
        { from: 'spine_03', to: 'neck_01', radius: 0.16 },
        { from: 'upperarm_l', to: 'upperarm_r', radius: 0.09 },
      ],
    },
    ...['mikasa_long_hair:LeftLock', 'mikasa_long_hair:RightLock', 'mikasa_scarf:Tail', 'levi_cravat:Tail']
      .map((mesh): ClothSpec => ({
        mesh, cols: 9, pinRows: 2, shape: 0.7, drag: 1.5,
        wind: { walk: 0.6 }, gust: { idle: 0.4, walk: 1.1 },
        colliders: [
          { from: 'spine_02', to: 'spine_03', radius: 0.15 },
          { from: 'spine_03', to: 'neck_01', radius: 0.12 },
        ],
      })),
    {
      mesh: 'cloak:Cloth',
      cols: 33,
      pinRows: 2,
      shape: 0.04,
      drag: 1.1,
      wind: { walk: 1.3 },
      colliders: [
        { from: 'pelvis', to: 'spine_01', radius: 0.155 },
        { from: 'spine_01', to: 'spine_03', radius: 0.165 },
        { from: 'spine_03', to: 'neck_01', radius: 0.14 },
        // Palang bahu: jubah menyelimuti pundak, tidak jatuh dari leher saja.
        { from: 'upperarm_l', to: 'upperarm_r', radius: 0.075 },
        ...(['l', 'r'] as const).flatMap((s) => [
          { from: `upperarm_${s}`, to: `lowerarm_${s}`, radius: 0.065 },
          { from: `lowerarm_${s}`, to: `hand_${s}`, radius: 0.055 },
          { from: `thigh_${s}`, to: `calf_${s}`, radius: 0.125 },
          { from: `calf_${s}`, to: `foot_${s}`, radius: 0.095 },
        ]),
      ],
    },
    // Jubah bahu tudung: tabung kain pendek dipaku di leher, lengan yang berayun mendorong ujungnya.
    ...(['capelet:Cloth'] as const).map((mesh): ClothSpec => ({
      mesh,
      cols: 36,
      wrap: true,
      axis: 'spine_03',
      pinRows: 2,
      shape: 0.5,
      drag: 1.6,
      wind: { walk: 0.8 },
      colliders: [
        { from: 'spine_02', to: 'spine_03', radius: 0.18 },
        { from: 'spine_03', to: 'neck_01', radius: 0.17 },
        { from: 'upperarm_l', to: 'upperarm_r', radius: 0.1 },
        ...(['l', 'r'] as const).flatMap((s) => [
          { from: `clavicle_${s}`, to: `upperarm_${s}`, radius: 0.1 },
          { from: `upperarm_${s}`, to: `lowerarm_${s}`, radius: 0.08 },
        ]),
      ],
    })),
    // Rok robe: tabung kain tertutup (`wrap`) dipaku di pinggang, kaki menendang ujungnya saat berjalan.
    ...['robe:Cloth', 'robe_tattered:Cloth'].map((mesh): ClothSpec => ({
      mesh,
      cols: 40,
      wrap: true,
      axis: 'pelvis',
      pinRows: 2,
      shape: 0.15,
      drag: 1.2,
      wind: { walk: 0.6 },
      colliders: [
        { from: 'pelvis', to: 'spine_01', radius: 0.17 },
        ...(['l', 'r'] as const).flatMap((s) => [
          { from: `thigh_${s}`, to: `calf_${s}`, radius: 0.14 },
          { from: `calf_${s}`, to: `foot_${s}`, radius: 0.115 },
        ]),
      ],
    })),
    // Janggut panjang: helai rambut kenyal (tarikan bentuk kuat), dipaku di rahang, menyentuh dada.
    {
      mesh: 'beard_long:Hair',
      cols: 11,
      pinRows: 2,
      shape: 0.6,
      drag: 1.6,
      wind: { walk: 1.3 },
      colliders: [
        { from: 'spine_02', to: 'spine_03', radius: 0.15 },
        { from: 'spine_03', to: 'neck_01', radius: 0.13 },
      ],
    },
  ],

  // Flail: rantai 9 mata + bola berduri, digantung dari ujung gagang. Kapsul = kaki kanan (bola membentur betis).
  flails: [
    {
      name: 'flail',
      links: 9,
      wind: { walk: 1.3 },
      colliders: [
        { from: 'thigh_r', to: 'calf_r', radius: 0.11 },
        { from: 'calf_r', to: 'foot_r', radius: 0.08 },
      ],
    },
  ],

  // Rambut + janggut Universal Base Characters (sudah di-rig ke skeleton yang sama).
  outfits: [`${O}/Male_Ranger.gltf`, `${O}/Male_Peasant.gltf`, ...['SimpleParted', 'Buzzed', 'Long', 'Beard'].map((h) => `${UBC}/Hair_${h}.gltf`)],
  outfitInflate: 0.02,
  fit: { meshes: ['Male_Ranger_Body'], body: 'SuperHero_Male', margin: 0.015, reach: 0.12, spread: 4 },
  // Chainmail = salinan tunik Peasant (panjang sampai paha, lengan panjang) dengan pola cincin rantai.
  copies: [
    { from: 'Male_Peasant_Body', name: 'mail:Body', inflate: 0.012, mail: 0.04 },
    { from: 'Male_Peasant_Arms_1', name: 'mail:Arms', inflate: 0.01, mail: 0.04 },
    { from: 'Male_Ranger_Body', name: 'survey_jacket:Body', inflate: 0.006 },
    { from: 'Male_Peasant_Arms_1', name: 'survey_jacket:Sleeves', inflate: 0.012 },
    { from: 'Male_Ranger_Legs', name: 'odm_gear:Trousers', inflate: 0.006 },
  ],
  attachments: [
    surveyAttachment('mikasa_short_hair', 'MikasaShortHair', 'Head'),
    surveyAttachment('mikasa_long_hair', 'MikasaLongHair', 'Head'),
    surveyAttachment('levi_hair', 'LeviHair', 'Head'),
    surveyAttachment('mikasa_scarf', 'MikasaScarf', 'spine_03'),
    surveyAttachment('levi_cravat', 'LeviCravat', 'spine_03'),
    surveyAttachment('cadet_crest', 'CadetCrest', 'spine_03'),
    ...longCloaks.map(({ key, model }) => surveyAttachment(key, model, 'spine_03')),
    surveyAttachment('eren_hair', 'ErenHair', 'Head'),
    surveyAttachment('armin_hair', 'ArminHair', 'Head'),
    surveyAttachment('survey_cloak', 'SurveyCloak', 'spine_03'),
    surveyAttachment('survey_jacket', 'SurveyJacket', 'spine_03'),
    surveyAttachment('survey_crest', 'SurveyCrest', 'spine_03'),
    surveyAttachment('military_police_crest', 'MilitaryPoliceCrest', 'spine_03'),
    surveyAttachment('garrison_crest', 'GarrisonCrest', 'spine_03'),
    surveyAttachment('odm_gear', 'ODMGear', 'pelvis'),
    { ...surveyAttachment('odm_blade_r', 'ODMBlade', 'hand_r', RIGHT_GRIP), restClip: 'idle', rotation: [14, -27, 0] },
    { ...surveyAttachment('odm_blade_l', 'ODMBlade', 'hand_l', [0.342, 0.823, 0.057]), restClip: 'idle', rotation: [24, 36, 0] },
    surveyAttachment('survey_cuff_l', 'SurveyBootCuff', 'calf_l', [0.114, 0, 0]),
    surveyAttachment('survey_cuff_r', 'SurveyBootCuff', 'calf_r', [-0.114, 0, 0]),
    surveyAttachment('survey_strap_l', 'SurveyLegStrap', 'thigh_l', [0.114, 0, 0]),
    surveyAttachment('survey_strap_r', 'SurveyLegStrap', 'thigh_r', [-0.114, 0, 0]),
    ...['Helmet1', 'Helmet2', 'Helmet3'].map((h) => helm(h.toLowerCase(), `${Q}/${h}.glb`)),
    weapon('sword', `${Q}/Sword.glb`, 0.0021, 0.22),
    weapon('shortsword', `${Q}/ShortSword.glb`, 0.0024, 0.22),
    // Sisi lebar Katana ada di sumbu lokal lain dari pedang Quaternius lainnya.
    { ...weapon('katana', `${Q}/Katana.glb`, -0.0008, 0.22), spin: WEAPON_SPIN - 90 },
    weapon('club', `${Q}/Club.glb`, 0, 0.22),
    { ...weapon('axe', `${W}/Axe.glb`, -0.009), spin: WEAPON_SPIN + 180 },
    weapon('hammer', `${W}/Hammer_Double.glb`, [-0.009, 0.00017]),
    { ...weapon('scythe', `${W}/Scythe.glb`, [-0.006, -0.00015]), spin: WEAPON_SPIN + 180 },
    // Tombak dipegang tegak dengan ujung sedikit menjauh dari lengan.
    { ...weapon('spear', `${W}/Spear.glb`, 0.024), rotation: [9, 0, 12], spin: 0 },
    weapon('claymore', `${W}/Claymore.glb`, 0.0115),
    weapon('sword_big', `${W}/Sword_Big.glb`, 0.005),
    weapon('sword_golden', `${W}/Sword_Golden.glb`, 0.0003),
    { ...weapon('dagger', `${W}/Dagger.glb`, -0.0008), spin: WEAPON_SPIN + 180 },
    weapon('axe_double', `${W}/Axe_Double.glb`, [-0.021, 0.006]),
    { ...weapon('hammer_small', `${W}/Hammer_Small.glb`, -0.003), spin: WEAPON_SPIN + 180 },
    // Flail buatan sendiri (assets/models/flail/make_flail.py), konvensi node sama dengan pack Quaternius.
    weapon('flail', '/assets/models/flail/Flail.glb', 0),
    // Perisai di lengan bawah kiri, muka menghadap ke luar badan.
    ...['Heater', 'Heater_2', 'Round', 'Round_2', 'Celtic_Golden'].map((f) => shield(`shield_${f.toLowerCase()}`, `${W}/Shield_${f}.glb`)),
    // Mahkota duduk di atas rambut, lebih besar dan lebih tinggi: pita setinggi 2 baris hanya jadi glyph tepi di ASCII.
    { ...helm('crown', `${W}/Crown.glb`), position: [0, 0.175, 0.01], scale: [0.26, 0.22, 0.26], matte: true },
    { ...helm('crown2', `${W}/Crown2.glb`), position: [0, 0.175, 0.01], scale: [0.26, 0.22, 0.26], matte: true },
    // Jubah buatan sendiri (assets/models/cloak/make_cloak.py), ruang model rest pose; disimulasikan (lihat `cloth`).
    { name: 'cloak', url: '/assets/models/cloak/Cloak.glb', bone: 'spine_03', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true },
    // Sayap terlipat buatan sendiri (assets/models/wings/make_wings.py), ruang model rest pose. Satu slot dengan jubah.
    { name: 'wings', url: '/assets/models/wings/Wings.glb', bone: 'spine_03', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true, restClip: 'idle' },
    // Zirah ramping + rok robe buatan sendiri (make_cuirass.py, make_robe.py), ruang model rest pose.
    { name: 'cuirass_lean', url: '/assets/models/cuirass/CuirassLean.glb', bone: 'spine_03', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true },
    { name: 'fauld_lean', url: '/assets/models/cuirass/FauldLean.glb', bone: 'spine_01', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true },
    { name: 'robe', url: '/assets/models/robe/Robe.glb', bone: 'pelvis', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true },
    { name: 'robe_tattered', url: '/assets/models/robe/RobeTattered.glb', bone: 'pelvis', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true },
    // Tudung gelap + jubah bahu buatan sendiri (assets/models/hood/make_hood.py), ruang model rest pose.
    { name: 'hood', url: '/assets/models/hood/Hood.glb', bone: 'Head', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true },
    { name: 'capelet', url: '/assets/models/hood/Capelet.glb', bone: 'spine_03', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true },
    // Busur (Ultimate RPG Pack, CC0) + tabung panah buatan sendiri (assets/models/quiver/make_quiver.py) di punggung,
    // menyilang: tabung dari pinggang kiri ke bahu kanan, busur dari pinggul kanan ke atas bahu kiri. Ruang pose idle.
    { name: 'quiver', url: '/assets/models/quiver/Quiver.glb', bone: 'spine_03', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true, restClip: 'idle' },
    { name: 'bow', url: `${W}/Bow_Wooden.glb`, bone: 'spine_03', position: [0.02, 1.22, -0.27], rotation: [0, 0, -27], scale: 0.6, rest: true, restClip: 'idle' },
    // Mantel bulu buatan sendiri (assets/models/mantle/make_mantle.py), kaku, dibuat di pose idle.
    { name: 'mantle', url: '/assets/models/mantle/FurMantle.glb', bone: 'spine_03', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true, restClip: 'idle' },
    // Halo + janggut panjang buatan sendiri (assets/models/accessories/make_accessories.py), ruang model rest pose.
    { name: 'halo', url: '/assets/models/accessories/Halo.glb', bone: 'Head', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true },
    { name: 'beard_long', url: '/assets/models/accessories/BeardLong.glb', bone: 'Head', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true },
    // Sayap malaikat (terbuka, terangkat) + sayap rusak (kiri layu, kanan patah), generator yang sama.
    { name: 'wings_angel', url: '/assets/models/wings/WingsAngel.glb', bone: 'spine_03', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true, restClip: 'idle' },
    { name: 'wings_broken', url: '/assets/models/wings/WingsBroken.glb', bone: 'spine_03', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, rest: true, restClip: 'idle' },
    // Pelat kaki + sepatu besi buatan sendiri (assets/models/greaves/make_greaves.py), dibuat di ruang model rest pose.
    ...(['l', 'r'] as const).flatMap((s): Attachment[] =>
      ([['thigh', 'Thigh'], ['calf', 'Greave'], ['foot', 'Sabaton'], ['ball', 'SabatonToe'], ['calf', 'Ankle'], ['thigh', 'ThighLean'], ['calf', 'GreaveLean'], ['foot', 'SabatonLean'], ['ball', 'SabatonLeanToe'], ['calf', 'BootLean']] as const).map(([bone, file]) => ({
        name: `${file.toLowerCase()}_${s}`,
        url: `/assets/models/greaves/${file}_${s.toUpperCase()}.glb`,
        bone: `${bone}_${s}`,
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: 1,
        rest: true,
      })),
    ),
    // Bantalan bahu Knight Pack: satu mesh melintang kedua bahu, ditempel ke tulang dada atas, miring 45°.
    // Zirah dada Ultimate RPG Pack (item statis, tidak di-rig): ditempel ke tulang dada atas.
    ...['Black', 'Golden', 'Leather', 'Metal', 'Metal2'].map((m): Attachment => ({
      name: `cuirass_${m.toLowerCase()}`,
      url: `${W}/Armor_${m}.glb`,
      bone: 'spine_03',
      position: [0, -0.055, -0.015],
      rotation: [0, 0, 0],
      scale: [0.58, 0.6, 0.72],
    })),
    { name: 'pads', url: `${Q}/ShoulderPads.glb`, bone: 'spine_03', position: [0, 0.13, 0], rotation: [45, 0, 0], scale: 0.28 },
  ],
  layers: {
    body: { label: 'Badan', parts: { skin: ['SuperHero_Male', 'Eyes'], hair: ['Eyebrows'] } },
    // Rambut: varian pertama = bawaan (hitam lewat pewarna `hair`). Slot bisa dikosongkan (botak / tanpa janggut).
    hair_parted: { label: 'Rambut Belah', slot: 'hair', parts: { hair: ['Hair_SimpleParted'] } },
    hair_buzzed: { label: 'Rambut Cepak', slot: 'hair', bias: 0.01, parts: { hair: ['Hair_Buzzed'] } },
    hair_long: { label: 'Rambut Panjang', slot: 'hair', parts: { hair: ['Hair_Long'] } },
    eren_hair: { label: 'Eren Hair', slot: 'hair', bias: 0.022, parts: { hair: ['eren_hair:Hair'] } },
    armin_hair: { label: 'Armin Hair', slot: 'hair', bias: 0.022, parts: { hair: ['armin_hair:Hair'] } },
    beard: { label: 'Janggut', slot: 'beard', parts: { hair: ['Hair_Beard'] } },
    // Janggut panjang: janggut UBC (kumis + rahang) + helai panjang yang disimulasikan sebagai kain (lihat `cloth`).
    beard_long: { label: 'Janggut Panjang', slot: 'beard', bias: 0.06, parts: { hair: ['Hair_Beard', 'beard_long:Hair'] } },
    // Outfit dipecah per bagian (mesh Ranger/Peasant memang terpisah), jadi bisa mix and match.
    // Badan Superhero lebih besar dari tubuh untuk outfit ini: kulit menembus beberapa cm, jadi bias 4 cm.
    ranger_torso: {
      label: 'Rompi Ranger',
      slot: 'torso',
      bias: 0.04,
      parts: { cloth: ['Male_Ranger_Body'], leather: ['Male_Ranger_Body_Belt_1', 'Male_Ranger_Body_Belt_2', 'Male_Ranger_Arms_Bracer'] },
    },
    peasant_torso: { label: 'Tunik Petani', slot: 'torso', bias: 0.04, parts: { linen: ['Male_Peasant_Body', 'Male_Peasant_Arms_1'] } },
    chainmail: { label: 'Zirah Rantai', slot: 'torso', bias: 0.05, parts: { armor: ['mail:Body', 'mail:Arms'] } },
    cuirass_leather: { bias: 0.04, label: 'Leather Cuirass', slot: 'torso', parts: { leather: ['cuirass_leather:Brown'] } },
    cuirass_metal: { bias: 0.04, label: 'Iron Cuirass', slot: 'torso', parts: { armor: ['cuirass_metal:DarkSteel'] } },
    cuirass_metal2: { bias: 0.04, label: 'Steel Cuirass', slot: 'torso', parts: { armor: ['cuirass_metal2:LightSteel'] } },
    cuirass_black: { bias: 0.04, label: 'Blackguard Cuirass', slot: 'torso', parts: { armor: ['cuirass_black:Black'], gem: ['cuirass_black:DarkRed'] } },
    cuirass_golden: { bias: 0.04, label: 'Golden Cuirass', slot: 'torso', parts: { trim: ['cuirass_golden:Golden'] } },
    // Buatan sendiri: zirah ramping mengikuti badan (lengan terbuka seperti zirah Ultimate RPG Pack).
    cuirass_lean: { bias: 0.04, label: 'Zirah Ramping', slot: 'torso', parts: { armor: ['cuirass_lean:Plate', 'fauld_lean:Plate'] } },
    // Robe: tunik Peasant + rok kain yang disimulasikan (lihat `cloth`). Robe gelap memakai kain jubah (arang).
    robe: { bias: 0.07, label: 'Jubah Pengembara', slot: 'torso', parts: { wool: ['Male_Peasant_Body', 'Male_Peasant_Arms_1', 'robe:Cloth'] } },
    robe_dark: { bias: 0.07, label: 'Jubah Compang-camping', slot: 'torso', parts: { cloak: ['Male_Peasant_Body', 'Male_Peasant_Arms_1', 'robe_tattered:Cloth'] } },
    survey_jacket: regimentJacket('Survey Corps Jacket', 'survey_crest', 'Blue', 'feather'),
    military_police_jacket: regimentJacket('Military Police Jacket', 'military_police_crest', 'Green', 'cloth'),
    garrison_jacket: regimentJacket('Garrison Jacket', 'garrison_crest', 'Red', 'gem'),
    ranger_legs: { label: 'Celana Ranger', slot: 'legs', bias: 0.04, parts: { cloth: ['Male_Ranger_Legs'] } },
    peasant_legs: { label: 'Celana Petani', slot: 'legs', bias: 0.04, parts: { wool: ['Male_Peasant_Legs'] } },
    odm_gear: {
      label: 'ODM Gear', slot: 'legs', bias: 0.045,
      parts: { linen: ['odm_gear:Trousers'], armor: ['odm_gear:Steel'], helmet: ['odm_gear:Canisters'], wool: ['odm_gear:Panels', 'survey_strap_l:Strap', 'survey_strap_r:Strap'] },
    },
    ranger_feet: { label: 'Sepatu Ranger', slot: 'feet', bias: 0.04, parts: { leather: ['Male_Ranger_Feet_Boots'] } },
    peasant_feet: { label: 'Sepatu Petani', slot: 'feet', bias: 0.04, parts: { wool: ['Male_Peasant_Feet'] } },
    survey_boots: {
      label: 'Survey Corps Boots', slot: 'feet', bias: 0.05,
      parts: { leather: ['Male_Ranger_Feet_Boots', 'survey_cuff_l:Leather', 'survey_cuff_r:Leather'], wool: ['survey_cuff_l:Cuff', 'survey_cuff_r:Cuff'] },
    },
    // Celana Ranger tetap di bawah pelat supaya celah antar pelat tidak menampakkan kulit.
    plate_legs: { label: 'Pelat Kaki', slot: 'legs', bias: 0.04, parts: { cloth: ['Male_Ranger_Legs'], armor: ['thigh_l:Plate', 'thigh_r:Plate', 'greave_l:Plate', 'greave_r:Plate'] } },
    plate_feet: { label: 'Sepatu Besi', slot: 'feet', bias: 0.04, parts: { armor: ['sabaton_l:Plate', 'sabaton_r:Plate', 'sabatontoe_l:Plate', 'sabatontoe_r:Plate', 'ankle_l:Plate', 'ankle_r:Plate'] } },
    lean_legs: { label: 'Pelat Kaki Ramping', slot: 'legs', bias: 0.04, parts: { cloth: ['Male_Ranger_Legs'], armor: ['thighlean_l:Plate', 'thighlean_r:Plate', 'greavelean_l:Plate', 'greavelean_r:Plate'] } },
    lean_feet: {
      label: 'Sepatu Besi Ramping',
      slot: 'feet',
      bias: 0.04,
      parts: { leather: ['sabatonlean_l:Leather', 'sabatonlean_r:Leather', 'sabatonleantoe_l:Leather', 'sabatonleantoe_r:Leather', 'bootlean_l:Leather', 'bootlean_r:Leather'],
      armor: ['sabatonleantoe_l:Plate', 'sabatonleantoe_r:Plate', 'bootlean_l:Plate', 'bootlean_r:Plate'] },
    },
    ranger_pauldron: { label: 'Pauldron Ranger', slot: 'shoulder', bias: 0.04, parts: { armor: ['Male_Ranger_Acc_Pauldron'] } },
    knight_pads: { label: 'Bahu Ksatria', slot: 'shoulder', parts: { armor: ['pads:Grey'] } },
    fur_mantle: { label: 'Mantel Bulu', slot: 'shoulder', bias: 0.05, parts: { wool: ['mantle:Fur'] } },
    // Bias sedikit di atas baju (0,04): jubah menempel di punggung. Lebih besar = jubah menutupi lengan dari samping.
    // Rompi yang dipas ke badan Superhero menembus item punggung; item punggung menang atas slot torso saja (`over`).
    cloak: { label: 'Cloak', slot: 'back', bias: 0.05, over: { torso: 0.15 }, parts: { cloak: ['cloak:Cloth'] } },
    survey_cloak: {
      label: 'Survey Corps Cloak', slot: 'back', bias: 0.04, over: { torso: 0.1 },
      parts: { cloak: ['survey_cloak:Cloth', 'survey_cloak:Hood'] },
      painted: { mesh: 'survey_cloak:Cloth', red: 'plume', blue: 'feather' },
    },
    quiver_bow: {
      label: 'Busur & Tabung Panah',
      slot: 'back',
      bias: 0.03,
      over: { torso: 0.15 },
      parts: { leather: ['quiver:Leather'], wood: ['quiver:Wood', 'bow:DarkWood', 'bow:LightWood'], feather: ['quiver:Feather'], linen: ['bow:White'] },
    },
    wings: { label: 'Fallen Wings', slot: 'back', bias: 0.02, over: { torso: 0.15 }, parts: { feather: ['wings:Feather', 'wings:Bone'] } },
    // Sayap malaikat memakai part `plume` (bawaan putih) supaya tidak ikut pewarna sayap gelap.
    wings_angel: { label: 'Angel Wings', slot: 'back', bias: 0.02, over: { torso: 0.15 }, parts: { plume: ['wings_angel:Feather', 'wings_angel:Bone'] } },
    wings_broken: { label: 'Broken Wings', slot: 'back', bias: 0.02, over: { torso: 0.15 }, parts: { feather: ['wings_broken:Feather'], plume: ['wings_broken:Bone'] } },
    // Varian per slot = layer terpisah. Ukuran file = jumlah layer, bukan kombinasi.
    helmet1: { bias: 0.02, hides: ['hair'], label: 'Helm Besi', slot: 'helmet', parts: { helmet: ['helmet1:Grey', 'helmet1:DarkGrey'] } },
    helmet2: { bias: 0.02, hides: ['hair'], label: 'Helm Ksatria', slot: 'helmet', parts: { helmet: ['helmet2:Grey'] } },
    helmet3: { bias: 0.02, hides: ['hair'], label: 'Helm Bangsawan', slot: 'helmet', parts: { helmet: ['helmet3:Grey', 'helmet3:Black'], trim: ['helmet3:Golden'] } },
    crown: { label: 'Mahkota', slot: 'helmet', bias: 0.03, parts: { trim: ['crown:Gold'] } },
    // Halo memakai part `trim` (emas): format sel hanya muat 16 part.
    halo: { label: 'Halo', slot: 'helmet', parts: { trim: ['halo:Gold'] } },
    hood: { label: 'Tudung', slot: 'helmet', bias: 0.05, hides: ['hair'], parts: { cloak: ['hood:Cloth', 'capelet:Cloth'] } },
    crown2: { label: 'Mahkota Rubi', slot: 'helmet', bias: 0.03, parts: { trim: ['crown2:Gold'], gem: ['crown2:Red'] } },
    // Pedang Quaternius: blade sudah mesh terpisah, sumbu lokal +Z. `at` = pangkal blade (sumber socket).
    sword: {
      label: 'Pedang',
      slot: 'weapon',
      parts: { blade: ['sword:Metal'], hilt: ['sword:Red', 'sword:Gold', 'sword:Brown'] },
      blade: { mesh: 'sword:Metal', axis: 'z', at: 0.0069, below: 'hilt', above: 'blade' },
    },
    shortsword: {
      label: 'Pedang Pendek',
      slot: 'weapon',
      parts: { blade: ['shortsword:Grey'], hilt: ['shortsword:Red', 'shortsword:Gold', 'shortsword:Brown'] },
      blade: { mesh: 'shortsword:Grey', axis: 'z', at: 0.0062, below: 'hilt', above: 'blade' },
    },
    katana: {
      label: 'Katana',
      slot: 'weapon',
      parts: { blade: ['katana:Metal'], hilt: ['katana:Black', 'katana:Golden'] },
      blade: { mesh: 'katana:Metal', axis: 'z', at: 0.0046, below: 'hilt', above: 'blade' },
    },
    // Gada: kepala kayu tetap kayu, paku + cincin di kepala (mesh Black, z >= 0.012) ikut material forge,
    // lilitan gagang (Black, z < 0.012) = hilt. Socket rune di sepanjang kepala.
    club: {
      label: 'Gada',
      slot: 'weapon',
      parts: { wood: ['club:Wood'], hilt: ['club:Black'] },
      blade: { mesh: 'club:Black', axis: 'z', at: 0.012, below: 'hilt', above: 'blade' },
    },
    // Modular Weapons Pack: Steel + LightSteel = mata senjata (ikut forge), kayu = gagang.
    axe: {
      label: 'Kapak',
      slot: 'weapon',
      parts: { blade: ['axe:Steel', 'axe:LightSteel'], wood: ['axe:DarkWood', 'axe:LightWood'] },
      blade: { mesh: 'axe:Steel', axis: 'z', at: 0.011, below: 'blade', above: 'blade' },
    },
    spear: {
      label: 'Tombak',
      slot: 'weapon',
      parts: { blade: ['spear:Steel', 'spear:LightSteel'], wood: ['spear:DarkWood', 'spear:LightWood'] },
      blade: { mesh: 'spear:Steel', axis: 'z', at: 0.057, below: 'blade', above: 'blade' },
    },
    // Palu: mesh Steel juga berisi cincin gagang (z < 0.015) = hilt; kepala = blade.
    hammer: {
      label: 'Palu Perang',
      slot: 'weapon',
      parts: { blade: ['hammer:Steel', 'hammer:LightSteel'], wood: ['hammer:DarkWood', 'hammer:LightWood'] },
      blade: { mesh: 'hammer:Steel', axis: 'z', at: 0.015, below: 'hilt', above: 'blade' },
    },
    // Sabit: mata melintang di ujung gagang, sumbu lokal X.
    scythe: {
      label: 'Sabit Maut',
      slot: 'weapon',
      parts: { blade: ['scythe:Steel', 'scythe:LightSteel'], wood: ['scythe:DarkWood', 'scythe:LightWood'] },
      blade: { mesh: 'scythe:Steel', axis: 'x', at: -0.006, below: 'blade', above: 'blade' },
    },
    claymore: {
      label: 'Claymore',
      slot: 'weapon',
      parts: { blade: ['claymore:Red', 'claymore:LightRed'], hilt: ['claymore:DarkSteel', 'claymore:Black', 'claymore:DarkBrown'] },
      blade: { mesh: 'claymore:Red', axis: 'z', at: 0.0182, below: 'blade', above: 'blade' },
    },
    sword_big: {
      label: 'Pedang Besar',
      slot: 'weapon',
      parts: { blade: ['sword_big:Steel', 'sword_big:LightSteel'], hilt: ['sword_big:DarkSteel', 'sword_big:DarkWood', 'sword_big:LightWood'] },
      blade: { mesh: 'sword_big:Steel', axis: 'z', at: 0.0146, below: 'blade', above: 'blade' },
    },
    // Pedang emas: blade ikut forge seperti pedang lain, pelindung tangan tetap berwarna hiasan (trim).
    sword_golden: {
      label: 'Pedang Emas',
      slot: 'weapon',
      parts: { blade: ['sword_golden:Gold', 'sword_golden:LightGold'], trim: ['sword_golden:DarkSteel'], hilt: ['sword_golden:DarkWood', 'sword_golden:LightWood'] },
      blade: { mesh: 'sword_golden:Gold', axis: 'z', at: 0.0088, below: 'blade', above: 'blade' },
    },
    dagger: {
      label: 'Belati',
      slot: 'weapon',
      parts: { blade: ['dagger:Steel', 'dagger:LightSteel'], hilt: ['dagger:DarkSteel', 'dagger:DarkWood', 'dagger:LightWood'] },
      blade: { mesh: 'dagger:Steel', axis: 'z', at: 0.0031, below: 'blade', above: 'blade' },
    },
    odm_blades: {
      label: 'ODM Dual Blades', slot: 'weapon', hides: ['offhand'], fx: ['blade'],
      parts: { blade: ['odm_blade_r:Blade', 'odm_blade_l:Blade'], hilt: ['odm_blade_r:Grip', 'odm_blade_l:Grip', 'odm_blade_r:Guard', 'odm_blade_l:Guard'] },
      blade: { mesh: 'odm_blade_r:Blade', axis: 'z', at: 0.10, below: 'blade', above: 'blade' },
    },
    axe_double: {
      label: 'Kapak Ganda',
      slot: 'weapon',
      parts: { blade: ['axe_double:Steel', 'axe_double:LightSteel'], wood: ['axe_double:DarkWood', 'axe_double:LightWood'] },
      blade: { mesh: 'axe_double:Steel', axis: 'z', at: 0.007, below: 'blade', above: 'blade' },
    },
    // Palu kecil: mesh Steel juga berisi pangkal gagang (z < 0.012) = hilt.
    hammer_small: {
      label: 'Palu Kecil',
      slot: 'weapon',
      parts: { blade: ['hammer_small:Steel', 'hammer_small:LightSteel'], wood: ['hammer_small:DarkWood', 'hammer_small:LightWood'] },
      blade: { mesh: 'hammer_small:Steel', axis: 'z', at: 0.012, below: 'hilt', above: 'blade' },
    },
    // Flail: gagang kayu (socket rune di sepanjang gagang atas), rantai + bola ikut forge.
    flail: {
      label: 'Flail',
      slot: 'weapon',
      parts: { blade: ['flail:Steel', 'flail:Chain', 'flail:Ball'], wood: ['flail:Wood'], hilt: ['flail:Leather'] },
      blade: { mesh: 'flail:Wood', axis: 'z', at: 0.004, below: 'wood', above: 'wood' },
      fx: ['blade'],
    },
    // Perisai (slot Off-hand): kosong di susunan bawaan. Logam = pelat (bisa diwarnai Plate), kayu = kayu.
    shield_heater: {
      label: 'Perisai Heater',
      slot: 'offhand',
      unequipped: true,
      parts: { armor: ['shield_heater:Steel', 'shield_heater:LightSteel'], wood: ['shield_heater:DarkWood', 'shield_heater:LightWood'] },
    },
    shield_heater_2: {
      label: 'Perisai Heater 2',
      slot: 'offhand',
      parts: { armor: ['shield_heater_2:Steel', 'shield_heater_2:LightSteel'], wood: ['shield_heater_2:DarkWood', 'shield_heater_2:LightWood'] },
    },
    shield_round: {
      label: 'Perisai Bundar',
      slot: 'offhand',
      parts: { armor: ['shield_round:Steel', 'shield_round:LightSteel'], wood: ['shield_round:DarkWood', 'shield_round:LightWood'] },
    },
    shield_round_2: {
      label: 'Perisai Bundar 2',
      slot: 'offhand',
      parts: { armor: ['shield_round_2:Steel', 'shield_round_2:LightSteel'], wood: ['shield_round_2:DarkWood', 'shield_round_2:LightWood'], linen: ['shield_round_2:White'] },
    },
    shield_celtic_golden: {
      label: 'Perisai Kelt',
      slot: 'offhand',
      parts: { trim: ['shield_celtic_golden:Gold', 'shield_celtic_golden:LightGold'], cloth: ['shield_celtic_golden:LightBlue'], gem: ['shield_celtic_golden:Green'] },
    },
    mikasa_short_hair: { label: 'Mikasa Hair (Short)', slot: 'hair', bias: 0.022, parts: { hair: ['mikasa_short_hair:Hair'] } },
    mikasa_long_hair: { label: 'Mikasa Hair (Long)', slot: 'hair', bias: 0.022, parts: { hair: ['mikasa_long_hair:Hair', 'mikasa_long_hair:LeftLock', 'mikasa_long_hair:RightLock'] } },
    levi_hair: { label: 'Levi Hair', slot: 'hair', bias: 0.022, parts: { hair: ['Hair_Buzzed', 'levi_hair:Hair'] } },
    mikasa_scarf: { label: 'Mikasa Red Scarf', slot: 'shoulder', bias: 0.035, parts: { gem: ['mikasa_scarf:Cloth', 'mikasa_scarf:Tail'] } },
    levi_cravat: { label: 'Levi White Cravat', slot: 'shoulder', bias: 0.035, parts: { plume: ['levi_cravat:Cloth', 'levi_cravat:Tail'] } },
    cadet_jacket: regimentJacket('Cadet Corps Jacket', 'cadet_crest'),
    ...Object.fromEntries(longCloaks.map(({ key, label, accent }) => [key, {
      label, slot: 'back', hides: ['helmet', 'hair'], bias: 0.03, over: { torso: 0.11, legs: 0.045 },
      parts: { cloak: [`${key}:Cloth`, 'hood:Cloth'] },
      painted: { mesh: `${key}:Cloth`, red: 'plume', blue: accent },
    } satisfies LayerDef])),
  },
  // Mesh outfit yang tidak dipakai (lengan Ranger bertumpuk dengan lengan badan, hood diganti helm).
  hidden: ['Male_Ranger_Arms_1', 'Male_Ranger_Arms_2', 'Male_Ranger_Head_Hood', 'Male_Peasant_Arms_2'],
  // Ramp density gelap → terang. Shape vector tetap memilih di antara glyph ini,
  // jadi tepi tetap mengikuti silhouette. Charset penuh terlalu ramai (lihat README).
  charset: '.:-=+*#%@',
  albedo: 0.5,
  minLight: 0.22,
  gamma: 1.8,
  sharpness: 2.0,
  minCoverage: 0.12,
  ambient: 0.5,
  keyLight: 3.5,
  rimLight: 1.2,
  depthStep: 4,
  pad: 1,
};

const depthVert = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying float vViewZ;
void main() {
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vViewZ = -mvPosition.z;
}`;
const depthFrag = /* glsl */ `
uniform float uNear;
uniform float uFar;
varying float vViewZ;
void main() {
  gl_FragColor = vec4(clamp((vViewZ - uNear) / (uFar - uNear), 0.0, 1.0), 0.0, 0.0, 1.0);
}`;

/**
 * Pola chainmail: cincin-cincin kecil (baris berselang setengah periode) yang menggelapkan warna di sela cincin.
 * Dihitung dari posisi bind di fragment shader, jadi menempel di permukaan. `userData.mail` = periode (unit mesh).
 */
function withMail<T extends THREE.Material>(m: T): T {
  const period = m.userData.mail as number | undefined;
  if (!period) return m;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uMail = { value: period };
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vMailPos;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMailPos = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uMail;\nvarying vec3 vMailPos;\nvoid main() {')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 q = vec2(atan(vMailPos.x, vMailPos.z) * length(vMailPos.xz), vMailPos.y) / uMail;
        q.x += 0.5 * mod(floor(q.y), 2.0);
        float ring = smoothstep(0.5, 0.2, length(fract(q) - 0.5));
        diffuseColor.rgb *= 0.5 + 0.5 * ring;`,
      );
  };
  m.customProgramCacheKey = () => `mail${period}`;
  return m;
}

function makeDepthMaterial(near: number, far: number) {
  return new THREE.ShaderMaterial({
    vertexShader: depthVert,
    fragmentShader: depthFrag,
    uniforms: { uNear: { value: near }, uFar: { value: far } },
    // Dua sisi: permukaan tipis (jubah, sayap) dilihat dari sisi belakang mesh tetap tercatat; tanpa ini badan tembus.
    side: THREE.DoubleSide,
  });
}

// Pass part id: tiap mesh dapat material ini dengan id-nya sendiri. Output = (id + 1) / 255,
// 0 = kosong. Mesh senjata yang di-split memilih id berdasarkan posisi lokal di sumbu.
const idVert = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform vec3 uAxis;
varying float vT;
#ifdef PAINTED_PART
varying vec2 vPaint;
#endif
void main() {
  #include <skinbase_vertex>
  #include <begin_vertex>
  vT = dot(position, uAxis);
  #ifdef PAINTED_PART
  vPaint = color.rb;
  #endif
  #include <skinning_vertex>
  #include <project_vertex>
}`;
const idFrag = /* glsl */ `
uniform float uBelow;
uniform float uAbove;
uniform float uAt;
varying float vT;
#ifdef PAINTED_PART
uniform vec2 uPainted;
varying vec2 vPaint;
#endif
void main() {
  float id = vT < uAt ? uBelow : uAbove;
  #ifdef PAINTED_PART
  if (vPaint.x > 0.5) id = uPainted.x;
  else if (vPaint.y > 0.5) id = uPainted.y;
  #endif
  gl_FragColor = vec4((id + 1.0) / 255.0, 0.0, 0.0, 1.0);
}`;

function makeIdMaterial(below: number, above = below, axis = new THREE.Vector3(0, 1, 0), at = 0, painted?: [number, number]) {
  return new THREE.ShaderMaterial({
    vertexShader: idVert,
    fragmentShader: idFrag,
    defines: painted === undefined ? {} : { PAINTED_PART: 1 },
    vertexColors: painted !== undefined,
    uniforms: { uAxis: { value: axis }, uAt: { value: at }, uBelow: { value: below }, uAbove: { value: above }, uPainted: { value: painted ?? [0, 0] } },
    side: THREE.DoubleSide,
  });
}

const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

export interface BakeContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  animations: THREE.AnimationClip[];
  meshes: Map<string, THREE.Object3D>;
  /** simulasi saat bake (kain, rantai flail): dipanggil tiap pose dengan clip + waktu. */
  cloth: (Cloth | Flail)[];
}

const loadAny = async (url: string): Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }> => {
  if (/\.fbx$/i.test(url)) {
    const g = await new FBXLoader().loadAsync(url);
    return { scene: g, animations: g.animations };
  }
  const gltf = await new GLTFLoader().loadAsync(url);
  return { scene: gltf.scene, animations: gltf.animations };
};

/** Nama tulang dibandingkan tanpa karakter non-alfanumerik (GLTF/FBX loader membuang ':' secara berbeda). */
const norm = (n: string) => n.replace(/[^a-z0-9]/gi, '').toLowerCase();

export async function loadModel(p: BakeParams, renderer: THREE.WebGLRenderer): Promise<BakeContext> {
  const model = await loadAny(p.modelUrl);
  const scene = new THREE.Scene();
  const root = model.scene;
  scene.add(root);
  const meshes = new Map<string, THREE.Object3D>();
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.set(o.name, o);
  });

  const boneByName = new Map<string, THREE.Bone>();
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) boneByName.set(norm(o.name), o as THREE.Bone);
  });
  for (const url of p.outfits ?? []) {
    const outfit = (await loadAny(url)).scene;
    outfit.updateMatrixWorld(true);
    const skinned: THREE.SkinnedMesh[] = [];
    outfit.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(o as THREE.SkinnedMesh);
    });
    for (const m of skinned) {
      const bones = m.skeleton.bones.map((b) => {
        const mine = boneByName.get(norm(b.name));
        if (!mine) throw new Error(`Tulang "${b.name}" dari outfit tidak ada di model`);
        return mine;
      });
      const bindMatrix = m.bindMatrix.clone();
      root.attach(m);
      m.bind(new THREE.Skeleton(bones, m.skeleton.boneInverses), bindMatrix);
      if (p.outfitInflate) {
        const g = (m.geometry = m.geometry.clone());
        const pos = g.attributes.position, nor = g.attributes.normal;
        // Inflate dalam meter dunia: bagi skala mesh supaya tidak tergantung unit file (cm vs m).
        m.updateMatrixWorld(true);
        const k = p.outfitInflate / m.matrixWorld.getMaxScaleOnAxis();
        for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * k, pos.getY(i) + nor.getY(i) * k, pos.getZ(i) + nor.getZ(i) * k);
      }
      meshes.set(m.name, m);
    }
  }

  if (p.fit) {
    const body = meshes.get(p.fit.body) as THREE.Mesh | undefined;
    if (!body) throw new Error(`fit: mesh "${p.fit.body}" tidak ada`);
    root.updateMatrixWorld(true);
    // Raycast ke geometri rest badan (bukan hasil skinning), dua sisi supaya sinar dari dalam kulit kena.
    const target = new THREE.Mesh(body.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    target.matrixWorld.copy(body.matrixWorld);
    target.matrixAutoUpdate = false;
    const ray = new THREE.Raycaster();
    ray.far = p.fit.reach;
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (const name of p.fit.meshes) {
      const m = meshes.get(name) as THREE.Mesh | undefined;
      if (!m) throw new Error(`fit: mesh "${name}" tidak ada`);
      const g = (m.geometry = m.geometry.clone());
      const pos = g.attributes.position, nor = g.attributes.normal;
      const nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
      const scale = m.matrixWorld.getMaxScaleOnAxis();
      // Verteks kembar (seam UV) digabung per posisi supaya dorongannya sama dan permukaan tidak sobek.
      const key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
      const ids = new Map<string, number>();
      const group = Array.from({ length: pos.count }, (_, i) => ids.get(key(i)) ?? (ids.set(key(i), ids.size), ids.size - 1));
      const push = new Float32Array(ids.size);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
        ray.set(v, n);
        const hit = ray.intersectObject(target, false)[0];
        // Hanya kalau sinar keluar dari dalam badan (normal permukaan searah sinar), bukan kena lengan dari luar.
        if (!hit?.face || hit.face.normal.clone().transformDirection(body.matrixWorld).dot(n) <= 0) continue;
        push[group[i]] = Math.max(push[group[i]], hit.distance + p.fit.margin);
      }
      // Dorongan dirambatkan ke tetangga (maks dengan rata-rata tetangga), supaya verteks di sela tidak tertinggal
      // di bawah kulit dan membentuk duri.
      const nb: number[][] = Array.from({ length: ids.size }, () => []);
      const idx = g.index!;
      for (let t = 0; t < idx.count; t += 3)
        for (let e = 0; e < 3; e++) {
          const a = group[idx.getX(t + e)], b = group[idx.getX(t + ((e + 1) % 3))];
          nb[a].push(b);
          nb[b].push(a);
        }
      for (let it = 0; it < p.fit.spread; it++) {
        const prev = push.slice();
        for (let gi = 0; gi < nb.length; gi++) {
          if (!nb[gi].length) continue;
          let sum = 0;
          for (const j of nb[gi]) sum += prev[j];
          push[gi] = Math.max(prev[gi], sum / nb[gi].length);
        }
      }
      for (let i = 0; i < pos.count; i++) {
        const k = push[group[i]] / scale;
        if (k) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * k, pos.getY(i) + nor.getY(i) * k, pos.getZ(i) + nor.getZ(i) * k);
      }
      g.computeBoundingSphere();
    }
  }

  for (const c of p.copies ?? []) {
    const src = meshes.get(c.from) as THREE.SkinnedMesh | undefined;
    if (!src?.isSkinnedMesh) throw new Error(`copies: mesh skinned "${c.from}" tidak ada`);
    const m = src.clone();
    m.name = c.name;
    m.geometry = src.geometry.clone();
    src.parent!.add(m);
    m.bind(src.skeleton, src.bindMatrix);
    m.updateMatrixWorld(true);
    const unit = 1 / m.matrixWorld.getMaxScaleOnAxis(); // meter → unit mesh
    if (c.inflate) {
      const pos = m.geometry.attributes.position, nor = m.geometry.attributes.normal;
      const k = c.inflate * unit;
      for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * k, pos.getY(i) + nor.getY(i) * k, pos.getZ(i) + nor.getZ(i) * k);
    }
    const mat = (src.material as THREE.Material).clone();
    if (c.mail) mat.userData.mail = c.mail * unit;
    m.material = withMail(mat);
    meshes.set(c.name, m);
  }

  const animations = [...model.animations];
  const animationRigs = new Map<string, THREE.Object3D>();
  for (const [name, ref] of Object.entries(p.animations ?? {})) {
    // `url#NamaClip` memilih clip tertentu; tanpa `#` = clip pertama di file.
    const [url, want] = ref.split('#');
    const source = await loadAny(url);
    const all = source.animations;
    const clip = (want ? all.find((c) => c.name === want) : all[0])?.clone();
    if (!clip) throw new Error(`Animasi ${ref} tidak ada`);
    clip.name = name;
    animations.push(clip);
    if (p.attachmentRig) animationRigs.set(name, source.scene);
  }
  for (const [name, o] of Object.entries(p.overlays ?? {})) {
    const clip = animations.find((c) => c.name === name);
    if (!clip) throw new Error(`Overlay: clip "${name}" tidak ada`);
    const [url, want] = o.from.split('#');
    const src = (await loadAny(url)).animations.find((c) => c.name === want);
    if (!src) throw new Error(`Overlay: clip ${o.from} tidak ada`);
    const bones = new Set(o.bones.map(norm));
    const adjust = new Map(Object.entries(o.adjust ?? {}).map(([b, r]) => [norm(b), r]));
    const isTarget = (t: THREE.KeyframeTrack) => t.name.endsWith('.quaternion') && bones.has(norm(t.name.slice(0, -11)));
    clip.tracks = clip.tracks.filter((t) => !isTarget(t));
    for (const t of src.tracks.filter(isTarget)) {
      const q = new THREE.Quaternion().fromArray(new THREE.QuaternionLinearInterpolant(t.times, t.values, 4, new Float32Array(4)).evaluate(o.at));
      const r = adjust.get(norm(t.name.slice(0, -11)));
      if (r) q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r.map(THREE.MathUtils.degToRad) as [number, number, number]))));
      clip.tracks.push(new THREE.QuaternionKeyframeTrack(t.name, [0], q.toArray()));
    }
  }

  const attachmentRoot = p.attachmentRig ? (await loadAny(p.attachmentRig)).scene : root;
  for (const a of p.attachments ?? []) {
    let bone: THREE.Object3D | undefined;
    root.traverse((o) => {
      if (!bone && norm(o.name) === norm(a.bone)) bone = o;
    });
    if (!bone) throw new Error(`Tulang "${a.bone}" tidak ada di model`);
    const acc = (await loadAny(a.url)).scene;
    const holder = new THREE.Group();
    holder.name = a.name;
    holder.add(acc);
    acc.rotation.y = THREE.MathUtils.degToRad(a.spin ?? 0);
    if (a.grip !== undefined) {
      const [gz, gx = 0] = typeof a.grip === 'number' ? [a.grip] : a.grip;
      // Mesh senjata berbagi ruang lokal. Transform node juga memuat offset bawaan Gada.
      const mesh = acc.getObjectByProperty('isMesh', true);
      if (!mesh) throw new Error(`Attachment ${a.name}: mesh grip tidak ada`);
      acc.position.sub(mesh.localToWorld(new THREE.Vector3(gx, 0, gz)));
    }
    if (a.rest) {
      // holder = ruang model (rest pose, atau frame 0 `restClip`) → ruang tulang.
      // Mixer sementara; stopAllAction mengembalikan tulang ke rest pose untuk attachment berikutnya.
      const mixer = new THREE.AnimationMixer(attachmentRoot);
      if (a.restClip) {
        const clip = animations.find((c) => c.name === a.restClip);
        if (!clip) throw new Error(`Attachment ${a.name}: clip "${a.restClip}" tidak ada`);
        mixer.clipAction(clip).play();
        mixer.setTime(0);
      }
      attachmentRoot.updateMatrixWorld(true);
      const anchor = attachmentRoot === root ? bone : attachmentRoot.getObjectByName(a.bone);
      if (!anchor) throw new Error(`Attachment ${a.name}: reference bone ${a.bone} missing`);
      holder.matrixAutoUpdate = false;
      holder.matrix.copy(anchor.matrixWorld).invert().multiply(attachmentRoot.matrixWorld);
      // position/rotation/scale di ruang model (pose itu): mis. perisai dirancang di lengan yang tergantung saat idle.
      const s = typeof a.scale === 'number' ? new THREE.Vector3().setScalar(a.scale) : new THREE.Vector3(...a.scale);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(a.rotation.map(THREE.MathUtils.degToRad) as [number, number, number])));
      const position = new THREE.Vector3(...a.position);
      const transform = new THREE.Matrix4().compose(position, q, s);
      if (a.restFit) {
        const center = attachmentRoot.worldToLocal(anchor.getWorldPosition(new THREE.Vector3()));
        const fit = new THREE.Vector3(...a.restFit);
        position.sub(center).multiply(fit).add(center);
        transform.premultiply(new THREE.Matrix4().makeScale(...a.restFit)).setPosition(position);
      }
      holder.matrix.multiply(transform);
      mixer.stopAllAction();
      mixer.uncacheRoot(attachmentRoot);
    } else {
      holder.position.fromArray(a.position);
      holder.rotation.set(...(a.rotation.map(THREE.MathUtils.degToRad) as [number, number, number]));
      if (typeof a.scale === 'number') holder.scale.setScalar(a.scale);
      else holder.scale.set(...a.scale);
    }
    bone.add(holder);
    acc.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (a.matte) (m.material as THREE.MeshStandardMaterial).metalness = 0;
      m.name = `${a.name}:${(m.material as THREE.Material).name}`;
      meshes.set(m.name, m);
    });
  }

  // Authored translations include the source rig's bone lengths. Keep only their motion around its rest pose.
  for (const clip of animations) {
    const source = animationRigs.get(clip.name);
    if (!source) continue;
    for (const track of clip.tracks) {
      if (!track.name.endsWith('.position')) continue;
      const name = track.name.slice(0, -9);
      const sourceBone = source.getObjectByName(name);
      const targetBone = boneByName.get(norm(name));
      if (!sourceBone || !targetBone) continue;
      const delta = targetBone.position.clone().sub(sourceBone.position);
      for (let i = 0; i < track.values.length; i += 3) {
        track.values[i] += delta.x;
        track.values[i + 1] += delta.y;
        track.values[i + 2] += delta.z;
      }
    }
  }

  const ctx: BakeContext = {
    renderer,
    scene,
    camera: new THREE.OrthographicCamera(),
    root,
    mixer: new THREE.AnimationMixer(root),
    animations,
    meshes,
    cloth: [],
  };
  root.updateMatrixWorld(true);
  ctx.cloth = [...(p.cloth ?? []).map((c) => new Cloth(ctx, c)), ...(p.flails ?? []).map((f) => new Flail(ctx, f))];
  return ctx;
}

export function setVisible(ctx: BakeContext, names: Set<string> | null) {
  for (const [name, m] of ctx.meshes) m.visible = names ? names.has(name) : true;
}

export function poseAt(ctx: BakeContext, clipName: string, t: number) {
  const clip = ctx.animations.find((a) => a.name === clipName);
  if (!clip) throw new Error(`Clip "${clipName}" tidak ada di model`);
  ctx.mixer.stopAllAction();
  const action = ctx.mixer.clipAction(clip);
  action.reset().play();
  ctx.mixer.setTime(t);
  ctx.root.updateMatrixWorld(true);
  for (const c of ctx.cloth) c.apply(clipName, t);
  return clip;
}

function frameCount(clip: THREE.AnimationClip, p: BakeParams) {
  return p.stillFrames ?? Math.max(1, Math.round(clip.duration * p.fps));
}

/** Detik di clip untuk frame ke-i. */
const frameTime = (clip: THREE.AnimationClip, p: BakeParams, i: number) => (p.stillFrames ? (i * clip.duration) / p.stillFrames : i / p.fps);

const viewDir = (yawDeg: number, pitchDeg: number) => {
  const yaw = THREE.MathUtils.degToRad(yawDeg);
  const pitch = THREE.MathUtils.degToRad(pitchDeg);
  return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
};

function aimCamera(cam: THREE.OrthographicCamera, dir: THREE.Vector3) {
  cam.position.copy(dir).multiplyScalar(20);
  cam.up.set(0, 1, 0);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
}

/** Framing bersama semua arah (ruang kamera; kamera selalu melihat origin dari jarak 20). */
export interface Framing {
  left: number;
  right: number;
  bottom: number;
  top: number;
  near: number;
  far: number;
  cols: number;
}

/**
 * Ukur framing dari silhouette semua frame semua clip di semua arah, lalu kunci untuk seluruh bake.
 * Satu arah: grid dipusatkan ke silhouette (paling rapat). Banyak arah: dipusatkan ke origin model,
 * supaya karakter tidak bergeser saat diputar dan mirror tetap di poros yang sama.
 */
function measureFraming(ctx: BakeContext, p: BakeParams, visible: Set<string>, yaws: number[]): Framing {
  const cam = ctx.camera;
  // Framing diukur dari hasil render (silhouette), bukan bounding box geometri:
  // bounding box skinned mesh terlalu longgar. Pass 1: frustum lebar.
  setVisible(ctx, visible);
  poseAt(ctx, Object.values(p.clips)[0], 0);
  const sphere = new THREE.Box3().setFromObject(ctx.root).getBoundingSphere(new THREE.Sphere());
  const R = sphere.radius * 2;
  const M = 512;
  const rt = new THREE.WebGLRenderTarget(M, M);
  const mat = makeDepthMaterial(0.01, 40);
  const buf = new Uint8Array(M * M * 4);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, near = Infinity, far = -Infinity;
  const r = ctx.renderer;
  r.setClearColor(0x000000, 0);
  ctx.scene.overrideMaterial = mat;
  for (const yaw of yaws) {
    aimCamera(cam, viewDir(yaw, p.pitch));
    const c0 = sphere.center.clone().applyMatrix4(cam.matrixWorldInverse);
    Object.assign(cam, { left: c0.x - R, right: c0.x + R, bottom: c0.y - R, top: c0.y + R, near: 0.01, far: 40 });
    cam.updateProjectionMatrix();
    let x0 = M, x1 = -1, y0 = M, y1 = -1, d0 = 255, d1 = 0;
    for (const clipName of Object.values(p.clips)) {
      const clip = poseAt(ctx, clipName, 0);
      const n = frameCount(clip, p);
      for (let i = 0; i < n; i++) {
        poseAt(ctx, clipName, frameTime(clip, p, i));
        r.setRenderTarget(rt);
        r.clear();
        r.render(ctx.scene, cam);
        r.readRenderTargetPixels(rt, 0, 0, M, M, buf);
        for (let y = 0; y < M; y++)
          for (let x = 0; x < M; x++) {
            const k = (y * M + x) * 4;
            if (!buf[k + 3]) continue;
            x0 = Math.min(x0, x); x1 = Math.max(x1, x);
            y0 = Math.min(y0, y); y1 = Math.max(y1, y);
            d0 = Math.min(d0, buf[k]); d1 = Math.max(d1, buf[k]);
          }
      }
    }
    if (x1 < 0) throw new Error(`Model tidak terlihat oleh kamera (yaw ${yaw})`);
    const px = (2 * R) / M;
    minX = Math.min(minX, cam.left + x0 * px);
    maxX = Math.max(maxX, cam.left + (x1 + 1) * px);
    minY = Math.min(minY, cam.bottom + y0 * px);
    maxY = Math.max(maxY, cam.bottom + (y1 + 1) * px);
    near = Math.min(near, cam.near + (d0 / 255) * (cam.far - cam.near) - 0.05);
    far = Math.max(far, cam.near + ((d1 + 1) / 255) * (cam.far - cam.near) + 0.05);
  }
  ctx.scene.overrideMaterial = null;
  r.setRenderTarget(null);
  rt.dispose();
  mat.dispose();

  if (yaws.length > 1) {
    const half = Math.max(-minX, maxX);
    minX = -half;
    maxX = half;
  }
  // Tinggi model = rows (minus padding). cols = 0 berarti lebar grid otomatis
  // mengikuti lebar silhouette; kalau diisi, grid dipaksa ke ukuran itu.
  const cellH = (maxY - minY) / (p.rows - 2 * p.pad);
  const cellW = cellH * p.cellAspect;
  let cols = p.cols > 0 ? p.cols : Math.ceil((maxX - minX) / cellW) + 2 * p.pad;
  if (yaws.length > 1 && cols % 2) cols++; // origin tepat di tengah grid, mirror tidak menggeser poros
  let w = maxX - minX + 2 * p.pad * cellW;
  let h = maxY - minY + 2 * p.pad * cellH;
  const gridAspect = (cols * p.cellAspect) / p.rows;
  if (w / h > gridAspect) h = w / gridAspect;
  else w = h * gridAspect;
  const cx = (minX + maxX) / 2;
  // Kaki menempel ke bawah grid supaya idle/walk sejajar.
  const bottom = minY - p.pad * cellH;
  return { left: cx - w / 2, right: cx + w / 2, bottom, top: bottom + h, near: Math.max(0.01, near - 0.5), far: far + 0.5, cols };
}

/** Pasang kamera (framing terkunci) + lampu untuk satu arah. Lampu ikut kamera, jadi shading konsisten antar arah. */
function setupView(ctx: BakeContext, p: BakeParams, fr: Framing, yaw: number) {
  const dir = viewDir(yaw, p.pitch);
  const cam = ctx.camera;
  aimCamera(cam, dir);
  Object.assign(cam, { left: fr.left, right: fr.right, bottom: fr.bottom, top: fr.top, near: fr.near, far: fr.far });
  cam.updateProjectionMatrix();

  // Lampu: key dari depan-atas (sisi kamera), fill lembut, rim dari belakang.
  ctx.scene.children.filter((o) => (o as THREE.Light).isLight).forEach((l) => ctx.scene.remove(l));
  ctx.scene.add(new THREE.HemisphereLight(0xfff1d6, 0x2a1d12, p.ambient));
  const key = new THREE.DirectionalLight(0xffffff, p.keyLight);
  const keyDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(35));
  key.position.copy(keyDir).multiplyScalar(10).add(new THREE.Vector3(0, 8, 0));
  ctx.scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd9a0, p.rimLight);
  rim.position.copy(dir).multiplyScalar(-10).add(new THREE.Vector3(0, 4, 0));
  ctx.scene.add(rim);
}

interface RawCells {
  /** shape vector per sel, panjang cols*rows*DIMS */
  shape: Float32Array;
  coverage: Float32Array;
  /** part id mayoritas di sel. */
  part: Uint8Array;
  depth: Uint8Array;
}

function luma(r: number, g: number, b: number) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function sampleCells(
  p: BakeParams,
  col: Uint8Array,
  dep: Uint8Array,
  ids: Uint8Array,
  W: number,
  H: number,
  levels: { lo: number; hi: number },
): RawCells {
  const sw = p.sub;
  const sh = Math.round(p.sub / p.cellAspect);
  const n = p.cols * p.rows;
  const shape = new Float32Array(n * DIMS);
  const coverage = new Float32Array(n);
  const part = new Uint8Array(n);
  const votes = new Uint16Array(MAX_PARTS + 1);
  const depth = new Uint8Array(n).fill(EMPTY_DEPTH);
  const regCount = new Float32Array(DIMS);
  const range = Math.max(1e-3, levels.hi - levels.lo);
  for (let cy = 0; cy < p.rows; cy++) {
    for (let cx = 0; cx < p.cols; cx++) {
      const ci = cy * p.cols + cx;
      let cov = 0;
      let dmin = 255;
      regCount.fill(0);
      votes.fill(0);
      for (let sy = 0; sy < sh; sy++) {
        const py = cy * sh + sy;
        const row = H - 1 - py; // readPixels bottom-up
        const ry = Math.min(REG_Y - 1, Math.floor((sy * REG_Y) / sh));
        for (let sx = 0; sx < sw; sx++) {
          const px = cx * sw + sx;
          const rx = Math.min(REG_X - 1, Math.floor((sx * REG_X) / sw));
          const ri = ry * REG_X + rx;
          regCount[ri]++;
          const i = (row * W + px) * 4;
          if (col[i + 3] < 128) continue;
          cov++;
          votes[Math.min(MAX_PARTS, ids[i])]++;
          const lum = Math.min(1, Math.max(0, (luma(col[i], col[i + 1], col[i + 2]) - levels.lo) / range));
          shape[ci * DIMS + ri] += p.minLight + (1 - p.minLight) * Math.pow(lum, p.gamma);
          if (dep[i + 3] > 0) dmin = Math.min(dmin, dep[i]);
        }
      }
      for (let ri = 0; ri < DIMS; ri++) shape[ci * DIMS + ri] /= regCount[ri];
      coverage[ci] = cov / (sw * sh);
      if (cov > 0) {
        let best = 1;
        for (let k = 2; k <= MAX_PARTS; k++) if (votes[k] > votes[best]) best = k;
        part[ci] = best - 1;
        depth[ci] = Math.min(254, Math.round(dmin / p.depthStep) * p.depthStep);
      }
    }
  }
  return { shape, coverage, part, depth };
}

export type Progress = (msg: string) => void;

/** Satu BakeFile per arah (`views`, atau `[yaw]`). Semua arah berbagi framing, depth range, dan level. */
export async function bake(ctx: BakeContext, p: BakeParams, onProgress: Progress = () => {}): Promise<BakeFile[]> {
  const allLayerMeshes = new Set(Object.values(p.layers).flatMap(layerMeshes));
  for (const h of p.hidden) allLayerMeshes.delete(h);
  const yaws = p.views?.length ? p.views : [p.yaw];
  const framing = measureFraming(ctx, p, allLayerMeshes, yaws);
  const { near, far } = framing;
  p = { ...p, cols: framing.cols };
  setupView(ctx, p, framing, yaws[0]);
  const cam = ctx.camera;

  const glyphs = await buildGlyphSet(p.charset, 'JetBrains Mono', p.cellAspect);
  if (glyphs.chars.length > MAX_SHADES) throw new Error(`charset maksimal ${MAX_SHADES} glyph`);
  const match = makeMatcher(glyphs);

  // Part id global: urutan kemunculan di layer, plus part hasil split blade.
  const parts: string[] = [];
  const partOf = new Map<string, number>();
  const addPart = (name: string) => {
    if (!parts.includes(name)) parts.push(name);
    return parts.indexOf(name);
  };
  for (const l of Object.values(p.layers)) for (const [part, ms] of Object.entries(l.parts)) for (const m of ms) partOf.set(m, addPart(part));
  const splits = new Map<string, BladeSplit>();
  for (const l of Object.values(p.layers)) if (l.blade && ctx.meshes.has(l.blade.mesh)) splits.set(l.blade.mesh, l.blade);
  for (const s of splits.values()) addPart(s.below), addPart(s.above);
  const paintedParts = new Map<string, [number, number]>();
  for (const { painted } of Object.values(p.layers)) {
    if (painted) paintedParts.set(painted.mesh, [addPart(painted.red), addPart(painted.blue)]);
  }
  if (parts.length > MAX_PARTS) throw new Error(`part maksimal ${MAX_PARTS}`);

  // Material pass id per mesh. Mesh di luar layer tetap dapat id (tidak terlihat juga).
  const idMats = new Map<THREE.Object3D, THREE.ShaderMaterial>();
  for (const [name, m] of ctx.meshes) {
    const id = partOf.get(name) ?? 0;
    const split = splits.get(name);
    idMats.set(m, split
      ? makeIdMaterial(parts.indexOf(split.below), parts.indexOf(split.above), AXES[split.axis], split.at)
      : makeIdMaterial(id, undefined, undefined, undefined, paintedParts.get(name)));
  }

  // Socket blade di ruang lokal mesh: pangkal = titik potong, ujung = ujung sumbu sisi `above`.
  type BladeLocal = { base: THREE.Vector3; tip: THREE.Vector3; mesh: THREE.Object3D };
  const bladeLocalOf = (split: BladeSplit): BladeLocal => {
    const mesh = ctx.meshes.get(split.mesh)! as THREE.Mesh;
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox!;
    const c = bb.getCenter(new THREE.Vector3());
    const base = c.clone().setComponent('xyz'.indexOf(split.axis), split.at);
    const tip = c.clone().setComponent('xyz'.indexOf(split.axis), bb.max[split.axis]);
    return { base, tip, mesh };
  };
  const project = (v: THREE.Vector3): SocketPoint => {
    const view = v.clone().applyMatrix4(cam.matrixWorldInverse);
    const ndc = v.clone().project(cam);
    const d = Math.min(254, Math.max(0, Math.round(((-view.z - near) / (far - near)) * 255)));
    const r1 = (x: number) => Math.round(x * 10) / 10;
    return [r1(((ndc.x + 1) / 2) * p.cols), r1(((1 - ndc.y) / 2) * p.rows), d];
  };
  const bladeSocket = (bladeLocal: BladeLocal): BladeSocket => {
    const mw = bladeLocal.mesh.matrixWorld;
    return { base: project(bladeLocal.base.clone().applyMatrix4(mw)), tip: project(bladeLocal.tip.clone().applyMatrix4(mw)) };
  };

  const sw = p.sub;
  const sh = Math.round(p.sub / p.cellAspect);
  const W = p.cols * sw;
  const H = p.rows * sh;
  const colorRT = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace });
  const depthRT = new THREE.WebGLRenderTarget(W, H);
  const idRT = new THREE.WebGLRenderTarget(W, H);
  // Normalisasi depth ke rentang model (bukan near/far kamera) supaya 8-bit cukup presisi.
  const depthMat = makeDepthMaterial(near, far);

  const r = ctx.renderer;
  const prevClear = r.getClearColor(new THREE.Color());
  const prevAlpha = r.getClearAlpha();
  r.setClearColor(0x000000, 0);
  const colBuf = new Uint8Array(W * H * 4);
  const plainBuf = new Uint8Array(W * H * 4);
  // Varian material tanpa tekstur warna (albedo putih) untuk pass pencahayaan murni.
  const plainMats = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const toPlain = (m: THREE.Material) => {
    const c = m.clone() as THREE.MeshStandardMaterial;
    c.map = null;
    c.color?.set(0xffffff);
    return withMail(c);
  };
  if (p.albedo < 1)
    for (const m of ctx.meshes.values()) {
      const mesh = m as THREE.Mesh;
      plainMats.set(mesh, Array.isArray(mesh.material) ? mesh.material.map(toPlain) : toPlain(mesh.material));
    }
  const depBuf = new Uint8Array(W * H * 4);
  const idBuf = new Uint8Array(W * H * 4);

  const pass = (rt: THREE.WebGLRenderTarget, buf: Uint8Array) => {
    r.setRenderTarget(rt);
    r.clear();
    r.render(ctx.scene, cam);
    r.readRenderTargetPixels(rt, 0, 0, W, H, buf);
  };
  const render = () => {
    ctx.scene.overrideMaterial = null;
    pass(colorRT, colBuf);
    if (plainMats.size) {
      const orig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
      for (const [mesh, mat] of plainMats) {
        orig.set(mesh, mesh.material);
        mesh.material = mat;
      }
      pass(colorRT, plainBuf);
      for (const [mesh, mat] of orig) mesh.material = mat;
      for (let i = 0; i < colBuf.length; i++) if ((i & 3) !== 3) colBuf[i] = plainBuf[i] + (colBuf[i] - plainBuf[i]) * p.albedo;
    }
    ctx.scene.overrideMaterial = depthMat;
    pass(depthRT, depBuf);
    ctx.scene.overrideMaterial = null;
    const orig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    for (const [m, mat] of idMats) {
      const mesh = m as THREE.Mesh;
      orig.set(mesh, mesh.material);
      mesh.material = mat;
    }
    pass(idRT, idBuf);
    for (const [mesh, mat] of orig) mesh.material = mat;
    r.setRenderTarget(null);
  };

  // Auto-levels dari pose pertama dengan susunan default (layer tanpa slot + varian pertama tiap slot), supaya
  // kontras konsisten antar frame dan tidak bergeser setiap ada item baru (mis. sayap putih atau zirah hitam).
  const seenSlot = new Set<string>();
  const defaultMeshes = new Set(
    Object.values(p.layers)
      .filter((l) => !l.slot || (!seenSlot.has(l.slot) && seenSlot.add(l.slot)))
      .flatMap(layerMeshes)
      .filter((m) => allLayerMeshes.has(m)),
  );
  setVisible(ctx, defaultMeshes);
  poseAt(ctx, Object.values(p.clips)[0], 0);
  render();
  const lums: number[] = [];
  for (let i = 0; i < W * H; i++) if (colBuf[i * 4 + 3] >= 128) lums.push(luma(colBuf[i * 4], colBuf[i * 4 + 1], colBuf[i * 4 + 2]));
  lums.sort((a, b) => a - b);
  const levels = { lo: lums[Math.floor(lums.length * 0.02)] ?? 0, hi: lums[Math.floor(lums.length * 0.98)] ?? 1 };

  const files: BakeFile[] = [];
  for (const yaw of yaws) {
    setupView(ctx, p, framing, yaw);
    const [ox, oy] = project(new THREE.Vector3(0, 0, 0));
    const out: BakeFile = {
      version: 2,
      yaw,
      origin: [ox, oy],
      model: p.modelName,
      cols: p.cols,
      rows: p.rows,
      cellAspect: p.cellAspect,
      fps: p.stillFrames ? Math.round((p.stillFrames / poseAt(ctx, Object.values(p.clips)[0], 0).duration) * 100) / 100 : p.fps,
      facing: p.facing,
      ramp: glyphs.chars.join(''),
      parts,
      layers: {},
      bakedAt: new Date().toISOString(),
      params: { ...p, modelUrl: undefined, layers: undefined },
    };

    for (const [layerKey, layer] of Object.entries(p.layers)) {
      const meshes = new Set(layerMeshes(layer));
      out.layers[layerKey] = { label: layer.label, clips: {} };
      if (layer.slot) out.layers[layerKey].slot = layer.slot;
      if (layer.hides) out.layers[layerKey].hides = layer.hides;
      if (layer.unequipped) out.layers[layerKey].unequipped = true;
      if (layer.fx) out.layers[layerKey].fx = layer.fx;
      if (layer.bias) out.layers[layerKey].bias = Math.round((layer.bias / (far - near)) * 255);
      if (layer.over) out.layers[layerKey].over = Object.fromEntries(Object.entries(layer.over).map(([k, m]) => [k, Math.round((m / (far - near)) * 255)]));
      setVisible(ctx, meshes);
      const blade = layer.blade && splits.has(layer.blade.mesh) ? bladeLocalOf(layer.blade) : null;
      for (const [clipKey, clipName] of Object.entries(p.clips)) {
        const clip = poseAt(ctx, clipName, 0);
        const n = frameCount(clip, p);
        const frames: FrameData[] = (out.layers[layerKey].clips[clipKey] = []);
        for (let f = 0; f < n; f++) {
          poseAt(ctx, clipName, frameTime(clip, p, f));
          render();
          const cells = sampleCells(p, colBuf, depBuf, idBuf, W, H, levels);
          const shade = new Uint8Array(p.cols * p.rows);
          const v = new Float32Array(DIMS);
          for (let ci = 0; ci < shade.length; ci++) {
            if (cells.coverage[ci] < p.minCoverage) {
              cells.depth[ci] = EMPTY_DEPTH;
              continue;
            }
            let m = 0;
            for (let d = 0; d < DIMS; d++) m = Math.max(m, cells.shape[ci * DIMS + d]);
            for (let d = 0; d < DIMS; d++) v[d] = m > 0 ? Math.pow(cells.shape[ci * DIMS + d] / m, p.sharpness) * m : 0;
            shade[ci] = match(v);
          }
          const frame = cropFrame(p, shade, cells);
          if (blade) frame.blade = bladeSocket(blade);
          frames.push(frame);
          if (f === 0) onProgress(`${yaw}° ${layer.label} / ${clipKey}: ${n} frame`);
          await new Promise((res) => setTimeout(res, 0));
        }
      }
    }
    files.push(out);
  }
  setupView(ctx, p, framing, yaws.includes(p.yaw) ? p.yaw : yaws[0]); // preview 3D di bake tool
  r.setClearColor(prevClear, prevAlpha);
  colorRT.dispose();
  depthRT.dispose();
  idRT.dispose();
  depthMat.dispose();
  for (const m of idMats.values()) m.dispose();
  for (const m of plainMats.values()) [m].flat().forEach((x) => x.dispose());
  return files;
}

function cropFrame(p: BakeParams, shade: Uint8Array, cells: RawCells): FrameData {
  let x0 = p.cols, y0 = p.rows, x1 = -1, y1 = -1;
  for (let y = 0; y < p.rows; y++)
    for (let x = 0; x < p.cols; x++)
      if (cells.depth[y * p.cols + x] !== EMPTY_DEPTH) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
  if (x1 < 0) return { x: 0, y: 0, w: 0, h: 0, cell: '', depth: '' };
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const depth = new Uint8Array(w * h);
  const cell = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ci = (y0 + y) * p.cols + (x0 + x);
      depth[y * w + x] = cells.depth[ci];
      cell[y * w + x] = cells.depth[ci] === EMPTY_DEPTH ? 0 : packCell(cells.part[ci], shade[ci]);
    }
  return { x: x0, y: y0, w, h, cell: b64encode(cell), depth: b64encode(depth) };
}
