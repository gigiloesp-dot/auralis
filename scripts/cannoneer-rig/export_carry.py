"""Pack approved unarmed/armed locomotion and the single braced shot.
Source registration is identical to the preview. RGBA atlases are streamed
only for the chosen class; no runtime re-warping, no per-frame draw allocations.
"""
from carry_poses import *
from dwarf_rig import pose,D,norm,sin,pi,cos
from export_gait import Atlas,DIR
from concurrent.futures import ProcessPoolExecutor
import base64,json
P=Path(__file__).resolve().parent
R=P.parents[1]
BARE,ARMED,SHOT=12,20,16
FIELDS=('head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle','muzzle')
# Painted points on the approved sheet: grip center, supporting palm, emission point.
# Direction indices are anatomical, never produced by mirroring a shot.
DETAIL={
 's':[(159,337),(281,333),(319,300)],
 'se':[(583,335),(717,332),(750,300)],
 'e':[(1018,337),(1094,333),(1115,302)],
 'ne':[(1473,344),(1512,326),(1534,300)],
 'n':[(267,725),(102,716),(80,698)],
 'nw':[(661,722),(490,728),(464,705)],
 'w':[(987,732),(909,729),(889,704)],
 'sw':[(1343,735),(1438,736),(1473,705)],
}
OFFS={}
for i,d in enumerate(FACE):
 _,m,x,y=registration(d)
 OFFS[d]=np.array([(x+(mx-i%4*ART.width//4)*m,y+(my-i//4*ART.height//2)*m)for mx,my in DETAIL[d]])
RIGHT=dict(e=0,w=1,se=0,sw=0,s=0,n=1,ne=1,nw=1)
def smooth(t):
 t=np.clip(t,0,1);return t*t*(3-2*t)
def weight(y):return 1-smooth((y-180)/26)
def shift(d,p):
 # p=.45 remains the original impact. The upper body springs back above
 # the planted legs, pauses briefly at the peak, then settles only once.
 a=(p-.45)*1.48
 angle=D.index(d)*pi/4
 x,y=cos(angle),sin(angle)
 pre=sin(pi*smooth(p/.45))*.85
 recoil=smooth(0 if a<0 else a/.036)*(1-smooth((a-.084)/.30))
 return np.array([x*(pre-24*recoil),y*(pre-14*recoil)+.7*recoil])

def warp(im,dx):
 width,height=im.size;quads=[]
 for y in range(0,height,2):
  b=min(height,y+2)
  l=dx*weight(y);r=dx*weight(b)
  quads.append(((0,y,width,b),(-l[0],y-l[1],-r[0],b-r[1],width-r[0],b-r[1],width-l[0],y-l[1])))
 return im.transform(im.size,Image.Transform.MESH,quads,Image.Resampling.BICUBIC)
def rest(d):
 pos,neck,_,_,_,l,a=J[d]
 return ({'arms':[dict(zip(('shoulder','elbow','hand'),x))for x in a],
          'legs':[dict(zip(('hip','knee','ankle','toe'),x))for x in l]},v(pos),v(neck))
def rotate_point(p,loc,base,lean):
 x,y=p-base;c,s=cos(lean),sin(lean);return loc+v((x*c-y*s,x*s+y*c))
def record(j):
 band,d,k,fast=j
 rig=RIGS[d];body=band.startswith('armed') or band=='shot'
 stat,hip,neck=rest(d)
 detail=OFFS[d].copy()
 if band in ('bareIdle','armedIdle'):
  im=ARMS[d] if body else rig_source(d)
 elif band=='shot':
  p=k/(SHOT-1);dx=shift(d,p);im=warp(ARMS[d],dx)
  def translated(q):
   q=v(q);return q+dx*weight(q[1])
  detail=np.array([translated(q)for q in detail]);neck=translated(neck);hip=translated(hip)
  stat['arms']=[{key:translated(val)for key,val in arm.items()}for arm in stat['arms']]
 elif band=='armedGait':
  im,stat,hip,lean=carry(d,fast,k/ARMED)
  neck=rotate_point(neck,hip,rig.pelvis,lean)
  detail=np.array([rotate_point(p,hip,rig.pelvis,lean)for p in detail])
 else:
  im,stat=pose(d,k/BARE,fast,True)
  l=stat['legs'];hip=(v(l[0]['hip'])+v(l[1]['hip']))*.5
  neck=neck+(hip-rig.pelvis)*v((.75,.84))
 ri=RIGHT[d]
 arms=stat['arms'];legs=stat['legs']
 if body:
  # Older neutral elbows remain useful for arm length estimates, but the
  # recorded grip and palm, not the naked joints, define fitted cuff points.
  rr,ll=detail[:2]
  elbows=[p*.48+v(arms[i]['shoulder'])*.52+v((0,6))for i,p in zip((ri,1-ri),(rr,ll))]
 else:
  rr,ll=(v(arms[i]['hand'])for i in(ri,1-ri));elbows=[v(arms[i]['elbow'])for i in(ri,1-ri)]
 points=[neck+v((0,-26)),neck,hip,*[v(arms[i]['shoulder'])for i in(ri,1-ri)],*elbows,rr,ll]
 points.extend(v(legs[i][key])for key in ('hip','knee','toe','ankle')for i in(ri,1-ri))
 points.append(detail[2] if body else rr)
 arr=np.asarray(points)-v((96,246))
 c=Image.new('RGBA',(192,262));c.alpha_composite(im.crop((0,0,192,262)))
 return c.resize((96,131),Image.Resampling.LANCZOS).tobytes(),np.asarray(np.round(arr*4),dtype='<i2').tobytes()
def rig_source(d):
 from dwarf_rig import ART as NATIVE
 i=D.index(d);return NATIVE.crop((i*192,0,(i+1)*192,256))
def main():
 DIR.mkdir(parents=True,exist_ok=True)
 jobs=[('bareIdle',d,0,False)for d in D]+[('bareGait',d,k,f)for d in D for f in(False,True)for k in range(BARE)]
 jobs+=[('armedIdle',d,0,False)for d in D]+[('armedGait',d,k,f)for d in D for f in(False,True)for k in range(ARMED)]
 jobs+=[('shot',d,k,False)for d in D for k in range(SHOT)]
 a=Atlas();dat=bytearray()
 with ProcessPoolExecutor(max_workers=8) as pool:
  for i,(plain,b)in enumerate(pool.map(record,jobs,chunksize=8)):
   a.add(str(i),Image.frombytes('RGBA',(96,131),plain));dat+=b
 a.flush()
 for path in DIR.glob('page-*.webp'):
  if path.name not in {p['image']for p in a.pages}:path.unlink()
 (DIR/'atlas.json').write_text(json.dumps({'textures':a.pages},separators=(',',':'))+'\n')
 (R/'js/characters/animations/cannoneerGaitFrames.js').write_text('export const cannoneerGaitFrames='+json.dumps(base64.b64encode(dat).decode())+';\n')
 print(len(jobs),'frames',len(a.pages),'pages')
if __name__=='__main__':main()
