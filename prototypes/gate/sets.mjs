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
  // Tokoh bawaan situs: sama dengan SITE_LOADOUT di ascii-portfolio (src/site-loadout.ts). Dipakai intro portfolio.
  site: {
    label: 'Site Hero',
    equip: { hair: 'hair_long', beard: 'beard', torso: 'ranger_torso', legs: 'ranger_legs', feet: 'ranger_feet', shoulder: 'ranger_pauldron', back: 'cloak', helmet: 'crown', weapon: 'flail', offhand: 'shield_round' },
    dye: { cloth: 'charcoal', leather: 'raven', linen: 'parchment', wool: 'moss', armor: 'black', helmet: 'iron', trim: 'gold', cloak: 'raven', feather: 'snow', plume: 'snow', hair: 'black' }, blade: 'bloodiron', rune: 'blood',
    auras: { weapon: 'shadow', offhand: 'venom', helmet: 'holy', shoulder: 'frost' }, levels: { helmet: 1, rune: 1 },
  },
  // Hanya ada versi per item (?layers): bukti bahwa susunan baru tidak perlu bake baru.
  mixed: {
    label: 'Mixed Set',
    equip: { hair: 'hair_long', torso: 'cuirass_black', shoulder: 'knight_pads', legs: 'ranger_legs', feet: 'plate_feet', back: 'wings_broken', weapon: 'sword', offhand: 'shield_round' },
    dye: { armor: 'steel', cloth: 'charcoal', hair: 'blond', plume: 'parchment' }, blade: 'gold', rune: 'lightning', auras: {},
  },
  // Penduduk desa: hanya berdiri, jadi cukup di-bake idle.
  keeper: {
    label: 'Gatekeeper', npc: true,
    equip: { hair: 'hair_long', beard: 'beard_long', torso: 'peasant_torso', legs: 'peasant_legs', feet: 'peasant_feet', back: 'cloak' },
    dye: { cloak: 'ochre', linen: 'snow', wool: 'tan', hair: 'grey' }, blade: 'steel', rune: null, auras: {},
  },
};
