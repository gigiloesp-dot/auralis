// Riverhaven's two walkable levels share the overworld coordinates. This
// module has no renderer dependencies and can be used by both collision paths.
export const WARDEN_NPC_ID='riverhaven-varden';
export const WARDEN_POST=Object.freeze([-153,-332]);
export const CITADEL=Object.freeze({
 left:-515,right:515,top:-410,bottom:410,outerX:670,outerY:562,
 gate:79,stairHalf:88,upperEdge:-120,stairFoot:32,levelHeight:49,
 lowerSpawn:[107,0]
});
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export const citadelFor=c=>c?.riverhavenCitadel;
export const citadelOwned=(c,p,pad=0)=>Math.abs(p.x-c.x)<=CITADEL.outerX+pad&&Math.abs(p.y-c.y)<=CITADEL.outerY+pad;
export function citadelWater(c,x,y){
 const a=CITADEL,u=x-c.x,v=y-c.y;
 const outer=Math.max(Math.abs(u)/a.outerX,Math.abs(v)/a.outerY);
 // Softly cut off the four outside corners, but leave a solid ring
 // enveloping the rectangular island and all the wall foundations.
 return outer<=1&&Math.abs(u)/a.outerX+Math.abs(v)/a.outerY<=1.84&&
  (u<a.left||u>a.right||v<a.top||v>a.bottom);
}
export function citadelMapGeometry(content){
 const c=citadelFor(content);if(!c)return null;
 const a=CITADEL,{outerX:r,outerY:t}=a,points=coords=>coords.map(([x,y])=>({x:c.x+x,y:c.y+y}));
 return {moat:points([[-r,-t*.84],[-r*.84,-t],[r*.84,-t],[r,-t*.84],[r,t*.84],[r*.84,t],[-r*.84,t],[-r,t*.84]]),
  island:points([[a.left,a.top],[a.right,a.top],[a.right,a.bottom],[a.left,a.bottom]]),
  bridge:points([[a.right,-a.gate],[a.outerX+32,-a.gate],[a.outerX+32,a.gate],[a.right,a.gate]])};
}
// A restrained look-ahead frames the tall roofs as the hero comes up
// the only bridge. This is purely camera framing, not a zone transition.
export function citadelCameraWeight(content,x,y){
 const c=citadelFor(content);if(!c)return 0;
 const u=x-c.x,v=y-c.y;
 const ease=v=>{const t=clamp(v,0,1);return t*t*(3-2*t);};
 const gate=ease((u-300)/178)*ease((1054-u)/170)*ease((245-Math.abs(v))/125);
 const upper=.68*ease((-120-u)/170)*ease((310-Math.abs(v))/185);
 return Math.max(gate,upper);
}
export function citadelBlocks(content,x,y,radius=0){
 const c=citadelFor(content);if(!c)return false;
 const a=CITADEL,u=x-c.x,v=y-c.y;
 if(Math.abs(u)>a.outerX+radius+35||Math.abs(v)>a.outerY+radius+35)return false;
 for(const [dx,dy] of [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius],[radius*.707,radius*.707],[radius*.707,-radius*.707],[-radius*.707,radius*.707],[-radius*.707,-radius*.707]]){
  if(citadelWater(c,x+dx,y+dy)&&!(u+dx>=a.right-1&&Math.abs(v+dy)<=a.gate))return true;
 }
 // Only the central staircase connects the terrace with the courtyard.
 if(Math.abs(v)+radius>a.stairHalf&&Math.abs(u-a.upperEdge)<radius+8&&Math.abs(v)<a.bottom-8)return true;
 if(u>a.upperEdge-radius&&u<a.stairFoot-3&&Math.abs(Math.abs(v)-a.stairHalf)<radius+2)return true;
 return false;
}
export function citadelElevation(content,x,y){
 const c=citadelFor(content);if(!c)return 0;
 const a=CITADEL,u=x-c.x,v=y-c.y;
 if(Math.abs(v)>a.bottom||u<a.left-1)return 0;
 if(u<=a.upperEdge)return a.levelHeight;
 if(u<a.stairFoot&&Math.abs(v)<=a.stairHalf)return a.levelHeight*(a.stairFoot-u)/(a.stairFoot-a.upperEdge);
 if(u>=a.right&&u<=a.outerX+32&&Math.abs(v)<=a.gate){
  const t=(u-a.right)/(a.outerX+32-a.right);const f=1-Math.abs(2*t-1);return 9*f*f*(3-2*f);
 }
 return 0;
}
const rect=(x,y,w,d)=>[{x:x-w/2,y:y-d/2},{x:x+w/2,y:y-d/2},{x:x+w/2,y:y+d/2},{x:x-w/2,y:y+d/2}];
function prop(c,id,kind,u,v,w,d,height,style,solid=true){
 const x=c.x+u,y=c.y+v,groundFootprint=rect(x,y,w,d),r=Math.hypot(w/2,d/2);
 const deck={riverhavenCitadel:c},contact=groundFootprint.map(p=>p.x+p.y+citadelElevation(deck,p.x,p.y)*Math.SQRT1_2);
 const decoration={id:'riverhaven-capital-'+id,x,y,kind,style,height,scale:1,r,groundFootprint,contactDepth:Math.max(...contact)};
 const obstacle={id:decoration.id,x,y,kind,r,minX:x-w/2,minY:y-d/2,maxX:x+w/2,maxY:y+d/2,polygons:[groundFootprint],flightBlocked:true};
 if(!solid)Object.assign(obstacle,{r:0,minX:x,maxX:x,minY:y,maxY:y,polygons:[]});
 return {decoration,obstacle};
}
export function buildRiverhavenCitadel(content,town){
 const c={x:town.x,y:town.y},a=CITADEL,props=[],add=(...args)=>props.push(prop(c,...args));
 for(const side of [a.top,a.bottom])for(let i=0;i<10;i++)
  add('wall-y-'+side+'-'+i,'capitalWall',-450+i*100,side,101,28,69,'citadel-wall');
 for(let i=0;i<8;i++){
  const y=-350+i*100;
  add('wall-w-'+i,'capitalWall',a.left,y,28,101,73,'citadel-wall');
  if(Math.abs(y)>=150)add('wall-e-'+i,'capitalWall',a.right,y,28,101,75,'citadel-wall');
 }
 for(const x of [a.left,a.right])for(const y of [a.top,a.bottom])
  add('tower-'+x+'-'+y,'capitalTower',x,y,72,72,126,'citadel-tower');
 for(const y of [-116,116])add('gate-tower-'+y,'capitalTower',a.right,y,87,74,159,'citadel-tower');
 add('gate','capitalGate',a.right,0,49,164,181,'citadel-open-gate',false);
 add('castle','capitalHouse',-390,0,178,188,126,'citadel-keep');
 for(const [i,[x,y]] of [[352,-313],[130,-325],[308,318],[85,322],[-326,-293],[-317,289],[345,243]].entries())
  add('house-'+i,'capitalHouse',x,y,104,75,51,'cottage-'+i%3);
 for(const [i,x,y] of [[0,334,-151],[1,216,-153],[2,435,165],[3,-210,257],[4,156,246],[5,-204,-231]])
  add('stall-'+i,'capitalStall',x,y,61,44,41,'citadel-stall-'+i);
 add('fountain','capitalFountain',251,64,88,84,35,'citadel-fountain');
 // Small objects are off travel lines and give the lanes a distinct rhythm.
 for(const [i,x,y] of [[0,435,225],[1,440,-244],[2,-258,-135],[3,-262,257],[4,62,148],[5,30,-195],[6,235,288],[7,-435,146]])
  add('planter-'+i,'capitalPlanter',x,y,47,37,24,'citadel-planter');
 return {...content,riverhavenCitadel:c,capital:{townId:town.id,x:c.x,y:c.y,halfSize:650},capitalProps:props,capitalClearedScenery:new Set()};
}
const posts={
 // Three public posts are on separate sides of the lower courtyard.
 // The storehouse, armor shop, terminal and VIP counter are distributed
 // along the upper terrace, away from the gate and the stair landing.
 sella:[240,169],oren:[56,-232],tovis:[-392,204],
 // Smiths stand beside the open side of their cottages, not on their
 // roof lines or in the eastern wall's foreground silhouette.
 [WARDEN_NPC_ID]:WARDEN_POST,
 'forest-teleporter':[-97,-261],'forest-weaponsmith':[405,-373],
 'riverhaven-armorsmith':[-251,-196],'vip-merchant-forest':[-179,347]
};
export const riverhavenResident=(content,npc)=>{
 const c=citadelFor(content),p=posts[npc.id];
 return c&&p?{...npc,x:c.x+p[0],y:c.y+p[1],citadelResident:true}:npc;
};
