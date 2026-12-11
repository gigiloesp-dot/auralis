// Test-only deterministic IDs, registered only while importing three gameplay modules.
let next=0;
export const randomUUID=()=>('00000000-0000-4000-8000-'+(++next).toString(16).padStart(12,'0'));
export const resetIds=()=>{next=0;};
