"""Bake two directional poses per fantasy skill from approved Dwarf plates."""
from export_carry import *
from dwarf_rig import rotate,dim
from PIL import ImageDraw
from scipy.ndimage import map_coordinates
ROOT=R
DIR=ASSET_DIR=Path('assets/actors/heroes/base/cannoneer-skills')
WIDTH,HEIGHT=64,88
# wind-up and accent in local screen pixels. Offset: forward,lateral,height;
# tilt: sagittal lean; squat: planted boots; free hand: none or its choreography.
SKILLS=[
 ((-4,0,9,-.08,4,None),(8,0,15,.10,5,None)), # charged, braced then raised
 ((-4,6,0,-.08,1,'chest'),(3,-2,2,.07,0,'chest')), # armor chest taps
 ((-9,-3,3,-.17,0,None),(8,5,0,.16,2,None)), # broad sweep
 ((0,0,4,.02,0,'charge'),(0,0,3,-.05,0,'chargeOut')), # sparks along gun
 ((-2,0,16,-.16,4,None),(6,2,22,-.13,0,'guardEyes')), # skyward release
 ((-2,10,4,-.14,0,None),(7,-5,9,.12,0,None)), # copper ricochet
 ((-1,-9,4,-.16,3,None),(5,14,-3,.18,4,None)), # steam step
 ((-5,0,6,-.13,0,'sootStart'),(2,0,0,.10,0,'soot')), # soot throw
 ((1,0,0,.05,0,'markStart'),(8,0,2,.16,2,'mark')), # hand snap
 ((-1,2,-3,.18,8,'anchorStart'),(7,3,-11,.30,15,'anchor')), # kneel and touch
 ((-4,1,7,-.11,4,None),(13,0,2,.25,3,None)), # wave shove
 ((-4,0,8,-.10,0,'fanStart'),(2,0,18,.05,1,'fan')), # sparks upward
 ((-2,-2,1,-.05,0,'patchStart'),(2,0,4,.08,0,'patch')), # rub shoulder rune
 ((-3,6,-10,.21,5,None),(12,-4,-16,.24,7,None)), # ground sweep
 ((-2,0,22,-.20,7,'raise'),(1,0,18,.12,15,'raise')), # ring above head
]
FREE={
'chest':(5,0,20),'charge':(15,9,13),'chargeOut':(28,6,13),
'guardEyes':(9,0,39),'sootStart':(-15,-11,11),'soot':(22,-12,7),
'markStart':(12,-5,18),'mark':(40,-5,22),'anchorStart':(16,3,-3),
'anchor':(15,5,-18),'fanStart':(11,7,10),'fan':(5,4,43),
'patchStart':(19,-4,12),'patch':(-3,9,35),'raise':(0,-12,46)}
def normed(x):return x/max(1e-8,norm(x))
def axis(d):
 a=D.index(d)*pi/4
 return v((cos(a),sin(a))),v((-sin(a),cos(a)))
def point_transform(q,body,forward,side,pivot,angle,scale=1):
 return pivot+(rotate(v(q)-pivot,angle)*v((1,scale)))+body
def transform_body(im,body,angle,hip,squat):
 # Forearms, fingers and approved cannon always share one transform
 # for two-handed skills. Keep soles registered to the original coordinates.
 yy,xx=np.mgrid[:256,:192].astype(float)
 w=np.clip((246-yy)/50,0,1);a=angle*w
 c,s=np.cos(a),np.sin(a)
 dx,dy=xx-hip[0]-body[0]*w,yy-hip[1]-body[1]*w
 coords=(hip[1]-dx*s+dy*c,hip[0]+dx*c+dy*s)
 raw=np.array(im,dtype=float);raw[:,:,:3]*=raw[:,:,3:]/255
 data=np.stack([map_coordinates(raw[:,:,i],coords,order=1,mode='constant',cval=0,prefilter=False) for i in range(4)],axis=2)
 data[:,:,:3]*=255/np.maximum(data[:,:,3:],.001)
 return Image.fromarray(np.uint8(np.clip(data,0,255)))
def hand_pose(arm,shoulder,goal,pref):
 a,b=norm(arm.j[1]-arm.j[0]),norm(arm.j[2]-arm.j[1])
 delta=goal-shoulder
 if norm(delta)<.01:delta=v((.4,-1))
 length=np.clip(norm(delta),abs(a-b)+1,a+b-.6)
 u=normed(delta);p=(a*a-b*b+length*length)/(2*length)
 v0=v((-u[1],u[0]))
 if np.dot(v0,pref)<0:v0=-v0
 return [shoulder,shoulder+u*p+v0*max(0,a*a-p*p)**.5,shoulder+u*length]
def prop_art(size,grip,axis,frontness):
 im=Image.new('RGBA',size);draw=ImageDraw.Draw(im)
 side=v((-axis[1],axis[0]));L=.76+.24*abs(axis[0])
 def path(pts):return [tuple(grip+axis*(x*L)+side*y)for x,y in pts]
 def poly(pts,color):draw.polygon(path(pts),fill=color)
 def line(pts,color,width=1):draw.line(path(pts),fill=color,width=width)
 poly([(-28,-7),(-21,-10),(-1,-6),(33,-6),(37,-9),(43,-9),(45,8),(33,8),(26,6),(5,8),(-5,12),(-16,10),(-28,9)],'#32232a')
 poly([(-26,-6),(-19,-8),(3,-5),(7,6),(-8,10),(-24,7)],'#625044')
 line([(-25,-4),(-16,-5),(1,-3)],'#91715e',2)
 poly([(-4,-6),(33,-6),(36,-7),(42,-8),(43,7),(30,6),(7,6),(-4,7)],'#59616f')
 poly([(-2,-5),(40,-7),(40,-3),(1,-1)],'#aeb6bc')
 line([(3,4),(29,4),(34,5)],'#323a3f',2)
 poly([(9,-7),(14,-7),(16,7),(10,7)],'#6f7780')
 poly([(35,-7),(39,-10),(43,-9),(46,-6),(46,5),(42,9),(38,9),(35,7)],'#9d9c99')
 line([(17,0),(20,-2),(24,0),(20,2),(17,0)],'#afb1ae')
 line([(36,-8),(37,8)],'#c5c6c7',2)
 if frontness:
  poly([(43,-6),(45,-5),(45,5),(43,6),(42,4),(42,-4)],'#303139')
 return im,grip+axis*43*L
def authored(job):
 n,d,k=job;f,lift,up,tilt,squat,gesture=SKILLS[n][k]
 rig=RIGS[d];D,V=axis(d);stat,hip,neck=rest(d);ri=RIGHT[d]
 angle=tilt*D[0]+lift*.008
 body=D*f+V*lift+v((0,-up*.50+squat*.84))
 t=lambda q:point_transform(q,body,D,V,hip,angle)
 pts=[]
 if not gesture:
  im=transform_body(ARMS[d],body,angle,hip,squat)
  hands=[t(p)for p in OFFS[d][:2]];muzzle=t(OFFS[d][2]);neck=t(neck)
  centers=[t(v(stat['arms'][i]['shoulder']))for i in(ri,1-ri)]
  elbows=[r*.48+s*.52+v((0,6))for r,s in zip(hands,centers)]
 else:
  # For one-hand gestures keep scale unchanged and preserve the original
  # silhouettes: the other wrist carries the fantasy prop for this pose.
  old=rig.body;save=[a.draw for a in rig.arms];blank=Image.new('RGBA',rig.size)
  try:
   rig.body=blank
   for a in rig.arms:a.draw=lambda *args:blank
   im,_stat=rig.frame(.024 if not squat else .14,False,True)
  finally:
   rig.body=old
   for a,f0 in zip(rig.arms,save):a.draw=f0
  # Shoulder placements projected from the same art, and a constrained
  # per-arm IK pose. Both bones keep their original native lengths.
  armtx=[None,None];armjo=[None,None]
  torso=rig.torso(hip+body,angle,.1)
  for i,seg in enumerate(rig.arms):
   S0=seg.j[0]+rig.armOffsets[i];S=t(S0)
   if i==ri:
    x1,y1=OFFS[d][0]
    target=t(v((x1,y1)))+v((0,(-12 if n==14 else -1)+squat*.2))
   else:
    dd,vv,h=FREE[gesture]
    target=S+D*dd+V*vv+v((0,25-h))
   armjo[i]=hand_pose(seg,S,target,v((-.15*D[0],1)))
   armtx[i]=seg.draw(armjo[i])
  centers=[armjo[i][0]for i in(ri,1-ri)]
  elbows=[armjo[i][1]for i in(ri,1-ri)]
  hands=[armjo[i][2]for i in(ri,1-ri)]
  prop_dir=normed(v((D[0]*.85+(.29 if abs(D[0])<.2 else 0),D[1]*.54+(.73 if n==7 else -.28 if n in (4,14) else -.12))))
  gun,muzzle=prop_art(im.size,hands[0]+v((0,-6)),prop_dir,D[1]>-.2)
  near=0 if rig.profile else rig.near
  if near<0:near=ri if D[1]>=0 else 1-ri
  far=1-near
  im.alpha_composite(dim(armtx[far],.87))
  if D[1]<-.28:im.alpha_composite(gun)
  im.alpha_composite(torso)
  if D[1]>=-.28:im.alpha_composite(gun)
  im.alpha_composite(armtx[near])
  neck=t(neck)
 # Same 18-point anchor order as normal locomotion.
 pts=[neck+v((0,-26)),neck,hip+v((0,squat*.40)),*centers,*elbows,*hands]
 pts.extend(v(stat['legs'][i][key])for key in('hip','knee','toe','ankle')for i in(ri,1-ri))
 pts.append(muzzle)
 pix=Image.new('RGBA',(192,262));pix.alpha_composite(im)
 blob=np.asarray(np.round((np.asarray(pts)-v((96,246)))*4),dtype='<i2').tobytes()
 return pix.resize((WIDTH,HEIGHT),Image.Resampling.LANCZOS).tobytes(),blob
class SpellAtlas(Atlas):
 def flush(self):
  if not self.frames:return
  name=f'page-{len(self.pages)}.webp';h=self.y+self.row
  self.image.crop((0,0,self.image.width,h)).save(ROOT/DIR/name,quality=49,alpha_quality=81,method=5)
  self.pages.append(dict(image=name,format='RGBA8888',scale=1,size=dict(w=self.image.width,h=h),frames=self.frames));self.new()
def main():
 target=ROOT/DIR;target.mkdir(parents=True,exist_ok=True)
 jobs=[(s,d,k)for s in range(len(SKILLS))for d in D for k in range(2)]
 a=SpellAtlas();blob=bytearray()
 with ProcessPoolExecutor(max_workers=8) as pool:
  for i,(plain,b)in enumerate(pool.map(authored,jobs,chunksize=4)):
   a.add(str(i),Image.frombytes('RGBA',(WIDTH,HEIGHT),plain));blob+=b
 a.flush()
 (target/'atlas.json').write_text(json.dumps({'textures':a.pages},separators=(',',':'))+'\n')
 (ROOT/'js/characters/animations/cannoneerSkillFrames.js').write_text('export const cannoneerSkillFrames='+json.dumps(base64.b64encode(blob).decode())+';\n')
 print(len(jobs),'frames',sum(p.stat().st_size for p in target.iterdir()),'bytes')
if __name__=='__main__':main()
