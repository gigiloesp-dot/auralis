// Same unlock-level ladder for all classes; each bought rank adds 20 points.
// This is the cast's base coefficient, before splitting it into waves/hits.
export function skillDamagePercent(skill,rank=1){
 const level=Math.max(1,Math.min(40,Number(skill.level)||1));
 const learned=Math.max(1,Math.min(5,Math.floor(rank)||1));
 return 120+Math.round((level-1)*100/39)+20*(learned-1);
}
