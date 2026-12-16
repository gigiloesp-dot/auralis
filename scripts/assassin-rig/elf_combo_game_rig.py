from elf_side_rig import (W,H,FLOOR,UP,LOW,UA,LA,SH,EL,HAND,TOE,ANKLE,PIVOT,arms,legs,core,rigid,knee,rotate,v,np,ease,Image,ImageDraw)
from elf_diag_rig import rigs as diag,CFG as dc,island
from elf_axial_rig import rigs as axial,CFG as ac
from elf_side_rig import Limb,cut
import json
from pathlib import Path
LAND=json.load(Path(__file__).with_name("Auralis-elf-assassin-anchors.json").open())["directions"]
AXARMS={}
for d,r in axial.items():
 AXARMS[d]=[]
 for a,b,c,e,m in ac[d]["arms"]:
  art=island(cut(r.src,m,.68));x0,y0,x1,y1=art.getbbox()
  AXARMS[d].append(Limb(art,[a,b,e],(x0-4,y0-4,x1+4,y1+4),[b[1]],[9],1))
from math import *
from scipy.interpolate import PchipInterpolator
# Auralis presentation only. Original 1.025 seconds between attacks at
# unmodified level 1; impacts sample .63/.65/.70 within each visual.
CANVAS_W=268
IMPACTS=(.63,.65,.70)
PULSE=(.12,.34,.12)
def angle_keys(rows):
 return PchipInterpolator(np.array([r[0] for r in rows]),np.array([r[1:] for r in rows]),axis=0)
# [phase, upper and lower angles measured from down; dagger direction]
# Reach settings are sprite-space angles, not weapon/gameplay mechanics.
neutralR=(.00,.47,-.11);neutralL=(.16,.60,-.18)
R=neutralR;L=neutralL
P1=(angle_keys([(0,*R),(.31,-.68,-.08,-1.58),(.46,-.50,.25,-1.2),(.63,1.38,1.90,.32),(.77,1.10,1.48,.65),(1,*R)]),
    angle_keys([(0,*L),(.37,.08,.54,-.27),(.63,.14,.71,-.25),(1,*L)]))
P2=(angle_keys([(0,*R),(.35,.03,.68,-.30),(.65,-.08,.46,-.42),(1,*R)]),
    angle_keys([(0,*L),(.33,-.55,-.01,1.1),(.48,-.22,.21,.6),(.65,1.32,2.03,-.57),(.78,1.17,1.68,-.90),(1,*L)]))
P3=(angle_keys([(0,*R),(.35,-.48,.24,-1.05),(.48,-.24,.44,-.92),(.70,1.42,2.05,.38),(.85,1.07,1.67,.67),(1,*R)]),
    angle_keys([(0,*L),(.35,-.49,.18,.51),(.49,-.25,.25,.62),(.70,1.18,1.64,-.52),(.85,.89,1.52,-.80),(1,*L)]))
TRACKS=(P1,P2,P3)
weight=[angle_keys([(0,0,0),(.35,-3,1),(.63,8,2),(.76,7,2),(1,0,0)]),
        angle_keys([(0,0,0),(.35,-2,2),(.65,7,1),(.80,4,0),(1,0,0)]),
        angle_keys([(0,0,0),(.38,-4,4),(.70,9,3),(.83,5,2),(1,0,0)])]
def relB(a,l):return v((l*sin(a),l*cos(a)))
def dagger(layer,hand,ang,dim=False):
 D=ImageDraw.Draw(layer)
 def transform(x,y):return tuple(hand+rotate(v((x,y)),ang))
 def poly(pts,c):D.polygon([transform(x,y) for x,y in pts],fill=c)
 poly([(-7,-2),(7,-2),(8,2),(-7,2)],'#4c3128' if dim else '#705041')
 poly([(6,-4),(9,-4),(10,4),(7,4)],'#a1865f' if dim else '#c6a16c')
 poly([(9,-3.6),(24,-2.5),(32,-.4),(27,1.6),(11,3.8)],'#a7afad' if dim else '#d5dfe0')
 poly([(10,.6),(25,-.2),(32,-.4),(27,1.6),(11,3.8)],'#647580' if dim else '#899fa8')
 D.line([transform(11,-1.8),transform(24,-1.4),transform(31,-.5)],fill='#eeefe1',width=1)
 return list(transform(32,0))
LEAN_AT_IMPACT=(.1745,.166,.192)
def forward_lean(index,t):
 peak=IMPACTS[index]
 start=peak-.24
 end=peak+.27
 if not start < t < end: return 0.
 q=(t-start)/(peak-start) if t<=peak else (end-t)/(end-peak)
 return LEAN_AT_IMPACT[index]*float(ease(q))

def layers_for(direction,index,t,show_daggers=True):
 if direction=='w':
  mapped=1-index if index<2 else index
  impact,other=IMPACTS[index],IMPACTS[mapped]
  time=t*other/impact if t<impact else other+(t-impact)*(1-other)/(1-impact)
  a,meta,points=layers_for('e',mapped,time,show_daggers)
  def mirror(p):return [223-p[0],p[1]]
  out=Image.new('RGBA',(CANVAS_W,H))
  out.paste(a.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(224-CANVAS_W,0))
  return out,[{**{k:mirror(m[k]) for k in ('shoulder','elbow','hand','tip')},'daggerAngle':pi-m['daggerAngle']} for m in meta[::-1]],{**{k:mirror(points[k]) for k in ('head','neck','chest','hips')},'rightFoot':mirror(points['leftFoot']),'leftFoot':mirror(points['rightFoot'])}
 if t==1: t=0.  # Exact endpoint at every cycle seam, including rasterization.
 near=0
 hand_order=[0,1]
 px,py=weight[index](t)
 turn=forward_lean(index,t)
 angleA=[TRACKS[index][i](t) for i in range(2)]
 g=Image.new('RGBA',(CANVAS_W,H))
 if direction=='e':
  # Both feet remain in the ready stance; the lean is purely visual.
  targetA=[v((123.,221.)),v((96.,219.))]
  available=UP+LOW-1.6
  hx=109+px;hy=168+py
  for j,A in enumerate(targetA):hy=max(hy,A[1]+j*1.5-sqrt(max(1,available**2-(A[0]-(hx+j*1.6))**2)))
  pelvis=v((hx+4.4,hy))
  def anchor(p):return pelvis+rotate(v(p)-PIVOT,turn)
  B=rigid(core,PIVOT,pelvis,turn)
  body_legs=[]
  for i,A in enumerate(targetA):
   H0=v((hx+i*1.6,hy-i*1.5));K=knee(H0,A)
   assert abs(np.linalg.norm(K-H0)-UP)<.00001
   assert abs(np.linalg.norm(A-K)-LOW)<.00001
   footTilt=.0
   body_legs.append(legs[i].paint([H0,K,A,A+rotate(TOE-ANKLE,footTilt)],footTilt))
  assets=arms
  landmarks={k:anchor(LAND['e'][src]) for k,src in (('head','head'),('neck','neck'),('chest','chest'),('hips','pelvis'))}
  soles=[(A+v((6,16))).tolist() for A in targetA]
  armStart=[anchor(SH),anchor(SH)+v((6.4,-3.8))]
 elif direction in diag:
  rig=diag[direction];_,sign,vsign,center,floor,near,*_=dc[direction]
  right=near if sign==1 else 1-near
  hand_order=[right,1-right]
  offset=FLOOR-floor
  origin=v((111.5+px*.83*sign,162+offset+py+(0 if vsign==1 else -11*turn)))
  deg=turn*.82*sign
  B=rigid(rig.body,(center,162),origin,deg)
  landmarks={k:origin+rotate(v(LAND[direction][src])-v((center,162)),deg) for k,src in (('head','head'),('neck','neck'),('chest','chest'),('hips','pelvis'))}
  body_legs=[];soles=[]
  for i,leg in enumerate(rig.legs):
   h,k,c,toe=leg.joints
   rootX=111.5-center
   footdx=(7 if i==0 else -5)*sign
   ankle=(c[0]+rootX+footdx,c[1]+offset+(-3 if i else 0))
   kx=k[0]+rootX+footdx*.55+px*.2*sign
   pts=[(h[0]+rootX+px*.84*sign,h[1]+offset+py),(kx,k[1]+offset+.38*py),ankle,(ankle[0]+5.1*sign,ankle[1]+toe[1]-c[1])]
   soles.append([pts[-1][0],pts[-1][1]+3])
   body_legs.append(leg.paint(pts,1,1 if i==near else .87))
  assets=rig.arms
  armStart=[origin+rotate(obj.joints[0]-v((center,162)),deg) for obj in assets]
 elif direction in axial:
  rig=axial[direction];D=ac[direction];sign=D['sign'];center=D['center'];off=FLOOR-D['floor'];hand_order=[0,1] if sign==1 else [1,0];near=hand_order[0]
  origin=v((111.5,162+off+py*.45+sign*max(0,px)*.40));body_shift=-turn*48*sign
  # The sagittal lean projects into screen depth in axial views, rather
  # than incorrectly rolling sideways when looking at the front/back.
  def projected(q):
   q=v(q)-v((center,162));return origin+v((q[0],q[1]*(1+body_shift/110)))
  f=1+body_shift/110
  B=rig.body.transform((W,H),Image.Transform.AFFINE,(1,0,center-origin[0],0,1/f,162-origin[1]/f),Image.Resampling.BICUBIC)
  landmarks={k:projected(LAND[direction][src]) for k,src in (('head','head'),('neck','neck'),('chest','chest'),('hips','pelvis'))}
  body_legs=[];soles=[]
  for i,leg in enumerate(rig.legs):
   h,k,c=leg.joints;rootX=111.5-center;footdx=(-3,3)[i]
   ankle=(c[0]+rootX+footdx,c[1]+off)
   pts=[projected(h),(k[0]+rootX+footdx*.4,k[1]+off+py*.3),ankle]
   body_legs.append(leg.paint(pts));soles.append([ankle[0],ankle[1]+leg.base-c[1]-2])
  assets=AXARMS[direction];armStart=[projected(obj.joints[0]) for obj in assets]
 else:raise ValueError(direction)
 arm_pictures=[];blade_pictures=[];info=[]
 for i,(base,mesh) in enumerate(zip(armStart,assets)):
  j=hand_order.index(i)
  u,l,tip=angleA[j]
  sa,el,fi=mesh.joints;aa=float(np.linalg.norm(el-sa));bb=float(np.linalg.norm(fi-el))
  if direction in diag:
   u=u*.89+(.12 if j==1 else -.05)
   l=l*.91+(.15 if j==1 else -.06)
   sign=dc[direction][1];vsign=dc[direction][2]
   if vsign==-1:
    # Preserve arm placement in attack direction while lifting the arc
    # only in proportion to the extension away from the screen.
    u+=max(0,sin(u))*.40;l+=max(0,sin(l))*.42;tip-=.40
   u*=sign;l*=sign
   if sign<0:tip=pi-tip
  if direction in axial:
   sign=ac[direction]['sign'];lat=-1 if i==0 else 1
   # Directly viewed cuts arc toward the centre and into screen depth.
   ru,rl,_=TRACKS[index][j](0.)
   action=np.clip(((sin(u)+sin(l))-(sin(ru)+sin(rl)))/(1.73-(sin(ru)+sin(rl))),0.,1.) if index==2 or j==index else 0.
   wind=max(0,-sin(u))
   aim=sign*pi/2
   tip=aim+(-lat*.60+lat*.23*sign)*(1-action*.6)+tip*.23
   if sign==1:
    upper=(lat*(.32+wind*.46-action*.42),.87-action*.51)
    lower=(lat*(.19+wind*.44-action*.75),.78-action*1.56)
   else:
    upper=(lat*(.33+wind*.7+action*.47),.82-action*1.17)
    lower=(lat*(.22+wind*.45+action*.14),.80-action*1.65)
   # Separate axially projected weapon silhouettes, without rescaling art
   # between frames; arm reach is reduced by the perspective, not gameplay.
   E=base+v(upper)*aa;H0=E+v(lower)*bb
  else:
   E=base+relB(u,aa);H0=E+relB(l,bb)
   assert abs(np.linalg.norm(E-base)-aa)<1e-8 and abs(np.linalg.norm(H0-E)-bb)<1e-8
  arm_pictures.append(mesh.paint([base,E,H0],elbow_volume=True))
  img=Image.new('RGBA',(CANVAS_W,H))
  tipxy=dagger(img,H0,tip,dim=i!=near) if show_daggers else list(H0+rotate(v((32,0)),tip))
  blade_pictures.append(img)
  info.append({'shoulder':base.tolist(),'elbow':E.tolist(),'hand':H0.tolist(),'tip':tipxy,'daggerAngle':float(tip)})
 behind=1-near
 for z in [body_legs[1],blade_pictures[behind],arm_pictures[behind],body_legs[0],B,blade_pictures[near],arm_pictures[near]]:g.alpha_composite(z)
 return g,[info[i] for i in hand_order],{**{k:q.tolist() for k,q in landmarks.items()},'rightFoot':soles[hand_order[0]],'leftFoot':soles[hand_order[1]]}
