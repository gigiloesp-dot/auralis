import fs from 'node:fs';import c from 'node:crypto';import {pipeline} from 'node:stream/promises';
const [mode,src,dst,keyfile]=process.argv.slice(2);
const magic=Buffer.from('AURALIS-FULL-AESGCM-V2\n');
const rsa=(key,wrapped)=>({key,oaepHash:'sha256',padding:c.constants.RSA_PKCS1_OAEP_PADDING,...wrapped});
if(mode==='seal'){
 const pub=c.createPublicKey(fs.readFileSync(keyfile));if(pub.asymmetricKeyType!=='rsa'||pub.asymmetricKeyDetails.modulusLength<3072)throw Error('Unsupported backup public key');
 const key=c.randomBytes(32),iv=c.randomBytes(12);
 try{
  const w=c.publicEncrypt(rsa(pub),key),n=Buffer.alloc(2);n.writeUInt16BE(w.length);
  const aad=Buffer.concat([magic,n,w,iv]),enc=c.createCipheriv('aes-256-gcm',key,iv,{authTagLength:16});enc.setAAD(aad);
  fs.writeFileSync(dst,aad,{flag:'wx',mode:0o600,flush:true});
  await pipeline(fs.createReadStream(src),enc,fs.createWriteStream(dst,{flags:'a',flush:true}));
  fs.appendFileSync(dst,enc.getAuthTag(),{flush:true});
 }finally{key.fill(0);}
}else if(mode==='open'){
 const f=fs.openSync(src,'r');
 let key;
 try{
  const st=fs.fstatSync(f),head=Buffer.alloc(magic.length+2);
  if(fs.readSync(f,head,0,head.length,0)!==head.length||!head.subarray(0,magic.length).equals(magic))throw Error('Invalid full backup format');
  const n=head.readUInt16BE(magic.length);if(n<384||n>1024||st.size<=head.length+n+28)throw Error('Invalid envelope');
  const envelope=Buffer.alloc(n+12),tag=Buffer.alloc(16),start=head.length+envelope.length;
  if(fs.readSync(f,envelope,0,envelope.length,head.length)!==envelope.length||fs.readSync(f,tag,0,16,st.size-16)!==16)throw Error('Short full backup');
  key=c.privateDecrypt(rsa(c.createPrivateKey(fs.readFileSync(keyfile))),envelope.subarray(0,n));
  const dec=c.createDecipheriv('aes-256-gcm',key,envelope.subarray(n),{authTagLength:16});dec.setAAD(Buffer.concat([head,envelope]));dec.setAuthTag(tag);
  await pipeline(fs.createReadStream(src,{start,end:st.size-17}),dec,fs.createWriteStream(dst,{flags:'wx',mode:0o600,flush:true}));
 }finally{key?.fill(0);fs.closeSync(f);}
}else throw Error('Unsupported backup operation');

