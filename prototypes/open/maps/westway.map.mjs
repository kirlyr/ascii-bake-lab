// The Drowned Road: jalan dari The Glass Nave ke Rainhold. Kering di timur, makin basah ke barat. Tanahnya digambar mesin (world.mjs).
import { RAIN_GROUND } from './rainhold.map.mjs';

export default {
  title: 'The Drowned Road', props: true,
  ground: `{vec2 w=p.xz;${RAIN_GROUND}}`, // k dan wet disediakan mesin
  // Papan arah (koordinat dunia): letak tiang, tinggi, dan tulisan yang bisa ditampilkan saat tokoh dekat.
  signs: [
    { x: -143, z: 18, y: 3.6, r: 7, text: '← Rainhold' }, { x: -143, z: 18, y: 2.9, r: 7, text: 'The Glass Nave →' },
    { x: -257, z: 31, y: 3.6, r: 7, text: '← Rainhold' }, { x: -257, z: 31, y: 2.9, r: 7, text: 'The Glass Nave →' },
  ],
};
