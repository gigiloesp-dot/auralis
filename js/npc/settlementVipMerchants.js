import {CAPITAL_LOCATIONS} from '../world/capitalLocations.js';
export const VIP_MERCHANT_ROLE='vipMerchant';
const role=Object.freeze([VIP_MERCHANT_ROLE]);
export const isVipMerchant=npc=>(npc?.roles||[npc?.role]).includes(VIP_MERCHANT_ROLE);
const names=Object.freeze({ru:'VIP-магазин',en:'VIP Shop',es:'Tienda VIP'});
const merchant=(region,dx,dy,appearanceId)=>{
 const {townId,center}=CAPITAL_LOCATIONS[region];
 return Object.freeze({id:'vip-merchant-'+region,townId,region,x:center.x+dx,y:center.y+dy,
  name:names.ru,names,role:VIP_MERCHANT_ROLE,roles:role,appearanceId,fixedSettlementShop:true});
};
export const VIP_MERCHANTS=Object.freeze([
 merchant('forest',-60,220,'orion'),merchant('north',220,-20,'ida'),
 merchant('ancient',40,140,'gunnar'),merchant('desert',-60,-160,'sera')
]);
