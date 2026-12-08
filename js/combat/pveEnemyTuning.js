// Initial PvE calibration for ordinary creatures; region progression uses
// the creature's own level rather than scaling encounters to the player.
const ARMOR_CURVE = [
 [1,160], [9,210], [20,350], [30,480], [38,620], [42,725], [50,935], [56,1111]
];
const BASE_ATTACK = [
 [9,18], [13,48], [20,103], [25,156], [30,220],
 [35,278], [38,300], [42,327], [50,395], [56,458]
];
const HOUNDS = new Set([
 'forest-species-042', // Репейногривый гончак
 'north-species-037', // Двупастный пепельный гончий
 'north-species-048', // Ледопарусный гончий
 'north-species-064' // Сосулькоухий парусоспинный снежный гончак
]);
const MANTIS = 'desert-species-023';
const clamp = (n,low,high) => Math.max(low,Math.min(high,n));

function byLevel(table,level){
 const first=table[0],last=table.at(-1),n=Number.isFinite(level)?level:first[0];
 if(n<=first[0])return first[1];
 for(let i=1;i<table.length;i++){
  const [hi,value]=table[i];
  if(n<=hi){
   const [lo,prior]=table[i-1];
   return prior+(value-prior)*(n-lo)/(hi-lo);
  }
 }
 return last[1];
}

export const isOrdinaryPveEnemy = kind => !!kind&&!kind.boss&&!kind.bossType;
export const isOrdinaryForestEnemy = (kind,content) =>
 content?.id==='forest'&&!content.dungeon&&!content.arena&&!content.farmCatacomb&&isOrdinaryPveEnemy(kind);
// Local encounter modifiers, not another step of the global curves.
export const ordinaryForestAttackMultiplier = (kind,content) =>
 isOrdinaryForestEnemy(kind,content)?0.75:1;
export const ordinaryForestHealthMultiplier = (kind,content) =>
 isOrdinaryForestEnemy(kind,content)?0.75*(kind.level>=10&&kind.level<=25?0.7:1):1;
export const armorCurveForLevel = level => byLevel(ARMOR_CURVE,level);

export function ordinaryEnemyAttack(kind,legacyAttack=kind?.attack){
 if(!isOrdinaryPveEnemy(kind)||!Number.isFinite(legacyAttack)||!Number.isFinite(kind.level)||kind.level<1)return legacyAttack;
 if(kind.level===56&&kind.speciesId===MANTIS)return 458;
 const hound=HOUNDS.has(kind.speciesId)?1.25:1;
 // Keep starter enemies familiar. The transition uses a multiplier from
 // 1× at Lv9, so variants on either side retain their damage identity.
 if(kind.level<=9)return Math.round(legacyAttack*hound);
 const reference=kind.level*1.65+2;
 const strength=clamp(legacyAttack/reference,.85,1.15);
 const attack=byLevel(BASE_ATTACK,kind.level)*strength*hound;
 const blend=clamp((kind.level-9)/4,0,1);
 return Math.max(1,Math.round(legacyAttack+(attack-legacyAttack)*blend));
}
