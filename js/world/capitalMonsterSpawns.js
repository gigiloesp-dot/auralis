// Only individual monsters change position; no camp, route, or quest ID changes.
// Keep part of the starter pack at Rivenor for existing village characters.
const velaronWolfPosts=Object.freeze({
 'forest-starter-wolf-6':[9080,13220],
 'forest-starter-wolf-4':[9170,13175],
 'forest-starter-wolf-5':[9260,13220],
 'forest-starter-wolf-7':[9080,13310],
 'forest-starter-wolves-reinforcement-1':[9215,13265],
 'forest-starter-wolves-reinforcement-2':[9305,13310]
});
export const VELARON_WOLF_CLEARING=Object.freeze({x:9200,y:13225,radius:180});
export function arrangeCapitalMonsters(content){
 if(content.id!=='forest')return content.camps;
 return content.camps.map(camp=>camp.id!=='forest-starter-wolves'?camp:{...camp,
  spawns:camp.spawns.map(spawn=>{
   const post=velaronWolfPosts[spawn.id];
   return post?{...spawn,x:post[0],y:post[1],patrolHome:VELARON_WOLF_CLEARING}:spawn;
  })
 });
}
