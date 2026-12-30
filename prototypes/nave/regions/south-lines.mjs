// Garis jalan dan lahar rute selatan. Dipakai bake (tanah, cahaya) dan runtime (batas jalan), jadi tanpa Three.js.
export const LINES = {
  9: { road: [[-90, 25], [-30, 25], [-13, 20], [-7, 9], [-12, -8], [-4, -26], [3, -44], [4, -80]], flow: [] },
  11: { road: [[-4, 60], [-3, 24], [6, 12], [10.5, 0], [10.5, -14], [10, -30], [8.5, -50], [-14, -80]], flow: [] },
  13: { road: [[-26, 90], [-26, 44], [-20, 30], [-15, 22], [-15, 8]], flow: [[19, 9], [19, 20], [27, 31], [24, 46], [34, 90]] },
};
const segd = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
export const near = (line, x, z) => Math.min(...line.slice(1).map((b, i) => segd([x, z], line[i], b)));
export function linesGlsl(id) {
  const L = LINES[id], f = (v) => v.toFixed(2), d = (l) => (l.length ? l.slice(1).map((b, i) => `d=min(d,sg(p,vec2(${l[i].map(f)}),vec2(${b.map(f)})));`).join('') : '');
  const crack = { 9: 'smoothstep(.62,.8,ek(p*.031+4.))*.0', 11: '.16+.30*smoothstep(.42,.72,ek(p*.045+4.))', 13: '.34*smoothstep(.55,.75,ek(p*.05+2.))-.1' }[id] ?? '0.';
  return `
float eh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ek(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(eh(i),eh(i+vec2(1,0)),f.x),mix(eh(i+vec2(0,1)),eh(i+1.),f.x),f.y);}
float sg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float roadD(vec2 p){float d=999.;${d(L?.road ?? [])}return d-3.1+(ek(p*.9)-.5)*.8;}
float flowD(vec2 p){p+=(vec2(ek(p*.3),ek(p*.3+7.))-.5)*3.;float d=999.;${d(L?.flow ?? [])}return d-3.4;}
// Retakan tanah: jarak ke batas antar petak, lebarnya berubah-ubah sehingga sebagian tertutup.
float crackD(vec2 p){${id === 9 ? 'return 99.;' : ''}vec2 g=(p+(vec2(ek(p*.5),ek(p*.5+9.))-.5)*2.2)/vec2(8.5,10.5),c=floor(g);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=c+vec2(x,y);float r=length((g-o-.5-(vec2(eh(o),eh(o+9.))-.5)*.8)*vec2(8.5,10.5));if(r<a){b=a;a=r;}else b=min(b,r);}
  return (b-a)*.5-(${crack})*smoothstep(1.5,4.5,roadD(p))*(${id === 13 ? 'smoothstep(-2.,14.,p.y)' : '1.'});}
float lavaD(vec2 p){return min(crackD(p),flowD(p));}
`;
}
