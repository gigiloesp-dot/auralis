import {npcQuestIndicator} from '../quests/npcQuestIndicator.js';
const visibleStyle=value=>value?[value.symbol,value.color,value.alpha].join(':'):'';
const labelStyle={fontFamily:'Georgia,serif',fontSize:'28px',fontStyle:'bold',color:'#ffd34f',stroke:'#21160d',strokeThickness:4};
function paint(label,value){label.setVisible(!!value);if(value)label.setText(value.symbol).setColor(value.color).setAlpha(value.alpha);}

// Keep the existing primary marker. A second small label is allocated only
// when a streamed NPC simultaneously offers a repeat and another quest type.
export class NpcQuestIndicator{
 constructor(scene,root,npc,options){
  this.scene=scene;this.root=root;this.npc=npc;this.options=options;
  this.label=scene.add.text(0,-116,'',labelStyle).setOrigin(.5,1);
  root.add(this.label);this.signature='';this.update(scene.hero);
 }
 update(hero){
  const value=hero?npcQuestIndicator(hero,this.npc.id,this.options):null,alongside=value?.alongside;
  const signature=visibleStyle(value)+'|'+visibleStyle(alongside);
  this.value=value;
  if(signature===this.signature&&this.initialized)return;
  this.signature=signature;this.initialized=true;
  this.label.x=alongside?-10:0;
  paint(this.label,value);
  if(alongside&&!this.secondLabel){
   this.secondLabel=this.scene.add.text(12,-116,'',{...labelStyle,fontSize:'22px'}).setOrigin(.5,1);
   this.root.add(this.secondLabel);
  }
  if(this.secondLabel)paint(this.secondLabel,alongside);
 }
 destroy(){this.label.destroy();this.secondLabel?.destroy();}
}
