// One repertoire per class; this is presentation, not a balance table.
// Impact, cooldown, resource costs and target selection remain in combat.
const move=(id,shape,start,end,lean,reach,color,bright)=>({id,shape,start,end,lean,reach,color,bright});
const blade=0x9abdc5,steel=0xf2f9ef,gold=0xd6ac53,sun=0xffefb8,violet=0x9981c7,lilac=0xeee1ff,
 string=0xd5b87d,quill=0xfff0cc,azure=0x68b4dc,ice=0xe6f7ff,ember=0xdf8f48,flame=0xffdea6;
const repertoire={
 warrior:[
  move('sword-forehand','sweep',-1.10,.88,.13,46,blade,steel),
  move('sword-backhand','sweep',1.03,-.83,-.12,49,blade,steel),
  move('sword-cleave','cleave',-.59,.32,.18,60,gold,steel)],
 paladin:[
  move('oath-sweep','sweep',-.94,.77,.1,44,gold,sun),
  move('oath-thrust','thrust',.12,0,.1,64,gold,sun),
  move('shield-bash','shield',0,0,.15,36,gold,sun)],
 assassin:[
  move('dagger-right','sweep',-.89,.57,.11,38,violet,lilac),
  move('dagger-left','sweep',.93,-.63,-.11,38,violet,lilac),
  move('dagger-cross','cross',-.85,.85,.16,39,violet,lilac),
  move('dagger-lunge','thrust',.23,0,.18,57,violet,lilac)],
 archer:[
  move('bow-long-draw','draw',-.13,0,.07,52,string,quill),
  move('bow-crouch-shot','crouch',.18,0,0,48,string,quill)],
 mage:[
  move('staff-sigil','sigil',-.35,0,.09,21,azure,ice),
  move('staff-pulse','pulse',.40,0,-.07,29,azure,ice),
  move('staff-spiral','spiral',-.55,0,.13,27,azure,ice),
  move('staff-fan','fan',.59,0,-.12,28,azure,ice)],
 cannoneer:[
  move('cannon-braced','blast',-.08,0,.13,34,ember,flame),
  move('cannon-recoil','recoil',.16,0,-.07,43,ember,flame),
  move('cannon-spark','spark',-.22,0,-.12,31,ember,flame),
  move('cannon-smoke','smoke',.25,0,.19,32,ember,flame)]
};
export const BASIC_ATTACK_REPERTOIRE=Object.freeze(Object.fromEntries(
 Object.entries(repertoire).map(([id,rows])=>[id,Object.freeze(rows.map(Object.freeze))])
));
export function basicAttackMove(classId,index=0){
 const rows=BASIC_ATTACK_REPERTOIRE[classId]||BASIC_ATTACK_REPERTOIRE.warrior;
 return rows[((Math.trunc(index)||0)%rows.length+rows.length)%rows.length];
}
const clamp=v=>Math.min(1,Math.max(0,v)),ease=t=>t*t*(3-2*t);
export function basicAttackMotion(classId,index,progress,impact=.64){
 const move=basicAttackMove(classId,index),p=clamp(progress);
 const start=impact-(move.shape==='snap'?.19:.32),fade=Math.max(0,impact-.16);
 const wind=ease(clamp(p/start)),strike=ease(clamp((p-start)/(impact-start))),recovery=ease(clamp((p-impact)/(1-impact)));
 const pulse=Math.sin(Math.PI*clamp((p-fade)/(.94-fade)));
 const before=move.start*wind,arc=(before+(move.end-before)*strike)*(1-recovery);
 const motion={move,arc,impact,progress:p,strike,recovery,pulse,lean:move.lean*(strike-recovery),recoil:(strike-recovery)*(classId==='cannoneer'?8:2)};
 if(move.shape==='crouch'){
  const ready=impact*.54,drawStart=impact*.64,full=impact*.83;
  // Retain the former second slot's release marker and interval. Only its
  // pose/string choreography changes, and drawing never precedes crouching.
  const frame=p<impact*.15?0:p<ready?1:p<full?2:p<impact+.09?3:p<.84?2:p<.96?1:0;
  const draw=p<impact?.78*ease(clamp((p-drawStart)/(impact-drawStart))):0;
  motion.crouch={frame,draw,hasArrow:p>=drawStart&&p<impact};
 }
 return motion;
}
