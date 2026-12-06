// Painted shapes for paired level-one dagger appearance A. An equipped
// hilt lies under the painted palm; the blade still uses the measured grip.
const dimensions=h=>({w:h*.030,guard:h*.054,butt:h*.060,root:h*.056});
const path=(g,color,thick,pts)=>{g.lineStyle(thick,color,1).beginPath().moveTo(...pts[0]);for(const pt of pts.slice(1))g.lineTo(...pt);g.strokePath();};
export function drawAssassinDaggerHilt(g,h){
 const {w,butt,root}=dimensions(h);
 path(g,0x69513e,Math.max(2.5,h*.037),[[-butt,0],[root,0]]);
 path(g,0xa27751,Math.max(.7,h*.011),[[-butt+.6,-.65],[root-.2,-.65]]);
 path(g,0xa2794f,Math.max(1.2,h*.014),[[-butt,-w*.60],[-butt,w*.60]]);
}
export function drawAssassinDaggerA(g,reach,h,showHilt=true){
 const {w,guard,root}=dimensions(h);
 const polygon=(color,points)=>{g.fillStyle(color,1).beginPath().moveTo(points[0].x,points[0].y);for(const p of points.slice(1))g.lineTo(p.x,p.y);g.closePath().fillPath();};
 if(showHilt)drawAssassinDaggerHilt(g,h);
 polygon(0x362b25,[{x:root-1,y:-w-1},{x:reach*.69,y:-w*.91},{x:reach,y:0},{x:reach*.67,y:w*.92},{x:root-1,y:w+1}]);
 polygon(0xb7aa9c,[{x:root,y:-w},{x:reach*.69,y:-w*.82},{x:reach,y:0},{x:reach*.67,y:w*.82},{x:root,y:w}]);
 polygon(0x837a70,[{x:root,y:0},{x:reach,y:0},{x:reach*.67,y:w*.82},{x:root,y:w}]);
 path(g,0xe5d6c3,Math.max(.7,h*.01),[[root,-w+.2],[reach*.69,-w*.82],[reach-.5,0]]);
 path(g,0x967047,Math.max(1.65,h*.021),[[root,-guard],[root,guard]]);
 path(g,0xc69a63,Math.max(.65,h*.01),[[root+.5,-guard+.5],[root+.5,guard-.4]]);
}
// In neutral front/back views both wrists hang beside the legs, so neither
// blade should point back across the trousers and its partner's forearm.
export function restingAssassinDaggers(direction,rightHand,leftHand){
 if(direction!=='s'&&direction!=='n')return null;
 const side=Math.sign(rightHand.x-leftHand.x)||1;
 return [Math.atan2(1,side*.18),Math.atan2(1,-side*.18)];
}
