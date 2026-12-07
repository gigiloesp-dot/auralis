// Terraces share the simulation's normal XY. Height is sampled by both the
// ground mesh and the actor/marker projection, never used to bridge a void.
const plans=new WeakMap();
const clamp=n=>Math.max(0,Math.min(1,n));
const hash=id=>{let h=0;for(const c of String(id))h=(Math.imul(h,31)+c.charCodeAt(0))>>>0;return h;};
export function dungeonReliefPlan(content){
 if(!content?.dungeon||content.arenaFloor||!content.roads?.length)return [];
 if(plans.has(content.roads))return plans.get(content.roads);
 const legs=[],seed=hash(content.dungeonId||content.id)+(content.floor||0)*17;
 for(const road of content.roads)for(let i=1;i<road.points.length;i++){
  const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
  if(len<258||Math.abs(dx)>.01&&Math.abs(dy)>.01)continue;
  const n=legs.length,ux=dx/len,uy=dy/len,cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
  const half=Math.min(158,len*.4),side=Math.min(66,Math.max(31,road.width*.33)),height=24+(seed+n*13)%17;
  legs.push({cx,cy,ux,uy,half,side,height,width:road.width,roadId:road.id,ramp:Math.min(110,Math.max(88,half*.74)),rank:hash(road.id+':'+n+':'+seed)});
 }
 const chosen=[];
 for(const leg of legs.sort((a,b)=>a.rank-b.rank)){
  if(chosen.some(p=>Math.hypot(leg.cx-p.cx,leg.cy-p.cy)<330))continue;
  chosen.push(leg);
  if(chosen.length>=(content.farmCatacomb?4:3))break;
 }
 // Keep a visible change of terrain near the entrance without forcing a stairway.
 const first=legs.slice().sort((a,b)=>Math.hypot(a.cx-content.entry.x,a.cy-content.entry.y)-Math.hypot(b.cx-content.entry.x,b.cy-content.entry.y))[0];
 if(first&&!chosen.includes(first)){
  for(let i=chosen.length-1;i>=0;i--)if(Math.hypot(chosen[i].cx-first.cx,chosen[i].cy-first.cy)<330)chosen.splice(i,1);
  chosen.unshift(first);
 }
 const themes={
  frost:['bridge','slope','slope','stairs'],
  shadow:['slope','bridge','slope','slope'],
  beast:['slope','stairs','slope','bridge']
 };
 const rhythms=[['slope','bridge','slope'],['slope','slope','stairs'],['stairs','slope','bridge'],['slope','stairs','slope']];
 const sequence=themes[content.theme]||rhythms[seed%rhythms.length];
 // Never advertise a bridge on a side nook when the main crossing is
 // narrow enough to show both banks. Paths and collision remain untouched.
 const bridgeWanted=sequence.includes('bridge'),poolCandidate=bridgeWanted
  ?chosen.filter(p=>p.width<=200).sort((a,b)=>a.width-b.width)[0]:null;
 const result=chosen.map((p,i)=>{
  const mode=p===poolCandidate?'bridge':sequence[i%sequence.length]==='bridge'?'slope':sequence[i%sequence.length];
  const height=mode==='slope'?Math.round(p.height*.78):mode==='bridge'?Math.max(31,p.height):p.height;
  return {...p,mode,height,ramp:mode==='bridge'?p.half*.62:mode==='slope'?p.half*.95:p.ramp};
 });
 plans.set(content.roads,result);return result;
}
export function dungeonHeight(content,x,y){
 let h=0;
 for(const {cx,cy,ux,uy,half,side,height,ramp,mode} of dungeonReliefPlan(content)){
  const dx=x-cx,dy=y-cy,along=Math.abs(dx*ux+dy*uy),cross=Math.abs(dx*-uy+dy*ux);
  if(along>=half||cross>=side+84)continue;
  const grade=clamp((half-along)/ramp),rise=mode==='slope'?grade*grade*(3-2*grade):grade;
  h=Math.max(h,height*rise*clamp((side+84-cross)/84));
 }
 return h;
}
export function dungeonChunkRelief(content,chunk){
 return dungeonReliefPlan(content).some(p=>{
  const radius=Math.max(p.half,p.side+84)+3,x=Math.max(chunk.x,Math.min(chunk.x+chunk.width,p.cx)),y=Math.max(chunk.y,Math.min(chunk.y+chunk.height,p.cy));
  return Math.abs(x-p.cx)<=radius&&Math.abs(y-p.cy)<=radius;
 });
}
