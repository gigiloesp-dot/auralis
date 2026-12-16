import {CANNONEER_TIER_CELL,CANNONEER_TIER_COLUMNS} from './CannoneerTierProfile.js';
const rgb=h=>[h>>16,(h>>8)&255,h&255];
// Body, edge metal, and cloth from the approved numbered outfit sheet.
const looks=[
 [0x84532f,0xbb8349,0x6a4830], [0x46523a,0x9b9790,0x514b44],
 [0x733e34,0xbc7544,0x533828], [0x434a5d,0xb4a59c,0x3e4659],
 [0x38344c,0xb7a090,0x40344b], [0x425974,0xcac0ad,0x4a587b],
 [0x422a3d,0xc88c55,0x4b3040], [0x56372e,0xd18c45,0x614033],
 [0x754326,0xd09546,0x51413a], [0x216568,0xd3a74a,0x344c6e],
 [0x593035,0xe2a451,0x3e3537],
].map(row=>row.map(rgb));
const material=(color,low=.25,high=1.48)=>[color.map(v=>v*low),color.map(v=>v*high)];
export function tierMaterials(n){
 if(!n)return null;
 const [body,edge,cloth]=looks[n-1];
 return {vest:material(body),linen:material(n===1?rgb(0xb29b7a):body,.32,1.58),
  trousers:material(cloth,.26,1.4),boots:material(n===4||n===6?edge:cloth,.23,1.16),
  wraps:material(n===4||n===6?edge:body,.2,1.27),belt:material(edge,.25,1.3),edge:material(edge,.35,1.62)};
}
const swatchCache=new WeakMap();
export function readTierSwatches(image){
 const cached=swatchCache.get(image);
 if(cached)return cached;
 const c=Object.assign(document.createElement('canvas'),{width:image.width,height:image.height});
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
 const n=CANNONEER_TIER_CELL;
 const mapped=Array.from({length:11},(_,tier)=>Object.fromEntries(Object.entries(CANNONEER_TIER_COLUMNS).map(([slot,col])=>{
  const data=ctx.getImageData(col*n,tier*n,n,n).data;
  let left=n,top=n,right=0,bottom=0;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(data[(y*n+x)*4+3]>100){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  return [slot,{data,left,top,right,bottom}];
 })));
 swatchCache.set(image,mapped);return mapped;
}
function index(s,u,v){
 if(u<0||u>1||v<0||v>1)return -4;
 const y=Math.round(s.top+(s.bottom-s.top)*v),x=Math.round(s.left+(s.right-s.left)*u);
 return (y*CANNONEER_TIER_CELL+x)*4;
}
export function tierDetail(result,i,art,u,v){
 if(!art)return;
 const q=index(art,u,v),p=art.data;
 if(q<0||p[q+3]<175)return;
 for(let k=0;k<3;k++)result[i+k]=.79*result[i+k]+.21*p[q+k];
}
// Fit the *same* painted side view used by the inventory to the baked right
// grip and muzzle. The baked foreground hands, beard, and dorsal silhouette
// retain their occlusion. This is purely a sprite substitution.
export function fitTierCannon(source,result,w,h,sx,sy,ox,oy,a,d,s){
 const grip=a.rightHand,muzzle=a.muzzle;
 if(!s||!muzzle||!grip)return;
 const dx=muzzle.x-grip.x,dy=muzzle.y-grip.y,len=Math.hypot(dx,dy);
 if(len<2)return;
 const ux=dx/len,uy=dy/len,flip=(ux<0?-1:1);
 const side=.74+.26*Math.abs(ux),rear=d==='n'||((d==='ne'||d==='nw')&&Math.abs(dx)<9);
 for(let py=0;py<h;py++){
  const y=(py+.5-oy)*sy;
  if(y<a.neck.y-7||y>a.hips.y+9)continue;
  for(let px=0;px<w;px++){
   const x=(px+.5-ox)*sx,rx=x-grip.x,ry=y-grip.y,t=(rx*ux+ry*uy)/len;
   const across=(ry*ux-rx*uy)*flip;
   if(t<-.30||t>1.17||Math.abs(across)>8.5)continue;
   const i=(py*w+px)*4,alpha=source[i+3],r=source[i],g=source[i+1],b=source[i+2];
   const skin=r>g*1.14&&g>b*1.11&&r>=77;
   const hand=Math.min(Math.hypot(x-a.leftHand.x,y-a.leftHand.y),Math.hypot(rx,ry));
   if(skin||hand<2.8)continue;
   if(rear&&alpha>34&&Math.abs(x-a.neck.x)<8)continue;
   const sideV=.65+across/(12*side);
   const p=s.data,q=index(s,.19+t*.77,sideV);
   if(q<0||p[q+3]<78)continue;
   // At the outer edge only let the painted muzzle or barrel extend into
   // empty space, never put a second cannon in front of the torso.
   if(alpha<28&&(t<.42||rear||Math.abs(across)>5.7))continue;
   if(alpha>34&&Math.max(r,g,b)>185&&hand<5)continue;
   const shade=rear?.70:.84+Math.min(.22,(r+g+b)/1700);
   result[i]=p[q]*shade;result[i+1]=p[q+1]*shade;result[i+2]=p[q+2]*shade;
   result[i+3]=p[q+3]*.98;
  }
 }
}
