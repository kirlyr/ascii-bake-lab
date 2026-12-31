// The Drowned Road: jalan dari The Glass Nave ke Rainhold. Kering di timur, makin basah ke barat. Tanahnya digambar mesin (world.mjs).
import { RAIN_GROUND } from './rainhold.map.mjs';
import { ROADS } from '../world.mjs';
import { along, smoothLine } from './ways.mjs';

export default {
  title: 'The Drowned Road', props: true,
  ground: `{vec2 w=p.xz;float s=0.;bool town=false;if(k<6.){k=9.;${along([[1.7, ...smoothLine(ROADS.find((r) => r.to === 'rainhold').line)]])}}${RAIN_GROUND}}`, // wet disediakan mesin; k dari mesin terlalu kasar untuk papan
  // Papan arah (koordinat dunia): letak tiang, tinggi, dan tulisan yang bisa ditampilkan saat tokoh dekat.
  signs: [
    { x: -143, z: 18, y: 3.6, r: 7, text: '← Rainhold' }, { x: -143, z: 18, y: 2.9, r: 7, text: 'The Glass Nave →' },
    { x: -257, z: 31, y: 3.6, r: 7, text: '← Rainhold' }, { x: -257, z: 31, y: 2.9, r: 7, text: 'The Glass Nave →' },
  ],
};
