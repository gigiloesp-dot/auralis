// Display-only: matte forged iron, with a small reflected highlight.
// Combat still supplies this projectile's native collision radius and speed.
export const CANNONBALL_IRON=0x30363b;
export const CANNONBALL_VISUAL_SCALE=.5;
export function drawIronCannonball(g,collisionRadius){
 const r=collisionRadius*CANNONBALL_VISUAL_SCALE;
 g.fillStyle(0x171b1f,1).fillCircle(0,0,r);
 g.fillStyle(CANNONBALL_IRON,1).fillCircle(0,-r*.09,r*.86);
 g.fillStyle(0x444c51,1).fillCircle(-r*.15,-r*.22,r*.65);
 g.fillStyle(0x566166,1).fillCircle(-r*.27,-r*.34,r*.42);
 g.fillStyle(0x758087,.85).fillEllipse(-r*.30,-r*.40,r*.53,r*.25);
 return g;
}
