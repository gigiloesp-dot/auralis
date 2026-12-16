const hypot=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const delta=(a,b)=>[b[0]-a[0],b[1]-a[1]];
const move=(p,v,t)=>[p[0]+v[0]*t,p[1]+v[1]*t];
const unit=(a,b)=>{const [x,y]=delta(a,b),m=Math.hypot(x,y)||1;return [x/m,y/m];};
function bone(ctx,source,a,b,c,d,thickA,thickB,back,front,dark){
 const length=hypot(a,b),target=hypot(c,d);
 if(length<2||target<2)return;
 const u=unit(a,b),v=[-u[1],u[0]],f=unit(c,d);
 const from=move(a,u,-back),to=move(b,u,front),shape=[
  move(from,v,-thickA),move(from,v,thickA),move(to,v,thickB),move(to,v,-thickB)
 ];
 ctx.save();
 ctx.translate(c[0],c[1]);ctx.rotate(Math.atan2(f[1],f[0]));
 ctx.scale(target/length,1);ctx.rotate(-Math.atan2(u[1],u[0]));ctx.translate(-a[0],-a[1]);
 // A rounded cut around the joint reads as a limb, not a row of strips.
 const between=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
 ctx.beginPath();ctx.moveTo(...between(shape[3],shape[0]));
 for(let i=0;i<4;i++){const [x,y]=shape[i];ctx.quadraticCurveTo(x,y,...between(shape[i],shape[(i+1)%4]));}
 ctx.closePath();ctx.clip();
 if(dark)ctx.filter='brightness(.85)';
 ctx.drawImage(source,0,0);
 ctx.restore();
}
function pointOpacity(source,x,y){
 const ix=Math.round(x),iy=Math.round(y);return ix<0||iy<0||ix>=192||iy>=256?0:source[(iy*192+ix)*4+3];
}
// Calibrate the actual visible sole near the trace instead of copying a
// rectangle of nearby background along with the skin/boot.
function opaqueToe(data,point){
 let best=point,score=-Infinity;
 for(let j=-9;j<=10;j++)for(let i=-9;i<=9;i++){
  const [x,y]=[point[0]+i,point[1]+j];
  if(pointOpacity(data,x,y)<210)continue;
  const rank=-Math.hypot(i,j)*.62+Math.max(0,j)*.27;
  if(rank>score){best=[x,y];score=rank;}
 }
 return best;
}
export function readyArcherLimbs(a,b,traceA,traceB){
 const raw=[];
 for(const [image,trace]of [[a,traceA],[b,traceB]])for(let i=0;i<2;i++){
  const hip=[trace[2][0]+(trace[5+i][0]-trace[2][0])*.25,trace[2][1]+2];
  const knee=trace[5+i],toe=opaqueToe(image.data,trace[7+i]),dir=unit(knee,toe);
  const end=move(toe,dir,-Math.min(11,Math.max(5,hypot(knee,toe)*.25)));
  const visible=(j,k)=>[.18,.34,.5,.68,.83].reduce((n,t)=>n+(pointOpacity(image.data,...move(j,delta(j,k),t))>150?1:0),0);
  const span=hypot(hip,knee)+hypot(knee,end);
  raw.push({image:image.canvas,hip,knee,end,toe,score:visible(hip,knee)+visible(knee,end)+Math.min(span,80)/10,i});
 }
 raw.sort((a,b)=>b.score-a.score);
 // In foreshortened views the rear leg can be almost completely hidden in
 // both paintings. Reuse the clean painted skin instead of stretching it.
 return [0,1].map(i=>raw.find(r=>r.i===i&&r.score>=raw[0].score-2.1)||raw[0]);
}
export function drawArcherLegs(ctx,limbs,points,angle,contacts){
 // Far leg first. At contact, the sole stays at its intended ground point;
 // ankle and knee move relative to it as the body advances.
 for(const i of [1,0]){
  const art=limbs[i],knee=points[5+i],toe=points[7+i],
   hip=[points[2][0]-(i?1:-1)*Math.sin(angle)*4,points[2][1]+2+(i?1:-1)*Math.cos(angle)*2];
  const dir=unit(knee,toe),f=[Math.cos(angle),Math.sin(angle)];
  const ankle=[toe[0]-dir[0]*(contacts[i].planted?7:9)-f[0]*4,toe[1]-Math.max(5,dir[1]*9)];
  bone(ctx,art.image,art.hip,art.knee,hip,knee,12,9,10,7,i===1);
  bone(ctx,art.image,art.knee,art.end,knee,ankle,9,7,7,6,i===1);
  bone(ctx,art.image,art.end,art.toe,ankle,toe,9,10,7,7,i===1);
 }
}
