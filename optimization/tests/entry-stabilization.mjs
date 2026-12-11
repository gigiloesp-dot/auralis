// Isolated UI-controller contract, not wired to the live client.
// Callers must supply authentic server/loader signals for the same visit.
export function createEntryStabilization({visit,now=()=>performance.now(),band=[1000,2000],gapMs=550,minFrames=4}){
 if(typeof visit!=='string'||!visit||!Array.isArray(band)||band.length!==2||band[0]<1000||band[1]>2000||band[0]>band[1]||gapMs<=0||minFrames<2)throw Error('Invalid readiness fixture');
 let server=false,client=0,epoch=null,sequence=0,from=null,last=null,frames=0,state='loading',progress=0;
 function clearSync(){from=null;last=null;frames=0;}
 function halt(){state='cancelled';clearSync();}
 function bound(event){return event?.visit===visit&&state==='loading';}
 function mode(){
  if(state!=='loading')return state;
  return server&&client===1&&frames>0?'stabilizing':'loading';
 }
 function check(at){
  if(state!=='loading'||!server||client!==1||last===null)return;
  if(at<last||at-last>gapMs||at-from>band[1]){clearSync();return;}
  if(at-from>=band[0]&&frames>=minFrames){state='ready';progress=100;}
 }
 function update(){
  if(state==='loading')progress=Math.max(progress,Math.min(99,Math.floor(60*client)+(server?25:0)+Math.min(14,frames*3)));
 }
 return {
  serverReady(event){
   if(!bound(event)||typeof event.epoch!=='string'||!event.epoch)return false;
   if(epoch!==event.epoch){clearSync();sequence=0;}
   epoch=event.epoch;server=true;update();return true;
  },
  clientReady(event){
   if(!bound(event)||!Number.isFinite(event.completed)||!Number.isFinite(event.total)||event.total<=0||event.completed<0||event.completed>event.total)return false;
   client=event.completed/event.total;if(client!==1)clearSync();update();return true;
  },
  snapshot(event){
   if(!bound(event)||!server||client!==1||event.epoch!==epoch||!event.validated||
    !Number.isSafeInteger(event.sequence)||event.sequence<=sequence)return false;
   const at=now();
   if(last!==null&&(at<last||at-last>gapMs||at-from>band[1]))clearSync();
   sequence=event.sequence;
   if(from===null)from=at;
   last=at;frames++;check(at);update();return true;
  },
  resetSynchronization(event){if(bound(event))clearSync();},
  cancel:halt,
  view(){check(now());return {state:mode(),progress,playable:state==='ready'};}
 };
}
