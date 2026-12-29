import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';

const prototypeUrl='http://127.0.0.1:5201/prototypes/courtyard/';
const screenshotDir=new URL('../../.local/workflow/courtyard-prototype/',import.meta.url);
await mkdir(screenshotDir,{recursive:true});
const targets=await (await fetch('http://127.0.0.1:9227/json/list')).json();
const page=targets.find(t=>t.type==='page');
const ws=new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
let next=0;
const pending=new Map(),errors=[];
ws.addEventListener('message',({data})=>{
  const m=JSON.parse(data);
  if(m.id){pending.get(m.id)?.(m);pending.delete(m.id);}
  if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+' '+m.params.exceptionDetails.exception?.description);
});
function cdp(method,params={}){
  return new Promise((resolve,reject)=>{
    const id=++next;pending.set(id,m=>m.error?reject(new Error(m.error.message)):resolve(m.result));
    ws.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression){
  const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description);
  return r.result.value;
}
async function screenshot(name){
  const {data}=await cdp('Page.captureScreenshot',{format:'png'});
  await writeFile(new URL(process.argv.includes('--unified')?'unified-'+name:name,screenshotDir),Buffer.from(data,'base64'));
}
async function waitFor(expression,message,attempts=170){
  for(let i=0;i<attempts;i++){if(await evaluate(expression))return;await wait(200);}
  throw new Error(message);
}
async function travel(name){
  await evaluate('Array.from(document.querySelectorAll(".destination")).find(e=>e.firstChild.textContent==='+JSON.stringify(name)+').click()');
}
async function assertTerrainFillsViewport(){
  assert.equal(await evaluate(`(()=>{
    const sample=window.__courtyard.sample, ctx=sample.getContext('2d');
    return [0,sample.width-1].every(x=>[0,sample.height-1].every(y=>{
      const [r,g,b]=ctx.getImageData(x,y,1,1).data;
      return r!==11||g!==16||b!==20;
    }));
  })()`),true,'terrain covers all four corners at maximum zoom-out');
}
try{
  await cdp('Runtime.enable');await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  if(process.argv.includes('--bake')){
    await cdp('Page.navigate',{url:prototypeUrl+'movement.html'});
    let prior='';
    for(let i=0;i<300;i++){
      const progress=await evaluate('document.getElementById("status")?.textContent');
      const error=await evaluate('window.__movementError');
      if(error)throw new Error(error);
      if(progress!==prior){console.log(progress);prior=progress;}
      if(await evaluate('Boolean(window.__movementBake)')){
        await writeFile(new URL('courtyard-hero.bake',import.meta.url),Buffer.from(await evaluate('window.__movementBake'),'base64'));
        console.log('8 directional movement bake saved.');break;
      }
      if(i===299)throw new Error('Bake timed out');
      await wait(1000);
    }
    process.exitCode=0;
  }else{
  const unified=process.argv.includes('--unified');
  await cdp('Page.navigate',{url:prototypeUrl+(unified?'unified.html':'index.html')});
  for(let i=0;i<100;i++){
    if(await evaluate('Boolean(window.__courtyard)'))break;
    if(i===99)throw new Error(await evaluate('document.querySelector("#loading")?.textContent'));
    await wait(200);
  }
  assert.equal(await evaluate('window.__courtyard.directional'),true,'8-direction walk bake loaded');
  assert.equal(await evaluate('window.__courtyard.unified'),unified,'correct hero style');
  assert.equal(await evaluate('window.__courtyard.zone'),unified?'inside':'outside','initial zone');
  assert.equal(await evaluate('window.__courtyard.zoom'),28,'wide initial zoom');
  await wait(1200);await screenshot(unified?'courtyard-wide.png':'approach-wide.png');
  await evaluate('document.getElementById("rain").click()');await wait(300);
  const heroRatio=await evaluate('(()=>{const c=document.getElementById("hero"),d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let top=c.height,bottom=0;for(let i=3;i<d.length;i+=4){if(d[i]>25){const y=Math.floor((i-3)/4/c.width);top=Math.min(top,y);bottom=Math.max(bottom,y);}}return (bottom-top+1)/c.height;})()');
  assert.ok(heroRatio>.035&&heroRatio<.115,'hero occupies proportionate height at default zoom: '+heroRatio);
  await evaluate('document.getElementById("rain").click()');
  if(process.argv.includes('--preview')){
    assert.deepEqual(errors,[]);
    console.log('Original render preview passed.');
  }else{
  const raw=await evaluate('window.__courtyard.sample.toDataURL()');
  if(!unified)await writeFile(new URL('courtyard-raw.png',screenshotDir),Buffer.from(raw.split(',')[1],'base64'));
  const start=await evaluate('window.__courtyard.player.z');
  const click=await evaluate('(()=>{const r=document.getElementById("stage").getBoundingClientRect();return {x:r.left+r.width*.55,y:r.top+r.height*.66};})()');
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...click,button:'left',clickCount:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',...click,button:'left',clickCount:1});
  const target=await evaluate('window.__courtyard.destination');
  assert.ok(target&&typeof target.x==='number'&&!target.name,'ground click sets walking target');
  for(let i=0;i<80;i++){
    if(await evaluate('!window.__courtyard.destination'))break;
    if(i===79)throw new Error('Ground target not reached');
    await wait(200);
  }
  const arrived=await evaluate('({...window.__courtyard.player})');
  assert.ok(Math.hypot(arrived.x-target.x,arrived.z-target.z)<.2,'arrived at clicked ground');
  assert.equal(await evaluate('window.__courtyard.visiting'),false,'ground click does not enter a location');
  await evaluate('document.getElementById("reset").click()');
  await evaluate('dispatchEvent(new KeyboardEvent("keydown",{key:"w"}))');await wait(1800);
  await evaluate('dispatchEvent(new KeyboardEvent("keyup",{key:"w"}))');
  assert.ok(await evaluate('window.__courtyard.player.z')<start-.5,'walk forward');
  await evaluate('for(let i=0;i<6;i++)document.getElementById("zoom-in").click()');await wait(1500);
  assert.ok(await evaluate('window.__courtyard.zoom')<12,'zoom');
  await screenshot(unified?'courtyard-close.png':'approach-close.png');
  await evaluate('document.getElementById("rain").click()');
  assert.equal(await evaluate('window.__courtyard.weather'),false);
  if(!unified){
    assert.equal(await evaluate('document.querySelectorAll(".destination").length'),3,'outside landmarks');
    await travel('Campfire');await waitFor('window.__courtyard.visiting','Campfire not reached');
    assert.equal(await evaluate('document.getElementById("visit-name").textContent'),'Campfire');
    await evaluate('document.getElementById("return").click()');await screenshot('approach-campfire.png');
    await travel('Sword in the Stone');await waitFor('window.__courtyard.visiting','Sword not reached');
    assert.equal(await evaluate('document.getElementById("visit-name").textContent'),'Sword in the Stone');
    await evaluate('document.getElementById("return").click()');await screenshot('approach-sword.png');
    await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:500,deviceScaleFactor:1,mobile:false});
    await evaluate('for(let i=0;i<16;i++)document.getElementById("zoom-out").click()');
    await waitFor('window.__courtyard.zoom>25&&window.__courtyard.zoom<38','Wide viewport did not limit zoom-out');
    await evaluate('dispatchEvent(new KeyboardEvent("keydown",{key:"d"}))');
    await waitFor('window.__courtyard.player.x===6.15&&!window.__courtyard.moving','Character did not stop at the walk boundary');
    await evaluate('dispatchEvent(new KeyboardEvent("keyup",{key:"d"}))');
    await wait(700);
    await assertTerrainFillsViewport();
    await screenshot('approach-boundary-wide.png');
    const wideZoom=await evaluate('window.__courtyard.zoom');
    assert.ok(wideZoom<37.95,'ultrawide viewport limits the maximum zoom-out');
    await evaluate(`window.sawGateThreshold=new Promise(resolve=>{
      function observe(){
        const state=window.__courtyard;
        if(state.zone==='inside'){resolve(false);return;}
        if(state.player.z<-12&&Number(document.getElementById('passage').style.opacity)>0){resolve(true);return;}
        requestAnimationFrame(observe);
      }
      requestAnimationFrame(observe);
    });void 0`);
    await travel('Castle Gate');
    await waitFor('window.__courtyard.crossing==="depart"','Gate crossing animation did not start');
    await screenshot('gate-crossing.png');
    await waitFor('window.__courtyard.zone==="inside"&&window.__courtyard.crossing===null','Castle gate did not finish opening');
    assert.equal(await evaluate('window.sawGateThreshold'),true,'hero physically passes through the gate during the fade');
    assert.ok(Math.abs(await evaluate('window.__courtyard.zoom')-wideZoom)<.05,'entering preserves wide zoom');
    await assertTerrainFillsViewport();
    assert.equal(await evaluate('document.querySelectorAll(".destination").length'),6,'interior destinations');
    await wait(800);await screenshot('castle-interior.png');
  }
  await travel('Guild Hall');await waitFor('window.__courtyard.visiting','Guild Hall not reached');
  assert.equal(await evaluate('document.getElementById("visit-name").textContent'),'Guild Hall');
  await evaluate('document.getElementById("return").click()');
  assert.equal(await evaluate('window.__courtyard.visiting'),false);
  if(!unified){
    await evaluate('for(let i=0;i<16;i++)document.getElementById("zoom-in").click()');
    await waitFor('window.__courtyard.zoom<7.05','Camera did not reach close zoom');
    await travel('Castle Gate');await waitFor('window.__courtyard.crossing==="depart"','Exit crossing animation did not start');
    await waitFor('window.__courtyard.zone==="outside"&&window.__courtyard.crossing===null','Exit did not return outside');
    assert.ok(await evaluate('window.__courtyard.zoom')<7.05,'exiting preserves close zoom');
    assert.equal(await evaluate('document.querySelectorAll(".destination").length'),3);
    await evaluate('dispatchEvent(new KeyboardEvent("keydown",{key:"w"}))');
    await waitFor('window.__courtyard.crossing==="depart"','Walking through the gate directly did not trigger passage');
    await evaluate('dispatchEvent(new KeyboardEvent("keyup",{key:"w"}))');
    await waitFor('window.__courtyard.zone==="inside"&&window.__courtyard.crossing===null','Direct walk passage did not finish');
    assert.ok(await evaluate('window.__courtyard.zoom')<7.05,'entering preserves close zoom');
    await screenshot('castle-interior-close.png');
  }else{
    await travel('Great Hall');await waitFor('window.__courtyard.visiting','Great Hall not reached');
    await evaluate('document.getElementById("return").click()');
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:412,height:850,deviceScaleFactor:1,mobile:true});
  await evaluate('document.getElementById("reset").click()');await wait(800);
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'mobile viewport fits');
  assert.equal(await evaluate('getComputedStyle(document.getElementById("touch")).display'),'grid');
  await screenshot('courtyard-mobile.png');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  assert.deepEqual(errors,[]);
  console.log('Courtyard: movement, zoom, rain, destinations and mobile layout passed.');
  if(!unified)console.log('Courtyard gate: terrain coverage, walking boundary, and wide/close zoom continuity passed.');
  }
  }
}finally{ws.close();}
