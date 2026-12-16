"""Approved shoulder-carry visual on the same anatomical gait as the v92 swordsman."""
from swordsman_rig import *
from greatsword_preview import endpoint, segment_arm
import math

FLOOR=[248,247,247,247,248,247,246,247]
RIGHT=dict(e=0,w=1,se=0,sw=0,s=0,n=1,ne=1,nw=1)
NEAR=dict(e=0,w=0,se=0,sw=1,s=-1,n=-1,ne=1,nw=0)
# Calibrated projections of the same rest on the anatomical right shoulder.
# (screen angle in degrees, blade appearance factor, contact X and Y offset)
PROJECTIONS={
 's':(-2.2,.46,5,-15),
 'se':(-3.9,.50,5,-16),
 'sw':(-7,.49,5,-15),
 'n':(-171,.67,-5,-9),
 'ne':(-176,.68,-3,-9),
 'nw':(-166,.57,-3,-9),
 'e':(-174,.52,4,-10),
 'w':(-6,.48,-4,-10)
}
FIELDS=('head','neck','hips','rightShoulder','leftShoulder','rightElbow','leftElbow','rightHand','leftHand','rightHip','leftHip','rightKnee','leftKnee','rightFoot','leftFoot','rightAnkle','leftAnkle')
def rigid_shoulder(d,S0,E0,F0,S,phase=None,fast=False):
 """Return exact S/E/F, blade direction, visual length, and contact.
 F is the whole grip origin (orientation metadata is in screen coordinates).
 """
 theta,L,cx,cy=PROJECTIONS[d]
 if phase is not None:
  amp=1.35 if fast else .65
  theta+=amp*sin(phase*2*pi+.35)
  # Micro bobs turn at the contact; it never floats free of the shoulder.
  L+= (.009 if fast else .005)*sin(phase*2*pi+.5)
 U=v((cos(radians(theta)),sin(radians(theta))))
 contact=S+v((cx,cy))
 # Hilt->guard 9px and guard->tip 123px in the approved sword design.
 target=contact-U*(9+123*L/2)
 elbow,hand=endpoint(S,E0+(S-S0),F0+(S-S0),target,-1 if U[0]>0 else 1)
 assert norm(target-hand)<2.0,(d,tuple(S),tuple(hand),tuple(target))
 lengths=[(norm(elbow-S),norm(E0-S0)),(norm(hand-elbow),norm(F0-E0))]
 assert max(abs(a-b) for a,b in lengths)<.00001
 return (S,elbow,hand),U,L,contact

def standing(d):
 rig=RIGS[d];ri=RIGHT[d]
 axes=[]
 for i,seg in enumerate(rig.arms):
  s,e,f=seg.j;off=rig.armOffsets[i]
  axes.append((s+off,e+off,f+off))
 S,E,F=axes[ri];right,U,L,C=rigid_shoulder(d,*rig.arms[ri].j,S)
 axes[ri]=right
 arms=[segment_arm(seg,J) for seg,J in zip(rig.arms,axes)]
 if rig.profile:arms[1]=dim(arms[1],.84)
 torso=rig.torso(rig.pelvis,0,0)
 original=ATLAS.crop((D.index(d)*192,0,(D.index(d)+1)*192,256)).convert('RGBA')
 lower=np.asarray(original).copy()
 for y in range(lower.shape[0]):
  if y<rig.pelvis[1]-1:lower[y,:,3]=0
  elif y<rig.pelvis[1]+17:
   lower[y,abs(np.arange(lower.shape[1])-rig.pelvis[0])>25,3]=0
 body=Image.new('RGBA',(W,H));near=NEAR[d]
 if near!=-1:body.alpha_composite(arms[1-near])
 elif d=='n':
  for a in arms:body.alpha_composite(a)
 body.alpha_composite(Image.fromarray(lower))
 body.alpha_composite(torso)
 if near!=-1:body.alpha_composite(arms[near])
 elif d=='s':
  for a in arms:body.alpha_composite(a)
 return body,axes,arms,rig.pelvis,rig.neck,[[v(j) for j in js] for js in J[d][5]],U,L,C

class _LimbProxy:
 def __init__(self,seg,draw):
  self.j=seg.j
  self.draw=draw

def gait(d,t,fast):
 rig=RIGS[d];ri=RIGHT[d]
 original=rig.arms
 axes=[None,None];arms=[None,None];hilt=[None]
 neck=[None,None];old_torso=rig.torso
 def torso(loc,lean,phase):
  neck[:]=[loc,loc+rotate(rig.neck-rig.pelvis,lean)]
  return old_torso(loc,lean,phase)
 def draw(i,seg,j):
  if i==ri:
   j,U,L,C=rigid_shoulder(d,*seg.j,v(j[0]),t,fast)
   hilt[0]=[U,L,C]
   paint=segment_arm(seg,j)
  else:paint=seg.draw(j)
  axes[i]=[v(p) for p in j];arms[i]=dim(paint,.84) if rig.profile and i else paint
  return paint
 try:
  rig.torso=torso
  rig.arms=[_LimbProxy(seg,lambda j,i=i,seg=seg:draw(i,seg,j)) for i,seg in enumerate(original)]
  body,m=rig.frame(t,fast,True)
 finally:
  rig.arms=original
  rig.torso=old_torso
 legs=[[v(a[key]) for key in ('hip','knee','ankle','toe')] for a in m['legs']]
 return body,axes,arms,*neck,legs,*hilt[0]

def art_pose(d,phase=None,fast=False):
 body,axes,arms,hip,neck,legs,U,L,C=standing(d) if phase is None else gait(d,phase,fast)
 ri=RIGHT[d];li=1-ri
 data=[neck+v((0,-28)),neck,hip]+[axes[i][j] for j in range(3) for i in (ri,li)]+[legs[i][j] for j in (0,1,3,2) for i in (ri,li)]
 out=dict(zip(FIELDS,data))
 assert norm(out['rightHand']+U*(9+123*L/2)-C)<2.0
 # Sword is painted behind the character, so the existing arm/torso layers
 # supply anatomical occlusion. Separate overlays only repaint above elbows.
 return body, [forearm_only(arms[i],axes[i]) for i in (ri,li)], out, math.atan2(U[1],U[0]),float(L),C

def forearm_only(im,js):
 S,E,F=js
 # Actual color pixels come from the posed arm, not a crop of the underlying torso.
 a=Image.new('L',im.size);draw=ImageDraw.Draw(a);P=S*.4+E*.6
 draw.line([tuple(P),tuple(E),tuple(F)],fill=255,width=19,joint='curve')
 for x,y in (P,E,F):draw.ellipse((x-8,y-8,x+8,y+8),fill=255)
 r=im.copy();r.putalpha(ImageChops.multiply(r.getchannel('A'),a.filter(ImageFilter.GaussianBlur(.6))))
 return r
