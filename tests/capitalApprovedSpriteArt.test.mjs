import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAPITAL_SPRITE_ART,CAPITAL_SPRITE_REGIONS,capitalSpriteVariant} from '../js/assets/capitalSpriteArt.js';
import {getRegionContent} from '../js/world/regionContent.js';
import {worldWalkable} from '../js/world/chunkGeometry.js';

test('approved sprites use four small WebP images per selected city and every layout prop still has its obstacle',()=>{
 for(const a of Object.values(CAPITAL_SPRITE_ART)){
  const bytes=readFileSync(new URL('../'+a.url,import.meta.url));
  assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(bytes.length<110_000);
 }
 for(const region of Object.keys(CAPITAL_SPRITE_REGIONS)){
  const c=getRegionContent(region),counts={};
  // Velaron uses its own two-level masonry, with the original cottages
  // as accents. The doorway is intentionally open, not a blocking sprite.
  if(c.riverhavenCitadel){
   const keep=c.capitalProps.find(p=>p.decoration.style==='citadel-keep');
   assert.ok(keep);assert.equal(capitalSpriteVariant(region,keep.decoration),null);
   assert.deepEqual(keep.decoration.groundFootprint,keep.obstacle.polygons[0]);
   continue;
  }
  for(const {decoration:d,obstacle:b} of c.capitalProps){
   const variant=capitalSpriteVariant(region,d);
   assert.ok(variant&&CAPITAL_SPRITE_ART['capital-sprite-'+region+'-'+variant]);counts[variant]=(counts[variant]||0)+1;
   assert.equal(d.id,b.id);assert.deepEqual(d.groundFootprint,b.polygons[0]);
  }
  assert.equal(counts.castle,1);assert.ok(counts['house-a']>=2&&counts['house-b']>=2&&counts.fence>=5,region);
  assert.ok(worldWalkable(c,c.capital.x,c.capital.y,18),region);
 }
});
