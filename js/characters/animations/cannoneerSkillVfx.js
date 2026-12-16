// Hero-local ornamental effects; actual impact geometry is owned by combat.
import {CANNONEER_SKILL_BEATS} from './cannoneerSkillPoses.js';
const TAU=Math.PI*2;
const copper=0xd98b52, brass=0xe6b365, light=0xffecd0, ash=0x9b8c87, frost=0x79d5e0, ember=0xf1844c;
const clamp=t=>Math.min(1,Math.max(0,t));
const line=(g,a,w,c,k)=>{
 g.lineStyle(w,c,k).beginPath().moveTo(a[0][0],a[0][1]);
 for(const p of a.slice(1))g.lineTo(p[0],p[1]);g.strokePath();
};
const ring=(g,x,y,r,flat,lo,hi,w,c,a)=>line(g,Array.from({length:16},(_,i)=>{
 const t=lo+(hi-lo)*i/15;return [x+r*Math.cos(t),y+r*flat*Math.sin(t)];
}),w,c,a);
const diamond=(g,x,y,r,c,a)=>line(g,[[x-r,y],[x,y-r*.68],[x+r,y],[x,y+r*.68],[x-r,y]],1.3,c,a);
const orb=(g,x,y,r,c,a)=>g.fillStyle(c,a*.23).fillCircle(x,y,r).fillStyle(c,a*.76).fillCircle(x,y,r*.54).fillStyle(light,a).fillCircle(x,y,r*.24);
const mote=(g,x,y,r,c,a)=>line(g,[[x-r,y+r*.4],[x,y],[x+r,y-r*.4]],1.15,c,a);
const field=(g,x,y,r,turn,c,a)=>{
 ring(g,x,y,r,.42,0,TAU,1.3,c,a);
 ring(g,x,y,r*.72,.42,0,TAU,1,c,a*.56);
 for(let i=0;i<8;i++){const t=turn+i*TAU/8,ux=Math.cos(t),uy=Math.sin(t)*.42;
  line(g,[[x+r*.71*ux,y+r*.71*uy],[x+r*ux,y+r*uy]],1.35,c,a*.86);}
};
export function paintCannoneerSkill(g,pose,angle){
 const n=pose.index,p=pose.progress,b=CANNONEER_SKILL_BEATS[n];
 if(!Number.isFinite(b))return;
 const gather=clamp(p/b),age=clamp((p-b)/(1-b)),pulse=clamp(1-Math.abs(p-b)*8);
 const k=p<b?Math.min(.92,p*7):1-age;if(k<.02)return;
 const a=pose.anchors,L=a.leftHand,R=a.rightHand,C=a.chest,T=pose.muzzle??R;
 const u=Math.cos(angle),v=Math.sin(angle),ahead=(x,y,n,s=0)=>[x+u*n-v*s,y+v*n+u*s];
 const dx=(R.x+L.x)*.5,dy=(R.y+L.y)*.5;
 switch(n){
 case 0:
  // Palm seal tightening down into a small orange release.
  diamond(g,L.x,L.y,11-5*gather,brass,k*.84);ring(g,T.x,T.y,5+7*pulse,.75,-p*6,TAU-p*6,2,copper,k);
  if(pulse>.2)orb(g,T.x,T.y,5+7*pulse,ember,k*pulse);
  break;
 case 1:{
  const snap=Math.max(clamp(1-Math.abs(p-.29)*17),clamp(1-Math.abs(p-.48)*17));
  for(let i=0;i<3;i++){const xx=C.x+(i-1)*11,yy=C.y-3+Math.abs(i-1)*4;
   line(g,[[xx-4,yy-5],[xx+4,yy-5],[xx+6,yy+1],[xx,yy+6],[xx-6,yy+1],[xx-4,yy-5]],2,brass,k*(.61+.28*snap));}
  orb(g,L.x,L.y,4+4*snap,copper,k*snap);break;
 }
 case 2:
  // Multiple short fan streaks, distinct from the ordinary bolt.
  for(let i=-2;i<=2;i++){const start=ahead(T.x,T.y,3+i*.3,i*2.7),end=ahead(T.x,T.y,12+18*age,i*(5.2+3.4*age));
   line(g,[start,end],2,brass,k*.78);orb(g,...end,2,light,k*.78);}
  break;
 case 3:
  line(g,[[L.x,L.y],[dx,dy-4],[T.x,T.y]],2.5,ember,k);
  for(let i=0;i<5;i++){const f=(i/5+p*1.6)%1;orb(g,dx+(T.x-dx)*f,dy+(T.y-dy)*f-4*Math.sin(f*Math.PI),2.7,ember,k*.84);}break;
 case 4:
  for(let i=0;i<3;i++)ring(g,T.x,T.y-8*i,6+i*5+5*age,.46,.12,Math.PI*1.26,1.4,ember,k*(1-i*.20));
  if(pulse>.2){
   const q=ahead(T.x,T.y,10,-10);
   line(g,[[T.x,T.y],[q[0],q[1]-12],[q[0]+u*9,q[1]-22]],2.2,light,k*pulse);
  }break;
 case 5:{
  const P=ahead(T.x,T.y,9+16*age,4),Q=ahead(T.x,T.y,17+28*age,-7-12*age);
  line(g,[[T.x,T.y],P,Q],2.1,copper,k*.83);
  diamond(g,...P,5,brass,k*.84);orb(g,...Q,3.8,brass,k*.74);break;
 }
 case 6:
  for(let i=0;i<6;i++){
   const q=ahead(a.hips.x,1-i*.7,-8-i*2,(i-2.5)*(4+5*age));
   g.fillStyle(0xd0e7e1,k*(.32-i*.032)).fillCircle(q[0],q[1],5+i*.67+age*7);
  }
  ring(g,0,1,13+age*9,.39,angle-2,angle+.8,1.6,frost,k*.69);break;
 case 7:
  // Soot billows from the outstretched free hand, not from a flash.
  for(let i=0;i<6;i++){
   const q=ahead(L.x,L.y,5+i*4+17*age,(Math.cos(i*1.7)*6)*(1+age));
   g.fillStyle(i%2?0x5c5665:ash,k*(.45-i*.039)).fillCircle(q[0],q[1],5+i*.77+9*age);
   if(i%2)mote(g,q[0],q[1]-3,2,brass,k*.42);
  }break;
 case 8:{
  const q=ahead(L.x,L.y,4+24*age,0);
  diamond(g,...q,7+2*age,copper,k);ring(g,q[0],q[1],10+2*age,.71,0,TAU,1.2,brass,k);
  diamond(g,L.x,L.y,2+4*pulse,light,k*.8);break;
 }
 case 9:
  field(g,L.x,Math.min(4,L.y+3),10+age*27,p*2,brass,k);
  diamond(g,L.x,Math.min(1,L.y),6,copper,k);break;
 case 10:
  for(let i=0;i<3;i++){
   const q=ahead(T.x,T.y,4+age*(15+i*9),0);
   ring(g,q[0],q[1],11+age*(10+i*2),.72,angle-1.42,angle+1.42,2-i*.43,frost,k*(.90-i*.19));
  }break;
 case 11:
  for(let i=0;i<7;i++){
   const q=ahead(L.x,L.y,Math.sin(i*2.6)*12,2*(i-3));
   mote(g,q[0],q[1]-9-i*(1.9+age*1.8),2.3+i*.27,i%2?light:ember,k*(1-i*.07));
  }
  orb(g,T.x,T.y,4+4*pulse,copper,k*.84);break;
 case 12:{
  const q=a.leftShoulder;
  diamond(g,q.x,q.y,6+3*pulse,brass,k);
  ring(g,C.x,C.y,13+age*6,.73,angle-.84,angle+2.18,1.55,0xdac195,k*.58);
  line(g,[[q.x-4,q.y],[q.x+4,q.y]],1.9,light,k);break;
 }
 case 13:
  for(let i=0;i<7;i++){
   const q=ahead(T.x,Math.min(T.y+12,1),2+i*4+10*age,(i%2?.8:-1.1)*i);
   line(g,[[q[0]-4,q[1]],[q[0],q[1]-4-5*pulse],[q[0]+2,q[1]-2],[q[0]+4,q[1]]],2,i%2?ember:brass,k*.73);
  }break;
 case 14:
  ring(g,a.head.x,a.head.y-9,9+7*gather,.60,-p*8,TAU-p*8,2.4,brass,k);
  ring(g,a.head.x,a.head.y-9,7+5*gather,.60,.4+p*6,4.7+p*6,1.4,light,k*.83);
  field(g,0,2,13+26*age,p*5,ember,k*.78);
  if(pulse>.4)orb(g,a.head.x,a.head.y-9,9+7*pulse,ember,k*pulse);break;
 }
}
