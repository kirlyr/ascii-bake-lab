// The Frost Steps: jalan dari The Glass Nave ke The Broken Span. Reruntuhan, lalu embun beku, lalu salju. Tanahnya digambar mesin (world.mjs).
import { ROADS } from '../world.mjs';
import { TRAIL } from './span.map.mjs';
const line = ROADS.find((r) => r.to === 'span').line.slice(3), n = line.length;
/** Jarak ke tepi jalan dihitung tepat di sini; k dari mesin terlalu kasar (titik tanah tiap 3,2 unit) untuk jejak kaki. */
const NEAR = `if(k<6.){k=9.;vec2 R[${n}]=vec2[](${line.map((v) => `vec2(${v.map((c) => c.toFixed(1)).join()})`).join()});for(int i=1;i<${n};i++){vec2 a=R[i]-R[i-1],b=p.xz-R[i-1];k=min(k,length(b-a*clamp(dot(b,a)/dot(a,a),0.,1.))-1.7);}}`;

export default {
  title: 'The Frost Steps', props: true,
  // Embun beku merambat di batu dan rumput sebelum salju menutup; di salju, jalan tinggal jejak kaki.
  ground: `if(m==16){${NEAR}${TRAIL}}else{float f=smoothstep(.0,.35,wet)*smoothstep(.30,.62,fbm(p.xz*.42+2.)+.30*wet+(h21(floor(p.xz*6.))-.5)*.16);if(m==2){d*=.8;hue=mix(hue,vec3(1.04,1.08,1.14),f);}else{d=mix(d,.62+.35*d,f);hue=mix(hue,m==11?vec3(1.12,1.10,1.26):vec3(1.14,1.18,1.26),f*.85);}}`,
  // Papan arah (koordinat dunia).
  signs: [
    { x: 98, z: -84, y: 3.6, r: 7, text: '← The Broken Span' }, { x: 98, z: -84, y: 2.9, r: 7, text: 'The Glass Nave →' },
    { x: -34, z: -296, y: 3.6, r: 7, text: '← The Broken Span' }, { x: -34, z: -296, y: 2.9, r: 7, text: 'The Glass Nave →' },
  ],
};
