// Test-only deterministic IDs, registered only while importing three gameplay modules.
let next=0,zone=0;
export const randomUUID=()=>('00000000-0000-4000-'+(0x8000+zone).toString(16)+'-'+(++next).toString(16).padStart(12,'0'));
export const resetIds=(scope=0)=>{next=0;zone=scope;};
