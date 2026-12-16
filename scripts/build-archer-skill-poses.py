"""Bake the Archer's presentation sprites from the game's painted body assets.

Run from repository root with Python, Pillow, NumPy and SciPy.
Provide an optional alternate asset directory for exported hosted art.
This tool has no game logic, combat parameters, or network access.
"""
from pathlib import Path
import math,json,sys,subprocess
import numpy as np
from PIL import Image,ImageDraw
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import map_coordinates
root=Path.cwd()
assets=Path(sys.argv[1]) if len(sys.argv)>1 else root/'assets/actors/heroes/base'
base=Image.open(assets/'archer.png').convert('RGBA')
raw=json.loads((assets/'archer.json').read_text())['frames']
trap=Image.open(assets/'archer-crouch-shot.webp').convert('RGBA')
step=Image.open(assets/'archer-three-shot.webp').convert('RGBA')
def rows(name):
 return json.loads((root/f'js/characters/animations/{name}.js').read_text().split('=')[-1].strip().rstrip(';'))
trap_points=rows('archerCrouchData')
step_points=rows('archerComboAtlasData')
dirs=['e','n','s','ne','se']
hand_data=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""import {nativeHandSockets as hand} from './js/characters/neutralHandSockets.js';
 console.log(JSON.stringify(Object.fromEntries(['idle','attack'].flatMap(b=>['e','n','s','ne','se'].map(d=>{const key=b+'/'+d;const y=b==='idle'?242:215.5;const a=hand({key:'actor-archer-base',scale:1,baselines:{[b]:y}},key);return [key,[a.rightHand.x+96,a.rightHand.y+y,a.leftHand.x+96,a.leftHand.y+y]];})))));"""],text=True))
# Each line is a pose at release followed by distinct wrist and torso poses.
# Each pose records: forward weight shift, rise, bow hand forward/rise,
# free hand forward/rise, and rear foot motion. The feet don't scale.
moves=[
 [(3,0,9,-3,-5,-3,0),(2,-1,7,-4,-12,1,1),(3,-1,4,0,-6,5,0),(0,1,-1,12,-1,11,0),(-1,1,-3,17,1,13,0)], # aim, follow through
 [(0,0,0,5,4,17,0),(1,2,-2,7,8,27,0),(3,3,2,7,8,25,0),(0,0,0,1,1,12,0),(0,0,0,0,0,0,0)], # planting
 [(1,0,4,-9,-2,-2,0),(4,-2,6,9,-4,9,0),(-3,1,5,-11,-7,-5,0),(3,-1,5,10,3,8,0),(0,2,1,12,0,10,0)], # alternating fan
 [(0,-6,-10,23,2,-19,0),(-2,-10,-14,22,6,-40,0),(-1,-10,-13,22,4,-39,0),(1,-7,-11,19,3,-24,0),(0,-3,-5,13,0,-8,0)], # hand above eyes
 [(-5,-5,0,-18,-3,-6,0),(-8,-9,-6,-34,-10,-12,0),(-6,-7,-3,-28,-8,-4,0),(-3,-4,-2,-14,2,7,0),(0,0,0,6,0,10,0)], # loft the bow
 [(12,5,13,-1,2,4,6),(15,6,20,-4,-4,4,7),(8,4,13,2,-10,9,5),(5,1,3,6,0,12,2),(0,-1,-2,10,1,13,0)], # forward lunge
 [(0,-1,1,16,10,17,0),(-4,1,-6,8,14,9,0),(-4,2,-5,-2,2,-2,1),(1,0,6,-4,-5,8,0),(0,0,3,7,-1,13,0)], # touch bow, sweep away
 [(0,0,0,0,0,0,0)]*5, # painted real retreat poses, see below
 [(1,-2,-12,14,20,-2,0),(5,-1,-15,17,29,-5,0),(4,-1,-13,17,27,-4,0),(1,0,-9,16,17,2,0),(0,0,-3,10,9,7,0)], # reach and point
 [(2,-1,10,-10,-6,10,0),(-3,-3,-2,-13,1,18,0),(-2,1,4,10,8,14,2),(3,1,9,7,-2,-2,0),(0,0,2,12,-1,8,0)], # twist and curve
 [(3,4,8,-2,-6,-4,1),(8,7,5,18,-2,17,3),(7,6,0,22,3,20,3),(4,3,-4,13,0,12,1),(0,0,-3,7,0,7,0)], # hard downward snap
 [(0,0,-13,23,24,7,0),(-4,1,-20,29,39,12,-3),(-5,1,-21,31,42,10,-3),(-3,0,-13,19,26,8,-2),(0,0,-8,11,8,7,0)], # open palm forward, bow lowered
 [(-7,-3,8,-5,-12,0,-3),(-9,-7,11,-8,-16,-6,-4),(5,1,13,-2,-8,5,2),(8,0,6,2,-4,8,3),(1,0,0,9,0,9,0)], # anchored full draw and snap
 [(1,0,8,2,11,6,2),(-5,4,-11,13,-14,8,-3),(-9,6,-14,17,-20,13,-5),(-6,4,-9,13,-12,12,-4),(-2,0,-4,9,-4,9,0)], # draw a tether toward chest
 [(5,7,0,13,6,16,2),(-1,1,-7,-27,4,-9,-2),(-7,-4,-7,-32,-5,-15,-3),(1,-3,0,-16,10,-13,-1),(0,0,2,3,6,-7,0)], # scoop and loft
]
footpos={'e':[(62,212),(136,212)],'n':[(120,213),(60,214)],'s':[(59,211),(130,213)],'ne':[(59,210),(133,208)],'se':[(60,209),(134,210)]}
X,Y=88,100
scale=.5
baseline=90
N=6
atlas=Image.new('RGBA',(23*X,20*Y))
marks=[]
minipreview=Image.new('RGBA',(X*5,Y*15),'#293c33')
def atlas_piece(im,w,h,index):
 cols=im.width//w;x=(index%cols)*w;y=(index//cols)*h
 return im.crop((x,y,x+w,y+h))
grid_y,grid_x=np.mgrid[:Y,:X]
def deform(im,points,delta,px,py,unit):
 p=np.asarray(points,dtype=float);d=np.asarray(delta,dtype=float)
 sx=(grid_x-X/2)/scale/unit+px;sy=(grid_y-baseline)/scale/unit+py
 a=np.asarray(im).astype(float);a[:,:,3][a[:,:,3]<24]=0;a[:,:,:3]*=a[:,:,3:4]/255
 if np.any(d):
  edges=np.array([(5,40),(96,35),(187,40),(5,130),(187,134),(5,213),(187,214),(95,241)])
  unique={tuple(np.round(q,2)):dv for q,dv in zip(np.concatenate([p+d,edges]),np.concatenate([-d,np.zeros((8,2))]))}
  warp=RBFInterpolator(np.array(list(unique)),np.array(list(unique.values())),smoothing=6,kernel='thin_plate_spline')
  v=warp(np.column_stack((sx.ravel(),sy.ravel()))).reshape(Y,X,2)
  head_x,head_y=tuple(p[0]+d[0])
  top=1-np.clip((sy-head_y+1)/14,0,1)
  around=1-np.clip((abs(sx-head_x)-13)/8,0,1)
  rigid=(top*around)[:,:,None]
  v=v*(1-rigid)-rigid*d[0]
  sx=sx+v[:,:,0];sy=sy+v[:,:,1]
 out=np.stack([map_coordinates(a[:,:,k],[sy,sx],order=1,mode='constant')for k in range(4)],axis=2)
 out[:,:,:3]*=255/np.maximum(1,out[:,:,3:4])
 out=np.uint8(np.clip(out,0,255));alpha=out[:,:,3];alpha[alpha<38]=0;alpha[alpha>237]=255;alpha[:]=np.round(alpha.astype(float)/17).astype(np.uint8)*17;out[alpha==0]=0
 return Image.fromarray(out,'RGBA'),[(round((x-px)*unit,2),round((y-py)*unit,2)) for x,y in p+d]
def read_base(d,bank):
 rect=raw[bank+'/'+d]['frame'];x,y=rect['x'],rect['y']
 im=base.crop((x,y,x+192,y+256))
 rl=hand_data[bank+'/'+d];feet=footpos[d]
 if bank=='idle':feet=[(101,235),(111,235)] if d=='e' else [(76,236),(119,236)]
 yshift=0 if bank=='attack' else 5
 points=[(98,89+yshift),(98,114+yshift),(97,144+yshift),tuple(rl[:2]),tuple(rl[2:]),*feet]
 return im,points,96,215.5 if bank=='attack' else 242,1
for d_index,d in enumerate(dirs):
 side_sign={'e':1,'n':-1,'s':1,'ne':1,'se':1}[d]
 forward={'e':1,'n':.12,'s':.12,'ne':.70,'se':.70}[d]
 for index,k in enumerate(moves):
  for j in range(N):
   extra=False
   if index==7 and j<N-1:
    f=d_index*32+[0,4,7,10,14][j]
    im=atlas_piece(step,132,156,f);px,py,unit=66,139.5,4/3
    pp=step_points[f];points=[(px+pp[q]/unit,py+pp[q+1]/unit)for q in range(0,14,2)]
    delta=[(0,0)]*7;extra=True
   elif index==1 and j<N-1:
    f=d_index*4+[0,1,2,2,1][j]
    im=atlas_piece(trap,192,256,f);px,py,unit=96,224,.82
    pp=trap_points[f];points=[(px+pp[q]/unit,py+pp[q+1]/unit)for q in range(0,14,2)]
    delta=[(0,0),(0,0),(0,0),(4,[4,12,20,14,4][j]),(0,0),(0,0),(0,0)];extra=True
   else:
    im,points,px,py,unit=read_base(d,'idle' if j==N-1 else 'attack')
    if j==N-1:delta=[(0,0)]*7
    else:
     sway,rise,lx,ly,rx,ry,foot=k[j]
     sx=sway*forward
     delta=[(sx,rise),(sx,rise),(sx*.60,rise*.52),(sx+rx*side_sign,ry+rise*.26),(sx+lx*side_sign,ly+rise*.26),(-foot*forward,0),(foot*forward,0)]
   main_points=list(points)
   if not extra:
    for axis,near in [((3,4),.52),((4,3),.52)]:
     a=axis[0];w=near
     points.append((main_points[1][0]*(1-w)+main_points[a][0]*w,main_points[1][1]*(1-w)+main_points[a][1]*w))
     delta.append((delta[1][0]*(1-w)+delta[a][0]*w,delta[1][1]*(1-w)+delta[a][1]*w))
   img,anchors=deform(im,points,delta,px,py,unit)
   f=len(marks);atlas.paste(img,((f%23)*X,(f//23)*Y))
   marks.append([z for point in anchors[:7]for z in point])
   if d=='e' and j<5:minipreview.alpha_composite(img,(j*X,index*Y))
sheet=root/'assets/actors/heroes/base/archer-skill-motions.webp'
atlas.save(sheet,quality=78,alpha_quality=74,method=6)
(root/'js/characters/animations/archerSkillPoseData.js').write_text('// Generated by scripts/build-archer-skill-poses.py. Points use native actor units.\nexport const archerSkillPoseData='+json.dumps(marks,separators=(',',':'))+';\n')
if len(sys.argv)>2:minipreview.convert('RGB').save(sys.argv[2])
