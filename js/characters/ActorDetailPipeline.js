// A small, frame-clamped local-contrast pass on the painted hero only.
// Keeping alpha and the premultiplied RGB range avoids bright/dark sprite
// outlines, or pulling pixels from adjacent poses on a shared atlas.
export const ACTOR_DETAIL_PIPELINE='AuralisPaintedActorDetail';
const FRAGMENT=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec4 uFrameBounds;
uniform vec2 uTexel;
varying vec2 outTexCoord;
varying float outTintEffect;
varying vec4 outTint;
vec4 sampleFrame(vec2 offset){
 return texture2D(uMainSampler,clamp(outTexCoord+offset,uFrameBounds.xy,uFrameBounds.zw));
}
void main(){
 vec4 center=texture2D(uMainSampler,outTexCoord);
 vec4 a=sampleFrame(vec2(uTexel.x,0.0));
 vec4 b=sampleFrame(vec2(-uTexel.x,0.0));
 vec4 c=sampleFrame(vec2(0.0,uTexel.y));
 vec4 d=sampleFrame(vec2(0.0,-uTexel.y));
 vec3 avg=(a.rgb+b.rgb+c.rgb+d.rgb)*.25;
 float interior=smoothstep(.72,.96,min(center.a,min(min(a.a,b.a),min(c.a,d.a))));
 vec3 detail=clamp((center.rgb-avg)*.37,vec3(-.052),vec3(.052));
 vec4 painted=vec4(clamp(center.rgb+detail*interior,vec3(0.0),vec3(center.a)),center.a);
 vec4 tint=vec4(outTint.bgr*outTint.a,outTint.a);
 vec4 shaded=painted*tint;
 if(outTintEffect==1.0)shaded.rgb=mix(painted.rgb,outTint.bgr*outTint.a,painted.a);
 else if(outTintEffect==2.0)shaded=tint;
 gl_FragColor=shaded;
}
`;

export function applyPaintedActorDetail(scene,image){
 const renderer=scene.game?.renderer,pipelines=renderer?.pipelines;
 const Base=globalThis.Phaser?.Renderer?.WebGL?.Pipelines?.SinglePipeline;
 if(!renderer?.gl||!pipelines||!Base||!image?.setPipeline)return false;
 try{
  if(!pipelines.has(ACTOR_DETAIL_PIPELINE)){
   class ActorDetail extends Base{
    constructor(){super({game:scene.game,fragShader:FRAGMENT});}
    onBind(gameObject){
     const f=gameObject?.frame;
     if(!f?.source?.width||!f.source.height)return;
     // Frames change without changing pipelines. Flush before writing frame
     // uniforms so a menu snapshot and the live actor can share the pipeline.
     this.flush();
     const tx=1/f.source.width,ty=1/f.source.height;
     this.set2f('uTexel',tx,ty);
     this.set4f('uFrameBounds',f.u0+tx*.5,f.v0+ty*.5,f.u1-tx*.5,f.v1-ty*.5);
    }
   }
   pipelines.add(ACTOR_DETAIL_PIPELINE,new ActorDetail());
  }
  image.setPipeline(ACTOR_DETAIL_PIPELINE);
  return true;
 }catch{return false;}
}
