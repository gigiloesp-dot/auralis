import hashlib,json,os,sys,stat,zipfile
from pathlib import Path,PurePosixPath

def digest(f):
 with f.open('rb') as h:return hashlib.file_digest(h,'sha256').hexdigest()
def ordinary(p):
 st=p.lstat()
 # POSIX uses mode bits; Windows also flags junctions and other reparse points.
 return ((stat.S_ISDIR(st.st_mode) or stat.S_ISREG(st.st_mode)) and
         not bool(getattr(st,'st_file_attributes',0)&stat.FILE_ATTRIBUTE_REPARSE_POINT))
mode,source,target=sys.argv[1:]
if mode=='pack':
 base=Path(source)
 if not ordinary(base) or not base.is_dir():raise ValueError('Unsafe backup root')
 roots=['data','game','node_modules','server']
 root_files=['package-lock.json','package.json','start-auralis-mail.ps1','START-LAN.cmd','UPDATE-AURALIS-3.cmd','UPDATE-AURALIS.cmd',
             '.auralis-admin-pin-key','.auralis-owner-account','.auralis-private-origin','.auralis-second-admin-subject','.auralis-testers']
 def scan():
  found=[]
  for folder in roots:
   root=base/folder
   if not ordinary(root) or not root.is_dir():raise ValueError('Missing app directory or unsafe filesystem link')
   for p in root.rglob('*'):
    if not ordinary(p):raise ValueError('Unsafe filesystem link under app root')
    if p.is_file():found.append(p.relative_to(base).as_posix())
  for n in root_files:
   p=base/n
   if os.path.lexists(p):
    if not ordinary(p) or not p.is_file():raise ValueError('Unsafe app startup file')
    found.append(n)
  return sorted(found)
 files=scan()
 assert 10<=len(files)<=30000,'App file count outside expected bounds'
 total=sum((base/f).stat().st_size for f in files)
 assert total<=512*1024*1024,'Full backup size outside expected bounds'
 manifest={n:digest(base/n) for n in files}
 with zipfile.ZipFile(target,'x',zipfile.ZIP_DEFLATED,compresslevel=2) as z:
  z.writestr('FULL-BACKUP-MANIFEST.json',json.dumps({'format':'auralis-full-backup-2','files':manifest},sort_keys=True))
  for f in files:z.write(base/f,f)
 assert scan()==files and all(digest(base/f)==manifest[f] for f in files),'Working files changed during backup; do not install'
 print('Packed app and live data, files='+str(len(files)))
elif mode=='restore':
 sandbox=Path(target);sandbox.mkdir()
 with zipfile.ZipFile(source) as z:
  assert z.testzip() is None
  doc=json.loads(z.read('FULL-BACKUP-MANIFEST.json'));manifest=doc['files']
  assert doc['format']=='auralis-full-backup-2'
  assert set(z.namelist())==set(manifest)|{'FULL-BACKUP-MANIFEST.json'}
  for f in manifest:
   n=PurePosixPath(f)
   assert '\\' not in f and not n.is_absolute() and '..' not in n.parts and not any(':' in s for s in n.parts)
  z.extractall(sandbox)
 for f,h in manifest.items():assert digest(sandbox/f)==h,'Restore checksum mismatch'
 for file in ('package.json','package-lock.json'):
  json.loads((sandbox/file).read_bytes())
 print('Verified full restoration in an isolated folder, files='+str(len(manifest)))
else:
 raise ValueError('unknown mode')

