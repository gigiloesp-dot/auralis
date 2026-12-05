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
uniform vec4 uFitBacking;
varying vec2 outTexCoord;
varying float outTintEffect;
varying vec4 outTint;
void main(){
 vec4 mask=texture2D(uMainSampler,outTexCoord);
 vec2 p=clamp((outTexCoord-uMaskBounds.xy)*uMaskBounds.zw,0.0,1.0);
 p.x=mix(p.x,1.0-p.x,uWardrobeFacing.x);
 vec4 cloth=texture2D(uClothSampler,uClothBounds.xy+p*uClothBounds.zw);
 // Premultiplied source-atop, identical to the CPU fitter's blending.
 vec3 base=mix(mask.rgb,uFitBacking.rgb*mask.a,uFitBacking.a);
 vec3 rgb=cloth.rgb*mask.a+base*(1.0-cloth.a);
 rgb=mix(rgb,vec3(20.0,14.0,16.0)/255.0*mask.a,uWardrobeFacing.y*0.2);
 vec4 material=vec4(rgb,mask.a);
 vec4 tint=vec4(outTint.bgr*outTint.a,outTint.a);
 vec4 shaded=material*tint;
 if(outTintEffect==1.0)shaded.rgb=mix(material.rgb,outTint.bgr*outTint.a,material.a);
 else if(outTintEffect==2.0)shaded=tint;
 gl_FragColor=shaded;
}
`;

export function fittedClothPipeline(scene,{pipelineName,textureKey,cell,columns,padding,dataKey,backing}){
 const renderer=scene.game?.renderer,Phaser=globalThis.Phaser;
 const pipelines=renderer?.pipelines,Base=Phaser?.Renderer?.WebGL?.Pipelines?.SinglePipeline;
 if(!renderer?.gl||!pipelines||!Base||renderer.maxTextures<2)return null;
 if(pipelines.has(pipelineName))return pipelineName;
 class WardrobePipeline extends Base{
  constructor(){super({game:scene.game,fragShader:FRAGMENT});}
  onBind(image){
   if(!image?.pipelineData?.[dataKey])return;
   // Each layer has separate material/frame uniforms; don't change the
   // uniforms until the previous layer has drawn.
   this.flush();
   const fit=image.pipelineData[dataKey],frame=image.frame;
   const source=image.scene.textures.get(textureKey).source[0];
   this.cloth=source.glTexture;
   this.set1i('uClothSampler',1);
   this.set4f('uMaskBounds',frame.u0,frame.v0,1/(frame.u1-frame.u0),1/(frame.v1-frame.v0));
   const {width:w,height:h}=cell,[padX,padY,right=padX,bottom=padY]=padding(fit.slot);
   this.set4f('uClothBounds',(w*columns[fit.slot]+padX)/source.width,((fit.tier-1)*h+padY)/source.height,
    (w-padX-right)/source.width,(h-padY-bottom)/source.height);
   this.set2f('uWardrobeFacing',fit.side,fit.rear);
   const base=backing?.(fit.slot,fit.tier);
   if(base)this.set4f('uFitBacking',base[0]/255,base[1]/255,base[2]/255,1);
   else this.set4f('uFitBacking',0,0,0,0);
  }
  onBeforeFlush(){
   this.bindTexture(this.cloth,1);
   // SinglePipeline expects the active unit to be 0 for its own texture.
   this.gl.activeTexture(this.gl.TEXTURE0);
  }
 }
 pipelines.add(pipelineName,new WardrobePipeline());
 return pipelineName;
}

export function clothMaterial(slot,tier,direction){
 return {slot,tier,side:Number(direction==='w'||direction==='nw'||direction==='sw'),rear:Number(direction==='n'||direction==='nw'||direction==='ne')};
}
