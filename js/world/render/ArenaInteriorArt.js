const TAU=Math.PI*2;
const hash=(x,y,n=0)=>{let h=Math.imul(x^6917,1836311903)^Math.imul(y^9750,2971215073)^Math.imul(n+1,1597334677);return ((h^h>>>15)>>>0)/4294967296;};
function path(ctx,pts){ctx.beginPath();for(let i=0;i<pts.length;i++)(i?ctx.lineTo:ctx.moveTo).apply(ctx,pts[i]);ctx.closePath();}
function circle(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,TAU);}
function ring(ctx,x,y,r,ink,width){circle(ctx,x,y,r);ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke();}
function segment(ctx,x,y,r1,r2,a1,a2){
 ctx.beginPath();ctx.arc(x,y,r2,a1,a2);ctx.arc(x,y,r1,a2,a1,true);ctx.closePath();
}
const line=(ctx,x,y,X,Y,ink,w=1)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=ink;ctx.lineWidth=w;ctx.stroke();};
function glow(ctx,x,y,r,ink){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,ink);g.addColorStop(1,'#43dfda00');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
}
function stoneBand(ctx,x,y,inner,outer,count,phase,colors){
 for(let i=0;i<count;i++){
  const a=(i+phase)*TAU/count,b=a+TAU/count,gap=.004;
  segment(ctx,x,y,inner,outer,a+gap,b-gap);ctx.fillStyle=colors[Math.floor(hash(i,inner,2)*colors.length)];ctx.fill();
  ctx.strokeStyle='#271f1a';ctx.lineWidth=1.5;ctx.stroke();
  ctx.beginPath();ctx.arc(x,y,outer-1,a+gap,b-gap);ctx.strokeStyle='#cebc9562';ctx.lineWidth=1;ctx.stroke();
 }
}
function engrave(ctx,x,y,a,mark){
 ctx.save();ctx.translate(x,y);ctx.rotate(a);
 ctx.lineWidth=3.5;ctx.strokeStyle='#1d2829';ctx.lineCap='round';ctx.lineJoin='round';
 const pts=mark?[[0,-7],[-5,0],[0,6],[5,0],[0,-7]]:[[-6,-4],[0,4],[6,-4],[0,-1],[-6,-4]];
 ctx.beginPath();pts.forEach(([u,v],i)=>(i?ctx.lineTo(u,v):ctx.moveTo(u,v)));ctx.stroke();ctx.strokeStyle='#91ddd044';ctx.lineWidth=1.1;ctx.stroke();
 ctx.restore();
}
export function paintArenaInterior(ctx,{x,y,radius:r},chunk,voidColor){
 ctx.save();ctx.translate(-chunk.x,-chunk.y);
 ctx.fillStyle=voidColor;ctx.fillRect(chunk.x,chunk.y,chunk.width,chunk.height);
 glow(ctx,x,y,r+94,'#5764626b');
 // Three masonry courses stay outside the playable footprint.
 circle(ctx,x,y,r+37);ctx.fillStyle='#241f22';ctx.fill();
 stoneBand(ctx,x,y,r+23,r+36,80,.5,['#514c49','#5b534b','#695f54','#433e42']);
 stoneBand(ctx,x,y,r+11,r+22,72,0,['#635951','#726657','#514849','#7f6d5a']);
 stoneBand(ctx,x,y,r,r+11,80,.5,['#9d8769','#706257','#88755d','#a98e6b']);
 ctx.save();circle(ctx,x,y,r);ctx.clip();
 const ground=ctx.createRadialGradient(x-135,y-100,18,x,y,r);
 ground.addColorStop(0,'#8c7c64');ground.addColorStop(.64,'#60594d');ground.addColorStop(1,'#393938');
 ctx.fillStyle=ground;ctx.fillRect(x-r,y-r,r*2,r*2);
 // Staggered inlaid slabs, anchored in world coordinates across chunk edges.
 const tw=50,th=35;
 for(let j=Math.floor((chunk.y-40)/th);j<=Math.floor((chunk.y+chunk.height+40)/th);j++){
  for(let i=Math.floor((chunk.x-60)/tw);i<=Math.floor((chunk.x+chunk.width+60)/tw);i++){
   const X=i*tw+(j%2?.5*tw:0),Y=j*th;if(Math.hypot(X+25-x,Y+17-y)>r+35)continue;
   const shift=hash(i,j)*5,m=(hash(i,j,5)-.5)*.24;
   const ps=[[X+2,Y+2],[X+tw-2,Y+2+shift],[X+tw-1,Y+th-2],[X+2+shift,Y+th-1]];
   path(ctx,ps);ctx.fillStyle=m>0?'rgba(234,208,156,'+m+')':'rgba(18,18,22,'+(-m)+')';ctx.fill();ctx.strokeStyle='#211d1a96';ctx.lineWidth=1.6;ctx.stroke();
   line(ctx,X+4,Y+3,X+tw-6,Y+4+shift,'#d7c6a93a');
   if(hash(i,j,8)>.68)line(ctx,X+24,Y+4,X+29,Y+15,'#27231e69');
   for(let n=0;n<6;n++){
    const u=X+5+hash(i,j,9+n)*40,v=Y+5+hash(j,i,15+n)*23;
    ctx.fillStyle=n%2?'#ead9af22':'#271d243a';ctx.fillRect(u,v,1+hash(i,j,n)*3,1+hash(j,i,n)*1.5);
   }
  }
 }
 stoneBand(ctx,x,y,r-66,r-43,56,0,['#564940','#745e49','#665448','#827053']);
 ring(ctx,x,y,r-42,'#ceae756d',3);ring(ctx,x,y,r-68,'#b4976cba',2);
 ring(ctx,x,y,r-13,'#b1986cb2',2);ring(ctx,x,y,r-16,'#282625b0',3);
 for(let i=0;i<56;i++){
  const a=(i+.5)*TAU/56;engrave(ctx,x+Math.cos(a)*(r-54),y+Math.sin(a)*(r-54),a,i%2);
 }
 // Embedded bronze-and-teal seal, unobtrusive during combat.
 circle(ctx,x,y,129);ctx.fillStyle='#4b433b85';ctx.fill();
 for(const [R,color,w] of [[139,'#332c29ba',7],[138,'#b78d58b7',2],[126,'#c7a773aa',2],[92,'#93b7a552',2],[62,'#ceaa7280',2]])ring(ctx,x,y,R,color,w);
 const compass=Array.from({length:16},(_,i)=>{const a=i*TAU/16,R=i%2?34:i%4?87:116;return [x+R*Math.cos(a),y+R*Math.sin(a)];});
 path(ctx,compass);ctx.fillStyle='#7172679c';ctx.fill();ctx.strokeStyle='#dab582a6';ctx.lineWidth=2;ctx.stroke();
 path(ctx,[[x,y-32],[x+22,y],[x,y+32],[x-22,y]]);ctx.fillStyle='#466f6e';ctx.fill();ctx.strokeStyle='#c8b485';ctx.stroke();
 for(let i=0;i<8;i++){
  const a=(i+.5)*TAU/8,px=x+Math.cos(a)*(r-26),py=y+Math.sin(a)*(r-26);
  glow(ctx,px,py,43,'#61dbb055');circle(ctx,px,py,7);ctx.fillStyle='#323238';ctx.fill();ring(ctx,px,py,5,'#b9dca9',1);circle(ctx,px,py,2.4);ctx.fillStyle='#96e8cf';ctx.fill();
 }
 ctx.restore();ctx.restore();
}
