import {createHash,randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {once} from 'node:events';
import {mkdtemp,cp,copyFile,link,readdir,readFile,lstat,realpath,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename,dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';

const parent=dirname(dirname(fileURLToPath(import.meta.url)));
const require=createRequire(join(parent,'package.json'));
try{require.resolve('nodemailer');}catch{throw Error('Сначала выполни npm ci --ignore-scripts в папке сборки.');}
const options=new Map();
for(const arg of process.argv.slice(2)){
 const eq=arg.indexOf('='),name=eq<0?arg:arg.slice(0,eq),value=eq<0?true:arg.slice(eq+1);
 if(!['--variant','--assets','--smoke','--self-test'].includes(name)||options.has(name))throw Error('Неизвестный или повторный аргумент: '+name);
 options.set(name,value);
}
const variant=options.get('--variant')??'patched',smoke=options.get('--smoke')===true,self=options.get('--self-test')===true;
if(!['baseline','patched','wall-cull'].includes(variant))throw Error('--variant=baseline, --variant=patched или --variant=wall-cull');
if(smoke===options.has('--assets'))throw Error('Укажи либо --assets=ПУТЬ_К_ПОЛНОЙ_ПАПКЕ_ASSETS, либо --smoke для технической проверки.');
if(options.has('--assets')&&typeof options.get('--assets')!=='string')throw Error('Укажи путь после --assets=');
const assetRoot=smoke?join(parent,'game','assets'):resolve(options.get('--assets'));
if(basename(assetRoot)!=='assets'||!(await lstat(assetRoot)).isDirectory())throw Error('Выбери папку game/assets из отдельного архива LAN57.');
if(!smoke&&await realpath(assetRoot)===await realpath(join(parent,'game','assets')))throw Error('Встроенные ресурсы допускаются только с --smoke.');
const phaser='vendor/phaser-3.90.0.min.js',digest=buffer=>createHash('sha256').update(buffer).digest('hex');
if(digest(await readFile(join(assetRoot,phaser)))!==digest(await readFile(join(parent,'game','assets',phaser))))throw Error('Другая версия Phaser. Нужен комплект ресурсов LAN57.');
// Copy only game asset types; never link or copy dotfiles, reparse links or configuration.
const assetHash=createHash('sha256');let assetCount=0;
async function assets(src,dst,allowHardlinks,relative=''){
 await mkdir(dst);
 for(const entry of (await readdir(src,{withFileTypes:true})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
  if(entry.name.startsWith('.'))continue;
  const from=join(src,entry.name),to=join(dst,entry.name),id=relative+entry.name;
  if(entry.isSymbolicLink())throw Error('В сходном комплекте есть ссылка; распакуй обычный архив.');
  if(entry.isDirectory())await assets(from,to,allowHardlinks,id+'/');
  else if(entry.isFile()&&/\.(?:webp|png|jpg|jpeg|gif|bmp|svg|avif|ktx2|json|atlas|mp3|wav|ogg|m4a|woff2?|ttf|css|js|txt|md|bin|wasm|ico)$/i.test(entry.name)) {
   if(!allowHardlinks)await copyFile(from,to);
   else try{await link(from,to);}catch(e){if(!['EXDEV','EPERM','EACCES','EMLINK','ENOTSUP'].includes(e.code))throw e;await copyFile(from,to);}
   const hash=createHash('sha256');for await(const chunk of createReadStream(to))hash.update(chunk);
   assetHash.update(id+'\0'+hash.digest('hex')+'\n');assetCount++;
  }
 }
}
const data=await mkdtemp(join(tmpdir(),'auralis-channel-lab-'));
const run=await mkdtemp(join(tmpdir(),'auralis-android-client-'));
let child,ending=false;
async function close(){
 if(ending)return;ending=true;
 if(child&&child.exitCode===null&&child.signalCode===null){const exited=once(child,'exit');child.kill();await exited;}
 await rm(run,{recursive:true,force:true});await rm(data,{recursive:true,force:true});
}
for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>void close());
try{
 await cp(join(parent,'game'),join(run,'game'),{recursive:true,filter:f=>f!==join(parent,'game','assets')});
 await cp(join(parent,'server'),join(run,'server'),{recursive:true});
 for(const name of ['package.json','package-lock.json'])await copyFile(join(parent,name),join(run,name));
 await mkdir(join(run,'node_modules'));await cp(join(parent,'node_modules','nodemailer'),join(run,'node_modules','nodemailer'),{recursive:true});
 await assets(assetRoot,join(run,'game','assets'),smoke);
 async function overlay(folder,index){
  const files=(await readFile(join(parent,'qa',index),'utf8')).trim().split(/\r?\n/);
  for(const name of files) {
   if(!/^game\/js\/[A-Za-z0-9_./-]+\.js$/.test(name)||name.split('/').includes('..'))throw Error('Неожиданный файл патча.');
   await mkdir(dirname(join(run,name)),{recursive:true});
   await copyFile(join(parent,'qa',folder,name),join(run,name));
  }
 }
 if(variant!=='baseline')await overlay('patched','files.txt');
 if(variant==='wall-cull')await overlay('wall-cull','wall-files.txt');
 // Prevent the original private-production shortcut from appearing in this QA copy.
 const online=join(run,'game','js','onlineAlpha.js'),onlineSource=await readFile(online,'utf8');
 await writeFile(online,onlineSource.replace(/safeLink\.href='https:\/\/[^']+'/g, "safeLink.href='/'"));
 await copyFile(join(parent,'qa','android-frame-meter.js'),join(run,'game','android-frame-meter.js'));
 const html=join(run,'game','index.html'),original=await readFile(html,'utf8');
 if(!original.includes('</body>'))throw Error('Unexpected game HTML');
 const meta={mode:variant,assetSet:smoke?'smoke-assets-not-for-qualification':'user-supplied-lan57-assets',assetCount,assetSha256:assetHash.digest('hex'),wallCull:variant==='wall-cull'};
 await writeFile(html,original.replace('</body>', '<script src="./android-frame-meter.js" data-qa-mode="'+meta.mode+'" data-qa-assets="'+meta.assetSet+'" data-qa-asset-sha="'+meta.assetSha256+'"></script></body>'));
 await writeFile(join(run,'game','android-qa-info.json'),JSON.stringify(meta));
 const {createAccounts}=await import(pathToFileURL(join(run,'server','accounts.mjs')));
 const {createCharacter}=await import(pathToFileURL(join(run,'game','js','characters','Character.js')));
 const acc=createAccounts({dataDir:data}),email='android.qa@example.com',password='qa-'+randomBytes(12).toString('hex');
 await acc.registerEmail({email,password,confirmPassword:password,age:30});
 const {token}=await acc.login({email,password}),a=acc.authenticate(token);
 acc.acceptRules(a,{accept:true,version:acc.rulesStatus(a).version});
 const seeds=[
  {name:'AndroiForest',region:'forest',x:955,y:2445},
  {name:'AndroiWolves',region:'forest',x:9588,y:13713},
  {name:'AndroiDesert',region:'desert',x:3836,y:4485}
 ];
 for(let i=0;i<seeds.length;i++)acc.putSlot(a,i+1,{version:3,...createCharacter({classId:'warrior',level:56,stats:{strength:120,endurance:240},gold:100,...seeds[i]})});
 const inherited={};
 for(const k of ['PATH','SystemRoot','SYSTEMROOT','WINDIR','TEMP','TMP','TMPDIR','HOME','USERPROFILE'])if(process.env[k])inherited[k]=process.env[k];
 const flags=['SHARED_FIELD_COMBAT','SHARED_FIELD_AUTHORITY','SHARED_FIELD_ACTIONS','PRIVATE_INSTANCES','SHARED_FIELD_SKILLS','SHARED_FIELD_AI','AUTHORED_BASIC','ENEMY_ABILITIES'];
 child=spawn(process.execPath,[join(run,'server','start.mjs')],{cwd:run,env:{...inherited,HOST:'127.0.0.1',PORT:'0',
  AURALIS_DATA_DIR:data,AURALIS_DIAG_DIR:join(data,'diag'),
  AURALIS_CHANNEL_LAB:'1',AURALIS_CHANNEL_CAPACITY:'1',AURALIS_CHANNEL_PROCESS_LAB:'1',AURALIS_HANDOFF_LAB:'1',
  ...Object.fromEntries(flags.map(x=>['AURALIS_'+x,'1']))},stdio:['ignore','pipe','inherit']});
 const exited=once(child,'exit');
 const url=await new Promise((ok,bad)=>{
  let seen='';const timer=setTimeout(()=>bad(Error('Тестовый сервер не ответил за 30 с.')),30000);
  child.stdout.on('data',v=>{seen=(seen+v).slice(-4096);const u=seen.match(/http:\/\/127\.0\.0\.1:(\d+)/)?.[0];if(u){clearTimeout(timer);ok(u);}});
  exited.then(([code])=>{clearTimeout(timer);bad(Error('Тестовый процесс завершился: '+code));},e=>{clearTimeout(timer);bad(e);});
 });
 const port=new URL(url).port;
 console.log(smoke?'ТЕХНИЧЕСКАЯ ПРОБА: урезанные ресурсы, не сравнивать FPS с рабочей игрой.':'ANDROID QA: полный комплект ресурсов указан пользователем.');
 if(!self){
  console.log('На компьютере: '+url);
  console.log('Через USB: adb reverse tcp:'+port+' tcp:'+port);
  console.log('На Android в Chrome: '+url);
  console.log('Тестовый аккаунт: '+email+' · '+password);
  console.log('Остановить: Ctrl+C. Не используй реальные аккаунты.');
  await exited;
 }else {
  const page=await fetch(url),script=await fetch(url+'/android-frame-meter.js'),online=await fetch(url+'/js/onlineAlpha.js');
  const login=await fetch(url+'/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});
  const parsed=await login.json();
  if(!page.ok||!(await page.text()).includes('android-frame-meter.js')||!script.ok||!online.ok||/safeLink\.href='https:/.test(await online.text())||!login.ok||!parsed.channelsEnabled)throw Error('QA self-test failed');
  console.log('OK: isolated client, Android recorder and synthetic login ('+variant+').');
 }
}catch(e){console.error(e.message);process.exitCode=1;}
finally{await close();}
