import test from 'node:test';
import assert from 'node:assert/strict';
import {blocksPoint} from '../js/combat/geometry.js';
import {DUNGEONS} from '../js/dungeons/dungeonData.js';
import {CHUNK_SIZE,describeChunk,worldWalkable} from '../js/world/chunkGeometry.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {protectGroundContact} from '../js/world/trimmedGroundContact.js';

const quad=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];

test('a clearance mask leaves a disjoint section exactly intact',()=>{
 const skirt=quad(20,20,30,30),erase=quad(-8,-8,16,16);
 const full={x:34,y:34,minX:-8,minY:-8,maxX:50,maxY:50,polygons:[skirt,erase]};
 const legacy={x:35,y:35,r:10};
 // The anchor mask removes the small section and its bounding box overlaps the
 // large section; nevertheless the mask never touches the large section.
 const clipped=protectGroundContact(full,legacy,{points:[{x:0,y:0}]});
 assert.equal(clipped.contactTrimmed,true);
 assert.equal(clipped.polygons.length,1);
 assert.equal(clipped.polygons[0],skirt,'no subdivision or lost corner in untouched source section');
 assert.equal(blocksPoint(clipped,0,0,25),false);
 assert.equal(blocksPoint(clipped,20.1,20.1),true);
});

const simulations=[
 ['forest','rock',11392.642978906631,1394.0386316776276,[11336,1388],[11378,1424]],
 ['north','snowRock',4551.9000598192215,1682.605718612671,[4453,1659],[4525,1695]],
 ['ancient','rock',7587.347711801529,2607.8200652599335,[7530,2607],[7575,2637]],
 ['desert','wall',7831.292057156563,3491.9619163274765,[7757,3500],[7805,3521]],
 ['desert','tower',7173.147550582886,4061.588009119034,[7094,4045],[7139,4030]]
];
function region(id){return {...getRegionContent(id),dungeons:DUNGEONS.filter(d=>d.region===id)};}
for(const [id,kind,x,y,solid,free] of simulations)test(id+': '+kind+' keeps its position and blocks only painted ground contact',()=>{
 const content=region(id),chunk=describeChunk(content,Math.floor(x/CHUNK_SIZE),Math.floor(y/CHUNK_SIZE));
 assert.ok(chunk.decorations.some(d=>d.kind===kind&&d.x===x&&d.y===y),'original art anchor');
 const footprint=chunk.obstacles.find(o=>o.kind===kind&&o.x===x&&o.y===y);
 assert.equal(footprint?.contactTrimmed,true,'replace the old fallback circle');
 assert.equal(blocksPoint(footprint,...solid),true,'solid material, not only the walking radius');
 assert.equal(worldWalkable(content,...solid,12),false);
 assert.equal(worldWalkable(content,...free,12),true);
});

test('all four shared regions retain polygonal footprints for surviving legacy buildings and relocated capitals',()=>{
 const buildingKinds=new Set(['house','wall','tower','ruin','ruin1','ruin2','ruinHouse','ivyWall','ruinTower']);
 // AUR-020's old totals predate intentional removal of buildings at former capitals.
 const counts={forest:2460,north:4,ancient:349,desert:649};
 for(const [id,count] of Object.entries(counts)){
  const content=region(id),capitalIds=new Set(content.capitalProps.map(p=>p.decoration.id));let buildings=0;
  for(let y=0;y<Math.ceil(content.height/CHUNK_SIZE);y++)for(let x=0;x<Math.ceil(content.width/CHUNK_SIZE);x++){
   const chunk=describeChunk(content,x,y);
   for(const d of chunk.decorations){
    if(d.kind==='capitalHouse'||d.kind==='capitalWall'){
     const contact=chunk.obstacles.find(o=>o.id===d.id);
     assert.ok(capitalIds.delete(d.id),id+' known unique capital prop '+d.id);
     assert.deepEqual(contact?.polygons,[d.groundFootprint],id+' capital art has its exact ground contact '+d.id);
     continue;
    }
    if(!buildingKinds.has(d.kind))continue;
    const contact=chunk.obstacles.find(o=>d.id?o.id===d.id:o.x===d.x&&o.y===d.y);
    assert.ok(contact?.polygons?.length,id+' '+d.kind+' '+d.x+','+d.y);
    buildings++;
   }
  }
  assert.equal(buildings,count,id+' surviving legacy building roster');
  assert.equal(capitalIds.size,0,id+' all capital colliders were emitted');
 }
});
