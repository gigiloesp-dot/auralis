"""Illustrated Auralis v92 greatsword review. No game files are modified."""
from swordsman_rig import *
from PIL import ImageFont,ImageDraw
from scipy.interpolate import PchipInterpolator
from concurrent.futures import ProcessPoolExecutor
import subprocess,sys,json
from pathlib import Path
FPS=60
CYCLE=1.30
N=60
W0,H0=390,308
OX,OY=98,33
BODYX=96
NATIVE_SCALE=1.62
BG='#232c28'
FONTS='/usr/share/fonts/truetype/dejavu'
FONT=lambda n:ImageFont.truetype(FONTS+'/DejaVuSans.ttf',n)
BOLD=lambda n:ImageFont.truetype(FONTS+'/DejaVuSans-Bold.ttf',n)
# t, hilt x/y (relative to pelvis x), blade angle, lean, hip drop, two-hand contact.
REST=(0,-24,119,-121,0,0,0)
END=(1,-24,119,-121,0,0,0)
KEYS=[
 [REST,(.10,-24,119,-121,0,0,0),(.25,0,103,-90,-.05,0,1),(.38,24,101,-59,-.083,1,1),
  (.51,23,126,-20,.04,4,1),(.61,-7,154,54,.105,7,1),(.71,-29,164,140,.13,7,1),
  (.82,-36,144,191,.06,3,1),(.94,-24,119,239,0,0,0),END],
 [REST,(.09,-24,119,-121,0,0,0),(.26,-33,115,-139,.04,1,1),(.38,-31,101,-145,.075,1,1),
  (.49,-18,124,-166,.02,3,1),(.58,8,152,-236,-.09,6,1),(.69,34,164,-322,-.14,7,1),
  (.80,32,144,-377,-.07,3,1),(.94,-24,119,-481,0,0,0),(1,-24,119,-481,0,0,0)],
 [REST,(.09,-24,119,-121,0,0,0),(.28,21,131,-30,-.07,1,1),(.42,39,143,-8,-.105,3,1),
  (.51,23,147,10,-.01,4,1),(.60,-12,149,150,.13,5,1),(.69,-40,146,176,.16,5,1),
  (.82,-35,129,212,.075,2,1),(.94,-24,119,239,0,0,0),(1,-24,119,239,0,0,0)]
]
curves=[]
for k in KEYS:
 rows=np.asarray(k);curves.append(PchipInterpolator(rows[:,0],rows[:,1:],axis=0))
def endpoint(S,E,F,C,side):
 U,V=norm(E-S),norm(F-E)
 x=C-S;D=norm(x);u=x/max(D,1e-5);D=max(abs(U-V)+.25,min(D,U+V-.25))
 w=(U*U-V*V+D*D)/(2*D);h=sqrt(max(0,U*U-w*w))
 return S+u*w+v((-u[1],u[0]))*side*h,S+u*D
def shape_world(direction,move,t):
 rig=RIGS[direction]
 x,y,ang,lean,drop,grip=curves[move](t)
 if direction=='se':x=x*.82+5;ang-=9*grip;lean*=.83;drop*=.83
 hv=v((rig.pelvis[0]+x,y));z=radians(ang);u=v((cos(z),sin(z)));length=1.
 if move==2 and .38<=t<=.73:
  # The third move turns in the ground plane. The blade foreshortens
  # towards the camera instead of cutting a downward half-circle.
  j=ease(min(1,max(0,(t-.41)/.285)))
  yaw=j*pi
  plane=v((cos(yaw),.18*sin(yaw)))
  blend=ease(min(1,(t-.38)/.04,(.73-t)/.043))
  u=u*(1-blend)+plane*blend
  length=max(.22,norm(u))
  u=u/max(.001,norm(u))
 loc=rig.pelvis+v((-lean*51,drop))
 # Fixed limb lengths with the hilt held between both hands at contact.
 arms=[[] for _ in range(2)]
 for i,seg in enumerate(rig.arms):
  s,e,f=seg.j;S=loc+rotate(s-rig.pelvis,lean)
  arms[i]=[S,e,f,norm(e-s)+norm(f-e)-.35]
 # Project the two grip targets onto the overlap of the two arm reach discs.
 for it in range(3):
  for i,sig in ((0,1),(1,-1)):
   if i==1 and grip<.98:continue
   S,_,_,rad=arms[i];target=hv+u*(8*sig*grip)
   v0=target-S
   if norm(v0)>rad:hv+=S+v0*rad/norm(v0)-target
 targets=[hv+u*(8*grip),hv-u*(8*grip)]
 used=[]
 for i,(S,e,f,_) in enumerate(arms):
  F=targets[i] if i==0 else f*(1-grip)+targets[i]*grip
  # The elbows stay on the body's outward side rather than twisting under the hilt.
  E,F=endpoint(S,e,f,F,1 if i==0 else -1)
  used.append((S,E,F))
 # Anchor single-handed shoulder poses at the actual painted fist too.
 hv=used[0][-1]-u*(8*grip)
 return hv,u,loc,lean,grip,used,length
def paint_starter_blade(draw,x):
 # Painted in display coordinates only, following the approved plain steel
 # reference: broad parallel edges, subtle center ridge, long rounded taper.
 draw.polygon([x(9,-10.8),x(103,-10.3),x(117,-7.2),x(126,-3.6),x(132,0),
               x(126,3.6),x(117,7.2),x(103,10.3),x(9,10.8)],
              fill=(134,130,126,255),outline=(42,40,38,255),width=1)
 draw.polygon([x(9,-9.6),x(103,-9.2),x(117,-6.2),x(126,-2.8),x(130,0),x(9,0)],
              fill=(164,158,150,255))
 draw.polygon([x(10,1),x(130,0),x(126,2.7),x(117,6.1),x(103,9.1),x(10,9.6)],
              fill=(106,102,100,255))
 draw.line((x(10,-9.4),x(103,-9),x(117,-6.1),x(126,-2.8),x(130,0)),
           fill=(190,184,175,255),width=1)
 draw.line((x(10,9.6),x(103,9.1),x(117,6.1),x(126,2.7),x(130,0)),
           fill=(150,144,138,255),width=1)
 draw.line((x(10,0),x(129,0)), fill=(202,195,186,255),width=1)

def render_sword(im,H,U,length=1):
 down=v((-U[1],U[0]))
 x=lambda k,half=0:tuple(H+U*(k if k<9 else 9+(k-9)*length)+down*half)
 d=ImageDraw.Draw(im)
 # Flat painted sprite layers, not a physical weapon model.
 d.polygon([x(-20,-3),x(-20,3),x(6,3),x(6,-3)],fill=(64,42,30,255),outline=(19,20,19,255),width=1)
 for z in range(-19,4,3):d.line((x(z,-2),x(z+1,2)),fill=(139,99,67,255),width=1)
 d.polygon([x(-25,0),x(-23,-4),x(-20,-4),x(-17,0),x(-20,4),x(-23,4)],fill=(146,125,83,255),outline=(35,32,26,255),width=1)
 paint_starter_blade(d,x)
 d.polygon([x(7,-14),x(11,-12),x(10,-5),x(9,5),x(12,12),x(7,14),x(4,11),x(5,-11)],fill=(164,143,96,255),outline=(41,38,28,255),width=1)
 d.line((x(8,-11),x(8,11)),fill=(210,186,128,255),width=1)
def segment_arm(seg,J):
 srcs=[]
 raw=seg.tex.copy();raw[:,:,:3]/=np.maximum(.001,raw[:,:,3:])
 im=Image.fromarray(np.uint8(np.clip(raw*255,0,255)))
 ys,xs=np.mgrid[:im.height,:im.width]
 old=seg.j;new=J
 # More extreme combat bends use two rigid painted parts. The overlap
 # around the elbow avoids the fold-overs of a single deformed skin mesh.
 S,E,F=old
 axis=((E-S)/norm(E-S)+(F-E)/norm(F-E))
 axis=axis/max(.001,norm(axis))
 distance=(xs-E[0])*axis[0]+(ys-E[1])*axis[1]
 out=Image.new('RGBA',(W,H))
 for i,mask in enumerate((np.clip((7-distance)/4,0,1),np.clip((distance+6)/4,0,1))):
  layer=im.copy();layer.putalpha(Image.fromarray(np.uint8(raw[:,:,3]*mask*255)))
  phi=ang(new[i+1]-new[i])-ang(old[i+1]-old[i]);c,s=cos(phi),sin(phi)
  x,y=new[i];u,v0=old[i]
  warp=layer.transform((W,H),Image.Transform.AFFINE,(c,s,u-c*x-s*y,-s,c,v0+s*x-c*y),Image.Resampling.BICUBIC)
  out.alpha_composite(warp)
 return out
def render_one(job):
 d,m,k=job;t=k/N
 rig=RIGS[d]
 H,U,loc,lean,grip,arms,length=shape_world(d,m,t)
 layers=[]
 for i,seg in enumerate(rig.legs):
  h,kn,A,T=seg.j
  # Transfer weight while the visible feet remain on one ground plane.
  h=h+(loc-rig.pelvis)
  knee=kn+(loc-rig.pelvis)*.55
  if d=='s':knee+=v((-3,0)) if i==0 else v((3,0))
  tile=seg.draw([h,knee,A,T])
  layers.append(tile)
 arm_art=[segment_arm(seg,j) for seg,j in zip(rig.arms,arms)]
 torso=rig.torso(loc,lean,0)
 out=Image.new('RGBA',(W0,H0));trail=Image.new('RGBA',out.size)
 def layer(tile):
  out.alpha_composite(tile,(OX,OY))
 if .43<t<.74:
  marks=[]
  for p in np.linspace(max(.40,t-.105),t,8):
   h,u,_,_,_,_,l=shape_world(d,m,float(p))
   marks.append((h+v((OX,OY)),u*l))
  T=ImageDraw.Draw(trail)
  for j in range(len(marks)-1):
   h,u=marks[j];hh,uu=marks[j+1]
   a=int((j+1)*8*sin(pi*min(1,(t-.43)/.31)))
   T.polygon([tuple(h+u*66),tuple(h+u*132),tuple(hh+uu*132),tuple(hh+uu*66)],fill=(223,230,202,a))
  out.alpha_composite(trail.filter(ImageFilter.GaussianBlur(1.0)))
 shoulder=t<.18 or t>.87
 if shoulder:render_sword(out,H+v((OX,OY)),U,length)
 for im in layers[::-1]:layer(im)
 layer(torso)
 if not shoulder:render_sword(out,H+v((OX,OY)),U,length)
 for im in arm_art[::-1]:layer(im)
 return out.tobytes(),{'grip':float(grip),'coordinates':(H+v((OX,OY))).tolist(),'angle':atan2(U[1],U[0])}
CAPTIONS=[('1','Диагональ справа налево','Сверху вниз'),('2','Диагональ слева направо','Сверху вниз'),('3','Горизонтальный разрез','Справа налево')]
def board():
 base=Image.new('RGB',(1408,848),BG);q=ImageDraw.Draw(base)
 q.text((39,24),'AURALIS  /  ДВУРУЧНЫЙ МЕЧ',font=BOLD(37),fill='#ecd09a')
 q.text((41,78),'Три автоудара   ·   Возврат на плечо после каждого',font=FONT(23),fill='#adbaa9')
 for i,title in enumerate(('Спереди','В три четверти')):
  x=41+672*i
  q.rounded_rectangle((x,133,x+648,712),radius=23,fill='#303b34',outline='#495a4e',width=2)
  q.text((x+25,154),title,font=BOLD(26),fill='#d1dcca')
  q.ellipse((x+240,630,x+426,650),fill='#26302a')
 q.line((44,824,1365,824),fill='#4c5f50',width=2)
 return base
def main():
 alljobs=[(d,m,k) for d in ('s','se') for m in range(3) for k in range(N)]
 if '--quick' in sys.argv:alljobs=[(d,m,k) for d,m,k in alljobs if k in (3,24,32,39,57)]
 with ProcessPoolExecutor(max_workers=8) as pool:r=list(pool.map(render_one,alljobs,chunksize=4))
 frames={tag:Image.frombytes('RGBA',(W0,H0),b) for tag,(b,metrics) in zip(alljobs,r)}
 if '--quick' in sys.argv:
  out=Image.new('RGB',(1250,900),BG);q=ImageDraw.Draw(out)
  for m in range(3):
   for j,k in enumerate((3,24,32,39,57)):
    frame=frames['s',m,k];frame.thumbnail((249,250),Image.Resampling.LANCZOS)
    x=j*250;y=m*300;out.paste(frame,(x,y+42),frame)
    q.text((x+10,y+13),f'{m+1} / {k}',font=BOLD(20),fill='#e8cc93')
  out.save('autoattacks-review.jpg',quality=93)
  return
 subprocess_text=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1408x848','-r','60','-i','-','-an','-vcodec','libx264','-preset','fast','-crf','19','-movflags','+faststart','-pix_fmt','yuv420p','Auralis-mechnik-dvuruchnyi-mech-tri-udara.mp4']
 pr=subprocess.Popen(subprocess_text,stdin=subprocess.PIPE);background=board()
 for loop in range(2):
  for m in range(3):
   index,title,sub=CAPTIONS[m]
   for j in range(round(FPS*CYCLE)):
    stage=j/round(FPS*CYCLE);k=round(stage*(N-1));im=background.copy();p=ImageDraw.Draw(im)
    for i,d in enumerate(('s','se')):
     x=41+672*i;patch=frames[d,m,k].resize((632,499),Image.Resampling.LANCZOS)
     im.paste(patch,(x+9,196),patch)
    p.rounded_rectangle((40,745,107,807),radius=11,fill='#e8c384')
    p.text((61,754),index,font=BOLD(36),fill='#26312a')
    p.text((128,747),title,font=BOLD(31),fill='#f2d69a')
    p.text((131,789),sub,font=FONT(19),fill='#b9c3aa')
    p.text((1110,777),'Меч на плече' if stage<.15 or stage>.91 else 'Две руки на рукояти' if .27<stage<.87 else 'Замах',font=FONT(20),fill='#c1cdb3')
    end=44+int((m+stage)/3*(1365-44));p.line((44,824,end,824),fill='#e8c384',width=4)
    pr.stdin.write(im.tobytes())
    if loop==0 and j==39:im.save(f'autoattack-decoded-ref-{m+1}.jpg',quality=91)
 pr.stdin.close();assert pr.wait()==0
 print(len(frames),'native hand poses,',2*3*round(FPS*CYCLE),'video frames')
if __name__=='__main__':main()
