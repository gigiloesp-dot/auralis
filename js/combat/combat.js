export function calculateDamage({attack=5,defense=0,critical=false,criticalDamageBonus=0}={}){return Math.max(1,Math.round(attack*(critical?1.5*(1+Math.max(0,criticalDamageBonus)):1)-defense*.45));}
export function equipmentLifeSteal(hero,damageDealt,rate){
 if(!Number.isFinite(damageDealt)||damageDealt<=0||!Number.isFinite(rate)||rate<=0||!(hero.hp>0)||!(hero.maxHp>hero.hp))return 0;
 const before=hero.hp;
 // Fractions are retained: five small strikes still heal exactly as much as one with the same damage.
 hero.hp=Math.min(hero.maxHp,hero.hp+damageDealt*rate);
 return hero.hp-before;
}
