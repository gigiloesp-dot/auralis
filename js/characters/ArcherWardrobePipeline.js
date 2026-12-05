import {ARCHER_TIER_KEY,ARCHER_TIER_CELL,ARCHER_TIER_COLUMNS} from './ArcherTierEquipment.js';

const PIPELINE='AuralisArcherWardrobe';
const FRAGMENT=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform sampler2D uClothSampler;
uniform vec4 uMaskBounds;
uniform vec4 uClothBounds;
uniform vec2 uWardrobeFacing;
varying vec2 outTexCoord;
varying float outTintEffect;
varying vec4 outTint;
void main(){
 vec4 mask=texture2D(uMainSampler,outTexCoord);
 vec2 p=clamp((outTexCoord-uMaskBounds.xy)*uMaskBounds.zw,0.0,1.0);
 p.x=mix(p.x,1.0-p.x,uWardrobeFacing.x);
 vec4 cloth=texture2D(uClothSampler,uClothBounds.xy+p*uClothBounds.zw);
 // Premultiplied source-atop, identical to the CPU fitter's blending.
 vec3 rgb=cloth.rgb*mask.a+mask.rgb*(1.0-cloth.a);
 rgb=mix(rgb,vec3(20.0,14.0,16.0)/255.0*mask.a,uWardrobeFacing.y*0.2);
 vec4 material=vec4(rgb,mask.a);
 vec4 tint=vec4(outTint.bgr*outTint.a,outTint.a);
 vec4 shaded=material*tint;
 if(outTintEffect==1.0)shaded.rgb=mix(material.rgb,outTint.bgr*outTint.a,material.a);
 else if(outTintEffect==2.0)shaded=tint;
 gl_FragColor=shaded;
}
`;

export function archerWardrobePipeline(scene){
 const renderer=scene.game?.renderer,Phaser=globalThis.Phaser;
 const pipelines=renderer?.pipelines,Base=Phaser?.Renderer?.WebGL?.Pipelines?.SinglePipeline;
 if(!renderer?.gl||!pipelines||!Base||renderer.maxTextures<2)return null;
 if(pipelines.has(PIPELINE))return PIPELINE;
 class WardrobePipeline extends Base{
  constructor(){super({game:scene.game,fragShader:FRAGMENT});}
  onBind(image){
   if(!image?.pipelineData?.archerWardrobe)return;
   // Each layer has separate material/frame uniforms; don't change the
   // uniforms until the previous layer has drawn.
   this.flush();
   const fit=image.pipelineData.archerWardrobe,frame=image.frame;
   const source=image.scene.textures.get(ARCHER_TIER_KEY).source[0];
   this.cloth=source.glTexture;
   this.set1i('uClothSampler',1);
   this.set4f('uMaskBounds',frame.u0,frame.v0,1/(frame.u1-frame.u0),1/(frame.v1-frame.v0));
   const {width:w,height:h}=ARCHER_TIER_CELL,padX=fit.slot==='chest'?12:15,padY=fit.slot==='chest'?7:9;
   this.set4f('uClothBounds',(w*ARCHER_TIER_COLUMNS[fit.slot]+padX)/source.width,((fit.tier-1)*h+padY)/source.height,
    (w-2*padX)/source.width,(h-2*padY)/source.height);
   this.set2f('uWardrobeFacing',fit.side,fit.rear);
  }
  onBeforeFlush(){
   this.bindTexture(this.cloth,1);
   // SinglePipeline expects the active unit to be 0 for its own texture.
   this.gl.activeTexture(this.gl.TEXTURE0);
  }
 }
 pipelines.add(PIPELINE,new WardrobePipeline());
 return PIPELINE;
}

export function archerWardrobeMaterial(slot,tier,direction){
 return {slot,tier,side:Number(direction==='w'||direction==='nw'||direction==='sw'),rear:Number(direction==='n'||direction==='nw'||direction==='ne')};
}
