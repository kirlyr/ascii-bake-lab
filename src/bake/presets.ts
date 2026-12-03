// Preset per model. Pilih lewat /bake.html?model=<key>. Hasil disimpan ke public/baked/<key>.json.
// Varian armor/helm/senjata berikutnya cukup jadi preset baru yang menimpa `outfits` / `attachments`.
import { DEFAULT_PARAMS, type Attachment, type BakeParams, type LayerDef } from './bake';

function femaleMesh(name: string) {
  const renamed: Record<string, string> = {
    SuperHero_Male: 'Superhero_Female',
    Male_Ranger_Acc_Pauldron: 'Female_Ranger_Acc_Pauldrons',
    Male_Ranger_Feet_Boots: 'Female_Ranger_Feet',
    Male_Peasant_Arms_1: 'Female_Peasant_Arms',
  };
  return renamed[name] ?? name.replace(/^Male_/, 'Female_');
}

function fitFemaleAttachment(item: Attachment): Attachment {
  const { name, bone, rest } = item;
  if (item.grip !== undefined || name.startsWith('odm_blade_')) return item;
  if (!rest) {
    const fit = bone === 'Head' ? 0.94 : 0.86;
    const [x, y, z] = typeof item.scale === 'number' ? [item.scale, item.scale, item.scale] : item.scale;
    return { ...item, scale: typeof item.scale === 'number' ? x * fit : [x * fit, y * fit, z * fit] };
  }
  if (name.startsWith('shield_') || name === 'bow') return item;
  if (bone === 'Head') return { ...item, restFit: [0.94, 0.96, 0.94] };
  if (/^(thigh|calf|foot|ball)_/.test(bone)) return { ...item, restFit: [0.9, 0.95, 0.9] };
  if (name.startsWith('wings')) return { ...item, restFit: [0.96, 0.96, 0.92] };
  return { ...item, restFit: [0.85, 0.92, 0.91] };
}

const female: BakeParams = {
  ...DEFAULT_PARAMS,
  modelUrl: DEFAULT_PARAMS.modelUrl.replace('Superhero_Male', 'Superhero_Female'),
  modelName: 'Quaternius Universal Base Characters / Superhero_Female + Ranger outfit',
  attachmentRig: DEFAULT_PARAMS.modelUrl,
  outfits: DEFAULT_PARAMS.outfits?.map((url) => url.replace('/Male_', '/Female_')),
  fit: { meshes: ['Female_Ranger_Body'], body: 'Superhero_Female', margin: 0.015, reach: 0.12, spread: 4 },
  copies: DEFAULT_PARAMS.copies?.map((copy) => ({ ...copy, from: femaleMesh(copy.from) })),
  attachments: DEFAULT_PARAMS.attachments?.map(fitFemaleAttachment),
  hidden: DEFAULT_PARAMS.hidden.map(femaleMesh),
  layers: Object.fromEntries(Object.entries(DEFAULT_PARAMS.layers).map(([key, layer]): [string, LayerDef] => [key, {
    ...layer,
    parts: Object.fromEntries(Object.entries(layer.parts).map(([part, meshes]) => [part, meshes.map(femaleMesh)])),
  }])),
};

// Attack on Titan fan items live in separate `-aot` bakes, loaded only by the Tavern's /tavern/aot page.
export const AOT_LAYERS = [
  'eren_hair', 'armin_hair', 'mikasa_short_hair', 'mikasa_long_hair', 'levi_hair', 'mikasa_scarf', 'levi_cravat',
  'survey_cloak', 'survey_long_cloak', 'police_long_cloak', 'garrison_long_cloak',
  'survey_jacket', 'military_police_jacket', 'garrison_jacket', 'cadet_jacket', 'odm_gear', 'odm_blades', 'survey_boots',
];

/** Drop the AoT layers plus the attachments, copies and cloth that only those layers use. */
function withoutAot(p: BakeParams): BakeParams {
  const layers = Object.fromEntries(Object.entries(p.layers).filter(([key]) => !AOT_LAYERS.includes(key)));
  const owner = (mesh: string) => mesh.includes(':') ? mesh.slice(0, mesh.indexOf(':')) : null;
  const keep = new Set(Object.values(layers).flatMap((l) => Object.values(l.parts).flat()).map(owner));
  const aot = new Set(AOT_LAYERS.flatMap((k) => Object.values(p.layers[k]?.parts ?? {}).flat()).map(owner));
  const drop = (name: string | null) => name !== null && aot.has(name) && !keep.has(name);
  return {
    ...p,
    layers,
    attachments: p.attachments?.filter((a) => !drop(a.name)),
    copies: p.copies?.filter((c) => !drop(owner(c.name))),
    cloth: p.cloth?.filter((c) => !drop(owner(c.mesh))),
  };
}

const turn = {
  clips: { idle: 'idle' },
  views: Array.from({ length: 16 }, (_, i) => -22.5 * i),
  stillFrames: 12,
};

const male = withoutAot(DEFAULT_PARAMS);
const femaleBase = withoutAot(female);

export const PRESETS: Record<string, BakeParams> = {
  hero: male,
  // Putar karakter: 16 arah penuh, 12 frame idle merata sepanjang clip (napas). Tanpa mirror, karena karakter tidak
  // simetris (pauldron satu sisi, senjata di tangan kanan): mirror memindahkan item ke sisi lain saat diputar.
  'hero-turn': { ...male, ...turn },
  'hero-female': femaleBase,
  'hero-female-turn': { ...femaleBase, ...turn },
  // Full catalogue including the AoT items.
  'hero-aot': DEFAULT_PARAMS,
  'hero-aot-turn': { ...DEFAULT_PARAMS, ...turn },
  'hero-female-aot': female,
  'hero-female-aot-turn': { ...female, ...turn },
};
