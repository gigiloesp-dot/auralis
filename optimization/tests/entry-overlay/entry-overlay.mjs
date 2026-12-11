import {createEntryStabilization} from './entry-stabilization.mjs';
export function paintEntry(root,value,{close=false}={}){
 const pct=Number.isFinite(value)?Math.max(0,Math.min(close?100:99,Math.floor(value))):0;
 root.querySelector('.entry-fill').style.setProperty('--value',pct+'%');
 root.querySelector('.entry-track').setAttribute('aria-valuenow',String(pct));
 root.querySelector('.entry-number').textContent=pct+'%';
 return pct;
}
export async function inspectAndEnter({root,visit,slot,request,loadScene,installPreview,setInput,nextFrame,wait,signal}){
 const controller=createEntryStabilization({visit});
 const render=()=>paintEntry(root,controller.view().progress);
 const requireLive=()=>{if(signal?.aborted)throw new DOMException('Aborted','AbortError');};
 root.hidden=false;setInput(false);paintEntry(root,0);
 try{
  requireLive();
  const prepare=await request({op:'prepare',slot,visit});
  requireLive();
  const {epoch,area,point}=prepare;
  if(prepare.visit!==visit||typeof epoch!=='string'||!Number.isSafeInteger(prepare.seq)||
   !Number.isFinite(point?.x)||!Number.isFinite(point?.y)||!Array.isArray(prepare.field))throw Error('Entry state mismatch');
  controller.serverReady({visit,epoch});render();
  // This dependency must resolve only after real renderer/assets/input
  // initialization locally. Receiving HTTP alone is not client readiness.
  await loadScene({area,point,onProgress:(completed,total)=>{controller.clientReady({visit,completed,total});render();}});
  requireLive();
  if(!await installPreview(prepare))throw Error('Initial snapshot not installed');
  controller.clientReady({visit,completed:1,total:1});
  let ack=prepare.seq;const deadline=performance.now()+12000;
  while(performance.now()<deadline){
   requireLive();
   const snap=await request({op:'poll',slot,visit,epoch,ack,sceneReady:true});
   requireLive();
   if(snap.wait){await wait(250);continue;}
   if(snap.visit!==visit||snap.epoch!==epoch||snap.area!==area||snap.seq!==ack+1||
    !Array.isArray(snap.field)||!await installPreview(snap))throw Error('Entry snapshot changed or not installed');
   controller.snapshot({visit,epoch,sequence:snap.seq,validated:true});
   ack=snap.seq;
   render();
   if(snap.ready&&controller.view().playable){
    const active=await request({op:'activate',labEntry:1,slot,visit,epoch,ack,area,...point,seq:1});
    requireLive();
    if(!active?.self||active.area!==area||!await installPreview(active))throw Error('Final snapshot not installed');
    paintEntry(root,100,{close:true});await nextFrame();requireLive();
    root.hidden=true;setInput(true);return active;
   }
   await wait(250);
  }
  throw Error('Readiness timeout');
 }catch(error){
  controller.cancel();
  // Preserve the overlay, don't synthesize success or enable input.
  setInput(false);throw error;
 }
}
