import '@fontsource/jetbrains-mono/700.css';
import * as THREE from 'three';
import { createWorld, locations, exteriorLocations, gateZ, terrain } from './world.mjs';
import { cellPart, cellShade, EMPTY_DEPTH, loadBake } from '/src/shared/format.ts';
import { activeLayers, composeFrame, createGrid, decodeSprite } from '/src/shared/compose.ts';
import { AsciiCanvas } from '/src/shared/ascii-canvas.ts';
import { composeTurn, normYaw, turnCols, turnSprites } from '/src/shared/turn.ts';
import { loadLoadout, materialsFor, levelOf } from '/src/shared/loadout.ts';
import { RUNES, RuneEmitter, runeSpawn } from '/src/shared/runes.ts';

const $ = (id) => document.getElementById(id);
const stage = $('stage'), worldCanvas = $('world'), heroCanvas = $('hero');
const ctx = worldCanvas.getContext('2d'), overlay = heroCanvas.getContext('2d');
const sample = document.createElement('canvas'), sampleCtx = sample.getContext('2d', {willReadFrequently:true});
const off = document.createElement('canvas');
const unified = document.documentElement.dataset.heroStyle==='unified';
const heroRaster=document.createElement('canvas'), rasterCtx=heroRaster.getContext('2d');
const heroSample=document.createElement('canvas'), heroSampleCtx=heroSample.getContext('2d',{willReadFrequently:true});
let heroColors,heroPixels;
let zone=unified?'inside':'outside';
const firstWorld=createWorld(zone);
const renderer=firstWorld.renderer,worlds=new Map([[zone,firstWorld]]);
let {scene,camera,lights,gateDoor}=firstWorld;
let activeLocations=zone==='outside'?exteriorLocations:locations;
const point = new THREE.Vector3();
const ray = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0,1,0),0);
const defaultZoom=28;
const walkSpeed=4.4;
const cameraRise=15,cameraRun=22;
const groundDepthPerUnit=Math.hypot(cameraRise,cameraRun)/cameraRise;
const terrainMargin=2;
let width=0,height=0,cols=0,rows=0,canvasScale=1;
let zoom=defaultZoom,targetZoom=defaultZoom,maxZoom=38;
const player = {x:0,z:3,yaw:180};
const follow = {x:player.x,z:player.z};
const keys = new Set();
let destination=null,near=null,visiting=false,moving=false,crossing=null;
let weather=!matchMedia('(prefers-reduced-motion: reduce)').matches;
let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
$('rain').setAttribute('aria-pressed',String(weather));
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
function walkPoint(x,z){
  return {x:clamp(x,-6.15,6.15),z:clamp(z,zone==='outside'?-10.6:-15.4,12.2)};
}

let labels=[];
function mountLabels(){
  $('locations').replaceChildren();
  labels=activeLocations.map(location=>{
  const el=document.createElement('button');
  el.className='destination';
  el.append(location.name);
  const span=document.createElement('span');span.textContent=location.section;el.append(span);
  el.addEventListener('click',()=>{if(crossing)return;destination=location; if(Math.hypot(player.x-location.x,player.z-location.z)<1.1)enter(location);});
  $('locations').append(el);return el;
  });
  $('scene-title').textContent=zone==='outside'?'Castle Approach':'Castle Courtyard';
}
mountLabels();
function switchZone(next,walkingThrough=false){
  if(next===zone)return;
  const gateOffset=gateZ[next]-gateZ[zone];
  zone=next;
  if(!worlds.has(zone))worlds.set(zone,createWorld(zone,renderer));
  ({scene,camera,lights,gateDoor}=worlds.get(zone));
  renderer.shadowMap.needsUpdate=true;
  activeLocations=zone==='outside'?exteriorLocations:locations;
  if(walkingThrough){
    // Both gate openings share the same local coordinates at the scene cut.
    player.z+=gateOffset;
    follow.z+=gateOffset;
  }else{
    Object.assign(player,{x:0,z:zone==='inside'?8:-8,yaw:zone==='inside'?180:0});
    Object.assign(follow,{x:player.x,z:player.z});
  }
  destination=null;near=null;visiting=false;moving=false;keys.clear();
  $('visit').hidden=true;
  mountLabels();cameraFrame();
}
function passageOpacity(value){$('passage').style.opacity=String(THREE.MathUtils.smoothstep(value,0,1));}
function gateOpen(amount){
  if(!gateDoor)return;
  gateDoor.position.y=4.2*amount;
  gateDoor.visible=amount<.98;
}
function beginPassage(next){
  if(crossing||next===zone)return;
  if(reduced){switchZone(next);return;}
  destination=null;near=null;keys.clear();moving=true;
  const seam=gateZ[zone]+(next==='inside'?-1.1:1.1);
  const gateDelay=zone==='outside'?.26:0;
  const duration=gateDelay+Math.hypot(player.x,player.z-seam)/walkSpeed;
  crossing={next,phase:'depart',time:0,startX:player.x,startZ:player.z,seam,gateDelay,duration};
}
function advancePassage(dt){
  const c=crossing;
  c.time+=dt;
  const north=c.next==='inside';
  player.yaw=north?180:0;
  if(c.phase==='depart'){
    const p=clamp((c.time-c.gateDelay)/(c.duration-c.gateDelay),0,1);
    moving=p>0;
    player.x=c.startX*(1-p);
    player.z=THREE.MathUtils.lerp(c.startZ,c.seam,p);
    gateOpen(clamp(c.time/.52,0,1));
    passageOpacity(1-(c.duration-c.time)/.24);
    if(c.time>=c.duration){
      switchZone(c.next,true);
      c.phase='arrive';c.time=0;c.startZ=player.z;
      gateOpen(1);
      moving=true;
    }
  }else{
    const endZ=north?8:-8;
    const duration=Math.abs(c.startZ-endZ)/walkSpeed;
    const p=clamp(c.time/duration,0,1);
    moving=p<1;
    player.z=THREE.MathUtils.lerp(c.startZ,endZ,p);
    passageOpacity(1-c.time/.28);
    gateOpen(1-THREE.MathUtils.smoothstep(p,.48,1));
    if(c.time>=duration){crossing=null;moving=false;passageOpacity(0);}
  }
}
function cancelPassage(){
  crossing=null;passageOpacity(0);
  gateOpen(0);
}
function enter(location=near){
  if(!location||crossing)return;
  if(location.zone){beginPassage(location.zone);return;}
  visiting=true;destination=null;keys.clear();moving=false;
  $('visit-name').textContent=location.name;
  $('visit-description').textContent=location.description??(location.section+' · Portfolio destination');
  $('visit').hidden=false;$('return').focus();
}
$('return').addEventListener('click',()=>{visiting=false;$('visit').hidden=true;});
$('enter').addEventListener('click',()=>enter());
$('rain').addEventListener('click',()=>{weather=!weather;$('rain').setAttribute('aria-pressed',String(weather));});
function changeZoom(delta){if(!crossing)targetZoom=clamp(targetZoom+delta,Math.min(7,maxZoom),maxZoom);}
$('zoom-in').addEventListener('click',()=>changeZoom(-3));
$('zoom-out').addEventListener('click',()=>changeZoom(3));
$('reset').addEventListener('click',()=>{cancelPassage();switchZone(unified?'inside':'outside');cancelPassage();Object.assign(player,{x:0,z:3,yaw:180});Object.assign(follow,{x:0,z:3});targetZoom=zoom=Math.min(defaultZoom,maxZoom);destination=null;keys.clear();});
stage.addEventListener('wheel',e=>{e.preventDefault();changeZoom(Math.sign(e.deltaY)*2);},{passive:false});
stage.addEventListener('click',e=>{
  if(visiting||crossing||e.target!==stage||!sprite)return;
  const rect=stage.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
  const hit=ray.ray.intersectPlane(groundPlane,new THREE.Vector3());
  if(!hit)return;
  keys.clear();
  destination=walkPoint(hit.x,hit.z);
});
const directions={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d',w:'w',a:'a',s:'s',d:'d'};
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&visiting){$('return').click();return;}
  if(visiting||crossing)return;
  const key=directions[e.key.toLowerCase()];
  if(key){e.preventDefault();keys.add(key);destination=null;}
  if(e.key.toLowerCase()==='e'&&!e.repeat){e.preventDefault();enter();}
  if(e.key==='+'||e.key==='=')changeZoom(-2);
  if(e.key==='-')changeZoom(2);
});
window.addEventListener('keyup',e=>keys.delete(directions[e.key.toLowerCase()]));
window.addEventListener('blur',()=>keys.clear());
for(const button of $('touch').querySelectorAll('button')){
  button.addEventListener('pointerdown',e=>{if(crossing)return;button.setPointerCapture(e.pointerId);keys.add(button.dataset.key);destination=null;});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>keys.delete(button.dataset.key));
}

// One typed glyph atlas; the 3D render is sampled at the character grid resolution.
const ramp=' .:-=+*xX%#@';
const colors=[
  ['#38464d','#59676e','#78878e','#a0abb0','#c5cdd0'],
  ['#33493a','#4b6651','#6a8666','#91a780','#bdcdac'],
  ['#49392f','#695444','#8e735a','#b3987b','#d3bba0'],
  ['#5a3c20','#8b591f','#c27d31','#e4a34d','#ffd283'],
];
const atlas=document.createElement('canvas'), ac=atlas.getContext('2d');
const tileW=12,tileH=20;
atlas.width=ramp.length*tileW;atlas.height=20*tileH;
let cellW=5,cellH=8.5;
function buildAtlas(){
  ac.clearRect(0,0,atlas.width,atlas.height);ac.font='700 17px "JetBrains Mono"';ac.textBaseline='middle';ac.textAlign='center';
  colors.flat().forEach((color,c)=>{ac.fillStyle=color;[...ramp].forEach((g,i)=>ac.fillText(g,i*tileW+tileW/2,c*tileH+tileH/2));});
}
function resize(){
  width=stage.clientWidth;height=stage.clientHeight;
  maxZoom=Math.min(38,2*(terrain.halfWidth-terrainMargin)*height/width);
  targetZoom=Math.min(targetZoom,maxZoom);
  zoom=Math.min(zoom,maxZoom);
  canvasScale=Math.min(devicePixelRatio||1,1.6);
  for(const canvas of [worldCanvas,heroCanvas]){canvas.width=Math.round(width*canvasScale);canvas.height=Math.round(height*canvasScale);}
  ctx.setTransform(canvasScale,0,0,canvasScale,0,0);overlay.setTransform(canvasScale,0,0,canvasScale,0,0);
  const size=width<650?5:6.1;
  cols=Math.ceil(width/size);rows=Math.ceil(height/(size*1.65));
  cellW=width/cols;cellH=height/rows;
  sample.width=cols;sample.height=rows;renderer.setSize(cols,rows,false);
}
new ResizeObserver(resize).observe(stage);
resize();
function project(x,y,z){
  point.set(x,y,z).project(camera);
  return {x:(point.x+1)*width/2,y:(1-point.y)*height/2};
}
function cameraFrame(){
  const aspect=width/height;
  const halfWidth=zoom*aspect/2,halfDepth=zoom*groundDepthPerUnit/2;
  const xLimit=terrain.halfWidth-terrainMargin-halfWidth;
  const focusX=clamp(follow.x,-xLimit,xLimit);
  const focusZ=clamp(follow.z-Math.min(zoom*.46,10),terrain.north+terrainMargin+halfDepth,terrain.south-terrainMargin-halfDepth);
  camera.left=-halfWidth;camera.right=halfWidth;camera.top=zoom/2;camera.bottom=-zoom/2;
  camera.position.set(focusX,cameraRise,focusZ+cameraRun);
  camera.lookAt(focusX,0,focusZ);
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
function paintGlyph(target,x,y,r,g,b){
  const luminance=r*.30+g*.59+b*.11;
  if(luminance<20)return;
  const theme=r>g*1.18&&r>b*1.36?3:g>r*1.015&&g>b*1.02?1:r>b*1.065?2:0;
  const value=clamp(Math.floor((luminance-15)/24),0,4);
  const glyph=clamp(Math.round((luminance-16)/9),1,ramp.length-1);
  target.drawImage(atlas,glyph*tileW,(theme*5+value)*tileH,tileW,tileH,x*cellW,y*cellH,cellW+.2,cellH+.2);
}
function drawWorld(){
  renderer.render(scene,camera);
  sampleCtx.drawImage(renderer.domElement,0,0);
  const data=sampleCtx.getImageData(0,0,cols,rows).data;
  ctx.fillStyle='#0b1014';ctx.fillRect(0,0,width,height);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const i=(y*cols+x)*4,r=data[i],g=data[i+1],b=data[i+2];
    paintGlyph(ctx,x,y,r,g,b);
  }
}
let bake,turn,grid,heroView,lo,sprite,views,rune,directional=false;
let elapsed=0,last=performance.now(),lastDraw=0;
let lastComposed=-1,lastYaw=NaN,lastClip='';
const rain=Array.from({length:160},()=>({x:Math.random(),y:Math.random(),speed:.42+Math.random()*.52}));
function drawUnifiedHero(left,top,w,h){
  // Read the baked part/shade colors as a flat raster, then sample it onto the world's actual glyph grid.
  const pixels=heroPixels.data;
  for(let i=0;i<grid.depth.length;i++){
    const offset=i*4;
    if(grid.depth[i]===EMPTY_DEPTH){pixels[offset+3]=0;continue;}
    const color=heroColors[grid.cell[i]];
    pixels[offset]=color[0];pixels[offset+1]=color[1];pixels[offset+2]=color[2];pixels[offset+3]=255;
  }
  rasterCtx.putImageData(heroPixels,0,0);
  const x0=Math.floor(left/cellW),y0=Math.floor(top/cellH);
  const nX=Math.ceil((left+w)/cellW)-x0,nY=Math.ceil((top+h)/cellH)-y0;
  heroSample.width=nX;heroSample.height=nY;
  heroSampleCtx.imageSmoothingEnabled=true;heroSampleCtx.imageSmoothingQuality='high';
  heroSampleCtx.drawImage(heroRaster,left/cellW-x0,top/cellH-y0,w/cellW,h/cellH);
  const data=heroSampleCtx.getImageData(0,0,nX,nY).data;
  overlay.fillStyle='#0b1014';
  for(let y=0;y<nY;y++)for(let x=0;x<nX;x++){
    const i=(y*nX+x)*4;
    if(data[i+3]<50)continue;
    overlay.fillRect((x+x0)*cellW,(y+y0)*cellH,cellW,cellH);
    paintGlyph(overlay,x+x0,y+y0,data[i],data[i+1],data[i+2]);
  }
}
function drawHero(dt){
  if(!sprite)return;
  const clip=moving?'walk':'idle';
  const frame=Math.floor(elapsed*(directional&&moving?8.5:bake.data.fps));
  if(frame!==lastComposed||player.yaw!==lastYaw||clip!==lastClip){
    if(directional){
      const view=views.get(normYaw(Math.round(player.yaw/45)*45));
      const [ox,oy]=view.file.origin??[view.file.cols/2,view.file.rows];
      composeFrame(view,grid,clip,frame,activeLayers(view.file,lo.equip),false,Math.round(grid.cols/2-ox),Math.round((bake.data.origin?.[1]??grid.rows)-oy));
    }else composeTurn(grid,sprite,views,player.yaw,clip,frame,lo.equip);
    lastComposed=frame;lastYaw=player.yaw;lastClip=clip;
  }
  heroView.ctx.clearRect(0,0,grid.cols*heroView.cellW,grid.rows*heroView.cellH);
  heroView.ctx.fillStyle='#0b0d10d9';
  for(let y=0;y<grid.rows;y++){
    let x=0;
    while(x<grid.cols){
      if(grid.depth[y*grid.cols+x]===EMPTY_DEPTH){x++;continue;}
      const start=x;
      while(x<grid.cols&&grid.depth[y*grid.cols+x]!==EMPTY_DEPTH)x++;
      heroView.ctx.fillRect(start*heroView.cellW,y*heroView.cellH,(x-start)*heroView.cellW,heroView.cellH);
    }
  }
  heroView.draw(grid,'material');
  if(rune){
    rune.update(dt,runeSpawn(grid,bake.data,lo.equip.weapon));
    rune.draw(heroView.ctx,grid,heroView.cellW,heroView.cellH,'rgba(0,0,0,0)');
  }
  const foot=project(player.x,0,player.z);
  const visualHeight=height*2.5/zoom;
  const size=visualHeight/(grid.rows*heroView.cellH);
  const drawW=grid.cols*heroView.cellW*size;
  const origin=bake.data.origin?.[1]??grid.rows;
  // shortcut: if the prototype bake is missing, side walking uses the main bake and other views use idle.
  const bob=!directional&&moving&&!reduced&&Math.abs(player.yaw)!==90?Math.sin(elapsed*15)*visualHeight*.008:0;
  overlay.save();overlay.translate(foot.x,foot.y);
  overlay.fillStyle='#06090ab5';overlay.beginPath();overlay.ellipse(0,0,visualHeight*.18,visualHeight*.052,0,0,Math.PI*2);overlay.fill();
  overlay.imageSmoothingEnabled=false;
  if(!unified)overlay.drawImage(off,-drawW/2,-origin*heroView.cellH*size+bob,drawW,visualHeight);
  overlay.restore();
  if(unified)drawUnifiedHero(foot.x-drawW/2,foot.y-origin*heroView.cellH*size+bob,drawW,visualHeight);
}
function drawWeather(dt){
  if(!weather||reduced)return;
  overlay.save();overlay.font='700 12px "JetBrains Mono"';overlay.fillStyle='#a2bed34f';
  for(const drop of rain){
    drop.x-=dt*.12;drop.y+=dt*drop.speed;
    if(drop.y>1){drop.y-=1;drop.x=Math.random();}
    if(drop.x<0)drop.x+=1;
    overlay.fillText('/',drop.x*width,drop.y*height);
  }
  overlay.restore();
}
function drawDestination(){
  if(!destination)return;
  const target=project(destination.x,.03,destination.z);
  overlay.save();
  overlay.strokeStyle='#d4a64a';overlay.lineWidth=1.2;
  overlay.beginPath();overlay.ellipse(target.x,target.y,10,5,0,0,Math.PI*2);overlay.stroke();
  overlay.beginPath();overlay.moveTo(target.x-4,target.y);overlay.lineTo(target.x+4,target.y);
  overlay.moveTo(target.x,target.y-3);overlay.lineTo(target.x,target.y+3);overlay.stroke();
  overlay.restore();
}
function update(dt){
  if(visiting)return;
  if(crossing)advancePassage(dt);
  else{
  let dx=Number(keys.has('d'))-Number(keys.has('a')),dz=Number(keys.has('s'))-Number(keys.has('w'));
  if(destination){
    dx=destination.x-player.x;dz=destination.z-player.z;
    if(Math.hypot(dx,dz)<.18){const reached=destination;destination=null;if(reached.name)enter(reached);dx=dz=0;}
  }
  moving=!!(dx||dz)||!!crossing;
  if(moving&&!crossing){
    const d=Math.hypot(dx,dz);
    const step=Math.min(walkSpeed*dt,d);
    const next=walkPoint(player.x+dx/d*step,player.z+dz/d*step);
    moving=player.x!==next.x||player.z!==next.z;
    Object.assign(player,next);
    player.yaw=normYaw(Math.round(Math.atan2(-dx,dz)*180/Math.PI/22.5)*22.5);
    if(Math.abs(player.x)<1.1){
      if(zone==='outside'&&dz<0&&player.z<=-10.4)beginPassage('inside');
      if(zone==='inside'&&dz>0&&player.z>=12)beginPassage('outside');
    }
  }
  }
  const ease=reduced?1:1-Math.exp(-dt*7);
  follow.x+=(player.x-follow.x)*ease;follow.z+=(player.z-follow.z)*ease;
  zoom+=(targetZoom-zoom)*ease;
  near=crossing?null:(activeLocations.find(l=>Math.hypot(l.x-player.x,l.z-player.z)<1.45)??null);
  $('enter').disabled=!near;
  $('prompt').textContent=crossing?(crossing.next==='inside'?'Entering the castle…':'Leaving the castle…'):destination?(destination.name?'Travelling to '+destination.name:'Walking to marked spot'):near?'E · Enter '+near.name:'Click the ground to walk.';
  $('position').textContent='Zoom '+Math.round(defaultZoom/zoom*100)+'%';
}
function frame(now){
  requestAnimationFrame(frame);
  if(now-lastDraw<1000/24)return;
  const dt=Math.min(.08,(now-last)/1000);last=now;lastDraw=now;
  if(!reduced)elapsed+=dt;
  update(dt);cameraFrame();
  lights.forEach(({light,flame,base},i)=>{
    light.intensity=base+(reduced?0:Math.sin(elapsed*7+i)*base*.11);
    flame.scale.y=1+(reduced?0:Math.sin(elapsed*11+i)*.12);
  });
  drawWorld();overlay.clearRect(0,0,width,height);drawDestination();drawHero(dt);drawWeather(dt);
  for(const [i,location] of activeLocations.entries()){
    const screen=project(location.labelX,location.labelY??3.5,location.labelZ);
    labels[i].style.left=screen.x+'px';labels[i].style.top=screen.y+'px';
    labels[i].hidden=!!crossing||screen.x<45||screen.x>width-45||screen.y<45||screen.y>height;
    labels[i].classList.toggle('near',near===location);
  }
}
async function start(){
  await document.fonts.load('700 17px "JetBrains Mono"');buildAtlas();
  const movement=await loadBake('./courtyard-hero.bake').catch(()=>null);
  if(movement){
    directional=true;
    turn=movement;bake={data:movement.data.views[0],planes:movement.planes};
  }else [bake,turn]=await Promise.all([loadBake('/baked/hero.bake'),loadBake('/baked/hero-turn.bake')]);
  if(!bake||!turn)throw new Error('Hero bake unavailable.');
  lo=loadLoadout(bake.data,{
    equip:{hair:'hair_long',helmet:'helmet2',torso:'ranger_torso',shoulder:'ranger_pauldron',legs:'ranger_legs',feet:'ranger_feet',back:'cloak',weapon:'sword',offhand:null},
    dye:{cloak:'crimson',cloth:'charcoal',armor:'steel',hair:'grey'},blade:'steel',rune:'fire',
  });
  sprite=decodeSprite(bake.data,bake.planes);views=turnSprites(turn.data,turn.planes);
  grid=createGrid(turnCols(bake.data,turn.data)*2,bake.data.rows);
  heroView=new AsciiCanvas(off,bake.data.cellAspect,8,'rgba(0,0,0,0)');
  heroView.resize(grid.cols,grid.rows);
  const materials=materialsFor(bake.data,lo);
  heroView.setLook({parts:bake.data.parts,ramp:bake.data.ramp,materials});
  if(unified){
    heroRaster.width=grid.cols;heroRaster.height=grid.rows;heroPixels=rasterCtx.createImageData(grid.cols,grid.rows);
    heroColors=Array.from({length:256},(_,id)=>{
      const stops=(materials[bake.data.parts[cellPart(id)]]?.colors??['#4a3b2a','#ead9b5']).map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
      const t=clamp(cellShade(id)/(bake.data.ramp.length-1),0,1)*(stops.length-1);
      const from=Math.floor(t),to=Math.min(from+1,stops.length-1);
      return stops[from].map((v,i)=>Math.round(v+(stops[to][i]-v)*(t-from)));
    });
  }
  rune=!reduced&&lo.rune?new RuneEmitter(RUNES[lo.rune],levelOf(lo,'rune')):null;
  $('loading').hidden=true;
  window.__courtyard={player, sample, directional, unified, get zone(){return zone;},get zoom(){return zoom;},get weather(){return weather;},get near(){return near?.name;},get moving(){return moving;},get visiting(){return visiting;},get destination(){return destination;},get crossing(){return crossing?.phase??null;}};
  requestAnimationFrame(frame);
}
start().catch(error=>{$('loading').textContent=error.message;console.error(error);});
