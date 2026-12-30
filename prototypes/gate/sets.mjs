// Set karakter contoh untuk world. Bentuknya sama dengan Loadout Tavern (src/shared/loadout.ts).
export const SETS = {
  angel: {
    label: 'Fallen Angel',
    equip: { hair: 'hair_long', helmet: 'halo', torso: 'cuirass_black', shoulder: 'knight_pads', legs: 'plate_legs', feet: 'plate_feet', back: 'wings_angel', weapon: 'claymore' },
    dye: { plume: 'snow', armor: 'black', cloth: 'charcoal', trim: 'gold', hair: 'blond' }, blade: 'steel', rune: 'fire', auras: { back: 'holy' },
  },
  reaper: {
    label: 'Reaper',
    equip: { helmet: 'hood', torso: 'robe_dark', legs: 'plate_legs', feet: 'plate_feet', back: 'wings_broken', weapon: 'scythe' },
    dye: { cloak: 'royal', feather: 'indigo', plume: 'parchment', armor: 'steel', cloth: 'charcoal' }, blade: 'steel', rune: 'lightning', auras: { back: 'shadow' },
  },
  knight: {
    label: 'Red Knight',
    equip: { hair: 'hair_long', helmet: 'helmet2', torso: 'ranger_torso', shoulder: 'ranger_pauldron', legs: 'ranger_legs', feet: 'ranger_feet', back: 'cloak', weapon: 'sword' },
    dye: { cloak: 'crimson', cloth: 'charcoal', armor: 'steel', hair: 'grey' }, blade: 'steel', rune: null, auras: {},
  },
  // Penduduk desa: hanya berdiri, jadi cukup di-bake idle.
  keeper: {
    label: 'Gatekeeper', npc: true,
    equip: { hair: 'hair_long', beard: 'beard_long', torso: 'peasant_torso', legs: 'peasant_legs', feet: 'peasant_feet', back: 'cloak' },
    dye: { cloak: 'ochre', linen: 'snow', wool: 'tan', hair: 'grey' }, blade: 'steel', rune: null, auras: {},
  },
};
