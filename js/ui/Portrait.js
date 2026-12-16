import {getPortrait} from '../assets/portraits.js';
const portraitsReady=new Map();
function preload(url){
 if(!portraitsReady.has(url))portraitsReady.set(url,new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(true);image.onerror=()=>resolve(false);image.src=url;}));
 return portraitsReady.get(url);
}
// Keep the existing silhouette/SVG until the real image is decoded. A stale
// callback must not overwrite a reused HUD element after changing characters.
export function applyPortrait(element,classId){
 const portrait=getPortrait(classId);element.dataset.portraitClass=classId;
 preload(portrait.url).then(ready=>{if(!ready||element.dataset.portraitClass!==classId)return;Object.assign(element.style,{backgroundImage:`url("${portrait.url}")`,backgroundSize:portrait.backgroundSize,backgroundPosition:portrait.backgroundPosition});element.classList.add('has-portrait');});
}
