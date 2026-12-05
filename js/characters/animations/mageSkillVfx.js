// Body-local release cues. Actual damage and fields are owned by combat.
const colors=[0xf1a064,0xa9d9f1,0x84cfe8,0xd18ee8,0xf5a07a,0xd3a8ff,0x72c9e6,0xe6b574,0x99ddfc,0xd7eefe,0x6bb2f1,0x75eddb,0xb08ce7,0xb4eac4,0xe6b1fa];
const beat=[.51,.49,.53,.52,.45,.49,.49,.38,.49,.49,.50,.49,.49,.49,.724];
const clamp=x=>Math.min(1,Math.max(0,x));
const path=(g,points,width,color,alpha)=>{
 g.lineStyle(width,color,alpha).beginPath().moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.strokePath();
};
const arc=(g,x,y,r,start,end,flat,width,color,alpha)=>{
 const pts=[];for(let i=0;i<=14;i++){const a=start+(end-start)*i/14;pts.push([x+r*Math.cos(a),y+flat*r*Math.sin(a)]);}path(g,pts,width,color,alpha);
};
const spark=(g,x,y,r,theta,alpha,color)=>{
 const a=Math.cos(theta)*r,b=Math.sin(theta)*r;
 path(g,[[x-a,y-b],[x+a,y+b]],1.25,color,alpha);
 path(g,[[x+b*.7,y-a*.7],[x-b*.7,y+a*.7]],1,color,alpha);
};
const full=2*Math.PI;
export function paintMageSkill(g,s,angle,hasStaff){
 const n=s.index,p=s.progress,k=beat[n],open=clamp((p-.07)/Math.max(.15,k-.07)),age=clamp((p-k)/Math.max(.1,1-k));
 const alpha=p<k?.72*open:(1-age)*.85;if(alpha<.025)return;
 const flare=Math.max(0,1-Math.abs(p-k)*7),c=colors[n],light=0xf9f3ff,a=s.anchors;
 const R=a.rightHand,L=a.leftHand,tip={x:R.x+Math.cos(s.staffAngle)*(hasStaff?34:0),y:R.y+Math.sin(s.staffAngle)*(hasStaff?34:0)};
 const front=(p,d,ac=0)=>[p.x+Math.cos(angle)*d-Math.sin(angle)*ac,p.y+Math.sin(angle)*d+Math.cos(angle)*ac];
 const halo=(x,y,r,f=.65)=>{g.fillStyle(c,alpha*.13).fillCircle(x,y,r+3);g.fillStyle(c,alpha*f).fillCircle(x,y,Math.max(1,r*.48));g.fillStyle(light,alpha*.85).fillCircle(x,y,Math.max(1,r*.24));};
 const glyph=(x,y,r,rot=0,n=4)=>{
  const pts=Array.from({length:n+1},(_,i)=>{const a=i*full/n+rot;return [x+Math.cos(a)*r,y+Math.sin(a)*r*.58];});
  path(g,pts,1.3,c,alpha);
 };
 switch(n){
 case 0:
  halo(tip.x,tip.y,4+4*open);
  for(let i=0;i<4;i++){const [x,y]=front(tip,3+6*i*flare,(i%2?1:-1)*i*2);spark(g,x,y,2+i*.55,p*2+i,alpha,c);}break;
 case 1:
  arc(g,L.x,L.y,11+10*flare,-1.62,1.62,1,1.7,c,alpha);
  for(let i=0;i<3;i++)glyph(L.x+3*i,L.y+(i-1)*8,4+3*open,.3,6);break;
 case 2:
  arc(g,a.hips.x,Math.min(-3,tip.y+13),18+15*open,angle-1.10,angle+1.10,.5,2,c,alpha);
  for(let i=-1;i<=1;i++){const [x,y]=front({x:a.hips.x,y:-5},18+i*5+age*12,i*12);path(g,[[x-3,y],[x,y-6*open],[x+3,y]],1.2,c,alpha);}break;
 case 3:
  halo(L.x,L.y,7+2*flare);halo(tip.x,tip.y,7+2*flare);
  arc(g,a.chest.x,a.chest.y+7,9+30*(p<k?open*.45:age),0,full,.7,1.9,c,alpha);break;
 case 4:
  arc(g,tip.x,tip.y,12+5*open,0,full,.55,1.55,c,alpha);
  for(let i=-1;i<=1;i++)path(g,[[tip.x+6*i,tip.y-22*open],[tip.x+4*i,tip.y-2]],1.7,c,alpha*flare);break;
 case 5:
  glyph(tip.x,tip.y,7+4*flare,p*4,3);
  if(p>k-.08){const end=front(tip,16+36*flare);path(g,[[tip.x,tip.y],end],3.7,c,alpha*.27);path(g,[[tip.x,tip.y],end],1.3,light,alpha*flare);}break;
 case 6:
  arc(g,a.rightFoot.x,a.rightFoot.y-2,7+10*age,.2,full,.48,1.1,c,alpha);
  arc(g,a.leftFoot.x,a.leftFoot.y-2,5+9*open,2.1,full,.67,1.25,c,alpha);break;
 case 7:
  glyph(L.x,L.y+12,8+14*open,.7,6);glyph(L.x,L.y+12,4+8*flare,.7,3);spark(g,L.x,L.y+3,4,0,alpha,c);break;
 case 8:
  glyph(L.x,L.y,10+10*open,.4,4);glyph(L.x,L.y,5+6*flare,1.18,4);
  path(g,[[L.x-9,L.y+6],[L.x+7,L.y-8]],1.5,light,alpha*flare);break;
 case 9:
  path(g,Array.from({length:7},(_,i)=>front(i<2?L:tip,i*6,(i%2?1:-1)*4*flare)),2.2,c,alpha);
  spark(g,tip.x,tip.y,4+5*flare,.6,alpha,light);break;
 case 10:
  for(let i=0;i<3;i++)arc(g,a.hips.x,a.hips.y+8-i*8,13+i*5+3*age,p*8+i,p*8+i+4.4,.51,1.1,c,alpha*(.90-i*.19));break;
 case 11:
  halo(L.x,L.y,8+6*open);
  for(let i=0;i<5;i++){const t=i*full/5+p*6;spark(g,L.x+(10+age*17)*Math.cos(t),L.y+(10+age*11)*Math.sin(t),2.6,t,alpha,c);}break;
 case 12:
  arc(g,a.hips.x,a.hips.y+16,31-12*open,0,full,.40,2,c,alpha);
  glyph(a.hips.x,a.hips.y+16,19-7*open,-p,5);break;
 case 13:
  for(let i=0;i<3;i++)arc(g,a.head.x,a.head.y+1,19+7*i+3*open,3.35,6.11,.61,1.15,c,alpha*(1-i*.20));halo(L.x,L.y,5+4*flare);break;
 case 14:
  arc(g,tip.x,tip.y,11+13*open,0,full,.96,2.5,c,alpha);
  arc(g,tip.x,tip.y,7+7*open,p*3,p*3+4.7,.9,1.6,light,alpha);
  if(flare>.18){const [x,y]=front(tip,18*flare);spark(g,x,y,8+14*flare,angle,alpha,light);}break;
 }
}
