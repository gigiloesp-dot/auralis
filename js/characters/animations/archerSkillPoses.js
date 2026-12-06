import {archerSkillPoseData} from './archerSkillPoseData.js';
export const ARCHER_SKILL_POSE_KEY='actor-archer-skill-motions';
export const ARCHER_SKILL_POSE_URL='assets/actors/heroes/base/archer-skill-motions.webp';
export const ARCHER_SKILL_POSE_CELL=Object.freeze({frameWidth:88,frameHeight:100});
const CALIBRATED={e:0,w:0,n:1,s:2,ne:3,nw:3,se:4,sw:4};
const NAMES=['neck','chest','hips','rightHand','leftHand','rightFoot','leftFoot'];
const B=6,VIEWS=15;
const clip=(id,bow,pull,beats=[0,.16,.34,.53,.74,.89])=>Object.freeze({id,bow,pull,beats});
export const ARCHER_SKILL_MOTIONS=Object.freeze([
 clip('braced-precision',[-.04,-.05,-.03,.04,.06,.02],[.48,.08,0,0,0,0]),
 clip('low-trap-placement',[.42,.51,.58,.48,.35,.17],[0,0,0,0,0,0],[0,.14,.32,.56,.76,.92]),
 clip('three-beat-volley',[-.21,.29,-.24,.21,.03,.01],[.42,.03,.34,.07,.19,0],[0,.10,.27,.39,.61,.90]),
 clip('raised-hand-focus',[.55,.59,.63,.61,.48,.27],[0,0,0,0,0,0],[0,.12,.27,.57,.76,.93]),
 clip('skyward-fan',[-.83,-1.03,-.74,-.45,-.20,0],[.5,.18,0,0,0,0],[0,.14,.29,.45,.69,.90]),
 clip('lunging-pierce',[-.13,-.17,-.09,.02,.08,.04],[.65,.06,0,0,0,0],[0,.09,.19,.40,.65,.90]),
 clip('briar-touch-sweep',[.48,.41,.18,-.19,-.02,.08],[.02,.06,.36,.15,0,0],[0,.17,.35,.51,.74,.92]),
 clip('shoot-and-recover-step',[-.12,.01,.09,.16,.14,.04],[.40,.08,0,0,0,0],[0,.09,.23,.38,.63,.89]),
 clip('forward-point-mark',[.42,.48,.49,.42,.33,.16],[0,0,0,0,0,0],[0,.16,.33,.60,.77,.91]),
 clip('side-tilt-ricochet',[.40,.71,.31,-.23,-.09,.07],[.42,.09,0,0,0,0],[0,.12,.29,.47,.68,.90]),
 clip('downward-frost-snap',[-.20,.36,.75,.48,.14,.06],[.35,.04,0,0,0,0],[0,.08,.24,.50,.72,.90]),
 clip('outstretched-wind-ward',[.84,1.10,1.04,.82,.46,.17],[0,0,0,0,0,0],[0,.13,.31,.54,.79,.93]),
 clip('anchored-finishing-draw',[.12,-.09,-.19,-.05,.05,.01],[.67,.33,.02,0,0,0],[0,.19,.42,.57,.75,.93]),
 clip('vine-reel-pull',[-.04,.32,.62,.48,.22,.07],[.28,.17,0,0,0,0],[0,.12,.35,.55,.72,.91]),
 clip('embers-low-to-high',[.40,-.66,-.83,-.44,-.13,.02],[.12,.25,.02,0,0,0],[0,.18,.35,.61,.78,.92]),
]);
export function archerSkillPose(direction,id,progress){
 const match=/^archer_(\d+)$/.exec(id||''),index=match?Number(match[1]):-1,bank=CALIBRATED[direction];
 const motion=ARCHER_SKILL_MOTIONS[index];
 if(!motion||!Number.isInteger(bank))return null;
 const p=Math.max(0,Math.min(1,Number(progress)||0));
 let pose=0;while(pose<B-1&&p>=motion.beats[pose+1])pose++;
 const frac=pose>=B-1?0:(p-motion.beats[pose])/(motion.beats[pose+1]-motion.beats[pose]);
 const lerp=series=>series[pose]+((series[pose+1]??series[pose])-series[pose])*frac;
 const frame=(bank*VIEWS+index)*B+pose,points=archerSkillPoseData[frame];
 const flipX=direction.endsWith('w'),sign=flipX?-1:1;
 const anchors=Object.fromEntries(NAMES.map((name,i)=>{
  const j=flipX&&i>=5?(i===5?6:5):i;
  return [name,{x:points[2*j]*sign,y:points[2*j+1]}];
 }));
 return {key:ARCHER_SKILL_POSE_KEY,frame,anchors,flipX,baseline:.9,pixelScale:2,sourceBank:'attack',
  gesture:{id:motion.id,angle:lerp(motion.bow)*sign||0,pull:lerp(motion.pull)}};
}
