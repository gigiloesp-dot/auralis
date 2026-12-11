const fs=require('node:fs');
const {join}=require('node:path');
const game=join(process.env.AURALIS_TEST_SOURCE,'game/js');
const {unpackFieldTuples}=require(join(game,'fieldTupleWire.js'));
const appearanceEnabled=process.env.S6_TEST_WIRE==='1',entityOn=false,createEntity=null;
const decode=appearanceEnabled&&require(join(game,'peerAppearanceWire.js')).decodePeerAppearance;
const peerMotionLab=process.env.AURALIS_PEER_MOTION_CLIENT_TEST==='1';
const {makePeerMotionDecoder,decodePeerMotion,peerMotionAck}=peerMotionLab?require(join(game,'peerMotionWire.js')):{};
let data;
function ensure(opts){return data??=JSON.parse(fs.readFileSync(opts.accounts,'utf8'));}
exports.health=()=>({route:'/api/session',method:'GET',tag:'health'});
exports.player=(id,opts)=>({id,username:ensure(opts).rows[opts.modes[0]][id].username});
exports.initialize=(c,i,opts)=>[{route:'/api/login',tag:'normal-login',body:{username:c.username,password:ensure(opts).password}},{route:'/api/account',method:'GET',tag:'auth-check'}];
exports.mode=()=>()=>({});
exports.beforeStage=async(clients,mode,opts,req)=>{
 const input=ensure(opts).rows[mode];
 for(let off=0;off<clients.length;off+=32)await Promise.all(clients.slice(off,off+32).map(async c=>{
  if(c.visit)await req(c,{route:'/api/world/leave',tag:'leave'});
  const src=input[c.id],t=Date.now();
  Object.assign(c,src,{seq:0,swingID:0,lastSwing:-Infinity,skillSeq:0,lastSkill:-Infinity,target:null,visit:t+'-'+(c.id+1).toString(36),rxRegion:null,pos:src.point,rev:1,chatAck:null,feedbackAck:null,prevStable:null,appearance:{seq:0,peers:new Map(),self:null},entity:entityOn?createEntity():null});
  const p={route:'/api/account',method:'GET',tag:'account-stage'};
  const r=await req(c,p);if(r.code!==200||!r.body?.slots?.[0])throw Error('fixture metadata failed: '+JSON.stringify(r.body));
  if(peerMotionLab){c.peerMotion=makePeerMotionDecoder();c.acks=0;c.deltaFrames=0;c.legacyFrames=0;c.deltaPlayers=0;c.negotiatorHttpBytes=0;c.legacyHttpBytes=0;c.deliberateDrops=0;c.recovered=0;}
  c.rev=r.body.fieldVersions?.[0]??1;
  c.character=r.body.slots[0];
  c.point={x:c.character.x,y:c.character.y};c.pos=c.point;
 }));
 // Explicit untimed cache warmup: one normal presence per map, then leaves.
 // A different cold run preserves first-request latency separately.
 if(!opts.cold){
  const oneByRegion=new Map(clients.map(c=>[c.region,c]));
  for(const c of oneByRegion.values()){
   const t=Date.now();
   const pose={route:'/api/world/presence',tag:'warmup',timeout:20000,body:{slot:1,x:c.point.x,y:c.point.y,seq:++c.seq,area:c.region,visit:c.visit,motionWire:1}};
   const r=await req(c,pose);
   if(r.code!==200||!r.body?.self)throw Error('warmup did not join '+c.region+' HTTP '+r.code+' '+JSON.stringify(r.body??r.message??'').slice(0,200));
   if(!opts.warmed?.[c.region]){
    (opts.warmed??={})[c.region]=true;
    console.log(JSON.stringify({kind:'warmup',region:c.region,firstPresenceMs:r.ms,players:r.body.players?.length,monsters:r.body.field?.length,responseBytes:r.rx,t}));
   }
   await req(c,{route:'/api/world/leave',tag:'warmup-leave'});
   c.seq=0;
  }
 }
};
exports.tick=(c,i,n,j,mode,opts)=>{
 const t=Date.now(), period=Math.max(72,+opts.period);
 if(j>2 && (j+3*i)%Math.max(3,Math.round(5000/period))===11 && !opts.noSave){
  return {route:'/api/slots/1',method:'PUT',tag:'save',body:{visit:c.visit,revision:c.rev,transaction:'diag-'+t+'-'+i,character:c.character}};
 }
 if(j>5 && (j+7*i)%Math.max(25,Math.round(18000/period))===17&&opts.chat!==false){
  return {route:'/api/world/chat',tag:'chat',body:{slot:1,visit:c.visit,text:'Nearby test '+i,channel:'local'}};
 }
 const a=j*.21+i*.12,radius=22;
 let x=c.point.x+Math.round(Math.cos(a)*radius),y=c.point.y+Math.round(Math.sin(a)*radius);
 const payload={slot:1,seq:++c.seq,area:c.region,visit:c.visit,motionWire:1,fieldTupleWire:1,...(peerMotionLab&&i%2===0?{peerMotionWire:1,peerMotionAck:peerMotionAck(c.peerMotion)}:{}),...(entityOn?{entityWire:1,entityAck:c.entity.ack()}:{}),...(appearanceEnabled?{appearanceWire:1,appearanceAck:c.appearance.seq}:{}),x,y,screenFacing:a%(2*Math.PI)-Math.PI,chatAck:c.chatAck,feedbackAck:c.feedbackAck};
 let tag='presence';
 if(c.target&&opts.movesOnly!==true){
  const target=c.target,facing=Math.atan2(target.y-c.pos.y,target.x-c.pos.x);
  if(t-c.lastSkill>=6500 && i%4===0){
   c.lastSkill=t;payload.skill={id:'archer_0',seq:++c.skillSeq,targetId:target.id,facing};tag='skill';
  } else if(t-c.lastSwing>=1400){
   c.lastSwing=t;
   const id=++c.swingID;
   payload.strike={id,target:target.id,life:target.life,facing};
   payload.swing={id,facing,index:(id-1)%3,duration:1200,impactAt:.63,age:760};tag='strike';
  }
 }
 return {route:'/api/world/presence',tag,body:payload};
};
exports.observe=(c,p,r)=>{
 let d=r.body;
 if(entityOn&&p.tag!=='save'&&p.tag!=='chat'&&d?.self){
  d=c.entity.decode(d);
  if(!d)throw Error('test client lost entity snapshot');
 }
 if(p.tag==='save'){
  if(Number.isSafeInteger(d?.revision))c.rev=d.revision;
  return d?.ok?'saved':r.code;
 }
 if(p.tag==='chat')return d?.ok?'sent':r.code;
 if(!d)return 'no-body';
 if(d?.wrongArea)return 'wrong-area';
 if(peerMotionLab&&d.self){
  if(c.id%2===0)c.negotiatorHttpBytes+=r.rx;else c.legacyHttpBytes+=r.rx;
  if(c.id%2===1&&d.peerMotion!==undefined)throw Error('Legacy client received an experimental packet');
  if(c.id%2===0&&process.env.AURALIS_PEER_MOTION_WIRE_TEST==='1'&&!Array.isArray(d.peerMotion))throw Error('Missing negotiated motion packet');
  if(d.peerMotion!==undefined){
   if(d.players.some(p=>Object.hasOwn(p,'motion')))throw Error('Motion sent twice');
   if(++c.acks%31===5){c.deliberateDrops++;c.expectFull=true;return 'lab-dropped-frame';}
   if(c.expectFull){if(d.peerMotion[0]!==0)throw Error('No full refresh after unacked frame');c.recovered++;c.expectFull=false;}
   const decoded=decodePeerMotion(c.peerMotion,d,d.players);
   if(!decoded)throw Error('Test client could not decode motion');
   d.players=decoded;c.deltaFrames++;c.deltaPlayers+=decoded.length;
  }else{
   if(d.players.some(p=>!Array.isArray(p.motion)))throw Error('Legacy motion missing');
   c.legacyFrames++;
  }
 }
 if(appearanceEnabled&&d?.self){
  if(c.appearance.self!==d.self)c.appearance={seq:0,peers:new Map(),self:d.self};
  const peers=decode(c.appearance,d);if(!peers)throw Error('test client lost appearance state');d.players=peers;
 }

 if(!d.self)return d.error||'not-joined';
 if(d.fieldTupleVersion!==undefined){
  const field=unpackFieldTuples(d);
  if(!Array.isArray(field))throw Error('test client lost negotiated tuple field stream');
  d.field=field;
 }

 if(d.position?.area){
  c.pos=d.position;
  if(d.chat?.length)c.chatAck=d.chat.at(-1)?.id??c.chatAck;
  if(d.feedback?.length)c.feedbackAck=d.feedback.at(-1)?.id??c.feedbackAck;
 }
 const list=d.field??[];const target=list.filter(x=>x.hp>0&&Math.abs(x.x-c.pos.x)<310&&Math.abs(x.y-c.pos.y)<310).sort((a,b)=>Math.hypot(a.x-c.pos.x,a.y-c.pos.y)-Math.hypot(b.x-c.pos.x,b.y-c.pos.y))[0];
 c.target=target;
 let stable={players:d.players?.map(x=>[x.name,x.classId,x.equipment]),monsters:list.map(x=>[x.id,x.hp,x.life])};
 const st=JSON.stringify(stable);
 const fr={near:d.players?.length??0,mon:list.length,stableEq:st===c.prevStable};c.prevStable=st;
 const existed=c.counts??={n:0,near:0,mon:0,stable:0,combat:0,deaths:0}
 existed.n++;existed.near+=fr.near;existed.mon+=fr.mon;existed.stable+=+fr.stableEq;
 if(p.tag==='strike'){if(d.combat?.ok)existed.combat++;if(d.combat?.killed)existed.deaths++;return d.combat?.ok?'accepted':d.combat?.reason??'ignored';}
 if(p.tag==='skill')return d.skill?.ok?'accepted':d.skill?.reason??'ignored';
 return 'joined';
};
exports.snapshot=clients=>{
 const a=clients.map(c=>c.counts).filter(Boolean);
 const result=a.reduce((n,x)=>{Object.entries(x).forEach(([k,v])=>n[k]=(n[k]??0)+v);return n;},{});
 if(peerMotionLab)for(const c of clients)for(const k of ['deltaFrames','deltaPlayers','negotiatorHttpBytes','legacyHttpBytes','legacyFrames','deliberateDrops','recovered'])result[k]=(result[k]??0)+c[k];
 for(const c of clients)c.counts=null;
 return result;
};
