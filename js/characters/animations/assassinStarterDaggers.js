// Painted shapes for the paired level-one dagger appearance A.
// One local origin per measured fist; no gameplay length or timing change.
export function drawAssassinDaggerA(g,reach,h){
 const w=h*.030,guard=h*.061,butt=h*.074,root=h*.066;
 const polygon=(color,points)=>{g.fillStyle(color,1).beginPath().moveTo(points[0].x,points[0].y);for(const p of points.slice(1))g.lineTo(p.x,p.y);g.closePath().fillPath();};
 const path=(color,thick,pts)=>{g.lineStyle(thick,color,1).beginPath().moveTo(...pts[0]);for(const pt of pts.slice(1))g.lineTo(...pt);g.strokePath();};
 polygon(0x362b25,[{x:root-1,y:-w-1},{x:reach*.69,y:-w*.91},{x:reach,y:0},{x:reach*.67,y:w*.92},{x:root-1,y:w+1}]);
 polygon(0xb7aa9c,[{x:root,y:-w},{x:reach*.69,y:-w*.82},{x:reach,y:0},{x:reach*.67,y:w*.82},{x:root,y:w}]);
 polygon(0x837a70,[{x:root,y:0},{x:reach,y:0},{x:reach*.67,y:w*.82},{x:root,y:w}]);
 path(0xe5d6c3,Math.max(.7,h*.01),[[root,-w+.2],[reach*.69,-w*.82],[reach-.5,0]]);
 path(0x69513e,Math.max(3,h*.045),[[-butt,0],[root,0]]);
 path(0xa27751,Math.max(.8,h*.013),[[-butt+.6,-.65],[root-.2,-.65]]);
 path(0x967047,Math.max(1.7,h*.022),[[root,-guard],[root,guard]]);
 path(0xc69a63,Math.max(.65,h*.01),[[root+.5,-guard+.5],[root+.5,guard-.4]]);
 path(0xa2794f,Math.max(1.4,h*.016),[[-butt,-w*.65],[-butt,w*.65]]);
}
