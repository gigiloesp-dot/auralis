// One real 1536x1024 painted image, six square 512px cells. Browser CSS selects
// cells directly; no copied crops or generated animation frames are required.
export const PORTRAIT_SHEET_URL=new URL('../../assets/portraits/class-portraits.png',import.meta.url).href;
const order=['warrior','archer','mage','paladin','assassin','cannoneer'];
export const PORTRAITS=Object.freeze(Object.fromEntries(order.map((id,index)=>{
 if(id==='warrior')return [id,Object.freeze({url:new URL('../../assets/portraits/warrior-registered.webp',import.meta.url).href,column:0,row:0,width:128,height:128,backgroundSize:'100% 100%',backgroundPosition:'0% 0%'})];
 if(id==='cannoneer')return [id,Object.freeze({url:new URL('../../assets/portraits/cannoneer-registered.webp',import.meta.url).href,column:0,row:0,width:128,height:128,backgroundSize:'100% 100%',backgroundPosition:'0% 0%'})];
 if(id==='mage')return [id,Object.freeze({url:new URL('../../assets/portraits/mage-registered.webp',import.meta.url).href,column:0,row:0,width:128,height:128,backgroundSize:'100% 100%',backgroundPosition:'0% 0%'})];
 if(id==='paladin')return [id,Object.freeze({url:new URL('../../assets/portraits/paladin-registered.webp',import.meta.url).href,column:0,row:0,width:128,height:128,backgroundSize:'100% 100%',backgroundPosition:'0% 0%'})];
 if(id==='archer')return [id,Object.freeze({url:new URL('../../assets/portraits/archer-new.webp',import.meta.url).href,column:0,row:0,width:128,height:128,backgroundSize:'100% 100%',backgroundPosition:'0% 0%'})];
 if(id==='assassin')return [id,Object.freeze({url:new URL('../../assets/portraits/assassin-elf.webp',import.meta.url).href,column:0,row:0,width:128,height:128,backgroundSize:'100% 100%',backgroundPosition:'0% 0%'})];
 const column=index%3,row=Math.floor(index/3);
 return [id,Object.freeze({url:PORTRAIT_SHEET_URL,column,row,width:512,height:512,backgroundSize:'300% 200%',backgroundPosition:`${column*50}% ${row*100}%`})];
})));
export const getPortrait=classId=>Object.hasOwn(PORTRAITS,classId)?PORTRAITS[classId]:PORTRAITS.warrior;
