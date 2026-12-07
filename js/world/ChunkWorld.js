import {paintDungeonStone} from './render/DungeonStoneArt.js';
import {isOldSettlementArch,senderForSettlementArch,paintSettlementPortal,usesSettlementArch} from './render/SettlementPortalArt.js';
import {paintEldorasProp} from './render/EldorasArt.js';
import {paintSarvelProp,paintSarvelWater,sarvelOccludes} from './render/SarvelArt.js';
import {paintBrastokProp} from './render/BrastokArt.js';
import {SurfaceWaterMotion} from './render/SurfaceWaterMotion.js';
import {paintCitadelWater,paintCitadelFloors} from './render/RiverhavenArt.js';
import {isVipMerchant} from '../npc/settlementVipMerchants.js';
import {capitalTownLife} from './capitalTownLife.js';
import {ROAD_ART_KEY,ROAD_STYLES,roadDisplayWidth} from './render/RoadAppearance.js';
import {propCoversHero} from './propVisibility.js';
import {snowRockDrawDepth} from './snowRockFootprints.js';
import {blocksPoint} from '../combat/geometry.js';
import {terrainAtlasAvailable,composeTerrainChunk} from './render/TerrainSurfaceArt.js';
import {paintRoadSurface} from './render/RoadSurface.js';
import {bridgeCoordinates,bridgeLayout,paintRegionalWater} from './regionalBridges.js';
import {isForestCrossingCanopy} from './approvedCrossings.js';
import {ensureWorldMaterialProps,worldMaterialFrame} from './render/WorldMaterialProps.js';
import {paintReferenceBridge} from './render/ReferenceBridgeArt.js';
import {paintDungeonEntrance,paintDungeonEntranceMotion} from './render/DungeonEntranceArt.js';
import {paintPortalPulseTarget} from './render/PortalMotion.js';
import {paintCatacombPortal} from '../dungeons/catacombPortals.js';
import {EXIT_PORTAL_B,paintDungeonExitB} from './render/DungeonExitArt.js';
import {paintCapitalArchitecture} from './render/CapitalArchitecture.js';
import {paintVelaronPlinth} from './render/VelaronSpriteArt.js';
import {velaronSpriteKey} from '../assets/capitalSpriteArt.js';
import {DUNGEON_VOID,bakeDungeonInterior,dungeonInteriorStyle} from './render/DungeonInteriorArt.js';
import {npcDisplayName} from '../npc/npcNames.js';
import {npcPatrolPose,settlementNpcPatrols} from './settlementNpcPatrols.js';
import {arrivalAppearance} from './arrivalAppearance.js';
import {isRegionalGroundGate} from './mapPresentation.js';
import {climateFrame} from '../assets/climateArt.js';
import {desertFrame} from '../assets/desertArt.js';
import {NpcQuestIndicator} from '../characters/NpcQuestIndicator.js';
import {PaintedNpc} from '../characters/PaintedNpc.js';
import {blockingObstacles} from '../monsters/movementProfiles.js';
import {ENVIRONMENT_ART,environmentFrame} from '../assets/environmentArt.js';
import {bakeTexture} from '../assets/bakeTexture.js';
import {biomeZones,paintBiomes,paintLavaPools,paintOasisPools} from './biomes.js';
import {CHUNK_SIZE,visibleChunkCoordinates,chunkDistance,describeChunk,roadsForChunk,riverBlocked,dungeonFloorContains} from './chunkGeometry.js';
import {projectSurface as project,unprojectSurface as unproject,surfaceDepth,paintRelief,createSurfaceGround,chunkHasRelief,projectTerrain} from './surface.js';
const CHUNK_PREFETCH=500, CHUNK_VISIBLE_GUARD=120, CHUNK_KEEP=700;
const TREE_CANOPIES=new Set(['oak','pine','cypress','palm','charredTree','snowPine']);
const CANOPY_CELL=160,canopyCell=(x,y)=>Math.floor(x/CANOPY_CELL)+':'+Math.floor(y/CANOPY_CELL);
const named=(o,lang)=>o.names?.[lang]||o.names?.ru||o.name||o.id;
// Keep streamed labels crisp without raising the resolution of the entire
// world canvas. Phaser bakes each of these texts only when it is created.
const worldLabel=(scene,x,y,label,style={})=>scene.add.text(x,y,label,{
 fontFamily:'system-ui, Arial, sans-serif',fontSize:'14px',fontStyle:'bold',
 color:'#fff2d6',stroke:'#18221e',strokeThickness:3,resolution:2, ...style
}).setOrigin(.5);

export class ChunkWorld{
 constructor(scene,content){this.scene=scene;this.content=content;this.waterMotion=new SurfaceWaterMotion(scene,content);this.chunks=new Map();this.serial=0;this.lastArea='';this.bridgeCanopies=new Set();this.bridgeCanopyProps=new Set();this.canopyCells=new Map();this.activeCanopies=new Set();this.canopyFrame=0;this.cityRuins=new Set();this.transparentCityRuins=new Set();this.forestCrossing=content.id==='forest'?bridgeLayout(content).find(b=>Math.hypot(b.x-6917,b.y-9750)<2):null;this.makeArt();
  const camera=scene.cameras?.main;
  if(dungeonInteriorStyle(content)&&camera?.backgroundColor){
   const previous=camera.backgroundColor.rgba;
   camera.setBackgroundColor(DUNGEON_VOID);
   this.restoreBackground=()=>camera.setBackgroundColor(previous);
  }
 }
 makeArt(){
  const scene=this.scene;this.paintedArt=scene.textures.exists(ENVIRONMENT_ART.key);const atlasKey='world-art-atlas-2',kinds=['oak','pine','cypress','rock','ruin','ruin1','ruin2','house','cliff','ice'];
  if(ensureWorldMaterialProps(scene.textures))for(let i=kinds.length-1;i>=0;i--)if(worldMaterialFrame(scene.textures,kinds[i]))kinds.splice(i,1);
  if(scene.textures.exists(atlasKey)){this.artTexture=atlasKey;return;}
  for(const kind of kinds){
   const key='world-art-'+kind;if(scene.textures.exists(key))continue;const g=scene.make.graphics({add:false});
   g.fillStyle(0x091e19,.22).fillEllipse(80,145,90,32);
   if(kind==='house'){
    g.fillStyle(0xd0b58b).fillPoints([{x:20,y:78},{x:78,y:102},{x:78,y:150},{x:20,y:124}],true);
    g.fillStyle(0x9d886a).fillPoints([{x:78,y:102},{x:138,y:76},{x:138,y:124},{x:78,y:150}],true);
    g.fillStyle(0x7e4a38).fillPoints([{x:10,y:78},{x:70,y:28},{x:150,y:76},{x:78,y:110}],true);
    g.fillStyle(0x47352d).fillRect(48,104,18,34);g.fillStyle(0xe8c87e).fillRect(106,98,15,14);
   }else if(kind==='cliff'){
    g.fillStyle(0x5b6c76).fillPoints([{x:22,y:139},{x:30,y:61},{x:61,y:22},{x:108,y:39},{x:137,y:133},{x:80,y:156}],true);g.fillStyle(0x7a8d97).fillTriangle(30,61,61,22,80,156);g.fillStyle(0xd6e2df).fillPoints([{x:30,y:61},{x:61,y:22},{x:108,y:39},{x:116,y:64},{x:85,y:53},{x:63,y:70}],true);g.lineStyle(3,0x475a63).beginPath().moveTo(83,62).lineTo(94,115).lineTo(88,146).strokePath();
   }else if(kind==='ice'){
    g.fillStyle(0x72b5cb,.9).fillPoints([{x:52,y:140},{x:45,y:76},{x:77,y:37},{x:109,y:116},{x:98,y:147}],true);g.fillStyle(0xc0e7e6,.8).fillTriangle(45,76,77,37,72,143);g.lineStyle(2,0xe6ffff,.8).beginPath().moveTo(77,41).lineTo(80,112).lineTo(99,138).strokePath();
   }else if(kind==='rock'||kind.startsWith('ruin')){
    g.fillStyle(kind==='rock'?0x7f8b89:0xa59e86).fillPoints([{x:30,y:139},{x:40,y:95},{x:72,y:73},{x:120,y:103},{x:130,y:136},{x:80,y:155}],true);
    g.fillStyle(0x566965).fillTriangle(80,155,72,73,130,136);
    if(kind.startsWith('ruin')){g.fillStyle(0xaaa38b).fillRect(48,51,21,72).fillRect(95,65,19,63);g.fillStyle(0xc1b99b).fillRect(43,46,31,10);if(kind==='ruin1'){g.fillStyle(0xc1b99b).fillRect(40,42,80,13);g.fillStyle(0x75875e).fillEllipse(89,134,65,20);}if(kind==='ruin2'){g.fillStyle(0x6a8979).fillCircle(79,75,25);g.fillStyle(0xd4c897).fillTriangle(61,91,79,48,99,91);}}
   }else{
    g.fillStyle(0x6a4a35).fillRect(75,75,11,73);
    if(kind==='oak'){g.fillStyle(0x315b39).fillEllipse(58,76,74,82);g.fillStyle(0x54864b).fillEllipse(91,57,81,90);g.fillStyle(0x66975a).fillEllipse(71,38,72,65);}
    else{g.fillStyle(kind==='pine'?0x3e6d58:0x4c6453).fillTriangle(31,122,80,12,130,122);g.fillStyle(0x668870).fillTriangle(41,84,80,4,115,84);}
   }
   bakeTexture(g,key,160,176);
  }
  if(scene.textures.createCanvas){
   const atlas=scene.textures.createCanvas(atlasKey,640,Math.ceil(kinds.length/4)*176);
   kinds.forEach((kind,index)=>{const x=index%4*160,y=Math.floor(index/4)*176;atlas.context.drawImage(scene.textures.get('world-art-'+kind).getSourceImage(),x,y);atlas.add(kind,0,x,y,160,176);});
   atlas.refresh();for(const kind of kinds)scene.textures.remove('world-art-'+kind);this.artTexture=atlasKey;
  }
 }
 area(hero,camera){
  const v=camera?.worldView,focus=project(hero.x,hero.y,this.content);if(!v?.width||Math.hypot(v.x+v.width/2-focus.x,v.y+v.height/2-focus.y)>1800)return {x:hero.x-400,y:hero.y-400,width:800,height:800};
  const corners=[[v.x,v.y],[v.right??v.x+v.width,v.y],[v.x,v.bottom??v.y+v.height],[v.x+v.width,v.y+v.height]].map(([x,y])=>unproject(x,y,this.content));
  const minX=Math.min(...corners.map(p=>p.x)),minY=Math.min(...corners.map(p=>p.y));
  // Include the hero even before a following camera has caught up after travel.
  return {x:Math.min(minX,hero.x-100),y:Math.min(minY,hero.y-100),width:Math.max(...corners.map(p=>p.x),hero.x+100)-Math.min(minX,hero.x-100),height:Math.max(...corners.map(p=>p.y),hero.y+100)-Math.min(minY,hero.y-100)};
 }
 npcPose(npc){
  this.npcPlans??=settlementNpcPatrols(this.content);
  const plan=npc.ambient?capitalTownLife(this.content).routes.get(npc.id):this.npcPlans.get(npc.id);
  return npcPatrolPose(npc,plan,this.scene.playNow||0);
 }
 npcResidents(){
  const time=this.scene.playNow||0;
  if(this.npcSnapshot?.time!==time)this.npcSnapshot={time,points:(this.content.npcs||[]).map(npc=>{
   const p=this.npcPose(npc);return p.x===npc.x&&p.y===npc.y?npc:{...npc,x:p.x,y:p.y};
  })};
  return this.npcSnapshot.points;
 }
 update(hero,camera,flush=false){
  const now=this.scene.time?.now||0,dt=Math.min(.05,Math.max(0,(now-(this.npcLastUpdate??now))/1000));
  this.npcLastUpdate=now;
  for(const chunk of this.chunks.values()){
   for(const resident of chunk.npcRecords||[]){
    const {npc,body,actor}=resident,pose=this.npcPose(npc);
    if(pose.x!==resident.x||pose.y!==resident.y){
     const at=project(pose.x,pose.y,this.content);body.setPosition(at.x,at.y).setDepth(surfaceDepth(this.content,pose.x,pose.y));
     resident.x=pose.x;resident.y=pose.y;
    }
    actor?.update(hero,dt,pose);
   }
   for(const marker of chunk.npcIndicators||[])marker.update(hero);
  }
  const area=this.area(hero,camera),stamp=[area.x,area.y,area.width,area.height].map(n=>Math.round(n/64)).join(',');
  let loadedNear=false;
  if(stamp!==this.lastArea||flush){
   this.lastArea=stamp;
   for(const [key,c]of this.chunks)if(chunkDistance(c.data.cx,c.data.cy,area)>CHUNK_KEEP)this.unload(key);
   // Near the measured camera there must never be missing ground, collision
   // shapes, or foreground props. Further out, keep the same prefetch reach
   // but don't synchronously bake a whole entering strip of textures.
   this.prefetch=[];
   for(const coord of visibleChunkCoordinates(this.content,area,CHUNK_PREFETCH)){
    if(this.chunks.has(coord.key))continue;
    const distance=chunkDistance(coord.cx,coord.cy,area);
    if(flush||!camera?.worldView?.width||distance<=CHUNK_VISIBLE_GUARD){this.load(coord.cx,coord.cy);loadedNear=true;}
    else this.prefetch.push({...coord,distance});
   }
   this.prefetch.sort((a,b)=>a.distance-b.distance);
  }
  const next=!loadedNear&&this.prefetch?.shift();
  if(next)this.load(next.cx,next.cy);
  this.updatePropVisibility(hero,dt);
  this.waterMotion?.update();
 }
 updatePropVisibility(hero,dt){
  if(!this.cityRuins.size&&!this.canopyCells.size)return;
  const feet=project(hero.x,hero.y,this.content),actorDepth=surfaceDepth(this.content,hero.x,hero.y)+2;
  this.updateCanopies(hero,feet,actorDepth,dt);
  for(const ruin of this.cityRuins){
   if(ruin.decoration.style==='citadel-wall'){
    // Preserve opaque stone instead of showing the water through the whole
    // wall segment. Only the frame-local overlap moves behind the hero.
    const next=propCoversHero(ruin,feet,actorDepth)?actorDepth-.2:ruin.depth;
    if(ruin.image.depth!==next)ruin.image.setDepth(next);
    continue;
   }
   if(propCoversHero(ruin,feet,actorDepth)){
    if(!this.transparentCityRuins.has(ruin)||ruin.image.alpha!==.24)ruin.image.setAlpha(.24);
    this.transparentCityRuins.add(ruin);
   }else if(this.transparentCityRuins.has(ruin)){
    const alpha=ruin.image.alpha+(1-ruin.image.alpha)*Math.min(1,dt*17);
    ruin.image.setAlpha(alpha>.985?1:alpha);
    if(alpha>.985)this.transparentCityRuins.delete(ruin);
   }
  }
 }
 indexCanopy(prop){
  // Index the possible positions of the hero's feet, not the sprite center.
  // Read only the bucket under the hero and currently fading props each tick.
  const b=prop.bounds,keys=prop.canopyCells=[];
  for(let y=Math.floor((b.top+23)/CANOPY_CELL);y<=Math.floor((b.bottom+76)/CANOPY_CELL);y++)
   for(let x=Math.floor((b.left-9)/CANOPY_CELL);x<=Math.floor((b.right+9)/CANOPY_CELL);x++){
    const key=x+':'+y;
    if(!this.canopyCells.has(key))this.canopyCells.set(key,new Set());
    this.canopyCells.get(key).add(prop);keys.push(key);
   }
  if(prop.bridgeCanopy){this.bridgeCanopies.add(prop.image);this.bridgeCanopyProps.add(prop);}
 }
 removeCanopy(prop){
  if(!prop.canopyCells)return;
  for(const key of prop.canopyCells){
   const cell=this.canopyCells.get(key);
   cell.delete(prop);
   if(!cell.size)this.canopyCells.delete(key);
  }
  this.activeCanopies.delete(prop);
  this.bridgeCanopies.delete(prop.image);
  this.bridgeCanopyProps.delete(prop);
 }
 updateCanopies(hero,feet,actorDepth,dt){
  if(!this.canopyCells.size)return;
  const frame=++this.canopyFrame,b=this.forestCrossing,deck=this.bridgeCanopyProps.size?bridgeCoordinates(b,hero.x,hero.y):null;
  const onDeck=deck&&Math.abs(deck.u)<b.halfLength&&Math.abs(deck.v)<b.halfDeck;
  const mix=Math.min(1,dt*17),bridgeMix=Math.min(1,dt*12);
  for(const prop of this.canopyCells.get(canopyCell(feet.x,feet.y))||[]){
   if(onDeck&&prop.bridgeCanopy||!propCoversHero(prop,feet,actorDepth))continue;
   prop.fadeFrame=frame;
   if(prop.image.alpha!==.24)prop.image.setAlpha(.24);
   this.activeCanopies.add(prop);
  }
  // Keep the two hand-tuned bridge crowns and their original deck behavior.
  if(onDeck)for(const prop of this.bridgeCanopyProps){
   prop.fadeFrame=frame;
   const difference=.22-prop.image.alpha;
   if(difference!==0)prop.image.setAlpha(Math.abs(difference)<.015?.22:prop.image.alpha+difference*bridgeMix);
   this.activeCanopies.add(prop);
  }
  for(const prop of this.activeCanopies){
   if(prop.fadeFrame===frame)continue;
   const alpha=prop.image.alpha+(1-prop.image.alpha)*(prop.bridgeCanopy?bridgeMix:mix);
   prop.image.setAlpha(alpha>.985?1:alpha);
   if(alpha>.985)this.activeCanopies.delete(prop);
  }
 }
 load(cx,cy){
  const s=this.scene,c=this.content,data=describeChunk(c,cx,cy),key=`chunk-${c.id}-${cx}-${cy}-${this.serial++}`,g=s.make.graphics({add:false}),palette=c.palette||{ground:0x323b3a,road:0x777264,water:0x486e86};
  const textured=terrainAtlasAvailable(s,c),roads=c.dungeon?[]:roadsForChunk(c,data);
  const approved=textured&&ROAD_STYLES[c.id]&&s.textures.exists(ROAD_ART_KEY);
  const relief=chunkHasRelief(c,data),sourceKey=relief?key+'-flat':key;
  const interior=dungeonInteriorStyle(c);
  if(interior&&bakeDungeonInterior(s,c,data,sourceKey)){
   g.destroy();
  }else{
   if(!textured)g.fillStyle(c.dungeon&&!c.desertDungeon?0x20292a:palette.ground).fillRect(0,0,data.width,data.height);
   if(c.dungeon){for(const r of c.walkableRects||[])g.fillStyle(c.desertDungeon?palette.road:0x706b5b).fillRect(r.x-data.x,r.y-data.y,r.width,r.height);}
   else{
    if(textured){paintLavaPools(g,c,data);paintOasisPools(g,c,data);}
    else{
     paintBiomes(g,c,data);
     for(let i=0;i<70;i++){g.fillStyle(palette.detail||0x849078,.2).fillEllipse((i*149+cx*71)%512,(i*251+cy*41)%512,7,3);}
    }
    if(!approved)paintRoadSurface(g,c,data,roads.map(r=>({...r,width:roadDisplayWidth(r)})));
    paintRegionalWater(g,c,data);
    paintCitadelWater(g,c,data);
    if(c.sarvel)paintSarvelWater(g,c,data);
   }
   paintRelief(g,c,data);
   if(textured){
    const overlay=key+'-decals';
    bakeTexture(g,overlay,data.width,data.height);
    try{composeTerrainChunk(s,c,data,sourceKey,overlay,approved?roads:[]);}
    finally{s.textures.remove(overlay);}
   }else bakeTexture(g,sourceKey,data.width,data.height);
  }
  let ground;if(relief){ground=createSurfaceGround(s,c,data,sourceKey,key);}else{const at=projectTerrain(data.x,data.y,c);ground=s.add.container(at.x,at.y).setScale(1,.5).setDepth(-100000);ground.add(s.add.image(0,0,key).setOrigin(0).setScale((data.width+1)/data.width,(data.height+1)/data.height).setRotation(Math.PI/4));}
  const propTextures=[],objects=[ground,...paintCitadelFloors(s,c,data,key,propTextures),...(interior?paintDungeonStone(s,c,data):[])],occluders=[],npcActors=[],npcIndicators=[],npcRecords=[];
  const addSettlementPortal=(npc,anchor,depth,height)=>{
   const at=project(anchor.x,anchor.y,c),b=paintSettlementPortal(s,at,depth,npc,{height});
   const label=worldLabel(s,0,-height-9,npcDisplayName(npc,s.language),{fontSize:'13px',color:'#ffe5a0'});
   label.npcLabelId=npc.id;
   b.add(label);objects.push(b);
  };
  for(const d of data.decorations){
   const depth=d.style==='citadel-open-gate'?surfaceDepth(c,d.x+60,d.y):d.style==='citadel-keep'?surfaceDepth(c,d.x+98,d.y):d.contactDepth??d.rockContactDepth??snowRockDrawDepth(c,d);
   if(isOldSettlementArch(d)){
    const sender=senderForSettlementArch(c,d);
    if(sender){addSettlementPortal(sender,d,depth,Math.max(d.height||0,109));continue;}
   }
   if(d.kind.startsWith('capital')&&d.groundFootprint){
    if(d.id.startsWith('riverhaven-capital-gate-tower-')&&s.textures.exists(velaronSpriteKey('gatehouse')))continue;
    const artKey=`capital-art-${key}-${propTextures.length}`,brastok=d.style?.startsWith('brastok-');
    const architecture=brastok?paintBrastokProp(s,c,d,depth,artKey):d.style?.startsWith('eldoras-')?paintEldorasProp(s,c,d,depth,artKey):d.style?.startsWith('sarvel-')?paintSarvelProp(s,c,d,depth,artKey):paintCapitalArchitecture(s,c,d,depth,artKey);
    if(architecture){const prop={decoration:d,depth,...architecture},plinth=paintVelaronPlinth(s,c,d,depth);if(plinth)objects.push(plinth);objects.push(architecture.image);if(architecture.textureKey)propTextures.push(architecture.textureKey);if(!d.noOcclusion&&!['eldoras-steps','eldoras-bridge','eldoras-torch','eldoras-rosette'].includes(d.style)&&(!d.style?.startsWith('sarvel-')||sarvelOccludes(d))&&d.style!=='brastok-steps'&&d.style!=='brastok-fire'&&(d.style!=='citadel-open-gate'||architecture.image.getData?.('velaronAsset')==='gatehouse')){occluders.push(prop);this.cityRuins.add(prop);}}
    continue;
   }
   const p=project(d.x,d.y,c),painted=climateFrame(d.kind)||c.id==='desert'&&desertFrame(d.kind)||this.paintedArt&&environmentFrame(d.kind)||worldMaterialFrame(s.textures,d.kind);const image=s.add.image(p.x,p.y,painted?.texture||this.artTexture||'world-art-'+d.kind,painted?.frame||(this.artTexture?d.kind:undefined)).setOrigin(painted?.originX??.5,painted?.originY??145/176).setScale(d.scale*(painted?.scale||1)).setDepth(depth);objects.push(image);if(['oak','pine','cypress','palm','house','tower','wall','cliff','ruin','ruin1','ruin2','ruinHouse','ivyWall','ruinTower','charredTree','lavaRock','snowPine','snowRock','cactus'].includes(d.kind)&&image.getBounds){const prop={decoration:d,depth,bounds:image.getBounds(),image};occluders.push(prop);if(d.contactDepth!==undefined)this.cityRuins.add(prop);if(TREE_CANOPIES.has(d.kind)){prop.bridgeCanopy=!!this.forestCrossing&&isForestCrossingCanopy(d);this.indexCanopy(prop);}}}
  for(const bridge of data.bridges)objects.push(...paintReferenceBridge(s,c,bridge));
  for(const z of biomeZones(c))if(Math.floor(z.x/512)===cx&&Math.floor(z.y/512)===cy){const p=project(z.x,z.y,c);objects.push(worldLabel(s,p.x,p.y-55,z.names[s.language]||z.names.ru,{fontSize:'16px',color:'#f9edc9'}).setDepth(surfaceDepth(c,z.x,z.y)));}
  for(const npc of [...data.npcs,...(capitalTownLife(c).chunks.get(cx+','+cy)||[])]){
   if(npc.portalStructure){
    if(!usesSettlementArch(c,npc))addSettlementPortal(npc,npc,surfaceDepth(c,npc.x,npc.y),110);
    continue;
   }
   const pose=this.npcPose(npc),p=project(pose.x,pose.y,c),b=s.add.container(p.x,p.y).setDepth(surfaceDepth(c,pose.x,pose.y));
   const vip=isVipMerchant(npc);
   const torso=s.add.ellipse(0,-24,23,34,vip?0x8e527c:npc.roles?.includes('merchant')?0x537da4:0x967349),head=s.add.circle(0,-48,11,0xddb893);
   const nameLabel=npc.ambient?null:worldLabel(s,0,-94,npcDisplayName(npc,s.language),{fontSize:vip?'14px':'13px',color:vip?'#ffda82':'#fff0c8'});
   if(nameLabel)nameLabel.npcLabelId=npc.id;
   b.add([s.add.ellipse(0,3,30,12,0x0d211a,.3),torso,head,...(nameLabel?[nameLabel]:[])]);
   const painted=PaintedNpc.create(s,b,npc,[torso,head]);if(painted)npcActors.push(painted);
   if(!npc.ambient)npcIndicators.push(new NpcQuestIndicator(s,b,npc));
   npcRecords.push({npc,body:b,actor:painted,x:pose.x,y:pose.y});objects.push(b);
  }
  const local=p=>p&&Math.floor(p.x/CHUNK_SIZE)===cx&&Math.floor(p.y/CHUNK_SIZE)===cy;
  const markers=[...data.portals.filter(p=>!isRegionalGroundGate(c,p)),...(c.dungeons||[]).filter(local),
   ...(c.catacombEntrances||[]).filter(local),
   ...(c.farmCatacomb?(c.floorLinks||[]).filter(local):[]),
   ...(c.dungeon&&local(c.exit)&&!(c.portals||[]).some(p=>Math.hypot(p.x-c.exit.x,p.y-c.exit.y)<1)?[c.exit]:[])];
  const floorNames={ru:'Этаж',en:'Floor',es:'Piso'};
  for(const marker of markers){
   const p=project(marker.x,marker.y,c),b=s.add.container(p.x,p.y).setDepth(surfaceDepth(c,marker.x,marker.y));
   if(c.dungeon&&!c.arena&&marker===c.exit&&(!c.farmCatacomb||c.floor===1)){
    b.setData('dungeonReturnPortal',marker.id);
    if(c.farmCatacomb)b.setData('catacombPortal',marker.id);
    b.add(paintDungeonExitB(s));
    b.add(worldLabel(s,0,EXIT_PORTAL_B.labelY,named(marker,s.language),{color:'#d9faff',stroke:'#18232d'}));
    const hit=s.add.zone(0,EXIT_PORTAL_B.centerY,EXIT_PORTAL_B.hitWidth,EXIT_PORTAL_B.hitHeight).setInteractive({useHandCursor:true});
    hit.on('pointerdown',(_p,_x,_y,event)=>{
     if(!s.hero.dungeonSession||s.hero.hp<=0||s.panelsOpen?.()||Math.hypot(s.hero.x-marker.x,s.hero.y-marker.y)>(marker.radius||90))return;
     if(c.farmCatacomb&&s.dungeonPanel.interactionTarget()?.direction!=='leave')return;
     event?.stopPropagation?.();s.controls?.reset();
     s.withWorldLoading(s.hero.returnLocation?.region||c.region,()=>c.farmCatacomb?s.world.useCatacombAction('leave'):s.leaveDungeon());
    });
    b.add(hit);objects.push(b);continue;
   }
   if(marker.farmCatacomb||c.farmCatacomb){
    const direction=marker.direction||(c.farmCatacomb?'leave':'enter');
    const art=paintCatacombPortal(s,c.region||c.id,{interior:c.farmCatacomb===true,direction});
    b.setData('catacombPortal',marker.id);
    if(art)b.add(art);
    const labels=Object.fromEntries(['ru','en','es'].map(lang=>[lang,marker.toFloor?(direction==='up'?'↑ ':'↓ ')+floorNames[lang]+' '+marker.toFloor:named(marker,lang)]));
    const label=worldLabel(s,0,marker.toFloor?-77:-110,labels[s.language]||labels.ru,{color:'#e2fbff',stroke:'#18232d'});
    label.catacombPortalNames=labels;b.add(label);
    objects.push(b);continue;
   }
   if(marker.id==='viper-keep'||marker.id==='gala-sanctum'){
    const viper=marker.id==='viper-keep';
    // Both facades already paint their doors; add only the label and hit area.
    b.setDepth(surfaceDepth(c,marker.x,marker.y)+100).setData(viper?'viperKeepEntrance':'galaEntrance',marker.id);
    b.add(worldLabel(s,0,-103,named(marker,s.language)+(viper?' · 35+':''), {color:'#f9e9bd',stroke:'#18232d'}));
    const door=s.add.zone(0,-39,70,102).setInteractive({useHandCursor:true});
    door.on('pointerdown',(_pointer,_x,_y,event)=>{
     if(s.hero.hp<=0||s.panelsOpen?.()||s.dungeonPanel?.nearest()?.id!==marker.id)return;
     event?.stopPropagation?.();s.dungeonPanel.show();
    });
    b.add(door);
    objects.push(b);continue;
   }
   const arenaEntrance=!c.dungeon&&marker.toRegion==='arena';
   if(c.arenaFloor&&marker.id==='arena-exit'){
    b.setData('arenaExit',marker.id);
    b.add(paintCatacombPortal(s,'arena',{interior:true,direction:'leave'}).setScale(.86));
    b.add(worldLabel(s,0,-94,named(marker,s.language),{color:'#e2fbff',stroke:'#18232d'}));
    objects.push(b);continue;
   }
   const cave=!c.dungeon&&(arenaEntrance||c.dungeons?.includes(marker))?paintDungeonEntrance(s,c.id,{arena:arenaEntrance}):null;
   if(cave){b.setData(arenaEntrance?'arenaEntrance':'dungeonEntrance',marker.id);b.add(cave);}
   else {
    const energy=s.add.ellipse(0,-33,26,49,0x51a5bb,.7);
    b.add([s.add.ellipse(0,0,55,25,0x85cfca,.45),s.add.rectangle(0,-33,40,65,0x394d62).setStrokeStyle(3,0xd5c485),energy]);
    paintPortalPulseTarget(s,energy,energy,{tone:'mint'});
   }
   const label=worldLabel(s,0,cave?(c.id==='north'?-141:-127):-90,named(marker,s.language),{color:'#e2fbff',stroke:'#17232e'});
   b.add(label);
   if(cave)paintDungeonEntranceMotion(s,b,cave,c.id);
   objects.push(b);
  }
  for(const receiver of (c.receivers||[]).filter(r=>Math.floor(r.x/512)===cx&&Math.floor(r.y/512)===cy)){
   const p=project(receiver.x,receiver.y,c),b=s.add.container(p.x,p.y).setDepth(surfaceDepth(c,receiver.x,receiver.y)-2),biome=arrivalAppearance(c,receiver);
   b.setData('arrivalReceiver',receiver.id);b.setData('arrivalOnly',true);b.setData('receiverBiome',biome.biome);
   // No input listener, collider or overlap trigger: this is a landing marker.
   b.add([s.add.ellipse(0,1,52,22,biome.glow,.13),s.add.ellipse(0,1,36,14,biome.glow,.28),s.add.image(0,-2,biome.texture,biome.frame).setOrigin(biome.originX,biome.originY).setScale(biome.scale).setTint(biome.tint),worldLabel(s,0,19,named(receiver,s.language),{fontSize:'12px',color:biome.ink})]);objects.push(b);
  }
  this.chunks.set(data.key,{data,objects,key,occluders,npcActors,npcIndicators,npcRecords,propTextures});this.waterMotion?.addChunk(data.key,data);this.obstacleCache=null;
 }
 unload(key){const chunk=this.chunks.get(key);if(!chunk)return;this.waterMotion?.removeChunk(key);for(const actor of chunk.npcActors||[])actor.destroy();for(const marker of chunk.npcIndicators||[])marker.destroy();for(const prop of chunk.occluders){this.cityRuins.delete(prop);this.transparentCityRuins.delete(prop);this.removeCanopy(prop);}for(const o of chunk.objects)o.destroy();for(const t of chunk.propTextures||[])this.scene.textures.remove(t);this.scene.textures.remove(chunk.key);this.chunks.delete(key);this.obstacleCache=null;}
 occludes(target){const p=project(target.x,target.y,this.content),targetDepth=surfaceDepth(this.content,target.x,target.y);for(const chunk of this.chunks.values())for(const {decoration:d,depth,bounds:b}of chunk.occluders||[]){if((depth??snowRockDrawDepth(this.content,d))<=targetDepth+10)continue;const inset=d.kind==='cypress'?.36:d.kind==='pine'?.24:.12,x=p.x,y=p.y-28;if(x>b.x+b.width*inset&&x<b.x+b.width*(1-inset)&&y>b.y+b.height*.08&&y<b.y+b.height*(d.kind==='house'?.96:.78))return true;}return false;}
 get obstacles(){return this.obstacleCache??= [...this.chunks.values()].flatMap(c=>c.data.obstacles);}
 isWalkable(x,y,radius=12){const c=this.content;if(!Number.isFinite(x)||!Number.isFinite(y)||x<radius||y<radius||x>c.width-radius||y>c.height-radius)return false;if(c.dungeon&&!dungeonFloorContains(c,x,y,radius)||riverBlocked(c,x,y,radius))return false;return !this.obstacles.some(o=>blocksPoint(o,x,y,radius));}
 isFlightWalkable(x,y,radius=12){const c=this.content;if(!Number.isFinite(x)||!Number.isFinite(y)||x<radius||y<radius||x>c.width-radius||y>c.height-radius)return false;if(c.dungeon&&!dungeonFloorContains(c,x,y,radius))return false;return !blockingObstacles(this.obstacles,{movementProfile:'bat'}).some(o=>blocksPoint(o,x,y,radius));}
 get diagnostics(){return {loadedChunks:this.chunks.size,chunkTextures:this.chunks.size,objects:[...this.chunks.values()].reduce((n,c)=>n+c.objects.length,0)};}
 destroy(){for(const key of [...this.chunks.keys()])this.unload(key);this.waterMotion?.destroy();this.restoreBackground?.();this.restoreBackground=null;}
}
