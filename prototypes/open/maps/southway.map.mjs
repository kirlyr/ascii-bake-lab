// The Slag Road: jalan dari The Glass Nave ke The Ember Flats. Rumput mengering, lalu hangus, lalu tertutup abu. Tanahnya digambar mesin (world.mjs).
export default {
  title: 'The Slag Road', props: true,
  // k = jarak ke tepi jalan, wet = bobot The Ember Flats (0..1)
  ground: `float t=fbm(p.xz*.12+11.)*.7+vn(p.xz*1.3)*.3,burnt=smoothstep(-.05,.05,wet-.10-.40*t);
    if(m==11){hue*=mix(vec3(1.),vec3(1.22,.80,.50),smoothstep(0.,.22,wet));if(burnt>.5){m=1;d*=.62;hue=vec3(.62,.50,.47);}}
    if(m==2)hue*=mix(vec3(1.),vec3(.60,.47,.43),smoothstep(.05,.7,wet));
    if(m!=2&&k<3.)d*=mix(1.,.7,smoothstep(3.,0.,k)*wet);`,
  // Papan arah (koordinat dunia): letak tiang, tinggi, dan tulisan yang bisa ditampilkan saat tokoh dekat.
  signs: [
    { x: 9.5, z: 174, y: 3.6, r: 7, text: '↓ The Ember Flats' }, { x: 9.5, z: 174, y: 2.9, r: 7, text: '↑ The Glass Nave' },
    { x: 7, z: 296, y: 3.6, r: 7, text: '↓ The Ember Flats' }, { x: 7, z: 296, y: 2.9, r: 7, text: '↑ The Glass Nave' },
  ],
};
