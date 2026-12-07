// Approved B: upright cyan light, two moving crescents, and open centre.
// Bake three tiny transparent layers once. Only the two light bands rotate,
// keeping the rim, perspective, contact glow and tap target stationary.
export const EXIT_PORTAL_B=Object.freeze({
 scaleX:.91,diameter:86,centerY:-43,labelY:-100,hitWidth:100,hitHeight:100,rotationMs:4850,counterMs:7200
});
const tau=Math.PI*2,side=256,mid=side/2,radius=85;
const keys=['auralis-exit-b-rim','auralis-exit-b-crescents','auralis-exit-b-wisps'];

function line(ctx,r,ink,width){
 ctx.beginPath();ctx.arc(mid,mid,r,0,tau);ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke();
}
function rim(ctx){
 const reflection=ctx.createRadialGradient(mid,mid+4,2,mid,mid+4,radius);
 reflection.addColorStop(0,'rgba(23,78,140,.035)');
 reflection.addColorStop(.74,'rgba(21,101,178,.075)');
 reflection.addColorStop(1,'rgba(43,159,235,.22)');
 ctx.fillStyle=reflection;ctx.beginPath();ctx.arc(mid,mid,radius,0,tau);ctx.fill();
 for(const [w,a] of [[35,.025],[25,.044],[17,.065],[10,.085],[6,.18]])line(ctx,radius,'rgba(30,151,255,'+a+')',w);
 ctx.shadowColor='#287fff';ctx.shadowBlur=12;line(ctx,radius,'rgba(64,203,255,.92)',3.0);
 ctx.shadowBlur=0;line(ctx,radius,'rgba(188,244,255,.82)',1.15);
 line(ctx,radius-13,'rgba(91,209,255,.43)',1.25);
}
function ribbon(ctx,phase,length,r,weight,style){
 // A brushed, tapered crescent: the head is hot while the tail unwinds
 // smoothly, and the taper bends slightly toward the transparent opening.
 const steps=64;
 ctx.lineCap='round';
 for(let i=0;i<steps;i++){
  const t=(i+.5)/steps,node=(i+1.35)/steps,a=phase+t*length,b=phase+node*length;
  const shape=Math.sin(Math.PI*t)**1.35,hot=t*t*(3-2*t);
  const x=r-3.8*t*t+.82*Math.sin(t*7),y=r-3.8*node*node+.82*Math.sin(node*7);
  const A=[mid+Math.cos(a)*x,mid+Math.sin(a)*x],B=[mid+Math.cos(b)*y,mid+Math.sin(b)*y];
  for(const [w,R,G,Bl,alpha] of style){
   ctx.beginPath();ctx.moveTo(...A);ctx.lineTo(...B);
   ctx.lineWidth=Math.max(.4,weight*w*shape);
   ctx.strokeStyle='rgba('+R+','+G+','+Bl+','+(alpha*shape*(.25+.75*hot)).toFixed(4)+')';ctx.stroke();
  }
 }
}
const bright=[[31,20,131,255,.10],[19,31,168,255,.21],[12,37,192,255,.43],[7,83,225,255,.81],[3,186,248,255,.98],[1,236,255,255,.97]];
const mist=[[17,23,111,255,.055],[9,27,140,251,.11],[3.3,69,199,254,.35],[.9,141,226,255,.4]];
function crescents(ctx){
 ribbon(ctx,.21,1.98,radius-5,1.0,bright);
 ribbon(ctx,Math.PI+.21,1.98,radius-5,.90,bright);
}
function wisps(ctx){
 for(let i=0;i<4;i++)ribbon(ctx,i*1.63,.93,radius+4,.91,mist);
 for(const [phase,distance,size] of [[.9,99,2.4],[2.67,104,1.9],[4.12,102,2],[5.49,106,2.65]]){
  const x=mid+Math.cos(phase)*distance,y=mid+Math.sin(phase)*distance,r=size*3.1;
  const glow=ctx.createRadialGradient(x,y,0,x,y,r);glow.addColorStop(0,'rgba(211,250,255,.95)');
  glow.addColorStop(.27,'rgba(96,219,255,.82)');glow.addColorStop(.50,'rgba(55,165,255,.31)');glow.addColorStop(1,'rgba(38,142,255,0)');
  ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,2*r,2*r);
 }
}
function bake(scene){
 for(const [i,draw] of [rim,crescents,wisps].entries()){
  if(scene.textures.exists(keys[i]))continue;
  const tex=scene.textures.createCanvas(keys[i],side,side);
  draw(tex.context);tex.refresh();
 }
}
export function paintDungeonExitB(scene,{completed=false}={}){
 bake(scene);
 const t=EXIT_PORTAL_B,owner=scene.add.container(0,0).setData('dungeonExitArt','B').setData('exitPhase',completed?'after-boss':'return');
 const body=scene.add.container(0,t.centerY).setScale(t.scaleX,1),pool=scene.add.graphics();
 for(const [w,h,a] of [[103,34,.055],[91,28,.067],[78,21,.11],[62,15,.15],[45,10,.21],[25,4,.34]])
  pool.fillStyle(0x24b7fa,a).fillEllipse(0,3,w,h);
 owner.add([pool,body]);
 const scale=t.diameter/(2*radius);
 const steady=scene.add.image(0,0,keys[0]).setScale(scale),arcs=scene.add.image(0,0,keys[1]).setScale(scale).setAngle(11).setData('exitRotator','arcs');
 const drift=scene.add.image(0,0,keys[2]).setScale(scale).setAngle(-27).setAlpha(.82).setData('exitRotator','wisps');
 body.add([steady,arcs,drift]);
 if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&scene.tweens?.add){
  const turn=scene.tweens.add({targets:arcs,angle:371,duration:t.rotationMs,repeat:-1,ease:'Linear'}),
   counter=scene.tweens.add({targets:drift,angle:-387,duration:t.counterMs,repeat:-1,ease:'Linear'}),
   gleam=scene.tweens.add({targets:[steady,pool],alpha:completed ? .75 : .84,duration:1540,repeat:-1,yoyo:true,ease:'Sine.easeInOut'});
  owner.once('destroy',()=>{turn.remove();counter.remove();gleam.remove();});
 }
 return owner;
}
