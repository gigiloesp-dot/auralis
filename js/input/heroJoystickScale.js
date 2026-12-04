export const HERO_JOYSTICK_DEADZONE=.08;
// Other classes keep their current touch response. For the archer a small
// pull starts a comfortable jog; the outer edge is the unchanged top speed.
export function heroJoystickScale(classId,x,y){
 const magnitude=Math.hypot(x,y);
 if(!Number.isFinite(magnitude)||magnitude<=HERO_JOYSTICK_DEADZONE)return 0;
 if(classId!=='archer')return 1;
 const t=Math.min(1,(magnitude-HERO_JOYSTICK_DEADZONE)/(1-HERO_JOYSTICK_DEADZONE));
 // Give the center a gentle ramp and use the exact legacy speed at
 // full pull, without switching or resetting the animation in between.
 return t<.24?.4*(t/.24)**1.35:.4+.6*(t-.24)/.76;
}
