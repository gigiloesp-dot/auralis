import {archerFitBacking,archerFitPadding} from './archerTierFitMaterial.js';
import {ARCHER_TIER_KEY,ARCHER_TIER_CELL,ARCHER_TIER_COLUMNS} from './ArcherTierEquipment.js';
import {clothMaterial,fittedClothPipeline} from './FittedClothPipeline.js';
const CONFIG={
 pipelineName:'AuralisArcherWardrobe',textureKey:ARCHER_TIER_KEY,
 cell:ARCHER_TIER_CELL,columns:ARCHER_TIER_COLUMNS,dataKey:'archerWardrobe',
 padding:archerFitPadding,backing:archerFitBacking,
};
export const archerWardrobePipeline=scene=>fittedClothPipeline(scene,CONFIG);
export const archerWardrobeMaterial=clothMaterial;
