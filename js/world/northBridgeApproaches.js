// North's parallel highways and the basin trail used to produce three
// neighboring bridge groups. Keep their land destinations, but share one deck.
const trunk = Object.freeze({id:'north-unified-crossing',width:248,from:{x:7930,y:8020},to:{x:8320,y:8350}});
const feeders = new Set(['north-road-1','north-road-2','north-road-3','north-basin-trail']);
const limits = [7730,8530];
const camp072Fork = Object.freeze({x:8172.03,y:8122.77});
export const northUnifiedCrossing = c => c.id==='north'&&c.wideRiverRevision===1&&!c.dungeon&&!c.arena;
const segment=(r,from,to)=>({...r,from,to});
const unit=(x,y)=>{const l=Math.hypot(x,y);return{x:x/l,y:y/l};};
const vector=(a,b)=>unit(b.x-a.x,b.y-a.y);
const add=(a,d,s)=>({x:a.x+d.x*s,y:a.y+d.y*s});
const axis=vector(trunk.from,trunk.to);
function link(r,start,end,inward,outward){
 const arm=Math.hypot(start.x-end.x,start.y-end.y)*.32;
 const a=add(start,inward,arm),b=add(end,outward,-arm);
 const points=[start];
 for(let i=1;i<12;i++){
  const t=i/12,k=1-t,w=[k*k*k,3*k*k*t,3*k*t*t,t*t*t];
  points.push({x:w[0]*start.x+w[1]*a.x+w[2]*b.x+w[3]*end.x,y:w[0]*start.y+w[1]*a.y+w[2]*b.y+w[3]*end.y});
 }
 points.push(end);
 return points.slice(1).map((p,i)=>segment(r,points[i],p));
}
export function consolidateNorthBridgeRoads(content, roads){
 if(!northUnifiedCrossing(content))return roads;
 const result=[];
 for(const raw of roads){
  const [a,b]=raw.from.x<raw.to.x?[raw.from,raw.to]:[raw.to,raw.from];
  // The highway/trail pairings are local to the reported crossing.
  if(!feeders.has(raw.id)||Math.min(a.y,b.y)>9100||Math.max(a.y,b.y)<7350||b.x<=limits[0]||a.x>=limits[1]){
   result.push(raw);continue;
  }
  const split=x=>({x,y:a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x)});
  if(a.x<=limits[0]){
   const p=split(limits[0]),dir=vector(a,b);
   result.push(segment(raw,a,p),...link(raw,p,trunk.from,dir,axis));
  }
  if(b.x>=limits[1]){
   const p=split(limits[1]),dir=vector(a,b);
   result.push(...link(raw,trunk.to,p,axis,dir),segment(raw,p,b));
  }
 }
 // Camp 072 still keeps its original branch, and the short bank trail now
 // links its old fork directly to the consolidated eastern road.
 result.push(...link({id:'north-unified-bank-link',width:40,secondary:true},camp072Fork,trunk.to,unit(1,.7),axis));
 return [...result,{...trunk,secondary:false}];
}
