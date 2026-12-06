import {CANNONEER_TIER_KEY,CANNONEER_TIER_CELL,CANNONEER_TIER_COLUMNS} from './CannoneerTierProfile.js';
import {tierMaterials} from './CannoneerTierMaterials.js';

const PIPE='AuralisCannoneerWardrobe';
const FRAGMENT=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uBody;
uniform sampler2D uArt;
uniform vec4 uQuad;
uniform vec4 uSize;
uniform vec4 uLocal;
uniform vec4 uTrim;
uniform vec4 uBodyUV;
uniform vec4 uTorso;
uniform vec4 uHands;
uniform vec4 uLegA[2];
uniform vec4 uLegB[2];
uniform vec4 uArms[2];
uniform vec2 uMuzzle;
uniform vec4 uFacing;
uniform vec4 uSlots;
uniform vec4 uTiers;
uniform float uWeapon;
uniform vec3 uLow[9];
uniform vec3 uHigh[9];
uniform vec4 uSwatch[5];
varying vec2 outTexCoord;
varying float outTintEffect;
varying vec4 outTint;

vec4 band(vec2 p,vec2 a,vec2 b,float start,float end){
 vec2 v=b-a;float len=max(.00001,length(v));vec2 u=v/len;vec2 q=p-a;
 float t=dot(q,u),d=abs(dot(q,vec2(u.y,-u.x))),r=mix(start,end,clamp(t/len,0.,1.));
 float m=(1.-smoothstep(r-.4,r+.45,d))*smoothstep(-.66,.35,t)*(1.-smoothstep(len-.25,len+.65,t));
 return vec4(m,t,len,d);
}
vec4 fitColor(vec3 low,vec3 high,float light,float coverage,float detail){
 return vec4(clamp(mix(low,high,pow(max(0.,light),.85))+detail*vec3(1.,.8,.53),0.,1.),clamp(coverage,0.,1.));
}
vec4 sampleArt(vec4 box,vec2 p){
 if(box.z<=0.||box.w<=0.||any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.))))return vec4(0.);
 vec4 src=texture2D(uArt,box.xy+box.zw*p);
 return vec4(src.rgb/max(.001,src.a),src.a);
}
void detail(inout vec4 target,vec4 box,vec2 p){
 vec4 pigment=sampleArt(box,p);
 if(pigment.a>.686)target.rgb=mix(target.rgb,pigment.rgb,.21);
}
void main(){
 vec2 unit=(outTexCoord-uQuad.xy)*uQuad.zw;
 vec2 pixel=unit*uSize.xy;
 vec2 p=(pixel-uLocal.xy)*uSize.zw;
 vec2 crop=(pixel-uTrim.xy)/uTrim.zw;
 vec4 base=vec4(0.);
 if(all(greaterThanEqual(crop,vec2(0.)))&&all(lessThanEqual(crop,vec2(1.)))){
  vec2 texel=clamp(crop,.5/uTrim.zw,1.-.5/uTrim.zw);
  base=texture2D(uBody,uBodyUV.xy+texel*uBodyUV.zw);
 }
 vec4 overlay=vec4(0.);
 vec3 rgb=base.rgb/max(.001,base.a);
 float bright=max(rgb.r,max(rgb.g,rgb.b));
 float light=dot(rgb,vec3(.25,.55,.20));
 vec2 neck=uTorso.xy,hip=uTorso.zw;
 float x=p.x,y=p.y,handBottom=max(uHands.y,uHands.w);
 bool rear=uFacing.x>.5,side=uFacing.y>.5,armed=uFacing.z>.5;
 bool skin=rgb.r>rgb.g*1.14&&rgb.g>rgb.b*1.11&&rgb.r>=.3294;
 bool tuft=rgb.r>rgb.g*1.42&&rgb.g<rgb.b*1.20+.12549&&y<neck.y+10.&&abs(x-neck.x)<(rear?11.2:side?9.1:10.8);
 bool fabric=!skin&&bright<.6745;
 if(base.a>.038&&y>=neck.y-3.&&y<=6.){
  if(uSlots.x>.5&&y>=hip.y-1.6){
   float inside=0.;
   for(int i=0;i<2;i++){
    vec2 h=uLegA[i].xy,k=uLegA[i].zw,e=uLegB[i].xy;
    inside=max(inside,max(band(p,h,k,side?5.2:6.,5.25).x,band(p,k,mix(k,e,.84),5.2,4.05).x));
   }
   if(y>=hip.y-.7&&y<hip.y+5.&&abs(x-hip.x)<(side?8.2:11.4))inside=max(.94,inside);
   if(inside>.03){
    overlay=fitColor(uLow[0],uHigh[0],light*(fabric?.82:.70),inside,.00353*cos(x*2.7+y*4.3));
    detail(overlay,uSwatch[0],vec2(.5+(x-hip.x)/24.,(y-hip.y)/16.));
   }
  }
  if(uSlots.y>.5){
   float coverage=0.,fold=0.;
   for(int i=0;i<2;i++){
    vec2 e=uLegB[i].xy,f=uLegB[i].zw,k=uLegA[i].zw;
    vec2 footTop=mix(e,k,.68);
    float pad=abs(e.x-f.x)*.6+3.45;
    float foot=(1.-smoothstep(pad-.6,pad+.3,abs(x-(e.x+f.x)*.5)))*smoothstep(e.y-2.4,e.y-.9,y)*(1.-smoothstep(f.y+1.6,f.y+2.9,y));
    float m=max(foot,band(p,footTop,e,4.05,3.95).x);
    if(m>coverage){coverage=m;fold=((y>f.y+.15?-16.:0.)+4.8*sin((y-footTop.y)*2.1)*exp(-abs(y-e.y)*.27)+1.5*cos(x*3.+y*2.))/255.;}
   }
   if(coverage>.03){
    float right=step(abs(uLegB[1].x-x),abs(uLegB[0].x-x));
    vec2 e=mix(uLegB[0].xy,uLegB[1].xy,right),k=mix(uLegA[0].zw,uLegA[1].zw,right);
    float top=mix(e,k,.68).y,trim=1.-step(.65,abs(top-y));
    overlay=fitColor(mix(uLow[1],uLow[2],trim),mix(uHigh[1],uHigh[2],trim),light,coverage,fold);
    detail(overlay,uSwatch[1],vec2(.25+right*.5+(x-e.x)/22.,.16+(y-top)/11.));
   }
  }
  if(uSlots.z>.5){
   float t=clamp((y-neck.y)/max(.001,hip.y-neck.y),0.,1.),cx=mix(neck.x,hip.x,t);
   float w=uFacing.w+(side?1.1:-1.6)*t,d=abs(x-cx),opening=rear?0.:max(.4,5.1-4.9*t);
   float m=(1.-smoothstep(w-.35,w+.55,d))*smoothstep(opening-.6,opening+.25,d)*smoothstep(neck.y-2.6,neck.y+.1,y)*(1.-smoothstep(hip.y+2.4,hip.y+4.,y));
   bool guarded=armed&&!rear&&y>neck.y+(uTiers.z>0.?10.:5.4)&&y<max(handBottom+2.2,hip.y-2.1);
   if(fabric&&!tuft&&!guarded&&m>.03){
    float seam=(abs(d-opening)<1.02||abs(d-w)<1.02)?11.:0.,part=rear&&d<.62?-13.:0.;
    bool plate=uTiers.z>=3.&&(abs(y-(neck.y+6.6+d*.12))<.8||d>w-1.3);
    overlay=fitColor(plate?uLow[5]:uLow[3],plate?uHigh[5]:uHigh[3],light,m,(seam+part+2.*cos(x*2.8+y*3.1))/255.);
    detail(overlay,uSwatch[2],vec2(.5+(x-cx)/(2.*w),t));
   }
   if(!rear&&fabric&&!tuft&&!guarded&&y>neck.y+1.&&y<hip.y-1.&&d<opening)overlay=fitColor(uLow[4],uHigh[4],light,.94,0.);
   if((skin||fabric)&&!tuft&&!(armed&&!rear&&y>neck.y+9.4)){
    float conn=0.,roll=0.;
    for(int i=0;i<2;i++){
     if(side&&armed&&i==0)continue;
     vec2 a=uArms[i].xy,b=uArms[i].zw;
     vec4 seg=band(p,mix(a,neck,.13),mix(a,b,armed?.50:.54),5.25,4.8);
     if(seg.x>conn){conn=seg.x;roll=seg.y>seg.z-1.35?12./255.:0.;}
    }
    if(conn>.03){
     overlay=fitColor(uTiers.z>=3.?uLow[5]:uLow[4],uTiers.z>=3.?uHigh[5]:uHigh[4],light,conn,roll);
     detail(overlay,uSwatch[2],vec2(d>w*.65?(x>cx?.84:.16):.5+(x-cx)/(2.*w),.26+t*.22));
    }
   }
   if(uTiers.z>=2.&&!tuft&&(skin||fabric)&&(!armed||y<handBottom-2.5))for(int i=0;i<2;i++){
    if(side&&i==0)continue;
    vec2 a=uArms[i].xy,b=uArms[i].zw;
    vec2 delta=p-vec2(mix(a.x,b.x,.13),mix(a.y,b.y,.18)-1.1);
    if(delta.x*delta.x/(side?39.:45.)+delta.y*delta.y/21.>1.)continue;
    bool rim=delta.y>1.8-abs(delta.x)*.14||delta.y< -2.6;
    bool metal=uTiers.z==2.||uTiers.z==4.||uTiers.z==6.||rim;
    overlay=fitColor(metal?uLow[5]:uLow[3],metal?uHigh[5]:uHigh[3],light,.97,rim?8./255.:0.);
    detail(overlay,uSwatch[2],vec2(delta.x/43.+(x>cx?.84:.19),.17+(delta.y+4.4)/39.));
   }
   if(fabric&&abs(x-hip.x)<w&&abs(y-(hip.y-.6))<1.45&&(!armed||rear||y>handBottom+1.3)){
    bool buckle=!rear&&!side&&abs(x-hip.x)<1.6;
    bool leatherBuckle=buckle&&uTiers.z<.5;
    overlay=fitColor(leatherBuckle?uLow[2]:uLow[6],leatherBuckle?uHigh[2]:uHigh[6],light,1.,(buckle?22.:5.*cos(y*4.))/255.);
   }
  }
  if(uSlots.w>.5&&skin&&!tuft)for(int i=0;i<2;i++){
   if(side&&armed&&i==0)continue;
   vec2 hand=i==0?uHands.xy:uHands.zw;
   vec2 a=uArms[i].xy,b=uArms[i].zw;
   vec2 e=distance(hand,b)>2.?b:a;
   vec2 delta=hand-e;float len=max(1.,length(delta));vec2 u=delta/len;
   vec4 m=band(p,hand-u*min(5.1,len*.9),hand-u*min(1.7,len*.35),3.05,2.52);
   if(m.x<.13)continue;
   bool rim=uTiers.w>=2.&&(m.y<.6||m.y>m.z-.6);
   overlay=fitColor(rim?uLow[8]:uLow[7],rim?uHigh[8]:uHigh[7],light,m.x,7./255.*sin(m.y*5.2));
   detail(overlay,uSwatch[3],vec2(.25+float(i)*.5,.16+m.y/max(1.,m.z)*.64));
  }
  overlay.a*=base.a;
 }
 if(armed&&uWeapon>0.&&y>=neck.y-7.&&y<=hip.y+9.){
  vec2 delta=uMuzzle-uHands.xy;
  float len=length(delta);
  if(len>=2.){
   vec2 u=delta/len,v=p-uHands.xy;
   float t=dot(v,u)/len,cross=dot(v,vec2(-u.y,u.x))*(u.x<0.?-1.:1.);
   bool backOfWeapon=uWeapon>1.5||(uWeapon>1.&&(abs(delta.x)<9.));
   bool exposed=base.a>=.11||(t>=.42&&!backOfWeapon&&abs(cross)<=5.7);
   bool handColor=rgb.r>rgb.g*1.14&&rgb.g>rgb.b*1.11&&rgb.r>=.302;
   float hand=min(length(v),distance(p,uHands.zw));
   if(t>=-.30&&t<=1.17&&abs(cross)<=8.5&&exposed&&!handColor&&hand>=2.8&&
      !(backOfWeapon&&base.a>.133&&abs(x-neck.x)<8.)&&!(base.a>.133&&bright>.7255&&hand<5.)){
    vec4 ink=sampleArt(uSwatch[4],vec2(.19+t*.77,.65+cross/(12.*(.74+.26*abs(u.x)))));
    if(ink.a>.306)overlay=vec4(ink.rgb*(backOfWeapon?.70:(.84+min(.22,(rgb.r+rgb.g+rgb.b)*.15))),ink.a*.98);
   }
  }
 }
 vec4 tint=vec4(outTint.bgr*outTint.a,outTint.a);
 gl_FragColor=vec4(overlay.rgb*overlay.a,overlay.a)*tint;
}
`;

const plain={pants:[[13,12,13],[89,82,76]],boots:[[37,17,5],[199,147,91]],
 vest:[[43,17,8],[203,130,86]],linen:[[73,57,38],[244,220,182]],
 belt:[[26,11,5],[113,70,37]],wraps:[[22,11,7],[129,95,67]]};
const slotOrder=['pants','boots','chest','gloves'];
const vec=(a,b)=>[a.x,a.y,b.x,b.y];
const allPalettes=Array.from({length:12},(_,n)=>tierMaterials(n));

export function cannoneerGpuMaterial(tiers,swatches){
 const a=Object.fromEntries(slotOrder.map(slot=>[slot,allPalettes[tiers[slot]]]));
 const mats=[a.pants?.trousers??plain.pants,a.boots?.boots??plain.boots,a.boots?.edge??plain.boots,
  a.chest?.vest??plain.vest,a.chest?.linen??plain.linen,a.chest?.edge??plain.vest,a.chest?.belt??plain.belt,
  a.gloves?.wraps??plain.wraps,a.gloves?.edge??plain.wraps];
 const normalize=(at)=>new Float32Array(mats.flatMap(pair=>pair[at].map(x=>x/255)));
 const c=CANNONEER_TIER_CELL;
 const uv=new Float32Array([...slotOrder,'weapon'].flatMap(slot=>{
  const n=tiers[slot],f=swatches[n-1]?.[slot];
  if(!f)return [0,0,0,0];
  return [(CANNONEER_TIER_COLUMNS[slot]*c+f.left+.5)/(c*5),((n-1)*c+f.top+.5)/(c*11),(f.right-f.left)/(c*5),(f.bottom-f.top)/(c*11)];
 }));
 return {lo:normalize(0),hi:normalize(1),uv,numbers:slotOrder.map(s=>tiers[s]),weapon:tiers.weapon};
}
export function cannoneerTierPipeline(scene){
 const renderer=scene.game?.renderer,Phaser=globalThis.Phaser,Base=Phaser?.Renderer?.WebGL?.Pipelines?.SinglePipeline;
 const pipes=renderer?.pipelines;
 if(!renderer?.gl||!pipes||!Base||renderer.maxTextures<3)return null;
 if(pipes.has(PIPE))return PIPE;
 if(renderer.gl.getParameter(renderer.gl.MAX_FRAGMENT_UNIFORM_VECTORS)<64)return null;
 class Fit extends Base{
  constructor(){super({game:scene.game,fragShader:FRAGMENT});}
  onBind(image){
   const f=image?.pipelineData?.cannoneerFit;if(!f)return;
   this.flush();
   const {body,anchors:a,direction:d,armed,selected,material:m}=f,frame=body.frame,q=image.frame;
   const tr=frame.trimmed?frame.data.spriteSourceSize:{x:0,y:0};
   this.bodyTexture=frame.glTexture;
   this.artTexture=image.scene.textures.get(CANNONEER_TIER_KEY).source[0].glTexture;
   this.set1i('uBody',1);this.set1i('uArt',2);
   this.set4f('uQuad',q.u0,q.v0,1/(q.u1-q.u0),1/(q.v1-q.v0));
   this.set4f('uSize',frame.realWidth,frame.realHeight,body.scaleX,body.scaleY);
   this.set4f('uLocal',body.originX*frame.realWidth,body.originY*frame.realHeight,0,0);
   this.set4f('uTrim',tr.x,tr.y,frame.cutWidth,frame.cutHeight);
   this.set4f('uBodyUV',frame.u0,frame.v0,frame.u1-frame.u0,frame.v1-frame.v0);
   this.set4f('uTorso',...vec(a.neck,a.hips));
   this.set4f('uHands',...vec(a.rightHand,a.leftHand));
   this.set4fv('uLegA',new Float32Array([...vec(a.rightHip,a.rightKnee),...vec(a.leftHip,a.leftKnee)]));
   this.set4fv('uLegB',new Float32Array([...vec(a.rightAnkle,a.rightFoot),...vec(a.leftAnkle,a.leftFoot)]));
   this.set4fv('uArms',new Float32Array([...vec(a.rightShoulder,a.rightElbow),...vec(a.leftShoulder,a.leftElbow)]));
   this.set2f('uMuzzle',a.muzzle?.x??0,a.muzzle?.y??0);
   const side=d==='e'||d==='w',rear=d[0]==='n';
   this.set4f('uFacing',+rear,+side,+armed,side?8.1:d==='n'||d==='s'?13.6:11.2);
   this.set4f('uSlots',selected&1,(selected&2)>>1,(selected&4)>>2,(selected&8)>>3);
   this.set4f('uTiers',...m.numbers);
   this.set1f('uWeapon',m.weapon?d==='n'?2:d==='nw'||d==='ne'?1.25:1:0);
   this.set3fv('uLow',m.lo);this.set3fv('uHigh',m.hi);this.set4fv('uSwatch',m.uv);
  }
  onBeforeFlush(){
   this.bindTexture(this.bodyTexture,1);this.bindTexture(this.artTexture,2);this.gl.activeTexture(this.gl.TEXTURE0);
  }
 }
 try{pipes.add(PIPE,new Fit());return PIPE;}catch{return null;}
}
