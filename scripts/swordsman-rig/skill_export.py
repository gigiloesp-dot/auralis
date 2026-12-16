"""Bake the 15 warrior skill poses from the same painted, registered body as gait.
The tracks below are presentation only: times are normalized, and no contact,
damage, stamina, collision or sound is triggered by rendering a frame.
"""
from export import *
import math

SAMPLES=10
TILES=8
D1=tuple(D)
DIR=OUT/'swordsman-skills'
# Keyframe: normalized time; pelvis (forward, lateral, raise), right/left wrist
# deltas (forward, outward, raise), feet (right and left fore-aft, right and left
# lift), blade axis (forward, outward, vertical), lean (degrees).
def k(t,root=(0,0,0),rh=(0,0,0),lh=(0,0,0),feet=(0,0,0,0),edge=(1,0,.7),lean=0):
 return t,np.array((*root,*rh,*lh,*feet,*edge,lean),dtype=float)
# Non-strikes leave the sword quiet instead of merely disguising a swing.
TRACKS=[
 # 0: heavy vertical cleave.
 [k(0), k(.2,(-5,0,-2),(-12,10,-70),(9,-8,-32),edge=(.1,.2,-1),lean=-6),
  k(.43,(12,0,7),(28,-10,-15),(16,-3,-9),(13,-5,0,0),edge=(.55,-.25,1),lean=12), k(.70,(5,0,4),(12,-4,-7),(3,-2,-4),edge=(.6,-.1,.9),lean=4),k(1)],
 # 1: brace; sustained horizontal guard across the chest.
 [k(0),k(.23,(0,0,9),(16,-21,-37),(18,-19,-34),(2,-9,0,0),edge=(.2,-1,-.12),lean=1),
  k(.72,(0,0,10),(14,-25,-33),(16,-22,-33),(2,-9,0,0),edge=(.2,-1,-.12),lean=1),k(1)],
 # 2: three revolving blows; authored profile is repeated in three changing facings.
 [k(0,(6,0,6),(26,16,-24),(13,8,-16),(7,-5,0,0),edge=(1,1,-.12),lean=5),
  k(.15,(2,6,6),(14,-20,-16),(7,-8,-9),(6,-6,0,0),edge=(.2,-1,.0),lean=5),
  k(.3,(-2,0,4),(-10,14,-40),(12,-6,-10),edge=(-.9,.8,-.25),lean=-2),
  k(.44,(9,-5,9),(28,15,-26),(8,13,-14),(9,-4,0,0),edge=(1,.65,-.08),lean=9),
  k(.6,(0,1,7),(14,-18,-17),(12,-12,-12),edge=(.25,-1,.03),lean=3),
  k(.74,(0,6,6),(-9,18,-34),(4,16,-10),edge=(-.72,.8,-.24),lean=-4),
  k(.88,(10,0,8),(20,-13,-23),(6,-8,-9),(8,-5,0,0),edge=(.7,-.85,.04),lean=6),k(1)],
 # 3: free fist high and stationary, sword pointed downward.
 [k(0),k(.24,(0,0,-4),(-4,7,3),(-2,13,-72),edge=(.15,.25,1),lean=-3),
  k(.66,(0,0,-6),(-4,8,2),(4,10,-84),edge=(.15,.25,1),lean=-5),k(1)],
 # 4: visible held wind-up before a high diagonal finisher.
 [k(0),k(.17,(-7,1,4),(-8,22,-45),(12,-16,-15),edge=(-.35,.86,-.72),lean=-7),
  k(.36,(-7,1,4),(-8,22,-45),(12,-16,-15),edge=(-.35,.86,-.72),lean=-7),
  k(.53,(12,-4,10),(20,-30,-16),(12,-15,-9),(13,-8,0,0),edge=(.75,-.8,.83),lean=11),
  k(.78,(5,-3,8),(17,-19,-13),(6,-5,-5),edge=(.68,-.65,.88),lean=5),k(1)],
 # 5: long low forward step; straight projected thrust.
 [k(0),k(.22,(-8,-3,5),(-15,-6,-21),(7,5,-12),(-3,-8,0,0),edge=(1,.05,-.1),lean=-5),
  k(.45,(20,-4,6),(47,0,-33),(9,14,-8),(27,-10,0,0),edge=(1,-.04,-.04),lean=15),
  k(.70,(8,-2,7),(21,0,-22),(4,7,-4),(14,-5,0,0),edge=(1,0,.09),lean=7),k(1)],
 # 6: low sweep; visibly lower hips and elbows.
 [k(0),k(.22,(-2,4,19),(-11,24,17),(14,-9,-3),feet=(3,-10,0,0),edge=(-.7,1,.43),lean=1),
  k(.43,(7,-6,21),(12,-27,20),(11,10,9),(7,-7,0,0),edge=(.75,-.94,.37),lean=11),
  k(.69,(3,-3,17),(9,-20,11),(4,8,2),edge=(.5,-.74,.44),lean=5),k(1)],
 # 7: shoulder check with sword trailing, no blade swing.
 [k(0),k(.20,(-6,0,7),(-8,4,0),(7,-4,-8),edge=(-.8,.2,.7),lean=-4),
  k(.42,(17,4,12),(-19,12,8),(-8,-10,-4),(16,-7,0,2),edge=(-.82,.16,.72),lean=19),
  k(.64,(7,2,9),(-12,7,5),(0,-5,-5),(7,-3,0,0),edge=(-.8,.19,.72),lean=7),k(1)],
 # 8: one knee drops while blade plants point-down.
 [k(0),k(.20,(0,0,0),(0,3,-61),(15,-15,-40),edge=(.15,0,-1),lean=-3),
  k(.49,(9,-4,29),(13,-10,15),(13,-17,13),(10,-22,0,15),edge=(.12,-.14,1),lean=7),
  k(.73,(7,-3,25),(10,-11,11),(10,-15,11),(8,-17,0,12),edge=(.13,-.14,1),lean=5),k(1)],
 # 9: guarded sidestep; sword rises diagonally across body.
 [k(0),k(.23,(-2,-7,6),(6,-10,-25),(14,-15,-10),(-1,-6,0,3),edge=(.3,-.6,-.8),lean=-3),
  k(.45,(0,-15,7),(18,-20,-38),(16,-15,-30),(5,-9,0,4),edge=(.25,-.65,-.8),lean=-9),
  k(.75,(0,-9,5),(11,-13,-26),(8,-7,-13),edge=(.25,-.55,-.78),lean=-5),k(1)],
 # 10: palm traces the flat blade from grip outward; stationary sword.
 [k(0),k(.22,(0,0,0),(13,-10,-31),(12,-20,-29),edge=(.8,-.7,-.27),lean=2),
  k(.49,(0,0,0),(13,-10,-31),(26,-31,-43),edge=(.8,-.7,-.27),lean=2),
  k(.69,(0,0,0),(13,-10,-31),(37,-21,-47),edge=(.8,-.7,-.27),lean=2),k(1)],
 # 11: horizontal weight transfer front sweep, knees remain higher than 6.
 [k(0),k(.17,(-8,8,5),(-12,26,-32),(12,-8,-16),(3,-10,0,0),edge=(-.4,1,-.04),lean=-5),
  k(.46,(12,-5,6),(19,-24,-29),(15,-3,-10),(10,-6,0,0),edge=(.8,-.95,.05),lean=13),
  k(.69,(6,-4,7),(7,-21,-23),(6,-9,-12),edge=(.5,-.97,.1),lean=6),k(1)],
 # 12: deep breath, lifted chest, both shoulders widen; blade stays lowered.
 [k(0),k(.20,(-1,0,-1),(-7,11,3),(-6,13,-4),edge=(.14,.3,.95),lean=-2),
  k(.53,(-2,0,-10),(-9,15,7),(-8,17,-2),edge=(.12,.29,1),lean=-7),
  k(.78,(0,0,-4),(-5,9,6),(-6,9,0),edge=(.12,.25,1),lean=-4),k(1)],
 # 13: passing stride low carry, one low-to-high slash at exit.
 [k(0),k(.20,(6,0,15),(-18,10,10),(17,0,-26),(14,-9,0,8),edge=(-.79,.4,.46),lean=14),
  k(.43,(11,4,18),(-17,11,11),(-11,3,-12),(-11,15,9,0),edge=(-.79,.4,.46),lean=17),
  k(.68,(15,-5,6),(25,-20,-29),(8,-5,-5),(10,-8,0,0),edge=(.9,-.55,-.45),lean=9),
  k(.83,(4,0,3),(12,-11,-30),(4,0,-5),edge=(.6,-.4,-.66),lean=4),k(1)],
 # 14: left/right cross followed by an overhead vertical finisher.
 [k(0),k(.15,(-5,4,2),(-12,21,-45),(13,-4,-24),edge=(-.5,1,-.7),lean=-5),
  k(.33,(10,-4,7),(19,-23,-10),(10,-10,-6),(10,-4,0,0),edge=(.75,-.95,.82),lean=10),
  k(.42,(-5,-4,1),(-5,-18,-54),(14,3,-30),edge=(-.4,-.8,-.82),lean=-5),
  k(.53,(10,3,7),(21,22,-10),(12,4,-5),(9,-4,0,0),edge=(.75,.95,.8),lean=10),
  k(.63,(-6,0,0),(-8,7,-76),(15,-8,-49),edge=(.02,.08,-1),lean=-8),
  k(.75,(12,0,15),(25,-6,-13),(17,-7,-2),(14,-9,0,0),edge=(.45,-.04,1),lean=15),
  k(.88,(4,0,5),(13,-4,-4),(4,-4,-1),edge=(.6,-.12,.9),lean=6),k(1)],
]
def interp(i,t):
 p=TRACKS[i]
 for (a,x),(b,y) in zip(p,p[1:]):
  if t<=b:
   q=(t-a)/(b-a)
   # Ease the pose with restrained soft elbows. Image time never dispatches hits.
   u=q*q*(3-2*q)
   return x+(y-x)*u
 return p[-1][1]
def chain(start,mid,end,target,guide,near_full=False):
 a=float(norm(mid-start));b=float(norm(end-mid));vec=v(target)-start;s=float(norm(vec))
 if s<.01:vec=v((0,1));s=1
 u=vec/s
 dist=min(a+b-.04,max(abs(a-b)+.2,s))
 target=start+u*dist
 z=(a*a+dist*dist-b*b)/(2*dist)
 bend=math.sqrt(max(0,a*a-z*z))
 ortho=v((-u[1],u[0]))
 sign=1 if (guide-start)@ortho>=0 else -1
 return start+u*z+ortho*(bend*sign),target
def generate(task):
 d,i,f=task
 t=f/(SAMPLES-1)
 # Around the whirl, the body rotates through visibly new directions rather
 # than leaving the hero pointing forward while a ring alone turns.
 src=D1[(D1.index(d)+(0,1,2,3,4,5,6,7,0,0)[f])%8] if i==2 else d
 rig=RIGS[src];forward=rig.dx;back=rig.depth
 right=(0 if src=='e' else 1) if rig.profile else RIGHT[src]
 near=NEAR[src]
 phase=interp(i,t)
 hp,hs,hv,rp,rs,rv,lp,ls,lv,fa,fb,la,lb,bf,bs,bv,le=phase
 fx=forward;rightx=1 if src in ('n','nw','ne','w') else -1
 # Use the visible right-hand side for the side axis; keep vertical effects
 # legible even when the camera sees the front or the back.
 if not rig.profile:
  rightx=1 if rig.arms[right].j[0][0]>rig.neck[0] else -1
 F=v((fx,back*.60));X=v((rightx*(.96-.55*abs(fx)),0))
 def delta(q,a,y): return F*q+X*a+v((0,y))
 hip=v(rig.pelvis)+delta(hp,hs,hv)
 theta=math.radians(le)*(fx if abs(fx)>.12 else -rightx*.35)
 def turn(pt):return hip+rotate(pt-rig.pelvis,theta)
 arms=[];arm_art=[];legs=[];leg_art=[]
 for a,seg in enumerate(rig.arms):
  s,e,f0=seg.j;off=rig.armOffsets[a]
  own=(rp,rs,rv) if a==right else (lp,-ls,lv)
  sh=turn(s)+off
  dest=f0+off+(hip-rig.pelvis)*.69+delta(*own)
  # Project the two axes separately, then solve the shoulder–elbow and
  # elbow–wrist chain without stretching either painted segment.
  guide=turn(e)+off+delta(own[0]*.23,own[1]*.45,own[2]*.08)
  el,h=chain(sh,e+(sh-s),f0+(sh-s),dest,guide)
  painting=seg.draw([sh,el,h])
  if rig.profile and a==1:painting=dim(painting,.85)
  arm_art.append(painting);arms.append(dict(shoulder=sh.tolist(),elbow=el.tolist(),hand=h.tolist()))
 for a,seg in enumerate(rig.legs):
  h0,k0,a0,t0=seg.j;off=rig.legOffsets[a]
  fore,lift=(fa,la) if a==right else (fb,lb)
  h=turn(h0)+off
  dest=a0+off+delta(fore,0,-lift)
  guide=turn(k0)+off+delta(fore*.35,0,0)
  if i==8 and a!=right:guide+=v((forward*14,12))
  knee,ank=chain(h,k0+(h-h0),a0+(h-h0),dest,guide)
  toe=ank+(t0-a0)
  tile=seg.draw([h,knee,ank,toe])
  if rig.profile and a==1:tile=dim(tile,.88)
  leg_art.append(tile);legs.append(dict(hip=h.tolist(),knee=knee.tolist(),ankle=ank.tolist(),toe=toe.tolist()))
 im=Image.new('RGBA',(W,H))
 if near!=-1:im.alpha_composite(arm_art[1-near])
 elif src=='n':
  for a in arm_art:im.alpha_composite(a)
 for a in sorted(range(2),key=lambda j:legs[j]['toe'][1]):im.alpha_composite(leg_art[a])
 im.alpha_composite(rig.torso(hip,theta,0))
 if near!=-1:im.alpha_composite(arm_art[near])
 elif src=='s':
  for a in arm_art:im.alpha_composite(a)
 canvas=Image.new('RGBA',(192,262));canvas.alpha_composite(im.crop((0,0,192,262)))
 p=sockets(src,dict(arms=arms,legs=legs));p['neck']=turn(rig.neck);p['head']=turn(rig.neck+v((0,-28)))
 masks=[arm_mask(canvas,p,s) for s in ('right','left')]
 motion=F*bf+X*bs+v((0,bv))
 if norm(motion)<.01:motion=v((1,.25))
 theta=math.atan2(motion[1],motion[0])
 floor=FLOOR[D1.index(src)]
 vals=np.array([p[k] for k in FIELDS])-[96,floor]
 def small(img):return img.resize((96,131),Image.Resampling.LANCZOS).tobytes()
 return small(canvas),[small(x) for x in masks],np.int16(vals.ravel()*4).astype('<i2').tobytes()+struct.pack('<h',int(theta*8192))
def main():
 DIR.mkdir(parents=True,exist_ok=True)
 # Atlas shares the alpha masks and optimizer used by the underlying body.
 import export
 export.DIR=DIR
 tasks=[(d,i,f) for d in D1 for i in range(len(TRACKS)) for f in range(SAMPLES)]
 a=Atlas();dat=bytearray()
 with ProcessPoolExecutor(max_workers=8) as pool:
  for i,(plain,masks,b) in enumerate(pool.map(generate,tasks,chunksize=4)):
   from_bytes=lambda x:Image.frombytes('RGBA',(96,131),x)
   a.add(str(i),from_bytes(plain))
   for side,payload in zip(('right','left'),masks):
    a.add(side+'/'+str(i),from_bytes(payload))
   dat+=b
   if i%100==0:print(i,flush=True)
 a.close()
 (R/'js/characters/animations/swordsmanSkillFrames.js').write_text('export const swordsmanSkillFrames='+json.dumps(base64.b64encode(dat).decode())+';\n')
 print(len(tasks),'registered skill poses',len(a.pages),'pages')
if __name__=='__main__':main()
