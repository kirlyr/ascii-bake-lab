import * as THREE from 'three';
import { PRESETS } from '/src/bake/presets.ts';
import { loadModel, bake } from '/src/bake/bake.ts';
import { packBake, b64encode } from '/src/shared/format.ts';

const status=document.getElementById('status');
const preset=PRESETS.hero;
const selected=['body','helmet2','ranger_torso','ranger_pauldron','ranger_legs','ranger_feet','cloak','sword'];
const params={
  ...preset, rows:90, sub:4, pitch:34, views:Array.from({length:8},(_,i)=>i*45),
  stillFrames:5, layers:Object.fromEntries(selected.map(k=>[k,preset.layers[k]])),
  attachments:preset.attachments.filter(a=>['helmet2','cloak','sword'].includes(a.name)),
  cloth:preset.cloth.filter(c=>c.mesh==='cloak:Cloth'), copies:[], flails:[],
};
try{
  const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(320,320,false);renderer.outputColorSpace=THREE.SRGBColorSpace;
  const ctx=await loadModel(params,renderer);
  const views=await bake(ctx,params,message=>status.textContent=message);
  if(views.length!==8||views.some(v=>!v.layers.body.clips.walk?.length||!v.layers.body.clips.idle?.length))throw new Error('Incomplete movement bake');
  const compressed=await new Response(new Blob([packBake({views})]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  window.__movementBake=b64encode(new Uint8Array(compressed));
  status.textContent='Complete: '+Math.round(compressed.byteLength/1024)+' KB';
}catch(error){status.textContent=error.message;window.__movementError=String(error);console.error(error);}
