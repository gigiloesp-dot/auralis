import {drawShieldRefinement} from './ShieldRefinementArt.js';

// Canonical weapon FX, shared by Phaser attachments and the equipment preview.
// A rank/profile is rasterized once into a small bounded two-sided atlas;
// the runtime only selects a frame and applies the existing weapon transform.
export const WEAPON_REFINEMENT_FRAMES=16;
export const WEAPON_REFINEMENT_DURATION=1.75;
const RES=2,W=49,H=27,SX=W*RES,SY=H*RES;
const TAU=Math.PI*2;
const caches=new WeakMap();
const fmt=(color,alpha)=>'rgba('+((color>>16)&255)+','+((color>>8)&255)+','+(color&255)+','+alpha+')';
const path=(c,p,color,alpha,width)=>{
 c.beginPath();c.moveTo(...p[0]);for(let i=1;i<p.length;i++)c.lineTo(...p[i]);
 c.strokeStyle=fmt(color,alpha);c.lineWidth=width;c.stroke();
};
const centre=(x,bow)=>bow?3*Math.max(0,1-(x/16)**2):0;
function seed(n){return ()=>{n=Math.imul(n,1664525)+1013904223|0;return (n>>>0)/4294967296;};}
function dot(c,x,y,rad,color,opacity){
 c.fillStyle=fmt(color,opacity);c.beginPath();c.arc(x,y,rad,0,TAU);c.fill();
}
function gradient(c,x,y,rx,ry,col,power){
 c.save();c.translate(x,y);c.scale(rx,ry);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,fmt(col,power));g.addColorStop(.48,fmt(col,power*.46));g.addColorStop(1,fmt(col,0));
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function ribbon(c,visual,frame,bow,front){
 const {rank,color,accent}=visual,t=frame/WEAPON_REFINEMENT_FRAMES,black=rank===9,infernal=rank===10;
 const outer=black?0x4e3b62:color,body=black?0x07050a:infernal?0x17060c:color;
 const edge=black?0x9a81b3:infernal?0xff6480:accent;
 if(!front&&!bow)gradient(c,0,0,22,10,outer,black?.25:infernal?.34:.27);
 const patches=[],x0=-16.6,x1=16.8,amplitude=bow?3.5:4.15;
 for(let strand=0;strand<2;strand++){
  let run=[];
  for(let i=0;i<=128;i++){
   const k=i/128,x=x0+(x1-x0)*k,phase=k*TAU*2.35-t*TAU+strand*Math.PI;
   const y=centre(x,bow)+Math.sin(phase)*(amplitude+.65*Math.sin(Math.PI*k))+.28*Math.sin(phase*2);
   const p=[x,y],isFront=Math.cos(phase)>=0;
   if(front===isFront){run.push(p);}
   else if(run.length){if(run.length>1)patches.push([strand,run.concat([p])]);run=[];}
  }
  if(run.length>1)patches.push([strand,run]);
 }
 for(const [strand,p] of patches){
  const offset=p.map(([x,y])=>[x,y-.58]);
  path(c,p,outer,black?.22:.19,4.7);
  path(c,p,outer,black?.34:.30,2.7);
  // Dark edge gives the white / sky-blue wraps separation on snowy terrain.
  path(c,p,black||infernal?0x08060c:0x25212b,black||infernal?.94:.43,black||infernal?2:1.75);
  path(c,p,body,black||infernal?.98:strand?.68:.88,black||infernal?1.43:1.18);
  path(c,offset,edge,black?.75:infernal?.98:.89,infernal?.70:rank<7?.55:.68);
  if(infernal)path(c,p.map(([x,y])=>[x,y+.43]),0x950b28,.75,.50);
 }
 for(let i=0;i<8;i++){
  const r=seed(i*71237+rank*91),q=(r()+t*(i%2+1))%1,x=-17+r()*34,y=centre(x,bow)+(i%2?-1:1)*(4+q*(2+r()*4));
  if((i%2===0)!==front)continue;
  dot(c,x+q*.5,y,.28+(1-q)*.15,edge,.60*(1-q));
 }
}
function bolt(r,x0,y0,x1,y1,n=9,jitter=1.8){
 return Array.from({length:n+1},(_,i)=>{
  const t=i/n,m=Math.sin(t*Math.PI);
  return [x0+(x1-x0)*t+(r()-.5)*m*.95,y0+(y1-y0)*t+(r()-.5)*jitter*2*m];
 });
}
function lightning(c,visual,frame,bow,front){
 const {rank,color,accent}=visual;
 const t=frame/WEAPON_REFINEMENT_FRAMES;
 if(!front&&!bow)for(const x of [-10.5,2,12])gradient(c,x,0,10,7,color,.27);
 for(let i=0;i<8;i++){
  if((i%2===1)!==front)continue;
  const phase=(t*4+i*.397)%4,floor=Math.floor(phase);
  // Small filaments change out of phase. The entire weapon never blinks.
  const blend=.52+.44*Math.sin(Math.PI*(phase%1))**2;
  const r=seed(31921+rank*70003+i*28391+floor*7679),s=i%4<2?1:-1;
  const x0=-16+i*3.2+r()*3,x1=Math.min(18,x0+6+r()*8);
  const y0=centre(x0,bow)+s*(1.9+r()*2.2),y1=centre(x1,bow)+s*(3+r()*2.8);
  const p=bolt(r,x0,y0,x1,y1,8,2.25),pwr=blend*(.8+.2*r());
  path(c,p,color,pwr*.19,5.6);path(c,p,color,pwr*.38,2.7);
  path(c,p,color,pwr*.86,1.08);path(c,p,accent,.65+pwr*.30,.47);
  for(const k of [2,4,6]){
   const [x,y]=p[k],x2=x+(r()-.44)*7,y2=y+s*(1.4+r()*2.9),b=bolt(r,x,y,x2,y2,4,1.05);
   path(c,b,color,pwr*.34,1.25);path(c,b,accent,pwr*.77,.36);
   if(k===4)dot(c,x2,y2,.39,accent,pwr*.86);
  }
  if(i%3===0){gradient(c,x0,y0,2.4,2.6,color,.37);dot(c,x0,y0,.63,accent,.8);}
 }
}
export const weaponRefinementFrame=(t,key)=>Math.floor((((t+(key==='offHand'?.29:0))/WEAPON_REFINEMENT_DURATION)%1+1)%1*WEAPON_REFINEMENT_FRAMES);
export function weaponRefinementAtlas(scene,visual,profile){
 const manager=scene.textures;
 if(!manager?.createCanvas||typeof document==='undefined')return null;
 let bag=caches.get(manager);
 if(!bag)caches.set(manager,bag=new Map());
 const key='aur-weapon-refine-'+visual.rank+'-'+profile;
 const shield=profile.startsWith('shield-')?Number(profile.slice(7)):null;
 let rec=bag.get(key);
 if(rec)return rec;
 // A long testing session need not retain all 26 possible atlases.
 // Never remove a texture bound to a visible weapon.
 if(bag.size>=8)for(const [k,v] of bag){if(!v.users){manager.remove(k);bag.delete(k);break;}}
 const texture=manager.createCanvas(key,SX*WEAPON_REFINEMENT_FRAMES,SY*2),c=texture?.getContext?.()||texture?.context;
 if(!c)return null;
 try{
  c.lineCap=c.lineJoin='round';
  for(let j=0;j<2;j++)for(let i=0;i<WEAPON_REFINEMENT_FRAMES;i++){
   c.setTransform(RES,0,0,RES,SX*(i+.5),SY*(j+.5));
   c.save();c.beginPath();c.rect(-W/2,-H/2,W,H);c.clip();
   if(shield!==null)drawShieldRefinement(c,visual,i,WEAPON_REFINEMENT_FRAMES,shield,j===1);
   else if(visual.kind==='branch-lightning')lightning(c,visual,i,profile==='bow',j===1);
   else ribbon(c,visual,i,profile==='bow',j===1);
   c.restore();texture.add(j+'-'+i,0,i*SX,j*SY,SX,SY);
  }
  c.setTransform(1,0,0,1,0,0);texture.refresh();
 }catch(error){manager.remove(key);throw error;}
 rec={key,w:W,h:H,px:SX,py:SY,frames:WEAPON_REFINEMENT_FRAMES,duration:WEAPON_REFINEMENT_DURATION,users:0,
  dataURL(){return this.url??=texture.getSourceImage().toDataURL('image/png');}};
 bag.set(key,rec);return rec;
}
