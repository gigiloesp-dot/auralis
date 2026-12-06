"""Fit approved A onto existing Assassin art without editing any body/animation.
The garment IDs are painted in bind-space and transported through the same
elbows, knees, torso transforms and draw order as the approved body meshes."""
import json,sys,hashlib,math
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from PIL import Image,ImageDraw
import numpy as np
import elf_side_rig as side
import elf_diag_rig as diag
import elf_axial_rig as axis
import elf_combo_game_rig as combo
def parameters(k,impact):
 # Both endpoints and the authored contact phase match the v86 combo atlas.
 return impact*k/13 if k<=13 else impact+(1-impact)*(k-13)/7
SLOTS=('chest','pants','boots','gloves')
DIR=('e','se','s','sw','w','nw','n','ne')
LAND=combo.LAND
ROOT=Path(__file__).resolve().parents[2]
argv=[a for a in sys.argv[1:] if not a.startswith('--')]
BASE=Path(argv[0]) if argv else ROOT/'assets/actors/heroes/base'
OUT=ROOT/'assets/actors/heroes/base/assassin-wardrobe'
OUT.mkdir(exist_ok=True,parents=True)
baseAtlas=Image.open(BASE/'assassin.png').convert('RGBA')
baseFrames=json.loads((BASE/'assassin.json').read_text())['frames']
gaitAtlas=Image.open(BASE/'assassin-elf-gaits.webp').convert('RGBA')
comboAtlas=Image.open(BASE/'assassin-elf-combo.webp').convert('RGBA')
# Category hues are disjoint. Material accents on a category are encoded in
# secondary-channel ratios, not a second animated overlay or clock.
M={
 'linen':(1,0,0),'strap':(1,.24,0),'sash':(1,.48,0),'brass':(1,.69,0),
 'pants':(0,1,0),'pantsSeam':(0,1,.3),
 'boot':(0,0,1),'bootCuff':(.30,0,1),'sole':(.48,0,1),
 'glove':(1,0,1),'gloveSeam':(1,.31,1),
}
def isolate(src):
 a=np.asarray(src.getchannel('A'))
 return Image.fromarray(np.dstack((np.zeros(a.shape+(3,),dtype=np.uint8),a)))
def put(mat,key,poly=None,line=None,width=1,box=None):
 d=ImageDraw.Draw(mat)
 if poly:d.polygon(poly,fill=key)
 if line:d.line(line,fill=key,width=width,joint='curve')
 if box:d.rectangle(box,fill=key)
KEY={k:i+1 for i,k in enumerate(M)}
def matimg(size):return Image.new('L',size)
def torso(mat,d,hips=None):
 m=LAND[d];CX,CY=m['chest'];X,Y=m['pelvis'];A=m['screen_left']['shoulder'];B=m['screen_right']['shoulder']
 if d in ('e','w'):
  left,right=(71,124) if d=='e' else (61,123)
 else:left,right=min(A[0],B[0])-9,max(A[0],B[0])+9
 s1=min(A[1],B[1])-9
 neck=m['neck'];front=d in ('s','se','sw');back=d in ('n','ne','nw')
 y0=Y-14
 put(mat,KEY['linen'],poly=[(left,s1+2),(neck[0]-13,s1-3),(neck[0]+(1 if front else 0),s1+(15 if front else 3)),(neck[0]+14,s1-3),(right,s1+2),(right+4,Y+2),(X+13,Y+8),(X,Y+3),(X-13,Y+9),(left-4,Y+1)])
 # Short plum wrap, offset leather shoulder strap, plain small buckle.
 sy=y0+10
 bend=3 if d in ('e','se','nw') else -2 if d in ('w','sw','ne') else 0
 put(mat,KEY['sash'],poly=[(left-2,sy+bend),(X,sy+2),(right+2,sy-bend),(right+2,sy+8-bend),(X,sy+11),(left-2,sy+8+bend)])
 knot=X+(9 if d in ('e','se','sw','s') else 0)
 if front or d in ('e','w'):
  put(mat,KEY['sash'],poly=[(knot-3,sy+4),(knot+4,sy+5),(knot+7,sy+15),(knot+3,sy+19),(knot,sy+11),(knot-6,sy+16)])
 # Stitch along wrap edge is painted into the vest material, not separate gear.
 top=(max(left+6,min(right-6,CX+14 if not back else CX-13)),s1+2)
 bot=(X-14 if not back else X+20,sy+1)
 if d=='e':top,bot=(108,s1+2),(88,sy+2)
 if d=='w':top,bot=(82,s1+2),(105,sy+1)
 put(mat,KEY['strap'],line=[top,((top[0]+bot[0])/2+1,(top[1]+bot[1])/2),bot],width=5)
 if not back:
  tx,ty=(top[0]*.45+bot[0]*.55,top[1]*.45+bot[1]*.55)
  put(mat,KEY['brass'],poly=[(tx,ty-3),(tx+3,ty),(tx,ty+3),(tx-3,ty)])
  put(mat,KEY['strap'],box=(tx-1,ty-1,tx+1,ty+1))
def leg(mat,hip,knee,ankle,toe,full=True):
 y=ankle[1]-13
 put(mat,KEY['pants'],box=(0,hip[1]-12,mat.width,y+3))
 put(mat,KEY['pantsSeam'],line=[(hip[0]+6,hip[1]-6),(knee[0]+5,knee[1]+2),(ankle[0]+5,y+1)],width=1)
 put(mat,KEY['boot'],box=(0,y,mat.width,mat.height))
 put(mat,KEY['bootCuff'],box=(0,y,mat.width,y+3))
 put(mat,KEY['sole'],box=(0,toe[1]+1,mat.width,mat.height))
def arm(mat,el,end,xsign=1,box=True):
 # Wrist band stays above the grip. Hair, arms and fists keep their own skin.
 y=end[1]-21;y1=end[1]-7
 if box:put(mat,KEY['glove'],box=(0,y,mat.width,y1))
 else:put(mat,KEY['glove'],poly=[(end[0]-12,y),(end[0]+10,y-2),(end[0]+11,y1),(end[0]-11,y1+1)])
 put(mat,KEY['gloveSeam'],line=[(end[0]-8,y+1),(end[0]+8,y-1)],width=1)
 put(mat,KEY['gloveSeam'],line=[(end[0]-7,y1),(end[0]+8,y1-2)],width=1)
 put(mat,KEY['gloveSeam'],line=[(end[0]-3,y+3),(end[0]+4,y1-3)],width=1)
def coreFabric(src,d):
 mat=matimg(src.size)
 torso(mat,d)
 a=np.array(mat)
 # Remainder of shorts in the torso layer becomes matching trousers.
 strip=np.array(src.getchannel('A'))
 yy,xx=np.indices(a.shape)
 a[(a==0)&(yy>=LAND[d]['pelvis'][1]-7)&(strip>0)]=KEY['pants']
 return code(src,Image.fromarray(a))
def code(src,mat):
 p=np.asarray(src).astype(np.float32)/255
 lab=np.asarray(mat)
 z=(p[:,:,0]*.27+p[:,:,1]*.53+p[:,:,2]*.20)
 yy,xx=np.indices(z.shape)
 lux=np.clip(.53+.37*z+.033*np.sin(xx*2.7+yy*1.7)+.018*np.cos(xx*1.1-yy*2.2),.49,.95)
 out=np.zeros_like(p)
 for name,vec in M.items():
  b=lab==KEY[name]
  out[b,:3]=lux[b,None]*vec
 out[:,:,3]=p[:,:,3]
 return Image.fromarray(np.uint8(np.clip(out*255+.49,0,255)))
def recover_tex(mesh):
 a=mesh.tex.copy()
 a[:,:,:3]/=np.maximum(.001,a[:,:,3:])
 return Image.fromarray(np.uint8(np.clip(a*255+.49,0,255)))
def tag_limb(mesh,fn):
 src=recover_tex(mesh);mat=matimg(src.size);fn(mat,mesh.joints)
 mask=code(src,mat)
 t=np.array(mask,dtype=np.float32)/255;t[:,:,:3]*=t[:,:,3:]
 mesh.tex=t
# Each copied rig starts from the measured base character. Swap the source
# textures only inside this offline process, leaving the published body intact.
side.core=coreFabric(side.core,'e')
combo.core=side.core
for seg in side.legs:tag_limb(seg,lambda m,j:leg(m,*j))
for seg in side.arms:tag_limb(seg,lambda m,j:arm(m,j[1],j[-1]))
for d,r in diag.rigs.items():
 r.body=coreFabric(r.body,d)
 for seg in r.legs:tag_limb(seg,lambda m,j:leg(m,*j))
 for seg in r.arms:tag_limb(seg,lambda m,j:arm(m,j[1],j[-1]))
for d,r in axis.rigs.items():
 r.body=coreFabric(r.body,d)
 for seg in r.legs:
  tag_limb(seg,lambda m,j:leg(m,*j,(j[-1][0],j[-1][1]+13)))
 for seg in r.arms:tag_limb(seg,lambda m,j:arm(m,j[1],j[-1]))
 for seg in combo.AXARMS[d]:tag_limb(seg,lambda m,j:arm(m,j[1],j[-1]))
def idle_tag(src,d):
 m=LAND[d]
 yy,xx=np.indices((src.height,src.width))
 sideMode=d in ('e','w')
 mat=matimg(src.size)
 # Legs before chest, cuffs after; the static pose uses its measured bare
 # body silhouette rather than a scaled substitute or a different elf.
 L=[m['screen_left'],m['screen_right']]
 for i,a in enumerate(L):
  temp=matimg(src.size)
  leg(temp,*[a[k] for k in ('hip','knee','ankle','toe')])
  t=np.asarray(temp)
  xRef=(a['hip'][0]+a['ankle'][0])/2
  mask=(yy>=a['hip'][1]-12) & (abs(xx-xRef)<(25 if sideMode else 22))
  if not sideMode:
   center=(L[0]['knee'][0]+L[1]['knee'][0])/2
   mask &= (xx<=center if i==0 else xx>center)
  mat.paste(temp,(0,0),Image.fromarray(np.uint8(mask)*255))
 torso(mat,d)
 # The source texture contains the idle arms as well as the torso. Subtract
 # the same hand-painted anatomical arm masks used by the movement rigs so
 # the approved sleeveless cut is not replaced by accidental long sleeves.
 if d in ('e','w'):
  srcArm=side.arm.getchannel('A')
  near=0 if d=='e' else 1
  if d=='w':srcArm=srcArm.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
  exact=np.asarray(srcArm)>105
  armMasks=[]
  for i,q in enumerate(L):
   segment=matimg(src.size)
   k=ImageDraw.Draw(segment)
   wrist=q['wrist'];hand=q['hand']
   k.line([tuple(wrist),tuple(hand)],fill=255,width=14)
   k.ellipse((hand[0]-7,hand[1]-7,hand[0]+7,hand[1]+6),fill=255)
   armMasks.append((np.asarray(segment)>0)|exact if i==near else (np.asarray(segment)>0))
  armPixels=armMasks[near]
 else:
  armPolys=(diag.CFG[d][8] if d in diag.CFG else axis.CFG[d]['arms'])
  armMasks=[]
  for a,b,c,e,poly in armPolys:
   l=matimg(src.size);ImageDraw.Draw(l).polygon(poly,fill=255)
   armMasks.append(np.asarray(l)>0)
  armPixels=armMasks[0]|armMasks[1]
 a=np.array(mat)
 a[armPixels&(yy<195)]=0
 mat=Image.fromarray(a)
 for i,a in enumerate(L):
  band=matimg(src.size)
  arm(band,a['elbow'],a['hand'],box=False)
  mask=np.asarray(band)
  mat.paste(band,(0,0),Image.fromarray(np.uint8((mask>0)&armMasks[i])*255))
 return code(src,mat)
def gait(d,t,f):
 if d in ('e','w'):return side.frame(t,f,flip=d=='w')
 if d in ('n','s'):return axis.frame(d,t,f)
 return diag.frame(d,t,f)
# Native A palette. Low-level charcoal linen, matte hide, red-plum sash.
COLORS={
 'linen':((33,30,33),(81,73,76)), 'strap':((44,26,22),(111,76,53)),
 'sash':((51,25,36),(125,73,91)), 'brass':((94,59,39),(181,130,76)),
 'pants':((29,26,29),(70,64,67)), 'pantsSeam':((44,36,37),(78,69,67)),
 'boot':((37,27,24),(110,73,55)), 'bootCuff':((47,32,28),(118,78,56)),
 'sole':((28,22,22),(49,38,33)), 'glove':((45,28,21),(107,68,46)),
 'gloveSeam':((67,43,29),(153,103,63)),
}
def decode(tag,img):
 pixels=np.array(tag).astype(np.float32)/255
 target=np.array(img).astype(np.float32)/255
 alpha=np.minimum(pixels[:,:,3],target[:,:,3])
 r,g,b=pixels[:,:,:3].transpose(2,0,1)
 maxp=np.maximum(np.maximum(r,g),b)
 mask=(maxp>.13)&(alpha>.15)
 c=(r>=g*1.30)&(b<r*.49)
 p=(g>=r*1.28)&(g>b*1.45)
 k=(b>g*1.40)&(r<b*.53)
 w=~(c|p|k)&(r>g*1.8)&(b>g*1.8)&(np.minimum(r,b)>.49*np.maximum(r,b))
 def mix(hi,lo):
  return np.clip((hi/np.maximum(maxp,.001)-lo)*20,0,1)
 # Use light from the exact published body too; for fabrics soften the
 # anatomy highs enough to read as matte cloth rather than painted skin.
 body=(target[:,:,0]*.26+target[:,:,1]*.58+target[:,:,2]*.16)
 shade=np.clip((maxp-.46)*2.65,.22,.85)*.65+np.clip(body,.10,.9)*.35
 yy,xx=np.indices(r.shape);shade=np.clip(shade+.025*np.sin(1.7*xx+2.9*yy),0.,1.)
 def blend(base,accent,fac):
  x=np.array(COLORS[base]);y=np.array(COLORS[accent]);a=shade[:,:,None]
  x=x[0]+(x[1]-x[0])*a;y=y[0]+(y[1]-y[0])*a
  return x+(y-x)*fac[:,:,None]
 silk=blend('linen','strap',mix(g,.10))
 sash=blend('sash','brass',mix(g,.60))
 lion=np.where((g/np.maximum(r,.001)>.36)[:,:,None],sash,silk)
 specs=[(c,lion),(p,blend('pants','pantsSeam',mix(b,.13))),
   (k,np.where((r/np.maximum(b,.001)>.39)[:,:,None],blend('sole','sole',r),blend('boot','bootCuff',mix(r,.16)))),
   (w,blend('glove','gloveSeam',mix(g,.13)))]
 result=[]
 for use,col in specs:
  # Strongly opaque on covered skin. Do not recolor the background or grow
  # alpha beyond the actual body. A one-pixel transparent gutter is packed.
  op=np.where(mask&use,np.clip(alpha*1.02,0,1),0)
  arr=np.uint8(np.clip(np.dstack((col,op*255))+.49,0,255))
  result.append(Image.fromarray(arr,'RGBA'))
 return result
def cell(atlas,x,y,w,h):return atlas.crop((x,y,x+w,y+h))
def render(task):
 kind,a,b=task;records=[]
 if kind=='gait':
  n,j=a,b;f=n>=8;d=DIR[n%8];idx=j*16+n
  tag=gait(d,j/20,f).crop((32,32,192,256)).resize((80,112),Image.Resampling.LANCZOS)
  src=cell(gaitAtlas,n*80,j*112,80,112);name=f'{kind}/{idx}'
 elif kind=='combo':
  n,j=a,b;d=DIR[n//3];m=n%3;idx=n*21+j
  tag,*_=combo.layers_for(d,m,parameters(j,combo.IMPACTS[m]),False)
  tag=tag.crop((-16,32,240,256)).resize((128,112),Image.Resampling.LANCZOS)
  src=cell(comboAtlas,idx%16*128,idx//16*112,128,112);name=f'{kind}/{idx}'
 else:
  name='base/'+a;bank,d=a.split('/');b0=baseFrames[a]['frame']
  src=cell(baseAtlas,b0['x'],b0['y'],b0['w'],b0['h'])
  if bank=='idle':tag=idle_tag(src,d)
  else:
   natural=gait(d,.5 if bank=='run-b' else 0.,True)
   target=np.array(src.getchannel('A'),dtype=np.float32)
   # The original fallback atlas is registered differently from gait
   # cells. Calibrate only the artwork offset using the existing body.
   def loss(q):
    u,v=q;alpha=np.array(natural.crop((u,v,u+192,v+256)).getchannel('A'),dtype=np.float32)
    return np.mean(np.abs(alpha-target))
   x,y=min(((i,j) for i in range(10,21) for j in range(-10,9)),key=loss)
   tag=natural.crop((x,y,x+192,y+256))
 layers=decode(tag,src)
 if kind=='base':
  layers=[p.resize((96,128),Image.Resampling.LANCZOS) for p in layers]
 for slot,img in zip(SLOTS,layers):
  bbox=img.getbbox()
  assert bbox is not None and (bbox[2]-bbox[0])*(bbox[3]-bbox[1])>=9,(name,slot)
  x,y,x2,y2=bbox
  r=img.crop(bbox);p=np.array(r)
  p[p[:,:,3]<8]=0;r=Image.fromarray(p)
  assert r.getbbox() is not None,(name,slot)
  records.append((f'{slot}/{name}',img.size,(x,y),r.size,r.tobytes()))
 return records
def overview(rows):
 diagSheet=Image.new('RGB',(1408,864),'#25302b')
 dr=ImageDraw.Draw(diagSheet)
 def panel(x,y,name,src,scale=1.40):
  im=src.copy()
  for slot in SLOTS:
   _,shape,xy,sz,raw=rows[f'{slot}/{name}']
   p=Image.new('RGBA',shape);p.paste(Image.frombytes('RGBA',sz,raw),xy)
   if p.size!=im.size:p=p.resize(im.size,Image.Resampling.LANCZOS)
   im.alpha_composite(p)
  if im.height==256:im=im.crop((15,38,177,251))
  scale=1.17 if im.height>150 else 1.8
  im=im.resize((int(im.width*scale),int(im.height*scale)),Image.Resampling.LANCZOS)
  diagSheet.paste(im,(x+(176-im.width)//2,y+20),im);dr.text((x+10,y+6),name,fill='#eed7a1')
 for i,d in enumerate(DIR):
  f=baseFrames[f'idle/{d}']['frame'];panel(i*176,0,'base/idle/'+d,cell(baseAtlas,f['x'],f['y'],192,256))
  n=i+8;j=8;panel(i*176,305,f'gait/{j*16+n}',cell(gaitAtlas,n*80,j*112,80,112))
  j=(i*3+2)*21+13;panel(i*176,575,f'combo/{j}',cell(comboAtlas,j%16*128,j//16*112,128,112))
 diagSheet.save(Path('/tmp/elf-starter-wardrobe-qa.jpg'),quality=93)
def pack(records):
 textures=[];sz=1024
 sheet=Image.new('RGBA',(sz,sz));fs=[];x=y=1;line=0
 def out():
  nonlocal sheet,fs,x,y,line
  if not fs:return
  idx=len(textures);fn=f'layer-{idx}.webp';h=min(sz,y+line+1)
  sheet.crop((0,0,sz,h)).save(OUT/fn,quality=83,method=4,alpha_quality=100)
  textures.append(dict(image=fn,format='RGBA8888',size={'w':sz,'h':h},scale=1,frames=fs))
  sheet=Image.new('RGBA',(sz,sz));fs=[];x=y=1;line=0
 seen={}
 for name,source,sourceXY,part,raw in sorted(records,key=lambda r:(-r[3][1],r[0])):
  w,h=part;key=hashlib.sha1(raw).digest(),w,h
  loc=seen.get(key)
  if loc and loc[0]==len(textures):_,px,py=loc
  else:
   if x+w+1>sz:x=1;y+=line+2;line=0
   if y+h+1>sz:out()
   sheet.paste(Image.frombytes('RGBA',part,raw),(x,y));px,py=x,y
   seen[key]=(len(textures),px,py)
   x+=w+2;line=max(line,h)
  fs.append(dict(filename=name,rotated=False,trimmed=True,sourceSize=dict(zip(('w','h'),source)),spriteSourceSize=dict(zip(('x','y','w','h'),(*sourceXY,w,h))),frame=dict(x=px,y=py,w=w,h=h)))
 out()
 (OUT/'atlas.json').write_text(json.dumps({'textures':textures},separators=(',',':'))+'\n')
 print(len(records),'rendered slot frames',len(textures),'atlases',sum(p.stat().st_size for p in OUT.iterdir()),'bytes')
if __name__=='__main__':
 tasks=[('base',n,0) for n in baseFrames]+[('gait',n,j) for n in range(16) for j in range(20)]+[('combo',n,j) for n in range(24) for j in range(21)]
 if '--quick' in sys.argv:
  tasks=[('base','idle/'+d,0) for d in DIR]+[('gait',n,8) for n in range(8,16)]+[('combo',n*3+2,13) for n in range(8)]
 with ProcessPoolExecutor(max_workers=5) as pool:
  records=[r for group in pool.map(render,tasks,chunksize=4) for r in group]
 overview({r[0]:r for r in records})
 if '--quick' not in sys.argv:pack(records)
