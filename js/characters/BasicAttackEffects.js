// Short, socket-relative marks. Each hero reuses one Graphics buffer;
// nothing is spawned into collision, targeting or the save.
const pi=Math.PI;
const colorSmoke=0xaa9b8a;
const line=(g,points,width,color,alpha)=>{
 g.lineStyle(width,color,alpha).beginPath().moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.strokePath();
};
const arc=(g,x,y,r,a,b,width,color,alpha,flat=1)=>{
 const points=Array.from({length:11},(_,i)=>{const u=a+(b-a)*i/10;return [x+Math.cos(u)*r,y+Math.sin(u)*r*flat];});
 line(g,points,width,color,alpha);
};
const spark=(g,x,y,r,a,width,color,alpha)=>{
 const along=(x,y,a,l)=>[x+Math.cos(a)*l,y+Math.sin(a)*l];
 line(g,[along(x,y,a,-r),along(x,y,a,r)],width,color,alpha);
 line(g,[along(x,y,a+pi/2,-r*.55),along(x,y,a+pi/2,r*.55)],width,color,alpha);
};
export function paintBasicAttack(g,classId,motion,angle,socket){
 const {move,arc:weaponArc,pulse,strike,recovery,progress,impact}=motion;
 if(pulse<.04)return;
 const {color,bright,reach,shape}=move,alpha=pulse*.85;
 const {x,y}=socket;
 const toward=(d,across=0)=>[x+Math.cos(angle)*d-Math.sin(angle)*across,y+Math.sin(angle)*d+Math.cos(angle)*across];
 const attacks=(a,b,r,w=3)=>{
  arc(g,x,y,r,a,b,w+4,color,alpha*.3,.76);
  arc(g,x,y,r,a,b,w,bright,alpha,.76);
 };
 if(shape==='sweep'||shape==='cleave'||shape==='cross'){
  const size=reach*.68+strike*reach*.17,direction=Math.sign(move.end-move.start)||1;
  const edge=angle+weaponArc,trail=shape==='cleave'?.88:1.04;
  attacks(edge-direction*trail,edge+direction*.10,size,shape==='cleave'?3.5:2.6);
  if(shape==='cross')attacks(angle-weaponArc+trail*.8,angle-weaponArc-.08,size-5,2);
  if(shape==='cleave'){
   const [sx,sy]=toward(size,4);spark(g,sx,sy,7,angle,2,bright,alpha*.75);
  }
  return;
 }
 if(shape==='thrust'||shape==='shield'){
  const travel=reach*(.45+strike*.4),end=toward(travel);
  if(shape==='thrust'){
   for(const side of [-1,1])line(g,[toward(travel*.30,side*6),toward(travel*.75,side*4),end],2,bright,alpha);
  }else{
   const [bx,by]=end;
   arc(g,bx,by,10+recovery*10,angle-1.08,angle+1.08,3.8,bright,alpha);
   arc(g,bx,by,15+recovery*14,angle-.73,angle+.73,2,color,alpha*.61);
  }
  return;
 }
 if(classId==='archer'){
  if(motion.archerShot&&progress<impact)return;
  // Release follows the fired arrow; these strokes are nock/feather cues,
  // not extra arrows to confuse a single damaging projectile with a volley.
  const length=(shape==='draw'?25:shape==='snap'?16:shape==='folded-knee'?22:20)*(strike*.6+.4);
  const tilt=shape==='low'?4:shape==='high'?-4:0,back=-recovery*8-5;
  line(g,[toward(back,tilt*.3),toward(length,tilt)],shape==='snap'?2.8:1.7,bright,alpha*.9);
  for(const side of [-1,1])line(g,[toward(back+1,tilt*.3),toward(back-6,tilt*.3+side*5)],1.8,color,alpha*.72);
  if(shape==='draw'||shape==='high'){const [sx,sy]=toward(length,tilt);spark(g,sx,sy,shape==='high'?5:3.5,angle,1.3,bright,alpha*.55);}
  return;
 }
 if(classId==='mage'){
  const radius=7+strike*8+recovery*6;
  if(shape==='sigil'){
   arc(g,x,y,radius,0,2*pi,2.1,color,alpha);
   for(let i=0;i<4;i++){const a=i*pi/2+progress,[sx,sy]=toward(Math.cos(a)*radius,Math.sin(a)*radius);spark(g,sx,sy,3,a,1.3,bright,alpha);}
  }else if(shape==='pulse'){
   g.fillStyle(color,alpha*.33).fillCircle(x,y,radius*.65);arc(g,x,y,radius,0,2*pi,2.8,bright,alpha,.72);arc(g,x,y,radius+6,0,2*pi,1.6,color,alpha*.7,.72);
  }else if(shape==='spiral'){
   const a=angle+progress*4;
   arc(g,x,y,radius,a,a+3.8,3,bright,alpha);arc(g,x,y,radius-5,a-2.8,a+.50,2,color,alpha,.8);
  }else{
   for(let i=-1;i<=1;i++){const [sx,sy]=toward(radius*.9,8*i);spark(g,sx,sy,6,angle+.16*i,2,bright,alpha*(i===0?1:.7));}
  }
  return;
 }
 // Cannon flashes last just after the existing impact phase; smoke carries
 // the recoil pose. Normal rounds stay single cannonballs mechanically.
 const p=Math.max(0,progress-impact);
 const flash=Math.max(0,1-p*6)*alpha;
 if(progress<impact)return;
 for(let i=0;i<(shape==='smoke'?5:3);i++){
  const [sx,sy]=toward(5+i*4+p*35,(i-1)*4-p*i*20);
  g.fillStyle(colorSmoke,alpha*(shape==='smoke'?.25:.14)).fillCircle(sx,sy,3+i+9*p);
 }
 if(shape==='recoil'){
  for(const side of [-1,1])line(g,[toward(0,side*3),toward(10,side*6),toward(reach*.75,side*3)],3,bright,flash);
 }else{
  const [sx,sy]=toward(shape==='blast'?12:8);
  spark(g,sx,sy,(shape==='spark'?14:10)+p*15,angle,shape==='blast'?4:2.4,bright,flash);
  if(shape==='spark')for(const side of [-1,1]){const [sx,sy]=toward(20+p*22,side*8);spark(g,sx,sy,4,angle+side*.4,1.5,color,alpha*.7);}
 }
}
