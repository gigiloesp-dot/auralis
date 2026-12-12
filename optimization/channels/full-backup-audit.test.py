"""Run with python full-backup-audit.test.py (Python 3.12+, Node 22+)."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

TOOLS=Path(__file__).resolve().parent

class BackupTools(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory()
  self.addCleanup(self.temp.cleanup)
  self.root=Path(self.temp.name)
 def tool(self,kind,*args,ok=True):
  backend=sys.executable if kind=='files.py' else 'node'
  p=subprocess.run([backend,TOOLS/f'full-backup-{kind}',*args],capture_output=True)
  self.assertEqual(p.returncode==0,ok,(p.stdout,p.stderr))
  return p
 def make_app(self):
  app=self.root/'app'
  for name in ('data','game','node_modules','server'):
   folder=app/name;folder.mkdir(parents=True)
   for i in range(3):(folder/f'synthetic-{i}.txt').write_text(f'{name} {i}')
  for name in ('package.json','package-lock.json'):(app/name).write_text('{}')
  return app
 def test_pack_restore(self):
  app=self.make_app();z=self.root/'backup.zip';out=self.root/'restored'
  self.tool('files.py','pack',app,z)
  self.tool('files.py','restore',z,out)
  self.assertEqual({p.relative_to(out):p.read_bytes() for p in out.rglob('*') if p.is_file() and p.name!='FULL-BACKUP-MANIFEST.json'},
                   {p.relative_to(app):p.read_bytes() for p in app.rglob('*') if p.is_file()})
 @unittest.skipIf(os.name=='nt','Windows symlinks may require privileges; validate on POSIX')
 def test_pack_rejects_directory_leaf_and_dangling_links(self):
  app=self.make_app();z=self.root/'backup.zip'
  for link,origin in ((app/'game'/'linked', app/'data'),(app/'server'/'linked',app/'data'/'synthetic-0.txt'),
                      (app/'START-LAN.cmd',app/'does-not-exist')):
   with self.subTest(link=link):
    link.symlink_to(origin)
    p=self.tool('files.py','pack',app,z,ok=False)
    self.assertIn(b'Unsafe filesystem link under app root' if link.parent!=app else b'Unsafe app startup file',p.stderr)
    self.assertFalse(z.exists())
    link.unlink()
  alias=self.root/'alias';alias.symlink_to(app,target_is_directory=True)
  self.assertIn(b'Unsafe backup root',self.tool('files.py','pack',alias,z,ok=False).stderr)
 def test_open_authentication_retries_and_no_overwrite(self):
  subprocess.run(['node','-e',"""const fs=require('node:fs'),c=require('node:crypto');
    const k=c.generateKeyPairSync('rsa',{modulusLength:3072});
    fs.writeFileSync(process.argv[1],k.publicKey.export({type:'spki',format:'pem'}));
    fs.writeFileSync(process.argv[2],k.privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600});""",
    self.root/'public.pem',self.root/'private.pem'],check=True,capture_output=True)
  pub,priv=self.root/'public.pem',self.root/'private.pem'
  plain,enc,dst=self.root/'payload',self.root/'sealed',self.root/'out'
  data=b'\x11\x83\x00\xfd'*(256*1024);plain.write_bytes(data)
  self.tool('seal.mjs','seal',plain,enc,pub)
  raw=enc.read_bytes()
  for bad in (raw[:-1]+bytes([raw[-1]^1]),raw[:-7],raw[:18]):
   damaged=self.root/'damaged';damaged.write_bytes(bad)
   self.tool('seal.mjs','open',damaged,dst,priv,ok=False)
   self.assertFalse(dst.exists())
   self.assertEqual(list(self.root.glob('.auralis-open-*')),[])
  self.tool('seal.mjs','open',enc,dst,priv)
  self.assertEqual(dst.read_bytes(),data)
  dst.write_bytes(b'pre-existing user bytes')
  self.tool('seal.mjs','open',enc,dst,priv,ok=False)
  self.assertEqual(dst.read_bytes(),b'pre-existing user bytes')
  twin=self.root/'concurrent'
  command=['node',TOOLS/'full-backup-seal.mjs','open',enc,twin,priv]
  runners=[subprocess.Popen(command,stdout=subprocess.PIPE,stderr=subprocess.PIPE) for _ in range(2)]
  for p in runners:p.communicate(timeout=10)
  self.assertEqual(sum(p.returncode==0 for p in runners),1)
  self.assertEqual(twin.read_bytes(),data)
  self.assertEqual(list(self.root.glob('.auralis-open-*')),[])

if __name__=='__main__':unittest.main()
