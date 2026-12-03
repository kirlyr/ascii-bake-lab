# Survey Corps equipment

Original procedural meshes for Attack on Titan fan equipment. This folder contains the generated glTF binaries and their Node/Three.js source.

Run `node assets/models/survey-corps/make-equipment.mjs` after installing the lab dependencies. The fitted jacket, trousers, and boots also reuse skinned Quaternius geometry from the [Modular Character Outfits pack](../quaternius-outfits/SOURCE.md).

The emblems were redrawn for the ASCII grid using officially licensed patches as visual references. The reference images are not included in the model. The cloak emblem is painted into its vertex colors so it follows the simulated cloth. The jackets share the same skinned outfit and add their own crest mesh.

- [Survey Corps](https://geemerch.com/products/attack-on-titan-scout-regiment-large-patch)
- [Military Police](https://geemerch.com/products/attack-on-titan-military-police-large-patch)
- [Garrison](https://geemerch.com/products/attack-on-titan-garrison-regiment-large-patch)
- [Cadet Corps](https://www.crunchyroll.com/news/latest/2013/6/7/cospa-prepares-attack-on-titan-military-emblem-t-shirts-and-cap)

The three long cloak variants extend the cape pattern to the calves and reuse the lab's raised [hood mesh](../hood/SOURCE.md). Their hems move with the cloth simulation while the emblem stays on the cloth. The hair, red scarf, and white cravat are modelled procedurally as separate items.
