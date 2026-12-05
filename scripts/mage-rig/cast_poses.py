"""Animate the approved Mage silhouette without changing world coordinates."""
import math
import numpy as np
from mage_rig import D,RIGS,H,W,v,rotate,norm,dim,Image
from export_gait import RIGHT,resting

# Each keyframe specifies pelvis and wrists in local (forward, side, vertical)
# axes, signed foot offsets, staff aim vector and body lean.
def k(t,hips=(0,0,0),right=(0,0,0),left=(0,0,0),feet=(0,0),staff=(0,0,-1),lean=0):
 return t,np.asarray((*hips,*right,*left,*feet,*staff,lean),dtype=float)
BASIC=(
 (k(0), k(.20,(-5,0,2),(-19,13,-34),(3,6,-6),(-3,4),(-.58,.44,-.68),-6),
  k(.46,(4,-1,4),(25,12,-27),(5,-1,-18),(9,-5),(.92,.44,-.42),7),
  k(.64,(7,-1,5),(36,-15,-39),(9,-7,-13),(10,-5),(1,-.38,-.16),9),
  k(.80,(4,0,3),(18,-11,-20),(5,-1,-12),(6,-3),(.64,-.28,-.45),4),k(1)),
 (k(0), k(.21,(-4,1,1),(-7,-28,-48),(5,13,-5),(3,-5),(-.20,-.94,-.44),-5),
  k(.43,(3,1,5),(22,-27,-46),(2,9,-15),(6,-8),(.74,-.69,-.61),4),
  k(.64,(7,2,6),(34,21,-24),(7,3,-13),(10,-7),(1,.57,-.2),9),
  k(.79,(5,2,3),(21,15,-18),(1,5,-11),(6,-3),(.48,.52,-.65),5),k(1)),
 (k(0), k(.20,(-6,-1,2),(-8,8,2),(-16,18,-42),(-4,-7),(-.12,.08,-1),-5),
  k(.42,(4,-2,7),(-7,8,1),(14,30,-51),(2,9),(-.06,.02,-1),3),
  k(.64,(8,-3,6),(-9,9,0),(46,-9,-41),(4,14),(-.12,0,-1),11),
  k(.80,(4,-2,4),(-6,7,0),(26,-5,-22),(2,8),(-.06,0,-1),5),k(1)),
)
def sample(track,t):
 for (a,x),(b,y)in zip(track,track[1:]):
  if t<=b:
   u=(t-a)/(b-a);u=u*u*(3-2*u)
   return x+(y-x)*u
 return track[-1][1]
def chain(start,seg,target,bend=None):
 a,b,c=seg.j[:3]
 one,two=norm(b-a),norm(c-b)
 ray=target-start;d=norm(ray)
 if d<.08:ray=c-a;d=norm(ray)
 u=ray/d;side=v((-u[1],u[0]))
 sign=(np.sign((b-a)@v((-(c-a)[1],(c-a)[0]))) or 1) if bend is None else bend
 d=np.clip(d,abs(one-two)+.20,one+two-.14)
 f=(one*one+d*d-two*two)/(2*d)
 return start+u*f+side*(sign*math.sqrt(max(0,one*one-f*f))),start+u*d

def animated(d,track,t):
 rig=RIGS[d]
 right=RIGHT[d]
 rp,rs,rv,ap,as_,av,bp,bs,bv,fr,fl,ex,ey,ez,pitch=sample(track,t)
 lateral=v(((1 if RIGHT[d] else -1)*(1-.66*abs(rig.dx)),0))
 forward=v((rig.dx,rig.depth*.82))
 def rel(f,s,z):
  return forward*f+lateral*s+v((0,z))
 hip=rig.pelvis+rel(rp,rs,rv*.65)
 lean=math.radians(pitch)*(rig.dx if abs(rig.dx)>.1 else -.25*(1 if RIGHT[d] else -1))
 turn=lambda q:hip+rotate(q-rig.pelvis,lean)
 if t<=0 or t>=1:
  scene,aa,ll,hip,neck=resting(d)
  staff=rel(.05,0,-1)
  return scene,aa,ll,hip,neck,math.atan2(staff[1],staff[0]),(0 if d=='w' else RIGHT[d])
 near=0 if rig.profile else rig.near
 arms=[];arm_art=[]
 for i,seg in enumerate(rig.arms):
  s,e,w=seg.j;off=rig.armOffsets[i]
  S=turn(s)+off
  dest=turn(w)+off+(rel(ap,as_,av) if i==right else rel(bp,-bs,bv))
  E,F=chain(S,seg,dest)
  arms.append(dict(shoulder=S,elbow=E,hand=F))
  im=seg.draw([S,E,F]);arm_art.append(dim(im,.89)if rig.profile and i else im)
 legs=[];leg_art=[]
 for i,seg in enumerate(rig.legs):
  h,k_,a,toe=seg.j;off=rig.legOffsets[i]
  H0=turn(h)+off
  delta=rel(fr if i==right else fl,0,0)
  A=a+off+delta
  if rig.profile:
   K,A=chain(H0,seg,A,-1 if rig.dx>0 else 1)
  else:K=k_+off+(H0-h-off)*.5+delta*.5
  foot=A+(toe-a)
  legs.append(dict(hip=H0,knee=K,ankle=A,toe=foot))
  im=seg.draw([H0,K,A,foot]);leg_art.append(dim(im,.9)if rig.profile and i else im)
 out=Image.new('RGBA',(W,H))
 if near!=-1:out.alpha_composite(arm_art[1-near])
 elif d=='n':
  for a in arm_art:out.alpha_composite(a)
 for i in sorted(range(2),key=lambda j:legs[j]['toe'][1]):out.alpha_composite(leg_art[i])
 out.alpha_composite(rig.torso(hip,lean,0))
 if near!=-1:out.alpha_composite(arm_art[near])
 elif d=='s':
  for a in arm_art:out.alpha_composite(a)
 staff=rel(ex,ey,ez)
 return out,arms,legs,hip,turn(rig.neck),math.atan2(staff[1],staff[0]),right
