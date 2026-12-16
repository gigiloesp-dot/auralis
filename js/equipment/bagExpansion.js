export const INVENTORY_CAPACITY=60;
export const BAG_ROW_SLOTS=10;
export const BAG_EXTRA_ROWS=20;
export const BAG_MAX_CAPACITY=INVENTORY_CAPACITY+BAG_ROW_SLOTS*BAG_EXTRA_ROWS;
export function bagExtraRows(hero){
 const rows=hero?.bagExtraRows;
 return Number.isSafeInteger(rows)?Math.min(BAG_EXTRA_ROWS,Math.max(0,rows)):0;
}
export const inventoryCapacity=hero=>INVENTORY_CAPACITY+bagExtraRows(hero)*BAG_ROW_SLOTS;
// Row numbers here are one-based, counting only the paid rows.
export function bagRowPrice(row){
 return Number.isInteger(row)&&row>=1&&row<=BAG_EXTRA_ROWS ? (row===1?10_000:(row-1)*50_000) : null;
}
export function buyBagRow(hero,expectedRow,persist){
 if(!hero||!Array.isArray(hero.inventory)||typeof persist!=='function')return {ok:false,reason:'invalid'};
 const next=bagExtraRows(hero)+1,price=bagRowPrice(next);
 if(price===null)return {ok:false,reason:'complete'};
 if(expectedRow!==next)return {ok:false,reason:'order'};
 if(!Number.isSafeInteger(hero.gold)||hero.gold<price)return {ok:false,reason:'funds'};
 const gold=hero.gold,previous=hero.bagExtraRows,hadRows=Object.hasOwn(hero,'bagExtraRows');
 hero.gold-=price;hero.bagExtraRows=next;
 try{if(persist()===true)return {ok:true,row:next,price,capacity:inventoryCapacity(hero)};}catch{}
 hero.gold=gold;if(hadRows)hero.bagExtraRows=previous;else delete hero.bagExtraRows;
 return {ok:false,reason:'storage'};
}
