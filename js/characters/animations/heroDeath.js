// Timeline in milliseconds. Each strip choreographs an impact, loss of balance,
// contact and a readable hold. Channels: time, tilt, drift, sink, squash, opacity.
// No new atlas/frame is needed: the fully dressed pose is moved as one rig.
const DEATH = Object.freeze({
 warrior:{ duration:1100, frames:[
  [0,0,0,0,1,1],[95,-.12,-2,-2,1.01,1],[310,.23,1,7,.94,1],
  [540,1.15,7,8,.99,1],[655,1.57,11,15,.93,1],[730,1.49,11,13,1,1],[880,1.53,11,15,.98,1],[1100,1.53,11,15,.98,.85],
 ]},
 archer:{ duration:1000, frames:[
  [0,0,0,0,1,1],[100,-.2,3,-2,1.02,1],[220,.40,7,1,.98,1],
  [435,1.11,14,7,.98,1],[555,1.59,17,13,.95,1],[620,1.47,17,10,1,1],[740,1.52,17,12,1,1],[1000,1.52,17,12,1,.85],
 ]},
 mage:{ duration:1170, frames:[
  [0,0,0,0,1,1],[145,.13,1,-7,1.01,1],[330,.33,3,-9,1,1],
  [520,.73,6,-3,1,1],[720,1.40,9,10,.98,1],[825,1.52,11,13,.98,1],[950,1.48,11,13,.99,1],[1170,1.48,11,13,.99,.64],
 ]},
 paladin:{ duration:1120, frames:[
  [0,0,0,0,1,1],[115,-.09,-2,1,1,1],[305,.12,-1,9,.95,1],
  [485,.52,3,13,.95,1],[660,1.46,7,16,.91,1],[735,1.38,7,13,.99,1],[895,1.46,7,15,.97,1],[1120,1.46,7,15,.97,.85],
 ]},
 assassin:{ duration:970, frames:[
  [0,0,0,0,1,1],[85,.25,3,-3,1,1],[210,-.04,9,5,.95,1],
  [385,.89,18,8,.96,1],[510,1.62,21,14,.91,1],[580,1.49,22,10,1,1],[735,1.54,22,12,1,1],[970,1.54,22,12,1,.79],
 ]},
 cannoneer:{ duration:1050, frames:[
  [0,0,0,0,1,1],[100,.31,8,-4,1.03,1],[275,.82,13,-1,1.01,1],
  [455,1.66,17,14,.87,1],[525,1.33,18,9,1,1],[640,1.57,19,12,.94,1],[800,1.52,19,12,.99,1],[1050,1.52,19,12,.99,.85],
 ]},
});
const profileFor=classId=>DEATH[classId]||DEATH.warrior;
export const heroDeathDuration=classId=>profileFor(classId).duration;
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
export function heroDeathPose(classId,angle,elapsedMs,out={}){
 const {duration,frames}=profileFor(classId);
 const elapsed=Math.max(0,Math.min(duration,elapsedMs||0));
 let index=1;while(index<frames.length-1&&frames[index][0]<elapsed)index++;
 const a=frames[index-1],b=frames[index],u=ease((elapsed-a[0])/(b[0]-a[0]));
 // Fall away from the character's last facing. Use a stable side also when
 // viewed head-on, rather than flipping from a near-zero cosine every frame.
 const side=Math.cos(angle)>=.24?-1:Math.cos(angle)<=-.24?1:Math.sin(angle)<0?1:-1;
 out.rotation=side*lerp(a[1],b[1],u);out.x=side*lerp(a[2],b[2],u);
 out.y=lerp(a[3],b[3],u);out.scaleY=lerp(a[4],b[4],u);out.alpha=lerp(a[5],b[5],u);
 out.elapsed=elapsed;out.duration=duration;
 return out;
}
