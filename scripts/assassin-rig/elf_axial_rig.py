from elf_side_rig import (W,H,FLOOR,cut,v,unit,rotate,ease,rigid,profile,Image,ImageDraw,ImageFilter,ImageChops,np)
from math import *
from pathlib import Path
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import map_coordinates,gaussian_filter1d
ATLAS=Image.open(Path(__file__).with_name('Auralis-elf-assassin-sprite-8x.png')).convert('RGBA')
SIN,COS=.47,sqrt(1-.47**2)
FEMUR,TIBIA=28.8,32.8
SOLE=12.8
ORIGIN=111.5
CFG={
 's':{
 'index':2,'sign':1,'center':98,'floor':232,
 'core':[(65,49),(137,49),(134,103),(134,113),(128,120),(123,129),(120,142),(114,150),(119,162),(120,173),(110,177),(99,171),(88,177),(74,174),(73,168),(79,151),(76,135),(74,128),(65,119),(63,112),(66,105)],
 'legs':[((85,166),(80,190),(75,219),[(77,159),(94,158),(99,171),(94,185),(92,198),(86,215),(87,231),(84,238),(56,238),(56,226),(62,215),(65,201),(66,189),(73,177)]),
         ((110,166),(115,190),(119,219),[(102,159),(119,159),(121,175),(126,185),(133,201),(129,217),(142,223),(144,235),(114,238),(105,230),(108,217),(104,203),(103,191),(98,177)])],
 'arms':[((72,120),(62,138),(59,163),(58,171),[(68,111),(79,111),(81,121),(77,130),(73,139),(68,149),(66,162),(68,172),(59,177),(50,173),(45,164),(48,155),(50,146),(55,136),(59,125)]),
         ((123,119),(133,139),(138,162),(138,172),[(116,110),(128,111),(134,117),(137,130),(141,140),(146,151),(144,159),(148,171),(142,177),(131,176),(127,168),(128,160),(124,148),(122,139),(118,130)])]},
 'n':{
 'index':6,'sign':-1,'center':91,'floor':235,
 'core':[(60,48),(124,49),(123,104),(130,112),(124,124),(117,134),(113,147),(116,159),(119,175),(104,179),(92,171),(80,179),(66,175),(67,162),(73,150),(69,136),(67,126),(59,122),(54,113),(58,107)],
 'legs':[((77,168),(72,195),(68,222),[(65,160),(89,160),(92,170),(85,181),(85,194),(82,204),(77,218),(79,233),(72,239),(45,239),(43,231),(48,222),(54,215),(54,200),(57,188),(64,177)]),
         ((104,168),(108,194),(114,222),[(97,160),(115,160),(118,174),(120,185),(128,201),(124,218),(132,224),(141,233),(133,238),(106,240),(101,233),(101,218),(98,204),(97,193),(92,178)])],
 'arms':[((65,119),(54,140),(50,163),(50,172),[(59,107),(74,109),(76,117),(72,129),(65,142),(59,154),(58,164),(61,173),(52,179),(42,175),(39,168),(43,155),(45,142),(51,130),(54,117)]),
         ((115,118),(125,140),(130,163),(130,174),[(108,109),(122,110),(128,117),(133,130),(137,141),(141,155),(139,164),(143,175),(135,181),(123,179),(120,169),(121,158),(116,148),(113,137),(108,128)])]},
}
class SoftAxis:
 def __init__(self,img,x,joints,foot=False):
  self.joints=np.asarray(joints,float);self.x=x;self.foot=foot
  tex=np.asarray(img,dtype=np.float32)/255
  yy=np.arange(256);ww=tex[:,:,3].sum(axis=1);alphaCenter=(tex[:,:,3]*np.arange(192)).sum(axis=1)/np.maximum(.001,ww)
  I=(ww>2)
  center=gaussian_filter1d(np.interp(yy,yy[I],alphaCenter[I]),1.25)
  baseline=np.interp(yy,self.joints[:,1],self.joints[:,0])
  if foot:
   w=ease((yy-self.joints[2,1]+3)/12)
   self.sc=baseline*(1-w)+center*w
  else:self.sc=baseline
  self.box=img.getbbox()
  self.base=int(self.box[3]-1)
  tex[:,:,:3]*=tex[:,:,3:]
  self.tex=tex
 def paint(self,coords,stretch=1.,light=1.,preserve_girth=False):
  J=np.asarray(coords,float)
  sy=np.r_[self.box[1]-2,self.joints[:,1],self.box[3]+2]
  top0=J[0,1]-(self.joints[0,1]-sy[0])
  end0=J[-1,1]+(sy[-1]-self.joints[-1,1])
  ty=np.r_[top0,J[:,1],end0]
  cx=np.r_[J[0,0],J[:,0],J[-1,0]]
  assert np.all(np.diff(ty)>0),(ty,sy)
  y=max(0,int(ty[0]-2));b=min(H,int(ty[-1]+4))
  x=max(0,int(np.min(cx)-27));e=min(W,int(np.max(cx)+28))
  dy,dx=np.mgrid[y:b,x:e].astype(float)
  curve=PchipInterpolator(ty,cx)
  row=np.clip(dy,ty[0],ty[-1])
  xx=curve(row)
  syy=np.interp(dy,ty,sy,left=-50,right=306)
  if preserve_girth:
   # Rows are horizontal, but biceps/forearms are transverse to their
   # slanted joint chain. Compensate for that angle, not their length.
   slope0=np.interp(syy,np.arange(256),np.gradient(self.sc))
   slope1=curve.derivative()(row)
   thick=np.sqrt((1+slope1*slope1)/(1+slope0*slope0))
   inside=ease((syy-self.joints[0,1]+3)/8)*ease((self.joints[-1,1]+2-syy)/11)
   stretch=stretch*(1+inside*np.clip(thick-1+.11,.075,.68))
  sx=(dx-xx)/stretch+np.interp(syy,np.arange(256),self.sc)
  rgb=np.stack([map_coordinates(self.tex[:,:,i],(syy,sx),order=1,mode='constant',cval=0,prefilter=False) for i in range(4)],axis=2)
  rgb[:,:,:3]*=light/np.maximum(.001,rgb[:,:,3:])
  out=Image.new('RGBA',(W,H));out.paste(Image.fromarray(np.uint8(np.clip(rgb*255,0,255))),(x,y));return out
class Rig:
 def __init__(self,d):
  self.d=d;D=CFG[d];self.D=D
  i=D['index'];self.src=ATLAS.crop((i*192,0,(i+1)*192,256))
  self.body=cut(self.src,D['core'],.66)
  self.legs=[]
  for a,b,c,m in D['legs']:
   im=cut(self.src,m,.6);self.legs.append(SoftAxis(im,a[0],[a,b,c],True))
  self.arms=[]
  for a,b,c,hand,m in D['arms']:
   im=cut(self.src,m,.6);self.arms.append(SoftAxis(im,a[0],[a,b,c,hand]))
rigs={d:Rig(d) for d in ('n','s')}
def phase_foot(p,fast):
 T,st,travel,lift,roll=profile(fast);R=travel*st/2
 if p<st:
  u=p/st
  return R*(1-2*u),0.,True
 t=(p-st)/(1-st)
 m=-travel*(1-st)
 return R*(-1+2*ease(t))+m*t*(1-t)*(1-2*t),lift*sin(pi*t)**1.5,False
def skeleton(phase,fast):
 tracks=[phase_foot((phase+i*.5)%1,fast) for i in range(2)]
 height=SOLE+(FEMUR+TIBIA-(4.8 if fast else 2.8))+(1.35 if fast else .65)*cos(4*pi*phase+.54)
 for x,lift,_ in tracks:
  h=SOLE+lift
  height=min(height,h+sqrt(max(1.,(FEMUR+TIBIA-.6)**2-x*x)))
 joints=[]
 for z,lift,plant in tracks:
  A=v((0,height));C=v((z,SOLE+lift));V0=C-A;d=np.linalg.norm(V0)
  alpha=(FEMUR*FEMUR-TIBIA*TIBIA+d*d)/(2*d);j=sqrt(max(0,FEMUR*FEMUR-alpha*alpha))
  B=A+V0*alpha/d+j*v((-V0[1],V0[0]))/d
  joints.append((A,B,C,plant))
 return joints,height
def frame(direction,phase,fast,measure=False):
 R=rigs[direction];D=R.D;sign=D['sign']
 sk,hipheight=skeleton(phase,fast)
 grounddelta=FLOOR-D['floor'];sway=(1.15 if fast else .88)*sin(2*pi*phase)
 xtranslate=ORIGIN-D['center']
 hip_base=SOLE+FEMUR+TIBIA-3.1
 hipdy=(hip_base-hipheight)*COS
 leanY=sign*(3.25 if fast else .55)
 bdy=rigid(R.body,(D['center'],162),v((ORIGIN+sway,162+hipdy+grounddelta+leanY)),.008*sin(2*pi*phase))
 leg_layers=[];telemetry=[]
 for i,((A,B,C,plant),seg) in enumerate(zip(sk,R.legs)):
  h,k,a=seg.joints
  ankle_x=h[0]+xtranslate+(-1.25 if i==0 else 1.25) # parallel narrow track, never swings outward
  floor_y=FLOOR+sign*SIN*C[0]-(C[1]-SOLE)*COS
  yA=h[1]+grounddelta+hipdy
  yB=k[1]+grounddelta+sign*SIN*B[0]-(B[1]-(hip_base-FEMUR))*COS
  yC=floor_y-(seg.base-a[1])
  yB=max(yA+13,min(yC-12,yB))
  new=[(h[0]+xtranslate+sway,yA),((h[0]+xtranslate+sway+ankle_x)/2,yB),(ankle_x,yC)]
  tint=np.clip(.96+C[0]*sign*.002,.87,1)
  leg_layers.append((floor_y,seg.paint(new,1+C[0]*sign*.0018,tint)))
  telemetry.append({'hip':A.tolist(),'knee':B.tolist(),'ankle':C.tolist(),'planted':plant,'sole':(float(ankle_x),float(floor_y))})
 arma=[]
 for i,seg in enumerate(R.arms):
  sh,el,wrist,hand=seg.joints
  wave=-cos(2*pi*(phase+i*.5-.07))
  lift=(11.3 if fast else 5.4)
  anim=sign*wave*(8 if fast else 4)
  up=(3 if fast else 1)
  liftY=lift*max(0,wave+.36)
  # Counter-swing is mostly in depth in these two views; do not throw the
  # elbows outward or make the hand drift sideways.
  X=xtranslate+sway
  Y=hipdy+grounddelta+leanY
  ya=sh[1]+Y
  yb=max(ya+15,el[1]+Y+anim*.58-up)
  yc=max(yb+12,wrist[1]+Y+anim-liftY)
  yd=max(yc+7,hand[1]+Y+anim-liftY)
  ps=[(sh[0]+X,ya),(el[0]+X+wave*(.85 if i else -.85),yb),(wrist[0]+X+wave*(1.15 if i else -1.15),yc),(hand[0]+X+wave*(1.15 if i else -1.15),yd)]
  arma.append(seg.paint(ps,1,np.clip(.965+sign*.035*wave,.9,1),preserve_girth=fast))
 out=Image.new('RGBA',(W,H))
 for _,l in sorted(leg_layers,key=lambda t:t[0]):out.alpha_composite(l)
 if direction=='n':
  for a in arma:out.alpha_composite(a)
  out.alpha_composite(bdy)
 else:
  out.alpha_composite(bdy)
  for a in arma:out.alpha_composite(a)
 return (out,telemetry) if measure else out
