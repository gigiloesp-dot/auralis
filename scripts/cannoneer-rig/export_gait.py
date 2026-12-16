"""Approved Cannoneer preview poses, packed at half native size for mobile."""
from dwarf_rig import *
import base64,json
from concurrent.futures import ProcessPoolExecutor
P=Path(__file__).resolve().parent
R=P.parents[1]
ASSET=R/'assets/actors/heroes/base'
DIR=ASSET/'cannoneer-gait'
SIZE=1536
N=40
RIGHT=dict(e=0,w=1,se=0,sw=0,s=0,n=1,ne=1,nw=1)
def resting(d):
 rig=RIGS[d];p,n,_,_,_,l,a=J[d]
 return ART.crop((D.index(d)*192,0,(D.index(d)+1)*192,256)).convert('RGBA'),[dict(zip(('shoulder','elbow','hand'),x))for x in a],[dict(zip(('hip','knee','ankle','toe'),x))for x in l],v(p),v(n)
def work(job):
 d,role,k,fast=job
 if role=='idle':im,arms,legs,hip,neck=resting(d)
 else:
  im,metric=pose(d,k/N,fast,True)
  rig=RIGS[d];arms=metric['arms'];legs=metric['legs']
  hip=(v(legs[0]['hip'])+v(legs[1]['hip']))*.5
  neck=rig.neck+(hip-rig.pelvis)*v((.75,.84))
 ri=RIGHT[d]
 if role=='idle' and d=='w':ri=1
 points=[neck+v((0,-27)),neck,hip]
 points.extend(v(arms[i][key])for key in ('shoulder','elbow','hand')for i in(ri,1-ri))
 points.extend(v(legs[i][key])for key in ('hip','knee','toe','ankle')for i in(ri,1-ri))
 a=np.asarray(points)-v((96,246))
 c=Image.new('RGBA',(192,262));c.alpha_composite(im.crop((0,0,192,262)))
 return c.resize((96,131),Image.Resampling.LANCZOS).tobytes(),np.asarray(np.round(a*4),dtype='<i2').tobytes()
class Atlas:
 def __init__(self):self.pages=[];self.new()
 def new(self):
  self.image=Image.new('RGBA',(SIZE,SIZE));self.x=self.y=self.row=0;self.frames=[]
 def add(self,name,im):
  a,b,c,d=im.getbbox() or (0,0,1,1);w,h=c-a,d-b
  if self.x+w+2>SIZE:self.x=0;self.y+=self.row;self.row=0
  if self.y+h+2>SIZE:self.flush()
  x,y=self.x+1,self.y+1
  self.image.paste(im.crop((a,b,c,d)),(x,y))
  self.frames.append(dict(filename=name,rotated=False,trimmed=True,sourceSize=dict(w=im.width,h=im.height),spriteSourceSize=dict(x=a,y=b,w=w,h=h),frame=dict(x=x,y=y,w=w,h=h)))
  self.x+=w+2;self.row=max(self.row,h+2)
 def flush(self):
  if not self.frames:return
  name=f'page-{len(self.pages)}.webp';h=self.y+self.row
  self.image.crop((0,0,SIZE,h)).save(DIR/name,quality=52,alpha_quality=85,method=4)
  self.pages.append(dict(image=name,format='RGBA8888',scale=1,size=dict(w=SIZE,h=h),frames=self.frames));self.new()
def main():
 DIR.mkdir(parents=True,exist_ok=True)
 ART.save(ASSET/'cannoneer-registered.webp',lossless=True,method=6,exact=True)
 names={'idle/'+d:{'frame':dict(x=i*192,y=0,w=192,h=256)} for i,d in enumerate(D)}
 (ASSET/'cannoneer-registered.json').write_text(json.dumps({'frames':names},separators=(',',':'))+'\n')
 i=D.index('s')*192
 art=Image.new('RGB',(128,128),'#273632')
 pic=ART.crop((i+51,86,i+141,176)).resize((128,128),Image.Resampling.LANCZOS)
 art.paste(pic,(0,0),pic);art.save(R/'assets/portraits/cannoneer-registered.webp',quality=90)
 tasks=[(d,'idle',0,False)for d in D]+[(d,'gait',k,fast)for d in D for fast in(False,True)for k in range(N)]
 a=Atlas();dat=bytearray()
 with ProcessPoolExecutor(max_workers=8) as pool:
  for i,(plain,b)in enumerate(pool.map(work,tasks,chunksize=8)):
   a.add(str(i),Image.frombytes('RGBA',(96,131),plain));dat+=b
 a.flush()
 (DIR/'atlas.json').write_text(json.dumps({'textures':a.pages},separators=(',',':'))+'\n')
 (R/'js/characters/animations/cannoneerGaitFrames.js').write_text('export const cannoneerGaitFrames='+json.dumps(base64.b64encode(dat).decode())+';\n')
 print(len(tasks),'registered Cannoneer frames,',len(a.pages),'pages')
if __name__=='__main__':main()
