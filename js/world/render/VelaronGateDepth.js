// The illustrated entrance is the front elevation. Connect it to a rear
// arch and a masonry tunnel in scene projection. One baked texture serves
// all chunk rebuilds; the center of the tunnel remains truly transparent.
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const palette=['#8c7a61','#97846a','#ac9676','#88765e','#a18e71','#b19d7f'];
const rock=(x,y,n=0)=>palette[Math.abs(x*13+y*7+n*19)%palette.length];
function poly(g,p,c){
 g.beginPath();g.moveTo(...p[0]);for(const q of p.slice(1))g.lineTo(...q);
 g.closePath();g.fillStyle=c;g.fill();
}
function edge(g,p,c,w){
 g.beginPath();g.moveTo(...p[0]);for(const q of p.slice(1))g.lineTo(...q);
 g.strokeStyle=c;g.lineWidth=w;g.stroke();
}
export function bakeVelaronGateDepth(scene,key){
 const id=key+'-barrel-vault';
 const src=scene.textures.get(key).getSourceImage(),w=src.width,h=src.height;
 const dx=w*.16,dy=h*.053,pad=Math.ceil(dx)+4;
 if(!scene.textures.exists(id)){
  const tex=scene.textures.createCanvas(id,w+pad+2,h);
  if(!tex)return {key,width:w,left:0};
  const g=tex.context;
  g.translate(pad,0);
  const front=(x,y)=>[x*w,y*h],rear=([x,y])=>[x-dx,y-dy];
  const quad=(p,q,r,s,c)=>poly(g,[p,q,r,s],c);
  // Tapered exterior masonry and the uphill shoulder behind the decorated
  // gate. Do not copy the front silhouette or add a second painted tower.
  for(const [i,x,y,bottom] of [[0,.105,.38,.934],[1,.762,.36,.83]]){
   const f0=front(x,y),f1=front(x,bottom),b0=rear(f0),b1=rear(f1);
   quad(b0,f0,f1,b1,i?'#6e604c':'#817258');
   for(let row=0;row<17;row++)for(let j=0;j<4;j++){
    const [a,b]=[row/17,(row+1)/17],q=mix(b0,b1,a),r=mix(f0,f1,a),s=mix(b0,b1,b),t=mix(f0,f1,b);
    const u=j/4,v=(j+1)/4;
    quad(mix(q,r,u),mix(q,r,v),mix(s,t,v),mix(s,t,u),rock(j,row,i));
    edge(g,[mix(q,r,u),mix(q,r,v)],'rgba(220,198,161,.45)',1);
    edge(g,[mix(q,r,u),mix(s,t,Math.min(.95,u+.15))],'rgba(69,54,40,.44)',1);
   }
   for(const t of [.014,.78,.96]){
    const a=mix(b0,b1,t),b=mix(f0,f1,t);
    quad(a,b,[b[0],b[1]+h*.012],[a[0],a[1]+h*.012],'#ac9978');
    edge(g,[a,b],'rgba(221,201,158,.68)',1.8);
   }
  }
  // Soffit and jambs. Paint only the surfaces connecting the two arches;
  // there is no black plate behind them. Both ends of the passage stay open.
  const arch=t=>front(.323+.381*t,.598-.081*t-.22*Math.sin(Math.PI*t)**.77);
  const rim=Array.from({length:25},(_,i)=>arch(i/24));
  const hoop=Array.from({length:25},(_,i)=>rear(rim[i]));
  for(let i=0;i<24;i++){
   const f=rim[i],fn=rim[i+1],b=hoop[i],bn=hoop[i+1];
   for(let j=0;j<4;j++){
    const a=j/4,c=(j+1)/4;
    quad(mix(f,b,a),mix(fn,bn,a),mix(fn,bn,c),mix(f,b,c),rock(i,j));
    edge(g,[mix(f,b,a),mix(fn,bn,a)],'rgba(51,42,30,.54)',1.2);
   }
   edge(g,[b,bn],'rgba(222,198,157,.68)',1.6);
  }
  const high=rim.at(-1),low=front(.704,.827),highRear=rear(high),lowRear=rear(low);
  quad(highRear,high,low,lowRear,'#6a5945');
  for(let row=0;row<12;row++)for(let j=0;j<5;j++){
   const q=mix(highRear,lowRear,row/12),r=mix(high,low,row/12),s=mix(highRear,lowRear,(row+1)/12),t=mix(high,low,(row+1)/12);
   const v=j/5,u=(j+1)/5;
   quad(mix(q,r,v),mix(q,r,u),mix(s,t,u),mix(s,t,v),rock(j,row,2));
   edge(g,[mix(q,r,v),mix(q,r,u)],'rgba(69,53,37,.58)',1.2);
   edge(g,[mix(q,r,v),mix(s,t,Math.min(1,v+.09))],'rgba(66,51,36,.40)',1);
  }
  edge(g,[highRear,lowRear],'rgba(218,189,145,.65)',2.4);
  // The actual painted archivolt is the leading face of this solid gate.
  g.drawImage(src,0,0);
  g.resetTransform();
  tex.refresh();
 }
 return {key:id,width:w+pad+2,left:pad};
}
