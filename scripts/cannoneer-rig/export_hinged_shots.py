"""Generate the eight fixed-link, tucked Cannoneer poses.

Inputs are the existing approved carry and recoil atlases in the repository.
The signed E dress pose is the same rig used by the approved preview.
WebP compilation occurs offline; the game swaps resident frames only.
Run from a full checkout (gait and dressed atlases required).
"""
from pathlib import Path
import argparse,base64,json,re
from math import hypot,sin,cos,sqrt,pi
import numpy as np
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parents[2]
DIR=ROOT/'assets/actors/heroes/base/cannoneer-gait'
DRESS=ROOT/'assets/equipment/cannoneer-starter/painted'
METRICS=ROOT/'js/characters/animations/cannoneerGaitFrames.js'
OUT=ROOT/'js/characters/animations/cannoneerHingedFrames.js'
D='e se s sw w nw n ne'.split()
SAMPLES=[0,.05,.22,.46,.70,.90,1,1,1,.94,.84,.59,.33,.13,.04,0]
FIELDS=['head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle','muzzle']
DRESSED_STOCK_SAMPLES=[0,2,4,7,8,10,12,15]

def smooth(a,b,z):
 v=np.clip((z-a)/(b-a),0,1);return v*v*(3-2*v)

def matte(size,points):
 f=8;m=Image.new('L',(size[0]*f,size[1]*f));d=ImageDraw.Draw(m)
 d.polygon([(round(x*f),round(y*f))for x,y in points],fill=255)
 return np.asarray(m.resize(size,Image.Resampling.LANCZOS),dtype=np.float32)/255

def union(size,polys):
 return np.maximum.reduce([matte(size,p)for p in polys])

def angle(a,b):return np.arctan2(*(np.asarray(b)-a)[::-1])
def rigid(image,anchor,place,theta=0.):
 # Inverse rigid transform; the two links on either arm never scale.
 ax,ay=anchor;tx,ty=place;c=np.cos(theta);s=np.sin(theta)
 return image.transform(image.size,Image.Transform.AFFINE,
  (c,s,ax-c*tx-s*ty,-s,c,ay+s*tx-c*ty),resample=Image.Resampling.BICUBIC)

def elbow(a,b,c,pa,pc):
 long=np.linalg.norm(b-a);short=np.linalg.norm(c-b)
 direction=pc-pa;d=np.linalg.norm(direction);v=direction/d;perp=np.array([-v[1],v[0]])
 assert abs(long-short)<d<long+short, (d,long,short)
 along=(d*d+long*long-short*short)/(2*d)
 altitude=np.sqrt(max(0,long*long-along*along))
 sign=np.sign(np.linalg.det(np.array([c-a,b-a])))
 middle=pa+v*along+sign*perp*altitude
 assert abs(np.linalg.norm(middle-pa)-long)<1e-7
 assert abs(np.linalg.norm(pc-middle)-short)<1e-7
 return middle

def capsule(p,q,w,x0=.0,x1=.0):
 # Cut a painted limb along its own span, with padding at the hinge.
 p,q=np.asarray(p,dtype=float),np.asarray(q,dtype=float);v=q-p;n=v/np.linalg.norm(v);u=np.array([-n[1],n[0]])
 p=p-x0*n;q=q+x1*n
 return [p+u*w,p-u*w,q-u*w,q+u*w]

def arm(s,e,h,widths=(5,3.8)):
 return np.asarray([s,e,h],dtype=float),capsule(s,e,widths[0],3.2,3.0),capsule(e,h,widths[1],3.5,.9)

# E: exact approval cuts. W is a separate, authored side view, not a flip.
UPPER_E=[(28.3,56.9),(32.2,54.7),(37.7,55.8),(40.1,59.7),(40.2,65.6),(41,69.9),(40.1,74),(37.6,75.2),(32.7,74.9),(29,73.2),(26.7,69.1),(26.9,62.6)]
LOWER_E=[(33.0,66.1),(37.7,66.4),(41.1,68.8),(45,69.3),(48.5,70.1),(49.3,73.5),(48.4,77.1),(45.2,78.2),(41.5,76.8),(37.3,75.5),(34.2,74.9),(31.6,71.9)]
FAR_E=[(46.6,67.1),(51.3,66.4),(55,68.9),(60.7,69.5),(62.2,72.0),(59.1,75.4),
 (54.4,76.5),(49.4,75.6),(47,73.2)]
GRIP_E=[(45.8,66.1),(48.5,64.9),(52.2,64.6),(55.1,64.9),(60.7,63.3),
 (62.7,60.9),(66.2,61.0),(68.5,64.0),(68.0,69.5),(64.9,71.5),
 (62.9,73.8),(59.2,75.2),(54.5,76.4),(51.3,76.8),(49.0,78.4),
 (45.3,78.4),(44.0,76.8),(44.4,71.0)]
E_ARM=np.asarray([(34,61),(37,72),(46,74)],dtype=float)
E_FAR=np.asarray([(44,61),(51,72),(59,72)],dtype=float)
# Travel/back direction is anatomical. Front/rear foreshortening uses
# small depth cues; it does not borrow a left/right frame.
VIEWS={
 'e':dict(delta=(-7.4,.962),limits=(28,49),near=(E_ARM,UPPER_E,LOWER_E),far=(E_FAR,None,FAR_E),
          grip=[GRIP_E],front=True),
 'se':dict(delta=(-4.7,-1.05),limits=(23,57),
  near=arm((26,61),(22.5,69.8),(32,73.4)),far=arm((51,62),(56.4,70.6),(59.5,71.4),(3.8,3.2)),
  grip=[[(28,69),(34,68.5),(40,64),(51,64),(60,62.5),(63,60.4),(67,59.7),(69,62),(69,68),(65,70),(62,73.8),(58,76),(52,74.5),(44,72),(38,72),(35,76.8),(31,78),(27,75)]],front=True),
 's':dict(delta=(-.35,-3.3),limits=(23,56),
  near=arm((24.5,62),(21.8,71.2),(31.9,75.7)),far=arm((55.4,62),(59.3,70.3),(54.3,74),(4.1,3.5)),
  grip=[[(27,71),(34,69),(39,66),(49,66),(56,65),(61,62),(64,62),(66,65),(66,70),(64,73),(59,74),(55,77),(51,77),(48,74),(36,74),(34,78),(29,79),(26,77)]],front=True),
 'sw':dict(delta=(2.7,-1.8),limits=(24,58),
  near=arm((29,62),(22.5,68.9),(27,70.5),(4.6,3.5)),far=arm((55.1,61.7),(58.2,69.3),(45.8,70.9),(4.5,3.5)),
  grip=[[(22,68),(27,65),(31,65),(41,61.5),(49,61.8),(52,61),(54,62.5),(56,66),(53,70),(49,71.8),(44,74),(40,73.2),(35,70),(31,71),(27,75),(24,75),(22,73)]],front=True),
 'w':dict(delta=(6.3,.7),limits=(29,55),
  near=arm((44,61),(42.5,71),(35.2,70.7)),far=arm((37,61),(28,68.4),(22,69.5),(3.6,3)),
  grip=[[(35.5,65),(32,64.5),(29,65),(24,63.5),(21,61),(17.7,60.5),(16,63),(15.6,67.5),(19,69),(21,72),(24,73),(27,72.6),(31,73),(35.6,74),(38,71),(37,67)]],front=True),
 'nw':dict(delta=(4.1,1.3),limits=(23,57),
  near=arm((33.5,61),(29.2,71),(20.5,69.6)),far=arm((52.6,60.8),(56,66),(50.8,68.5),(3.7,2.7)),
  grip=[[(12,60),(16,59.8),(19,62),(24.5,63.7),(30,63),(32,65),(29.5,70),(26,71.2),(22.5,74),(18,73),(17.2,70),(13.5,69),(12,65)],[(50.2,66.8),(54.1,66.2),(55.2,68.7),(53.6,71.2),(49,71)]],front=False),
 'n':dict(delta=(.25,2.85),limits=(23,57),
  near=arm((56.1,61.6),(58.1,67.4),(54,68.6),(4.4,2.9)),far=arm((23.2,61.6),(19.6,67.4),(22.2,67.2),(4.1,2.7)),
  grip=[[(16.6,60.8),(21.6,60.2),(25.2,62.4),(25.5,66),(24,70),(20,71),(17.6,67),(16,63)],[(52,66),(56.8,65.6),(57,69.7),(54.5,71.4),(51.8,69.5)]],front=False),
 'ne':dict(delta=(-4.05,1.2),limits=(24,59),
  near=arm((45.1,60.6),(49.2,72.7),(53.8,74.5),(5.0,3.7)),far=arm((25,62),(41,68.5),(60.3,71.3),(3.3,3)),
  grip=[[(51,70),(55,67.5),(60,65),(63.8,62.7),(67,63.2),(68.5,67.5),(66.8,70.6),(63.5,73.1),(60,75),(56.2,77.7),(52,77.7),(50,75)],[(22,59),(26,60),(29,64),(27.5,68),(24.5,66),(22,64)]],front=False),
}

def piece(source,mask):
 out=source.copy()
 a=np.asarray(out.getchannel('A'),dtype=np.float32)*mask
 out.putalpha(Image.fromarray(a.astype('uint8'),'L'))
 return out

def safe_pull(view,amount):
 delta=np.asarray(view['delta'])*amount
 # Does not stretch in edge-on views. Protect the projected minimum and
 # maximum range and retain the original branch of the elbow solution.
 def fits(u):
  for key in ['near','far']:
   a,b,c=view[key][0];long=np.linalg.norm(b-a);short=np.linalg.norm(c-b);reach=np.linalg.norm(c+delta*u-a)
   if not abs(long-short)+.035<reach<long+short-.035:return False
  return True
 if fits(1):return delta
 lo,hi=0.,1.
 for _ in range(14):
  mid=(lo+hi)/2
  if fits(mid):lo=mid
  else:hi=mid
 return delta*lo

def generate(direction,neutral,body,amount,recoil,ratio=(1.,1.)):
 view=VIEWS[direction];delta=safe_pull(view,amount)
 cover={name:matte((80,109),poly)if poly is not None else None
  for name,poly in [('near0',view['near'][1]),('near1',view['near'][2]),('far0',view['far'][1]),('far1',view['far'][2])]}
 cover['grip']=union((80,109),view['grip'])
 masks=[m for m in cover.values()if m is not None]
 total=np.maximum.reduce(masks)
 width,height=neutral.size
 if not amount and not np.any(recoil):return neutral,delta,view
 source=np.asarray(body,dtype=np.float32);yy,xx=np.indices((height,width));Y=yy/ratio[1]-recoil[1];X=xx/ratio[0]-recoil[0]
 if direction=='e':
  left=np.interp(Y,[53,59,64,69,74,80],[26,25.9,26.1,26.7,27.5,28])
  right=np.interp(Y,[54,60,64,68,72,76,80],[48.5,48,49.5,49.7,49.3,49,48])
 else:
  l,r=view['limits'];left=np.interp(Y,[55,66,79],[l+1,l,l+1]);right=np.interp(Y,[55,66,79],[r-1,r,r-1])
 torso=smooth(left-1,left+.6,X)*(1-smooth(right-.6,right+.7,X))
 if direction=='e':rs=(80+(Y-55)*.34+recoil[1]).astype(int).clip(79,89);cs=(33+(X-30)*.49+recoil[0]).astype(int).clip(18,48)
 else:rs=np.floor(80+(Y-55)*.31+recoil[1]).astype(int).clip(79,89);cs=np.floor((left+5)+.52*(X-left)+recoil[0]).astype(int).clip(14,62)
 rs=np.rint(rs*ratio[1]).astype(int);cs=np.rint(cs*ratio[0]).astype(int)
 fill=np.empty_like(source);donor=source[rs,cs]
 fill[:,:,:3]=np.maximum(np.array([48,31,20]),donor[:,:,:3]*(.93+.065*np.sin((X+Y*2)*.24))[:,:,None]);fill[:,:,3]=torso*255
 full=Image.fromarray(np.uint8(total*255),'L').resize((width,height),Image.Resampling.LANCZOS)
 offset=rigid(full,(0,0),recoil*np.asarray(ratio))
 blend=np.asarray(offset,dtype=np.float32)[:,:,None]/255
 result=Image.fromarray(np.uint8((source*(1-blend)+fill*blend).clip(0,255)),'RGBA')
 def add(img,origin,new,rot=0.0):
  if img is None:return
  fac=np.asarray(ratio)
  result.alpha_composite(rigid(img,origin*fac,new*fac,rot))
 def arm_parts(key):
  a,b,c=view[key][0];A=a+recoil;C=c+recoil+delta
  B=elbow(a,b,c,A,C)
  for n,o,p,N,P in [(0,a,b,A,B),(1,b,c,B,C)]:
   mask=cover[key+str(n)]
   if mask is None:continue
   layer=np.asarray(Image.fromarray(np.uint8(mask*255),'L').resize((width,height),Image.Resampling.LANCZOS))/255
   add(piece(neutral,layer),o,N,angle(N,P)-angle(o,p))
 if view['front']:arm_parts('far')
 else:
  # Dorsal occlusion: the distant hand remains behind the torso, with
  # only its authored visible edge carried by the grip matte.
  arm_parts('far')
 arm_parts('near')
 mask=np.asarray(Image.fromarray(np.uint8(cover['grip']*255),'L').resize((width,height),Image.Resampling.LANCZOS))/255
 add(piece(neutral,mask),np.array([0,0]),recoil+delta)
 # Animation cannot paint over the head before impact or touch the
 # belt/boots. Restore those pixels from the stable neutral frame.
 top=round(54*ratio[1]);waist=round(79*ratio[1]);foot=round(89*ratio[1])
 if not np.any(recoil):
  result.paste(neutral.crop((0,0,width,top)),(0,0));result.paste(neutral.crop((0,waist,width,height)),(0,waist))
 result.paste(neutral.crop((0,foot,width,height)),(0,foot))
 return result,delta,view

def unpack(source,image,at):
 f=at['frame'];s=at['spriteSourceSize'];out=Image.new('RGBA',(at['sourceSize']['w'],at['sourceSize']['h']))
 out.alpha_composite(image.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])),(s['x'],s['y']))
 return out

class Pack:
 def __init__(self,width=1536,maxheight=2048):
  self.width=width;self.height=maxheight;self.image=Image.new('RGBA',(width,maxheight));self.x=self.y=self.row=0;self.frames=[]
 def add(self,name,img):
  a,b,c,d=img.getbbox();w,h=c-a,d-b
  if self.x+w+2>self.width:self.x=0;self.y+=self.row;self.row=0
  assert self.y+h+2<=self.height
  x,y=self.x+1,self.y+1
  self.image.paste(img.crop((a,b,c,d)),(x,y));self.x+=w+2;self.row=max(self.row,h+2)
  self.frames.append(dict(filename=name,rotated=False,trimmed=True,sourceSize=dict(w=img.width,h=img.height),spriteSourceSize=dict(x=a,y=b,w=w,h=h),frame=dict(x=x,y=y,w=w,h=h)))
 def save(self,file,preserve=False):
  active=self.y+self.row
  art=self.image.crop((0,0,self.width,active))
  if preserve:art.save(file,lossless=True,method=6,exact=True)
  else:art.save(file,quality=65,alpha_quality=90,method=6,exact=True)
  return dict(w=self.width,h=active)

def main():
 raw=json.loads((DIR/'atlas.json').read_text());pages=[t for t in raw['textures'] if t['image']!='hinged-shot.webp']
 imgs=[Image.open(DIR/t['image']).convert('RGBA')for t in pages]
 base={f['filename']:(im,f)for im,t in zip(imgs,pages) for f in t['frames']}
 dData=json.loads((DRESS/'atlas.json').read_text());dImg=Image.open(DRESS/'dwarf-dressed.webp').convert('RGBA')
 dress={f['filename']:(dImg,f)for f in dData['frames'] if '-hinge-' not in f['filename']}
 bodyPack=Pack(1536);dressPack=Pack(1024)
 data=base64.b64decode(re.search("'([^']+)'",METRICS.read_text())[1] if "'" in METRICS.read_text() else re.search('"([^"]+)"',METRICS.read_text())[1])
 original=np.frombuffer(data,dtype='<i2').reshape((-1,len(FIELDS),2)).astype(float)/4
 allMetrics=[];frames={}
 for f,(im,x) in dress.items():dressPack.add(f,unpack(dress,im,x))
 for i,d in enumerate(D):
  bodyNeutral=unpack(base,*base[str(200+i)]);dressNeutral=unpack(dress,*dress[d])
  for n,factor in enumerate(SAMPLES):
   # Retain exact old recoil vector after impact, but do not lean or
   # translate the torso on any preparation frame or the flash frame.
   k=n if n>7 else 0
   prev=original[528+i*16+k].copy()
   neutralMetric=original[528+i*16].copy()
   recoil=(prev[1]-neutralMetric[1])*np.array([80/192,109/262])
   if n<=7:recoil=np.array([0.,0.]);prev=neutralMetric.copy()
   nearest=min(DRESSED_STOCK_SAMPLES,key=lambda x:abs(x-k)) if k else 0
   sample=DRESSED_STOCK_SAMPLES.index(nearest)
   dressR=(original[528+i*16+nearest][1]-neutralMetric[1])*np.array([80/192,109/262])
   if d=='e':dressR=np.array([-{7:8,8:10,10:1,12:0}.get(nearest,0),0.])
   if n<=7:dressR=np.array([0.,0.])
   generic,delta,view=generate(d,bodyNeutral,unpack(base,*base[str(528+i*16+k)]),factor,recoil,(96/80,131/109))
   fitted,_,_=generate(d,dressNeutral,unpack(dress,*dress[f'{d}-{sample}']),factor,dressR)
   if n in [0,7,10,15]:frames[('bare',d,n)]=generic;frames[('outfit',d,n)]=fitted
   bodyPack.add(str(656+i*16+n),generic);dressPack.add(f'{d}-hinge-{n}',fitted)
   # Anchor cuffs and the pistol socket to the rigid translated assembly.
   nativeDelta=delta*np.array([192/80,262/109])
   for key in ['rightHand','leftHand','muzzle']:prev[FIELDS.index(key)]+=nativeDelta
   for k,side in zip((5,6),('near','far')):
    a,b,c=view[side][0]
    prev[k]+=(elbow(a,b,c,a,c+delta)-b)*np.array([192/80,262/109])
   allMetrics.extend(np.asarray(np.round(prev*4),dtype='<i2').tobytes())
 check=Path('/tmp/cannon-hinged-check');check.mkdir(exist_ok=True)
 for setName in ['bare','outfit']:
  canvas=Image.new('RGB',(480,654),'#44372d');labels=ImageDraw.Draw(canvas)
  for i,d in enumerate(D):
   for j,n in enumerate((0,7,10)):
    img=frames[(setName,d,n)].resize((120,109));x=(i%2*3+j)*80;y=(i//2)*163
    img=img.crop((16,25,106,108));img.thumbnail((79,125))
    canvas.paste(img,(x,y+20),img);labels.text((x+4,y+3),d+' '+str(n))
  canvas.save(check/(setName+'.jpg'),quality=92)
 assert len(bodyPack.frames)==128 and len(dressPack.frames)==200
 size=bodyPack.save(DIR/'hinged-shot.webp')
 pages.append(dict(image='hinged-shot.webp',format='RGBA8888',scale=1,size=size,frames=bodyPack.frames))
 (DIR/'atlas.json').write_text(json.dumps({'textures':pages},separators=(',',':'))+'\n')
 dressPack.save(DRESS/'dwarf-dressed.webp',preserve=True)
 (DRESS/'atlas.json').write_text(json.dumps({'frames':dressPack.frames},separators=(',',':'))+'\n')
 (OUT).write_text('export const cannoneerHingedFrames='+json.dumps(base64.b64encode(bytes(allMetrics)).decode())+';\n')

if __name__=='__main__':main()
