// PvE only. Positive gaps mean the attacker is lower than the target.
const MISS=[[0,0],[5,.05],[11,.30],[20,.45],[41,.70]];
const LANDED=[[0,1],[5,.90],[11,.65],[20,.35],[41,.05]];
const ENEMY_PRESSURE=[[0,1],[5,1.05],[11,1.15],[20,1.55],[30,2],[41,2.4]];
function at(points,gap){
 if(!Number.isFinite(gap)||gap<=0)return points[0][1];
 for(let i=1;i<points.length;i++){
  const [a,x]=points[i-1],[b,y]=points[i];
  if(gap<=b)return x+(y-x)*(gap-a)/(b-a);
 }
 return points.at(-1)[1];
}
export const pveLevelMiss=(from,to)=>at(MISS,to-from);
export const pveLandedMultiplier=(from,to)=>at(LANDED,to-from);
export const pveEnemyPressure=(from,to)=>at(ENEMY_PRESSURE,from-to);
export const pveScaledHit=(damage,from,to)=>{const scale=pveLandedMultiplier(from,to);return scale===1?damage:Math.max(1,Math.round(damage*scale));};
export const pveReturningIsProtected=(heroLevel,enemyLevel)=>enemyLevel-heroLevel>=20;
export function pveMitigatedDamage(attack,defense,curve,attackerLevel,defenderLevel){
 return Math.max(1,Math.round(attack*Math.exp(-Math.max(0,defense)/curve)*
  pveLandedMultiplier(attackerLevel,defenderLevel)*pveEnemyPressure(attackerLevel,defenderLevel)));
}
