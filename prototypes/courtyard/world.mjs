import * as THREE from 'three';

export const terrain = { halfWidth: 64, north: -64, south: 42 };
export const gateZ = { outside: -12, inside: 13.5 };

export const locations = [
  { name: 'Guild Hall', section: 'Work', x: -6, z: 1, labelX: -7.2, labelZ: 1 },
  { name: 'Tavern', section: 'Customize', x: 6, z: 1, labelX: 7.2, labelZ: 1 },
  { name: 'Library', section: 'About', x: -6, z: -8, labelX: -7.2, labelZ: -8 },
  { name: 'Raven Tower', section: 'Contact', x: 6, z: -8, labelX: 7.2, labelZ: -8 },
  { name: 'Great Hall', section: 'Home', x: 0, z: -15, labelX: 0, labelZ: -17, labelY: 5.3 },
  { name: 'Castle Gate', section: 'Exit', x: 0, z: 12, labelX: 0, labelZ: 12.8, labelY: 1.3, zone: 'outside' },
];
export const exteriorLocations = [
  { name: 'Campfire', section: 'Rest', x: -4.9, z: 3.4, labelX: -4.9, labelZ: 1.8, labelY: 1.6, description: 'The campfire outside the castle.' },
  { name: 'Sword in the Stone', section: 'Explore', x: 4.9, z: 3.4, labelX: 4.9, labelZ: 1.8, labelY: 2.4, description: 'A blade embedded in ancient stone.' },
  { name: 'Castle Gate', section: 'Enter kingdom', x: 0, z: -10.4, labelX: 0, labelZ: -12, labelY: 5.5, zone: 'inside' },
];

export function createWorld(zone='inside',sharedRenderer) {
  const outside=zone==='outside';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b1014');
  scene.fog = new THREE.FogExp2('#182027', 0.022);
  const renderer = sharedRenderer??new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const camera = new THREE.OrthographicCamera(-10, 10, 6, -6, .1, 100);
  scene.add(new THREE.HemisphereLight(0xb6c7df, 0x303024, 1.75));
  const moon = new THREE.DirectionalLight(0xb7c9eb, 2.1);
  moon.position.set(-9, 15, 5);
  moon.castShadow=true;
  Object.assign(moon.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:1,far:65});
  moon.shadow.mapSize.set(1024,1024);
  moon.shadow.bias=-.0005;
  scene.add(moon);
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: .92 });
  const stone = mat('#5d6265'), trim = mat('#848386'), wood = mat('#4b3327');
  const plaster = mat('#82705a'), roof = mat('#40362d'), roofTile=mat('#55473e'), dark = mat('#211c18'), grass = mat('#3d5143');
  const warm = new THREE.MeshBasicMaterial({ color: '#ffaf46' });
  const faint = new THREE.MeshBasicMaterial({ color: '#bd6d25' });
  const block = new THREE.BoxGeometry(1,1,1);
  function box(parent, x,y,z,w,h,d, material) {
    const object = new THREE.Mesh(block, material);
    object.position.set(x,y,z); object.scale.set(w,h,d);object.castShadow=h>.3;object.receiveShadow=true;parent.add(object);
    return object;
  }
  const ground = box(scene,0,-.28,(terrain.north+terrain.south)/2,terrain.halfWidth*2,.4,terrain.south-terrain.north,grass);
  ground.material = mat('#355945');
  let seed = 1264;
  function random() { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
  const detail = new THREE.Object3D();
  function instances(count, geometry, material, place) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    for (let i=0;i<count;i++) {
      detail.position.set(0,0,0); detail.rotation.set(0,0,0); detail.scale.set(1,1,1);
      const c = place(detail,i); detail.updateMatrix();
      mesh.setMatrixAt(i,detail.matrix); if(c) mesh.setColorAt(i,new THREE.Color(c));
    }
    mesh.receiveShadow=true;scene.add(mesh);
  }
  // Cobble geometry gives each stone real light and shadow instead of a flat text texture.
  const cobbles=[];
  for(let z=outside?-12:-18;z<14;z+=.55)for(let x=-6.8;x<6.9;x+=.67)
    if(outside?(Math.abs(x)<2.4||Math.abs(z-2)<1.2):(Math.abs(x)<4.6||Math.abs(z-1)<1.5||Math.abs(z+8)<1.5||z<-14))cobbles.push([x,z]);
  instances(cobbles.length,block,mat('#ffffff'),(o,i)=>{
    const [x,z]=cobbles[i]; o.position.set(x+(Math.round(z/.55)%2)*.22,.02+random()*.025,z);
    o.scale.set(.60+random()*.035,.12,.49+random()*.035);o.rotation.y=(random()-.5)*.06;
    return ['#41494c','#505455','#555b5b','#656867','#424849'][Math.floor(random()*5)];
  });
  const grassPositions=[];
  for(let i=0;i<1450;i++){
    const side=random()<.5?-1:1, x=side*(4.8+random()*8.7), z=-17+random()*32;
    if(outside?(Math.abs(z-2)>1.55||Math.abs(x)>6.8):Math.abs(z-1)>1.65&&Math.abs(z+8)>1.65&&z>-14) grassPositions.push([x,z]);
  }
  instances(grassPositions.length*3,new THREE.ConeGeometry(.12,.64,3),mat('#ffffff'),(o,i)=>{
    const [x,z]=grassPositions[Math.floor(i/3)];o.position.set(x+(random()-.5)*.26,.19,z+(random()-.5)*.26);
    o.scale.set(.5+random(),.6+random(),.5+random());o.rotation.set((random()-.5)*.7,random()*6,(random()-.5)*.7);
    return ['#477151','#6d916b','#385d43'][i%3];
  });
  const lights=[];
  function torch(group,x,y,z) {
    box(group,x,y-.32,z,.13,.6,.13,wood);
    box(group,x,y,z,.23,.16,.23,dark);
    const flame=new THREE.Mesh(new THREE.ConeGeometry(.16,.48,5),warm);flame.position.set(x,y+.28,z); group.add(flame);
    const inner=new THREE.Mesh(new THREE.ConeGeometry(.09,.3,5),faint);inner.position.set(x,y+.32,z+.02);group.add(inner);
    const light=new THREE.PointLight(0xffa451,11,5,2);light.position.set(x,y+.35,z+.3);group.add(light);lights.push({light,flame,base:11});
  }
  function gable(parent,w,d,h) {
    const shape=new THREE.Shape();shape.moveTo(-w/2,0);shape.lineTo(0,h);shape.lineTo(w/2,0);shape.closePath();
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false});
    const object=new THREE.Mesh(geometry,roof);object.position.set(0,4,-d/2);object.castShadow=true;object.receiveShadow=true;parent.add(object);
    for(let i=-d/2;i<d/2+.1;i+=.54){
      const left=box(parent,-w/4,4+h/2,i,w*.61,.09,.47,roofTile);left.rotation.z=Math.atan2(h,w/2);
      const right=box(parent,w/4,4+h/2,i,w*.61,.09,.47,roofTile);right.rotation.z=-Math.atan2(h,w/2);
    }
  }
  function house(location,x,z,rotation) {
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;scene.add(g);
    box(g,0,1.98,0,6.5,3.95,4.6,plaster);
    box(g,0,.38,0,6.65,.76,4.72,stone);
    gable(g,7.0,5.15,2.1);
    box(g,1.9,5.1,-1.05,.65,2.0,.65,stone);
    for(const x of [-3.19,-1.66,0,1.66,3.19])box(g,x,2.2,2.34,.12,3.45,.14,wood);
    for(const y of [.85,2.5,3.92])box(g,0,y,2.37,6.65,.15,.15,wood);
    for(const x of [-2.35,2.35]){
      const beam=box(g,x,3.2,2.38,1.7,.13,.17,wood);beam.rotation.z=x<0?.66:-.66;
      box(g,x,1.65,2.39,.81,1.09,.13,dark);
      box(g,x,1.65,2.47,.65,.90,.10,warm);
      box(g,x,1.65,2.54,.07,.93,.08,wood);box(g,x,1.65,2.54,.67,.07,.08,wood);
    }
    box(g,0,1.18,2.4,1.65,2.29,.2,trim);
    box(g,0,1.11,2.55,1.31,2.18,.17,dark);
    for(let i=-.48;i<.6;i+=.24)box(g,i,1.09,2.65,.19,2.1,.05,wood);
    box(g,0,2.55,2.58,1.9,.28,.2,wood);
    torch(g,-1.14,1.6,2.65);torch(g,1.14,1.6,2.65);
    box(g,0,.12,2.88,2,.23,.62,stone);
  }
  let gateDoor=null;
  function gateAt(z,rotation=0,grand=false){
    const gate=new THREE.Group();gate.position.z=z;gate.rotation.y=rotation;scene.add(gate);
    for(const side of [-1,1]){
      box(gate,side*7.1,2.7,0,7.4,5.4,1.5,stone);
      box(gate,side*3.95,3.5,.3,3.0,7,3,stone);
      box(gate,side*3.95,6.9,.3,3.4,.35,3.4,trim);
      for(let i=-1.25;i<=1.3;i+=.85)for(const zz of [-1.26,1.26])box(gate,side*3.95+i,7.45,.3+zz,.55,.75,.58,stone);
      for(let y=1.4;y<6.3;y+=1.8)box(gate,side*3.95,y,1.86,.32,.9,.14,dark);
      for(let y=.5;y<6.5;y+=.55){
        box(gate,side*3.95,y,1.83,2.95,.055,.09,trim);
        if(y<5.25)box(gate,side*7.3,y,.79,6.45,.055,.1,trim);
      }
      torch(gate,side*2.25,2.4,1.3);
    }
    box(gate,0,5.4,0,5.6,1.15,1.6,stone);
    const door=new THREE.Group();gate.add(door);
    box(door,0,2.3,-.55,4.5,4.6,.2,dark);
    for(let i=0;i<=10;i++){
      const a=i*Math.PI/10;
      const piece=box(gate,Math.cos(a)*2.28,2.9+Math.sin(a)*2.2,.38,.59,.52,.72,trim);
      piece.rotation.z=a-Math.PI/2;
    }
    for(let x=-1.95;x<=2.1;x+=.48)box(door,x,1.65,.15,.11,3.3,.11,wood);
    for(let y=.7;y<3.3;y+=.75)box(door,0,y,.15,4.05,.10,.11,wood);
    door.traverse(object=>{if(object.isMesh)object.castShadow=false;});
    for(let x=-10;x<=10;x+=1)box(gate,x,5.7,0,.6,.65,1.5,stone);
    if(grand){
      for(const side of [-1,1]){
        box(gate,side*8.9,4.6,-3.4,3.3,9.2,3.4,stone);
        box(gate,side*8.9,9.1,-3.4,3.65,.38,3.75,trim);
        for(let x=-1.35;x<=1.4;x+=.9)for(const zz of [-1.5,1.5])box(gate,side*8.9+x,9.6,-3.4+zz,.57,.75,.58,stone);
      }
      box(gate,0,5.2,-6.5,7.8,10.4,5.0,stone);
      box(gate,0,10.3,-6.5,8.3,.35,5.4,trim);
      for(let x=-3.5;x<3.8;x+=1.05)box(gate,x,10.8,-4.0,.65,.8,.55,stone);
      for(const x of [-2.6,0,2.6])box(gate,x,7.8,-3.95,.6,1.5,.1,dark);
    }
    return door;
  }
  if(outside){
    gateDoor=gateAt(gateZ.outside,0,true);
    // A real campfire clearing and a stone-mounted blade, both visible before the gate.
    const camp=new THREE.Group();camp.position.set(-4.9,0,1.8);scene.add(camp);
    const coal=new THREE.Mesh(new THREE.CylinderGeometry(.83,.85,.1,12),dark);camp.add(coal);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.23),stone);
      rock.position.set(Math.cos(a)*.86,.19,Math.sin(a)*.86);rock.rotation.set(i,.5,i*.3);camp.add(rock);
    }
    for(let i=0;i<5;i++){
      const log=box(camp,0,.16,0,1.22,.18,.23,wood);log.rotation.y=i*Math.PI/5;
      const flame=new THREE.Mesh(new THREE.ConeGeometry(.27+i*.035,1.15-i*.10,5),i%2?faint:warm);
      flame.position.set(Math.sin(i*2)*.22,.56,Math.cos(i*2)*.21);camp.add(flame);
      if(i===0){const light=new THREE.PointLight(0xff8837,42,10,2);light.position.set(0,1.05,0);camp.add(light);lights.push({light,flame,base:42});}
    }
    const marker=new THREE.Group();marker.position.set(4.9,0,1.8);scene.add(marker);
    const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(.93,1),stone);rock.position.y=.43;rock.scale.set(1,.68,.83);rock.castShadow=true;rock.receiveShadow=true;marker.add(rock);
    const sword=new THREE.Group();sword.position.y=.75;sword.rotation.z=-.13;marker.add(sword);
    const bladeLight=new THREE.MeshBasicMaterial({color:'#c6d1da'});
    const guardMetal=new THREE.MeshBasicMaterial({color:'#c29e54'});
    box(sword,0,.73,0,.32,1.46,.14,bladeLight);
    box(sword,0,.73,.08,.075,1.46,.025,trim);
    box(sword,0,1.46,0,1.15,.18,.25,guardMetal);
    box(sword,0,1.72,0,.18,.42,.19,wood);
    box(sword,0,1.98,0,.28,.19,.25,guardMetal);
    for(const x of [-8.4,8.4])for(let zz=-9;zz<11;zz+=3.1)box(scene,x,.3,zz,.7,.6,.8,stone);
  }else{
    house(locations[0],-9.7,1,Math.PI/3);
    house(locations[1],9.7,1,-Math.PI/3);
    house(locations[2],-9.7,-8,Math.PI/3);
    house(locations[3],9.7,-8,-Math.PI/3);
    gateAt(-19);
    // Cut away the near wall so that the following camera can see into the courtyard.
    box(scene,0,.04,gateZ.inside,5.4,.08,1.15,trim);
    for(const side of [-1,1])box(scene,side*3.2,.8,gateZ.inside,1.0,1.6,1.0,stone);
    for(const side of [-1,1])for(let z=-15;z<=13;z+=2.3)box(scene,side*13.9,.9,z,1,1.8,2.35,stone);
  }
  // Low-poly trees with irregular silhouettes, rendered through the glyph grid like the terrain.
  for(const x of [-12,-7.8,8.2,12]) for(const z of [7.8,-3.2,-14.4]){
    const h=2.8+random()*1.6;box(scene,x,h*.38,z,.3,h*.76,.3,wood);
    for(let i=0;i<3;i++){
      const t=new THREE.Mesh(new THREE.ConeGeometry((1.25-i*.22),h*.7,7),grass);
      t.position.set(x,h*.52+i*.65,z);t.rotation.y=random()*6;t.castShadow=true;t.receiveShadow=true;scene.add(t);
    }
  }
  for(const side of [-1,1])for(let i=0;i<30;i++){
    const x=side*(16+random()*12),z=-25+random()*44,h=3+random()*3;
    box(scene,x,h*.35,z,.25,h*.7,.25,wood);
    const top=new THREE.Mesh(new THREE.ConeGeometry(1+random(),h,7),grass);
    top.position.set(x,h*.8,z);top.rotation.y=random()*6;scene.add(top);
  }
  renderer.shadowMap.needsUpdate=true;
  return { scene,camera,renderer,lights,gateDoor };
}
