import {climateAt} from '../climate.js';

const cell=112,margin=30;
const hash=(x,y,n)=>{
 let r=(Math.imul(x,0x1f123bb5)^Math.imul(y,0x5f356495)^Math.imul(n,0x37a572cd))>>>0;
 r=Math.imul(r^(r>>>16),0x45d9f3b);
 return ((r^(r>>>16))>>>0)/4294967295;
};

// Small groups on a jittered world grid. Enumerate with the brush radius as
// padding so the same group paints on both sides of streaming seams.
export function terrainDetailMarks(content,chunk,materialAt){
 if(content.dungeon||content.arena||!['forest','north','ancient'].includes(content.id))return [];
 const marks=[];
 for(let iy=Math.floor((chunk.y-margin)/cell);iy<=Math.floor((chunk.y+chunk.height+margin)/cell);iy++)
 for(let ix=Math.floor((chunk.x-margin)/cell);ix<=Math.floor((chunk.x+chunk.width+margin)/cell);ix++){
  const x=ix*cell+9+94*hash(ix,iy,21),y=iy*cell+9+94*hash(ix,iy,25);
  if(x<margin||y<margin||x>content.width-margin||y>content.height-margin||
     x+margin<chunk.x||x-margin>chunk.x+chunk.width||y+margin<chunk.y||y-margin>chunk.y+chunk.height)continue;
  const seed=hash(ix,iy,27),m=materialAt(content,x,y);
  if(!m||seed>.66)continue;
  const [,b,third,last]=m.weights,biome=climateAt(content,x,y)?.type;
  let kind;
  if(content.id==='forest'){
   kind=last>.52?'moss':third>.26||b>.65?'leaves':'flowers';
  }else if(content.id==='north'){
   kind=last>.53?'ash':third>.24?'frost':'snow';
  }else{
   kind=({grove:'moss',marsh:'reed',ruinfield:'grit',wastes:'slate',mystic:'violet',dryground:'straw'})[biome]||'grit';
  }
  marks.push({ix,iy,x,y,kind,seed});
 }
 return marks;
}

const tones={
 flowers:['#526536','#8aab47','#f1dc99'],leaves:['#536032','#a0833e','#d1ad52'],
 moss:['#445640','#6c8551','#afbd7c'],reed:['#475b55','#8e9b73','#a8c2ad'],
 grit:['#6d624e','#978773','#d2c4a4'],slate:['#545955','#85877f','#b4b8ac'],
 violet:['#51516d','#85839a','#c3add3'],straw:['#7a613a','#ab904d','#e2c385'],
 ash:['#434247','#77757e','#a6a4ac'],frost:['#6c8c9f','#adcad5','#f5fbfb'],
 snow:['#9ab5c4','#d2e6ec','#f5fbfd']
};

function ellipse(ctx,x,y,rx,ry,angle){
 ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,2*Math.PI);ctx.fill();
}

export function paintTerrainDetail(ctx,c,chunk,materialAt){
 const marks=terrainDetailMarks(c,chunk,materialAt);
 if(!marks.length)return;
 ctx.save();
 for(const {ix,iy,x,y,kind} of marks){
  const [ink,mid,bright]=tones[kind],cx=x-chunk.x,cy=y-chunk.y;
  if(kind==='snow'||kind==='frost'){
   const angle=-.41+hash(ix,iy,40)*.65,r=7+hash(ix,iy,41)*12,soft=kind==='snow'?.30:.42;
   ctx.fillStyle=ink;ctx.globalAlpha=soft;ellipse(ctx,cx+2,cy+3,r,2.1,angle);
   ctx.fillStyle=bright;ctx.globalAlpha=soft+.12;ellipse(ctx,cx,cy,r*.9,2.2,angle);
   if(kind==='frost'){
    ctx.fillStyle=bright;ctx.globalAlpha=.52;
    ellipse(ctx,cx-r*.61,cy-4,2.6,1.3,-.4);ellipse(ctx,cx+r*.69,cy+5,1.8,1.1,.3);
   }
   continue;
  }
  for(let i=0;i<4;i++){
   const j=i*8,x=cx+(hash(ix,iy,51+j)-.5)*39,y=cy+(hash(ix,iy,52+j)-.5)*34,a=(hash(ix,iy,53+j)-.5)*1.8;
   const r=2.2+hash(ix,iy,54+j)*4.7;
   ctx.fillStyle=ink;ctx.globalAlpha=.29;ellipse(ctx,x+1,y+1.25,r+.6,r*.41,a);
   ctx.fillStyle=mid;ctx.globalAlpha=.47;ellipse(ctx,x,y,r,r*.44,a);
   ctx.fillStyle=bright;ctx.globalAlpha=(kind==='flowers'&&i<2)?.77:.35;
   ellipse(ctx,x-r*.21,y-r*.21,kind==='flowers'&&i<2?2.45:r*.65,r*.23,a);
  }
 }
 ctx.restore();
}
