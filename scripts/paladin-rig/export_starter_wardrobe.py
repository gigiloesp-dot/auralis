"""Bake the approved linen A in four independent, pose-registered equipment layers."""
from export_gait import *
import export_gait as gait
import paladin_skill_export as skill
from PIL import ImageChops
from functools import lru_cache

SLOTS=('chest','pants','boots','gloves')
# RGB basis vectors encode visible material after the same ordered compositing
# as the actual body. White is reserved for the wrist wraps.
PALETTE=np.array([[255,0,0],[0,255,0],[0,0,255],[255,255,255]],dtype=float)
P=Path(__file__).resolve().parent
R=P.parents[1]
OUT=R/'assets/actors/heroes/base/paladin-linen'
DIST=Path(os.environ.get('PALADIN_BODY_ASSETS',OUT.parent))
GAIT_SOURCE=Path(os.environ.get('PALADIN_GAIT_ASSETS',DIST/'paladin-gait'))
yy,xx=np.mgrid[:256,:192]
XY=np.stack([xx,yy],axis=-1)

def scalar(a,b):
 u=v(b)-v(a)
 return ((XY-v(a))@u)/(u@u)

def tagged(im,sel):
 t=np.array(im)
 rgb=np.zeros_like(t[:,:,:3])
 for i,mask in enumerate(sel):
  rgb[mask]=PALETTE[i]
 t[:,:,:3]=rgb
 return Image.fromarray(t)

def limb_im(seg):
 t=seg.tex.copy()
 t[:,:,:3]/=np.maximum(.001,t[:,:,3:])
 return Image.fromarray(np.uint8(np.clip(t*255+.49,0,255)))

def tagged_arm(im,points):
 s,e,w=points
 upper=scalar(s,e);lower=scalar(e,w)
 center=np.clip(upper,0,1)[:,:,None]*(v(e)-v(s))+v(s)
 sleeve=(upper<.57)&(np.linalg.norm(XY-center,axis=2)<19)
 cuff=(lower>.50)&(lower<.95)&~sleeve
 z=xx<0
 return tagged(im,(sleeve,z,z,cuff))

def tagged_leg(im,points):
 hip,k,a,t=points
 ankle=scalar(k,a)
 boot=(ankle>.72)|(yy>=a[1])
 z=xx<0
 return tagged(im,(z,~boot,boot,z))

def tagged_torso(im,d,hip,neck):
 xn,yn=neck;xp,yp=hip
 # Narrow open collar in front; fabric reaches a little past the belt.
 frontal=d in ('s','se','sw')
 diff=abs(xx-(xn+(xp-xn)*np.clip((yy-yn)/(yp-yn),0,1)))
 collar=yn+np.where(frontal,np.maximum(2.,11.-diff*1.05),4.)
 shirt=(yy>=collar)&(yy<=yp+7);pants=(yy>yp+7)
 z=xx<0
 out=np.array(tagged(im,(shirt,pants,z,z)))
 belt=shirt&(yy>=yp-14)&(yy<=yp-9)
 tail=shirt&(yy>yp-9)&(yy<yp+5)&(abs(xx-(xp-2-(yy-(yp-9))*.14))<2.1)&frontal
 out[belt|tail,0]=168
 return Image.fromarray(out)

@lru_cache(maxsize=8)
def neutral_tag(d):
 rig=RIGS[d];p,n,near,_,_,legs,arms=J[d]
 src,_=original_neutral(d)
 im=Image.new('RGBA',(192,256))
 arm=[]
 for seg in rig.arms:
  art=limb_im(seg);arm.append(tagged_arm(art,seg.j))
 if rig.profile:
  idx=rig.near
  far=1-idx
  skin=np.array(src).astype(float);r,g,b,a=np.moveaxis(skin,-1,0)
  s,e,w=arms[far]
  u=v(w)-v(e);q=np.clip(scalar(e,w),0,1)[:,:,None]
  tube=(np.linalg.norm(XY-(v(e)+q*u),axis=2)<10)&(yy>e[1]-10)&(r>g+15)&(g>b+6)
  farart=paint_mask(src,tube.astype(float))
  arm[far]=tagged_arm(farart,arms[far])
  arm[idx]=tagged_arm(limb_im(rig.arms[0]),arms[idx])
 if near>=0:im.alpha_composite(arm[1-near])
 elif d=='n':
  for a in arm:im.alpha_composite(a)
 for seg in rig.legs[::-1]:
  im.alpha_composite(tagged_leg(limb_im(seg),seg.j))
 im.alpha_composite(tagged_torso(rig.body,d,p,n))
 if near>=0:im.alpha_composite(arm[near])
 elif d=='s':
  for a in arm:im.alpha_composite(a)
 # The static profile contains a glimpse of the second ankle/toes that
 # is synthesized separately during locomotion. Dress those exact native
 # pixels too, instead of leaving a bare sliver beyond the nearer boot.
 arr=np.array(im);native=np.array(src)
 threshold=min(x[2][1] for x in legs)-9
 boots=(yy>=threshold)&(native[:,:,3]>20)&(arr[:,:,3]<native[:,:,3])
 arr[boots,:3]=PALETTE[2];arr[boots,3]=native[boots,3]
 return Image.fromarray(arr)

def tag_rigs():
 for d,rig in RIGS.items():
  for seg in {id(s):s for s in rig.arms}.values():
   seg.tex=imp_base(tagged_arm(limb_im(seg),seg.j))
  for seg in {id(s):s for s in rig.legs}.values():
   seg.tex=imp_base(tagged_leg(limb_im(seg),seg.j))
  rig.body=tagged_torso(rig.body,d,rig.pelvis,rig.neck)
 # depth dimming is lighting, not a change to the material label.
 import joint_renderer as joint
 passthrough=lambda im,_:im
 gait.dim=skill.dim=joint.dim=passthrough

original_neutral=gait.neutral
def bake_neutral(d):
 return neutral_tag(d),original_neutral(d)[1]

@lru_cache(maxsize=12)
def load_atlas(group):
 if group=='g':
  folder=GAIT_SOURCE
  return {str(f['filename']):(t['image'],f) for t in json.loads((folder/'atlas.json').read_text())['textures'] for f in t['frames']}
 folder=DIST/'paladin-skills'
 meta=json.loads((folder/f'skills-{group}.json').read_text())
 return {str(k):(f'skills-{group}.webp',v) for k,v in meta['frames'].items()}

@lru_cache(maxsize=18)
def load_page(p):
 return Image.open(p).convert('RGBA')

def painted(group,idx):
 file,f=load_atlas(group)[str(idx)]
 img=load_page((GAIT_SOURCE if group=='g' else DIST/'paladin-skills')/file)
 box=f['frame'];x,y,w,h=[box[k] for k in ('x','y','w','h')]
 cell=Image.new('RGBA',(96,131))
 origin=f.get('spriteSourceSize',{'x':0,'y':0})
 cell.paste(img.crop((x,y,x+w,y+h)),(origin['x'],origin['y']))
 return cell

@lru_cache(maxsize=8)
def neutral_labels(d):
 cell=Image.new('RGBA',(192,262));cell.alpha_composite(neutral_tag(d))
 return cell.resize((96,131),Image.Resampling.LANCZOS)

def tagged_job(z):
 group,d,role,i,j,idx=z
 if role=='skill':
  if j in (0,9):mat=neutral_labels(d)
  else:mat=Image.frombytes('RGBA',(96,131),skill.generate((d,i,j))[0])
 elif role=='idle':mat=neutral_labels(d)
 else:mat=Image.frombytes('RGBA',(96,131),gait.render((role,d,i,j))[0])
 return group,idx,mat.tobytes()

COLORS=([172,144,111],[64,57,51],[94,64,43],[85,56,39])
def wardrobe_layers(body,mat):
 b=np.array(body).astype(float)
 m=np.array(mat).astype(float)
 light=b[:,:,:3]@np.array([.299,.587,.114])
 skin=b[:,:,0]-b[:,:,2]>20
 L=np.where(skin,np.clip((light-144)*.44,-42,46),np.clip((light-66)*.61,-41,47))
 # Remove tiny edge speckles and retain body luminance, never its skin color.
 masks=np.concatenate([np.maximum(0,m[:,:,:3]-np.min(m[:,:,:3],axis=2,keepdims=True)),np.min(m[:,:,:3],axis=2,keepdims=True)],axis=2)
 y,x=np.mgrid[:131,:96]
 for i,slot in enumerate(SLOTS):
  strength=masks[:,:,i]/255
  coverage=np.minimum(b[:,:,3],m[:,:,3])*np.clip((strength-.16)/.45,0,1)
  # Thin woven grain, asymptotic blend keeps original shadow gradients.
  grain=((x*29+y*17+x*y*3)%11-5)*.51
  cc=np.array(COLORS[i])+L[:,:,None]+grain[:,:,None]
  if slot=='chest':
   # Hem/waist tie follows the painted torso in every sample via its
   # label boundary. Keep the starter silhouette free of metal details.
   mask=Image.fromarray(np.uint8(coverage))
   bodyTop=np.asarray(mask.filter(ImageFilter.MaxFilter(3)))
   edge=(bodyTop-coverage)>70
   cc[edge]*=.87
   tie=(strength>.55)&(strength<.73)&(coverage>235)
   cc[tie]*=np.array([.59,.48,.42])
  yield slot,Image.fromarray(np.uint8(np.clip(np.dstack((cc,coverage)),0,255)))

class Compact(gait.Atlas):
 def flush(self):
  if not self.frames:return
  name=f'page-{len(self.pages)}.webp';h=self.y+self.row
  self.image.crop((0,0,SIZE,h)).save(OUT/name,quality=64,alpha_quality=72,method=4)
  self.pages.append(dict(image=name,format='RGBA8888',scale=1,size=dict(w=SIZE,h=h),frames=self.frames));self.new()

def main():
 OUT.mkdir(parents=True,exist_ok=True)
 tasks=[('g',d,'idle',0,False,k) for k,d in enumerate(D)]
 tasks += [('g',d,'attack',k,False,8+i*36+k) for i,d in enumerate(D) for k in range(36)]
 tasks += [('g',d,'gait',k,fast,296+(i*2+fast)*40+k) for i,d in enumerate(D) for fast in(False,True) for k in range(40)]
 tasks += [(i//3,d,'skill',i,j,(i*8+row)*10+j) for i in range(15) for row,d in enumerate(D) for j in range(10)]
 # Cache pristine neutral labels before installing the animation tag textures.
 for d in D:neutral_labels(d)
 tag_rigs()
 atlas=Compact()
 seen=set()
 with ProcessPoolExecutor(max_workers=8) as pool:
  for group,idx,data in pool.map(tagged_job,tasks,chunksize=8):
   baseidx=idx if group=='g' or idx%10 not in (0,9) else ((idx//10)%8)
   srcgroup=group if group=='g' or idx%10 not in (0,9) else 'g'
   if group!='g' and idx%10 in (0,9):continue # reuse identical idle garments
   im=painted(srcgroup,baseidx)
   for slot,sprite in wardrobe_layers(im,Image.frombytes('RGBA',(96,131),data)):
    name=f'{slot}/{group}/{idx}'
    assert name not in seen and sprite.getbbox() is not None,name
    seen.add(name);atlas.add(name,sprite)
 atlas.flush()
 (OUT/'atlas.json').write_text(json.dumps({'textures':atlas.pages},separators=(',',':'))+'\n')
 print(len(seen),'registered gear frames',len(atlas.pages),'pages')
if __name__=='__main__':main()
