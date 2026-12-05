"""Approval demo: shoulder carry and three swings, in eight game facings."""
from greatsword_preview import *
from dataclasses import dataclass
from carry_pose_user import art_pose,rigid_shoulder
ANGLE_N=32
BOARD_SIZE=(1440,810)
CW,CH=437,311
C_OFF=v((106,33))
DIRECTION_PAGES=(('e','w','s','n'),('se','sw','ne','nw'))
DIRECTION_NAMES={'e':'Вправо','w':'Влево','s':'Вниз','n':'Вверх','se':'Вниз-вправо','sw':'Вниз-влево','ne':'Вверх-вправо','nw':'Вверх-влево'}
SIDE={
 # camera X of anatomical lateral + forward depth of the painted stance.
 's':(1.,.0),'se':(.75,.24),'sw':(.75,-.24),
 'n':(-1.,.0),'ne':(-.75,.24),'nw':(-.75,-.24),
 'e':(.50,.37),'w':(-.50,-.37),
}
RIGHT={'e':0,'se':0,'s':0,'sw':0,'w':1,'nw':1,'n':1,'ne':1}
NEAR={'e':0,'w':0,'s':-1,'n':-1,'se':0,'sw':1,'ne':1,'nw':0}
BLADE_UNIT=123
def limits(S,E,F):
 U,V=norm(E-S),norm(F-E)
 return abs(U-V)+.2,U+V-.25
def elbow_for(S,E,F,target,return_side):
 # Account for the previous painted joint as a reference but always keep the
 # two measured segment lengths: no elbow or wrist stretches between keys.
 U,V=norm(E-S),norm(F-E)
 q=target-S;n=max(.001,norm(q));unit=q/n
 lo,hi=limits(S,E,F);n=max(lo,min(hi,n))
 R=S+unit*n;z=(U*U-V*V+n*n)/(2*n);span=sqrt(max(0,U*U-z*z))
 K=S+unit*z+v((-unit[1],unit[0]))*return_side*span
 assert abs(norm(K-S)-U)<1e-5 and abs(norm(R-K)-V)<1e-5
 return K,R
def carry_rest(d):
 rig=RIGS[d];ri=RIGHT[d]
 seg=rig.arms[ri];S=seg.j[0]+rig.armOffsets[ri]
 axes,U,L,contact=rigid_shoulder(d,*seg.j,S)
 return axes[-1],U,L,S,axes
def render_display_sword(im,H,U,length,d,carry_amount=0):
 # In camera-facing stances the handle-to-shoulder distance is constrained
 # by the closed hand. The far half of the same sprite shows past the
 # opposite shoulder instead of being clipped into the neck silhouette.
 if d not in ('s','se','sw') or carry_amount<=0:
  render_sword(im,H,U,length);return
 far=length+(1.19-length)*carry_amount
 down=v((-U[1],U[0]))
 def mapped(k):
  if k<9:return k
  if k<=70.5:return 9+(k-9)*length
  return 9+61.5*length+(k-70.5)*far
 x=lambda k,half=0:tuple(H+U*mapped(k)+down*half)
 q=ImageDraw.Draw(im)
 q.polygon([x(-20,-3),x(-20,3),x(6,3),x(6,-3)],fill=(64,42,30,255),outline=(19,20,19,255),width=1)
 for z in range(-19,4,3):q.line((x(z,-2),x(z+1,2)),fill=(139,99,67,255),width=1)
 q.polygon([x(-25,0),x(-23,-4),x(-20,-4),x(-17,0),x(-20,4),x(-23,4)],fill=(146,125,83,255),outline=(35,32,26,255),width=1)
 q.polygon([x(9,-7.2),x(95,-8.5),x(117,-5.7),x(132,0),x(117,5.7),x(95,8.5),x(9,7.2)],fill=(139,162,165,255),outline=(25,37,40,255),width=1)
 q.polygon([x(9,-6),x(95,-7.1),x(117,-4.5),x(129,0),x(10,0)],fill=(203,218,206,255))
 q.polygon([x(12,.6),x(117,1),x(125,0),x(117,4),x(96,6.6),x(12,5.8)],fill=(101,133,141,255))
 q.line((x(12,-5.5),x(94,-7),x(117,-4),x(129,0)),fill=(239,238,215,255),width=1)
 q.line((x(16,0),x(114,0)),fill=(168,185,173,255),width=1)
 q.polygon([x(7,-14),x(11,-12),x(10,-5),x(9,5),x(12,12),x(7,14),x(4,11),x(5,-11)],fill=(164,143,96,255),outline=(41,38,28,255),width=1)
 q.line((x(8,-11),x(8,11)),fill=(210,186,128,255),width=1)
def clean_waist(im,d):
 if d not in ('e','w'):return im
 from scipy.ndimage import binary_closing,distance_transform_edt
 pix=np.asarray(im).copy();alpha=pix[:,:,3]>=120
 occluded=RIGS[d].pelvis
 y,x=np.mgrid[:im.height,:im.width]
 fill=binary_closing(alpha,structure=np.ones((5,3),bool))&~alpha&(abs(x-occluded[0])<27)&(abs(y-occluded[1])<12)
 if not np.any(fill):return im
 near=distance_transform_edt(~alpha,return_distances=False,return_indices=True)
 pix[fill]=pix[near[0][fill],near[1][fill]]
 return Image.fromarray(pix)
def draw_carry(d,phase=None,fast=False,ground=True):
 im,masks,a,angle,L,C=art_pose(d,phase,fast)
 im=clean_waist(im,d)
 out=Image.new('RGBA',(CW,CH));q=ImageDraw.Draw(out)
 if ground:q.ellipse((C_OFF[0]+48,C_OFF[1]+241,C_OFF[0]+145,C_OFF[1]+253),fill=(22,28,24,128))
 u=v((cos(angle),sin(angle)))
 if d in ('n','nw','ne'):
  out.alpha_composite(im,tuple(map(int,C_OFF)))
  render_display_sword(out,a['rightHand']+C_OFF,u,L,d,1)
  out.alpha_composite(masks[0],tuple(map(int,C_OFF)))
 else:
  render_display_sword(out,a['rightHand']+C_OFF,u,L,d,1)
  out.alpha_composite(im,tuple(map(int,C_OFF)))
 return out
def transition(t,a,b):return float(ease((t-a)/(b-a)))
def geometry(d,move,t):
 rig=RIGS[d];rx=RIGHT[d];restH,restU,restL,refS,restArm=carry_rest(d)
 x,y,a,lean,drop,grip=curves[move](t)
 fade=transition(t,.08,.28)*(1-transition(t,.78,.96))
 lat,dep=SIDE[d]
 if fade<.001:
  arms=[tuple(z+rig.armOffsets[i] for z in seg.j) for i,seg in enumerate(rig.arms)]
  arms[rx]=restArm
  return restH,restU,restL,rig.pelvis.copy(),0.,0.,arms,0.
 sway=lean*lat
 loc=rig.pelvis+v((-sway*50,fade*drop))
 h=(restH*(1-fade)+v((rig.pelvis[0]+lat*x+dep*7,y+dep*.13*x))*fade)
 ang0=atan2(restU[1],restU[0])
 # A near-horizontal third swing turns in depth without dipping toward the floor.
 z=radians(a);u=v((lat*cos(z),sin(z)+dep*.22*cos(z)))
 L=max(.34,min(1,norm(u)))
 if move==2 and .38<=t<=.73:
  k=transition(t,.41,.69);yaw=k*pi
  plane=v((lat*cos(yaw),(.12+abs(dep)*.18)*sin(yaw)+dep*.12*cos(yaw)))
  m=transition(t,.38,.43)*(1-transition(t,.687,.73))
  u=u*(1-m)+plane*m;L=max(.25,min(1,norm(u)))
 u=u/max(.001,norm(u))
 z0=atan2(u[1],u[0]);ang=(z0-ang0+pi)%(2*pi)-pi
 if t<.24 or t>.82:
  start=fade
  u=rotate(restU,ang*start);L=restL+(L-restL)*start
 curl=min(1.,grip);grip_distance=8.5*curl
 hands=[]
 for i,seg in enumerate(rig.arms):
  s,e,f=seg.j;off=rig.armOffsets[i]
  S=loc+rotate(s-rig.pelvis,sway)+off
  hands.append((S,e+off,f+off))
 for _ in range(25):
  for i,sig in ((rx,1),(1-rx,-1)):
   if i!=rx and curl<.97:continue
   S,E,F=hands[i];target=h+sig*u*grip_distance
   delta=target-S;dist=norm(delta);lo,hi=limits(S,E,F)
   if dist>hi or (dist<lo and dist>.0001):
    h+=S+delta*np.clip(dist,lo,hi)/dist-target
 out=[]
 for i,(S,E,F) in enumerate(hands):
  target=h+u*grip_distance if i==rx else F*(1-curl)+(h-u*grip_distance)*curl
  sign=(1 if i==0 else -1)
  if i==rx:sign=-1 if (restH-refS)[0]<0 else 1
  K,R=elbow_for(S,E,F,target,sign)
  out.append((S,K,R))
 h=out[rx][-1]-u*grip_distance
 if u[1]>.005:
  L=max(.22,min(L,((244-h[1])/u[1]-9)/123))
 err=norm(out[1-rx][-1]-(h-u*grip_distance)) if curl>=.999 else 0
 return h,u,L,loc,sway,curl,out,err

def draw_scene(d,move,t):
 rig=RIGS[d];rx=RIGHT[d];near=NEAR[d]
 if t<=.08 or t>=.96:return draw_carry(d),0.
 h,u,L,loc,lean,grip,arms,err=geometry(d,move,t)
 shadow=Image.new('RGBA',(CW,CH));own=ImageDraw.Draw(shadow)
 own.ellipse((C_OFF[0]+49,C_OFF[1]+241,C_OFF[0]+142,C_OFF[1]+252),fill=(22,28,24,128))
 torso=rig.torso(loc,lean,0)
 def paste(img):shadow.alpha_composite(img,tuple(map(int,C_OFF)))
 masks=[]
 for i,seg in enumerate(rig.legs):
  a,b,c,z=seg.j;off=rig.legOffsets[i]
  layer=seg.draw([a+off+loc-rig.pelvis,b+off+(loc-rig.pelvis)*.55,c+off,z+off])
  masks.append(dim(layer,.89) if rig.profile and i else layer)
 armArt=[segment_arm(seg,j) for seg,j in zip(rig.arms,arms)]
 if .40<t<.76:
  trail=Image.new('RGBA',shadow.size);q=ImageDraw.Draw(trail)
  finals=[]
  for pt in np.linspace(max(.40,t-.11),t,11):
   x0,v0,l0,*_=geometry(d,move,float(pt));finals.append((x0+C_OFF,v0*l0))
  for j,((a,b),(c,e)) in enumerate(zip(finals,finals[1:])):
   a0=min(75,round((j+1)*6.5));q.polygon([tuple(a+b*73),tuple(a+b*132),tuple(c+e*132),tuple(c+e*73)],fill=(226,221,179,a0))
  shadow.alpha_composite(trail.filter(ImageFilter.GaussianBlur(1.2)))
 rest=(t<=.12 or t>=.91) and grip<.25
 back=d in ('n','nw','ne')
 carry_amount=max(1-transition(t,.15,.28),transition(t,.80,.95))
 if rest and not back or (back and not rest):render_display_sword(shadow,h+C_OFF,u,L,d,carry_amount)
 for im in masks[::-1]:paste(im)
 if back and not rest:
  for im in armArt:paste(im)
  paste(torso)
 elif back and rest:
  paste(armArt[1-rx]);paste(torso)
  render_display_sword(shadow,h+C_OFF,u,L,d,carry_amount)
  paste(armArt[rx])
 elif rest:
  if near!=-1:paste(armArt[1-near])
  paste(torso)
  for i,im in enumerate(armArt):
   if near<0 or i==near:paste(im)
 else:
  if near!=-1:paste(armArt[1-near])
  paste(torso)
  render_display_sword(shadow,h+C_OFF,u,L,d,carry_amount)
  for (i,im) in enumerate(armArt):
   if near<0 or i==near:paste(im)
 return shadow,err

def attack_job(t):
 d,m,k=t;im,err=draw_scene(d,m,k/(ANGLE_N-1))
 return im.tobytes(),err
def make_attack_frames():
 jobs=[(d,m,k) for d in D for m in range(3) for k in range(ANGLE_N)]
 with ProcessPoolExecutor(max_workers=8) as pool:
  arr=list(pool.map(attack_job,jobs,chunksize=4))
 errors=[err for _,err in arr];print('calibrated fist contact, max error:',max(errors),flush=True)
 np.savez_compressed('greatsword-allangles-combo.npz',rgba=np.stack([np.frombuffer(b,dtype=np.uint8).reshape((CH,CW,4)) for b,_ in arr]))
 for pg in range(2):
  c=Image.new('RGB',(1408,675),'#242c28');pen=ImageDraw.Draw(c)
  for col,d in enumerate(DIRECTION_PAGES[pg]):
   for row,m in enumerate(range(3)):
    i=jobs.index((d,m,19));im=Image.frombytes('RGBA',(CW,CH),arr[i][0])
    im.thumbnail((352,221),Image.Resampling.LANCZOS)
    x=col*352;y=row*225;c.paste(im,(x,y),im);pen.text((x+15,y+10),DIRECTION_NAMES[d]+f' / {m+1}',font=BOLD(21),fill='#ecd29a')
  c.save('greatsword-combo-review-'+str(pg)+'.jpg',quality=92)
if __name__=='__main__':make_attack_frames()
