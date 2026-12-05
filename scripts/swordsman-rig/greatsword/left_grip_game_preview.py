"""Reposed Auralis attacks: constrained 3D elbows, hands fixed to the hilt."""
import all_angles_preview as old
from all_angles_preview import *
from scipy.interpolate import CubicHermiteSpline
from scipy.ndimage import gaussian_filter
from PIL import ImageChops
# Power is read from body rotation and the blade; hands stay closer to the
# actor's front and the wrist does not need to bend through the old arc.
BODY_OPEN={
 's':1.34,'se':1.15,'sw':1.15,'n':1.23,'nw':1.1,'ne':1.1,'e':1.03,'w':1.03
}
def ellipsoid_arm(seg,S,P,F,pole,lead=0.):
 orig=seg.j; L1,L2=norm(orig[1]-orig[0]),norm(orig[2]-orig[1])
 delta=F-S;d=norm(delta)
 if d>L1+L2-.4:
  delta*=max(.05,(L1+L2-.4)/d);d=norm(delta)
  F=S+delta
 # The third coordinate is depth toward the target. Keeping it in the IK
 # prevents the fake 2D fold that put a wrist at its own shoulder.
 true=max(d,.75*(L1+L2))
 depth=sqrt(max(0,true*true-d*d))
 iso=np.array([delta[0],delta[1],depth]);u=iso/max(.001,true)
 bend=np.array([pole*(.55+.72*lead),.76-.25*lead,-.38])
 bend=bend-u*(bend@u);bend=bend/max(.001,np.linalg.norm(bend))
 a=(L1*L1-L2*L2+true*true)/(2*true)
 E3=u*a+bend*sqrt(max(0,L1*L1-a*a))
 assert abs(np.linalg.norm(E3)-L1)<.01 and abs(np.linalg.norm(iso-E3)-L2)<.01
 return S+E3[:2],F,float(E3[2]),depth
def reposed(d,m,t):
 rig=RIGS[d];ri=RIGHT[d]
 oldh,u,L,oldloc,lean,grip,ik,_=old.geometry(d,m,t)
 rh,ru,rl,rs,rarm=old.carry_rest(d)
 carry=1-old.transition(t,.09,.28)*(1-old.transition(t,.80,.96))
 # During contact move the whole shoulder line toward the weapon, rather
 # than letting two isolated arms twist across a stationary chest.
 dir0=SIDE[d][0]
 pos=(oldh-rig.pelvis)
 loc=oldloc+v((np.clip(pos[0]*.15,-7,7)*(1-carry),0))
 lean*=.71
 grip=min(1.,grip);grip_distance=9.0*grip
 # Let the free hand move first, then plant it as the shoulder starts to turn.
 entry=old.transition(t,.086,.265)*(1-old.transition(t,.808,.954))
 reach=max(grip,entry)
 arc=sin(pi*reach)
 H=oldh.copy()
 # Keep the pair of hands just ahead of the chest in side view. Otherwise
 # the near arm's silhouette completely covers the left fist at the join.
 if d in ('e','w'):
  H[0]+=SIDE[d][0]*10.0*entry
 # Keep the wrist center away from the torso line projected toward camera.
 if grip>.10:
  H[1]=max(H[1],rig.neck[1]+(2 if m!=2 else 23))
 hands=[]
 for i,seg in enumerate(rig.arms):
  s,e,f=seg.j;off=rig.armOffsets[i]
  S=loc+rotate(s-rig.pelvis,lean)+off
  ls=norm(e-s)+norm(f-e)-.35
  hands.append((S,e+off,f+off,ls))
 for _ in range(24):
  for i,sig in ((ri,1),(1-ri,-1)):
   if i!=ri and reach<.999:continue
   S,_,_,rad=hands[i];T=H+sig*u*grip_distance
   delta=T-S;n=norm(delta)
   if n>rad:H+=S+delta*rad/n-T
 arms=[];depths=[]
 for i,(S,E,F,_) in enumerate(hands):
  pole=(-1 if i==0 else 1)
  if i==ri:
   T=H+u*grip_distance
  else:
   if d in ('e','w'):
    pole=SIDE[d][0]
   T=F*(1-reach)+(H-u*grip_distance)*reach
   T+=v((pole*(29 if d in ('e','w') else 19),-10))*arc
  K,F,kz,wz=ellipsoid_arm(rig.arms[i],S,E,T,pole,arc if i!=ri else 0.)
  if i==ri and carry>.002:
   K=K*(1-carry)+(rarm[1]+(S-rarm[0]))*carry
   F=F*(1-carry)+(rarm[2]+(S-rarm[0]))*carry
  arms.append((S,K,F));depths.append((kz,wz))
 H=arms[ri][-1]-u*grip_distance
 err=norm(arms[1-ri][-1]-(H-u*grip_distance)) if reach>.999 and carry<.001 else 0
 if u[1]>.005:L=max(.20,min(L,((244-H[1])/u[1]-9)/123))
 return H,u,L,loc,lean,grip,arms,err,depths,carry

def paint_arm(seg,J,weapon,hold,dim_factor=1):
 S,E,F=[v(x) for x in J]; cross=np.array(weapon)
 U=(E-S)/max(.001,norm(E-S));V=(F-E)/max(.001,norm(F-E))
 slide=(U+V)/max(.10,norm(U+V))
 # Draw the wrist as its own joint and have the forearm stop just into it.
 # Cubic centerline rounds off the elbow, maintaining a continuous mass.
 path=CubicHermiteSpline([0,.52,1],np.stack((S-U*3,E,F-V*1.6)),np.stack((U*49,slide*32,V*39)),axis=0)
 ts=np.linspace(0,1,29);Q=path(ts)
 wh=np.interp(ts,[0,.13,.34,.50,.65,.82,1],[9.1,10.8,9.5,6.65,7.15,5.75,4.5])
 if norm(F-S)<14:wh*=.92
 raw=seg.tex.copy();rgba=raw[:,:,:3]/np.maximum(.001,raw[:,:,3:])
 pix=rgba[raw[:,:,3]>.9,:]
 tint=np.median(pix,axis=0)*255 if len(pix) else np.array([185,128,95])
 # render an antialiased mesh, with bands shaped by the painted upper arm,
 # epicondyle and forearm instead of slicing a raster at the elbow.
 C=Image.new('RGBA',(W*3,H*3));d=ImageDraw.Draw(C)
 q=Q*3;wh=wh*3
 hue=np.array([1.,.79,.64])
 def rgba_of(f):return tuple(np.uint8(np.clip((tint+hue*f)*dim_factor,0,255)))+(255,)
 def ribbon(scale,light,offset=0):
  left=[];right=[]
  for j,p in enumerate(q):
   tan=q[min(j+1,len(q)-1)]-q[max(j-1,0)];n=v((-tan[1],tan[0]))/max(.10,norm(tan))
   shift=n*wh[j]*offset
   left.append(tuple(p+shift+n*wh[j]*scale));right.append(tuple(p+shift-n*wh[j]*scale))
  d.polygon(left+right[::-1],fill=rgba_of(light))
 ribbon(1,-37)
 ribbon(.92,-18,-.045)
 ribbon(.77,5,-.13)
 ribbon(.56,21,-.19)
 ribbon(.34,36,-.23)
 # Hide the abrupt cut at each end with a rounded inset. Shoulder
 # overlaps the existing shoulder highlight instead of floating above it.
 def dot(point,rx,ry,col):
  x,y=point;d.ellipse((x-rx,y-ry,x+rx,y+ry),fill=rgba_of(col))
 dot(q[0],wh[0]*.82,wh[0]*.80,5)
 # The small fist uses its own axis: it turns with the hilt, rather than
 # bending back as a flat extension of the elbow or floating off the guard.
 # Keep the grip closed; the knuckle edge wraps around the handle.
 z=atan2(cross[1],cross[0]) if hold else atan2(V[1],V[0])+pi*.5
 h=Image.new('RGBA',(61,61));hd=ImageDraw.Draw(h)
 hd.rounded_rectangle((11,13,51,48),radius=12,fill=rgba_of(-42))
 hd.rounded_rectangle((12,12,49,44),radius=11,fill=rgba_of(-9))
 hd.rounded_rectangle((13,13,47,37),radius=9,fill=rgba_of(18))
 for k in range(3):hd.line((18+k*8,17,18+k*8,25),fill=rgba_of(33),width=3)
 hd.ellipse((15,31,34,41),fill=rgba_of(2))
 h=h.rotate(-degrees(z),Image.Resampling.BICUBIC)
 # Blur the premultiplied painted shading gently, not the silhouette.
 color=np.asarray(C).astype(float);A=color[:,:,3:4]/255
 region=np.where(A[:,:,0]>.25);iy,ix=region
 if len(ix):
  l=max(0,int(ix.min())-3);r=min(C.width,int(ix.max())+4)
  t=max(0,int(iy.min())-3);b=min(C.height,int(iy.max())+4)
  tile=color[t:b,l:r];mask=A[t:b,l:r]
  wt=gaussian_filter(mask[:,:,0],2.65)
  for ch in range(3):
   filtered=gaussian_filter(tile[:,:,ch]*mask[:,:,0],2.65)
   tile[:,:,ch]=np.where(wt>1e-4,filtered/np.maximum(wt,1e-4),tile[:,:,ch])
  C.paste(Image.fromarray(np.uint8(np.clip(tile,0,255))),(l,t))
 # Restore the original arm's painted muscle detail without transferring
 # its old silhouette, so deep bends can't make gaps or duplicate an elbow.
 tiny=C.resize((W,H),Image.Resampling.LANCZOS)
 col=np.asarray(tiny).astype(float); yy,xx=np.where(col[:,:,3]>40)
 X=np.column_stack([xx,yy]);best=np.full(len(X),np.inf);signed=np.zeros(len(X));idet=np.zeros(len(X),dtype=int)
 for j in range(len(Q)-1):
  A=Q[j];B=Q[j+1];V0=B-A;d2=max(.01,V0@V0)
  t=np.clip((X-A)@V0/d2,0,1);idx=(X-A)-t[:,None]*V0
  dist=(idx*idx).sum(axis=1);touch=dist<best
  n0=v((-V0[1],V0[0]))/sqrt(d2)
  signed[touch]=(idx@n0)[touch];idet[touch]=j;best[touch]=dist[touch]
 OS,OE,OF=seg.j
 a0=(OE-OS)/max(1,norm(OE-OS));b0=(OF-OE)/max(1,norm(OF-OE))
 d0=(a0+b0)/max(.1,norm(a0+b0))
 base=CubicHermiteSpline([0,.52,1],np.stack((OS,OE,OF)),np.stack((a0*49,d0*32,b0*39)),axis=0)(ts)
 ln=base[np.minimum(idet+1,len(base)-1)]-base[idet]
 nr=np.column_stack([-ln[:,1],ln[:,0]])/np.maximum(.01,np.linalg.norm(ln,axis=1)[:,None])
 at=base[idet]+nr*signed[:,None]*.82
 oldA=map_coordinates(raw[:,:,3],(at[:,1],at[:,0]),order=1,mode='constant',cval=0,prefilter=False)
 weight=np.clip((oldA-.48)/.44,0,1)*.84
 for ch in range(3):
  shade=map_coordinates(rgba[:,:,ch],(at[:,1],at[:,0]),order=1,mode='nearest',prefilter=False)
  col[yy,xx,ch]=col[yy,xx,ch]*(1-weight)+shade*255*dim_factor*weight
 C=Image.fromarray(np.uint8(np.clip(col,0,255))).resize((W*3,H*3),Image.Resampling.BICUBIC)
 C.alpha_composite(h,(int(F[0]*3-30),int(F[1]*3-30)))
 return C.resize((W,H),Image.Resampling.LANCZOS)
def render_repaired(d,m,t,ground=True):
 rig=RIGS[d];rix=RIGHT[d];near=NEAR[d]
 if t<=.085 or t>=.96:return draw_carry(d,ground=ground),0.
 h,u,L,loc,lean,grip,arms,err,depths,carry=reposed(d,m,t)
 shadow=Image.new('RGBA',(CW,CH));own=ImageDraw.Draw(shadow)
 if ground:own.ellipse((C_OFF[0]+49,C_OFF[1]+241,C_OFF[0]+142,C_OFF[1]+252),fill=(22,28,24,128))
 torso=rig.torso(loc,lean,0)
 def paste(img):shadow.alpha_composite(img,tuple(map(int,C_OFF)))
 masks=[]
 for i,seg in enumerate(rig.legs):
  a,b,c,z=seg.j;off=rig.legOffsets[i]
  im=seg.draw([a+off+loc-rig.pelvis,b+off+(loc-rig.pelvis)*.55,c+off,z+off])
  masks.append(dim(im,.89) if rig.profile and i else im)
 art=[paint_arm(seg,J,u,i==rix or grip>.48,.86 if rig.profile and i==1 else 1) for i,(seg,J) in enumerate(zip(rig.arms,arms))]
 if carry>.10:
  # For the hand-off from the original painted carry, morph only the carried
  # arm opacity. The hilt and both true shoulder sockets don't change.
  s=carry**.75
  for i in range(2):
   pix=segment_arm(rig.arms[i],arms[i])
   if i==rix:art[i]=Image.blend(art[i],dim(pix,.86) if rig.profile and i==1 else pix,s)
   else:art[i]=Image.blend(art[i],dim(pix,.86) if rig.profile and i==1 else pix,s**3)
 if .43<t<.73:
  trail=Image.new('RGBA',shadow.size);q=ImageDraw.Draw(trail)
  finals=[]
  for pt in np.linspace(max(.42,t-.074),t,8):
   a,b,c,*_=reposed(d,m,float(pt));finals.append((a+C_OFF,b*c))
  for j,((a,b),(c,e)) in enumerate(zip(finals,finals[1:])):
   a0=min(52,round((j+1)*6.5));q.polygon([tuple(a+b*83),tuple(a+b*131),tuple(c+e*131),tuple(c+e*83)],fill=(226,221,179,a0))
  shadow.alpha_composite(trail.filter(ImageFilter.GaussianBlur(1.05)))
 back=d in ('n','nw','ne')
 rest=carry>.72 and grip<.24
 left=1-rix
 if (back and not rest) or (rest and not back):render_display_sword(shadow,h+C_OFF,u,L,d,carry)
 for im in masks[::-1]:paste(im)
 if back and not rest:
  # Rear view: the actual grip lies in front of the chest. Let the elbow
  # and hand emerge around the silhouette, never paint the wrist on his back.
  for im in art:paste(im)
  paste(torso)
 elif back:
  paste(art[left]);paste(torso);render_display_sword(shadow,h+C_OFF,u,L,d,carry);paste(art[rix])
 elif rest:
  if near!=-1:paste(art[1-near])
  paste(torso)
  for i,im in enumerate(art):
   if near<0 or i==near:paste(im)
 else:
  if near!=-1:paste(art[1-near])
  paste(torso)
  render_display_sword(shadow,h+C_OFF,u,L,d,carry)
  if near!=-1 and 1-near==left:
   # The far shoulder stays behind the chest. Its reaching forearm
   # passes in front and can no longer pop out under the near elbow.
   S,E,F=arms[left]
   yy,xx=np.mgrid[:H,:W]
   axis=F-S
   w=np.clip(((xx-S[0])*axis[0]+(yy-S[1])*axis[1])/max(1.,axis@axis),0.,1.)
   reveal=np.clip((w-.22)/.48,0,1)
   reach=old.transition(t,.09,.19)*(1-old.transition(t,.84,.945))
   a=np.array(art[left]);a[:,:,3]=np.rint(a[:,:,3]*reveal*reach).astype(np.uint8)
   paste(Image.fromarray(a))
  order=(left,rix) if near<0 else (near,)
  for i in order:paste(art[i])
 return shadow,err
def revised_job(t):
 d,m,k=t;im,err=render_repaired(d,m,k/(ANGLE_N-1))
 return im.tobytes(),err
def review():
 CN=Image.new('RGB',(1408,960),'#242c28');p=ImageDraw.Draw(CN)
 for i,d in enumerate(D):
  row=i//4;col=i%4
  for m in range(3):
   j=3*row+m;im,err=render_repaired(d,m,.59)
   im=im.crop((60,65,338,303)).resize((172,148),Image.Resampling.LANCZOS)
   x=col*352+80;y=j*160+6;CN.paste(im,(x,y),im);p.text((col*352+18,y+12),DIRECTION_NAMES[d]+f' / {m+1}',font=FONT(17),fill='#ecd29a')
 CN.save('wrist-revision/poses.jpg',quality=92)
if __name__=='__main__':review()
