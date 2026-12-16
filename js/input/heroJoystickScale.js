import {getClass} from '../characters/classes.js';
const usesReferencePace=id=>id==='archer'||id==='assassin'||id==='paladin'||id==='mage'||id==='cannoneer';
export const heroNominalSpeed=(classId,speed)=>['assassin','paladin','mage','cannoneer'].includes(classId)?225*getClass('archer').speed:speed;
export const HERO_JOYSTICK_DEADZONE=.08;
// Other classes keep their current touch response. For the archer a small
// pull starts a comfortable jog; the outer edge is the unchanged top speed.
export function heroJoystickScale(classId,x,y){
 const magnitude=Math.hypot(x,y);
 if(!Number.isFinite(magnitude)||magnitude<=HERO_JOYSTICK_DEADZONE)return 0;
 if(!usesReferencePace(classId)&&classId!=='warrior')return 1;
 const t=Math.min(1,(magnitude-HERO_JOYSTICK_DEADZONE)/(1-HERO_JOYSTICK_DEADZONE));
 // Give the center a gentle ramp and use the exact legacy speed at
 // full pull, without switching or resetting the animation in between.
 return t<.24?.4*(t/.24)**1.35:.4+.6*(t-.24)/.76;
}

// Isometric projection displays a diagonal world-space unit at sqrt(2/5)
// times the length of a horizontal one. Match that visible pace when the
// Archer aims exactly sideways, with no speed jump at the sector boundary.
export const ARCHER_SIDE_PACE_FACTOR=Math.sqrt(2/5);
const SIDE_SECTOR_SLOPE=Math.tan(Math.PI/8);
export function heroScreenPaceFactor(classId,x,y){
 if(!usesReferencePace(classId)||!Number.isFinite(x)||!Number.isFinite(y)||!x)return 1;
 const t=Math.min(1,Math.abs(y/x)/SIDE_SECTOR_SLOPE);
 return ARCHER_SIDE_PACE_FACTOR+(1-ARCHER_SIDE_PACE_FACTOR)*t*t*(3-2*t);
}
