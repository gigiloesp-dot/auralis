"""Export the approved sword demonstration at game's registered pixel scale."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.extend(map(str,(ROOT/"swordsman-rig",ROOT/"assassin-rig")))
from left_grip_game_preview import *
from pathlib import Path
import base64,json,struct
from carry_pose_user import FIELDS,forearm_only
from all_angles_preview import clean_waist
OUT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path.cwd()
SAMPLES=24;ATTACK=ANGLE_N;MAX=2048
CROP=(-2,0,438,310);SIZE=(220,155)
FLOORS=(248,247,247,247,248,247,246,247)
DIR=OUT/'swordsman-greatsword'
DIR.mkdir(parents=True,exist_ok=True)
def points(d,m,t):
 rig=RIGS[d];ri=RIGHT[d]
 if t<=.085 or t>=.96:return art_pose(d)[2]
 h,u,L,loc,lean,grip,arms,err,depths,carry=reposed(d,m,t)
 neck=loc+rotate(rig.neck-rig.pelvis,lean)
 legs=[tuple(p+off+(loc-rig.pelvis)*(1 if j==0 else .55 if j==1 else 0) for j,p in enumerate(seg.j)) for seg,off in zip(rig.legs,rig.legOffsets)]
 return dict(zip(FIELDS,[neck+v((0,-28)),neck,loc]+[arms[i][j] for j in range(3) for i in (ri,1-ri)]+[legs[i][j] for j in (0,1,3,2) for i in (ri,1-ri)]))
def job(row):
 name,d,mode,k=row
 if mode<3:
  t=k/(ATTACK-1);img,err=render_repaired(d,mode,t,ground=False)
  assert err<1e-5
  pos=points(d,mode,t)
 else:
  phase=k/SAMPLES if mode>3 else None
  body,masks,pos,angle,length,_=art_pose(d,phase,mode==5)
  body=clean_waist(body,d);u=v((cos(angle),sin(angle)))
  img=Image.new('RGBA',(CW,CH));off=tuple(map(int,C_OFF))
  if d not in ('n','nw','ne'):render_display_sword(img,pos['rightHand']+C_OFF,u,length,d,1)
  img.alpha_composite(body,off)
  if d in ('n','nw','ne'):
   render_display_sword(img,pos['rightHand']+C_OFF,u,length,d,1)
   img.alpha_composite(masks[0],off)
 bbox=img.getbbox()
 if bbox[0]==0 or bbox[2]==CW or bbox[1]==0 or bbox[3]==CH:raise ValueError((row,bbox))
 floor=FLOORS[D.index(d)]
 # Keep the source feet and center at the original 224px calibration.
 data=[round(q*4) for key in FIELDS for q in (pos[key][0]-112,pos[key][1]-floor)]
 img=img.crop(CROP).resize(SIZE,Image.Resampling.LANCZOS)
 return name,img.tobytes(),struct.pack('<34h',*data)
class Pack:
 def __init__(self):self.pages=[];self.new()
 def new(self):
  self.image=Image.new('RGBA',(MAX,MAX));self.x=self.y=self.row=0;self.frames=[]
 def flush(self):
  if not self.frames:return
  name=f'page-{len(self.pages)}.webp'
  self.image.crop((0,0,MAX,self.y+self.row)).save(DIR/name,quality=88,alpha_quality=100,method=4)
  self.pages.append(dict(image=name,format='RGBA8888',scale=1,size=dict(w=MAX,h=self.y+self.row),frames=self.frames));self.new()
 def add(self,name,img):
  a,b,c,d=img.getbbox();w,h=c-a,d-b
  if self.x+w+2>MAX:self.x=0;self.y+=self.row;self.row=0
  if self.y+h+2>MAX:self.flush()
  x,y=self.x+1,self.y+1
  self.image.paste(img.crop((a,b,c,d)),(x,y))
  self.frames.append(dict(filename=name,rotated=False,trimmed=True,sourceSize=dict(w=SIZE[0],h=SIZE[1]),spriteSourceSize=dict(x=a,y=b,w=w,h=h),frame=dict(x=x,y=y,w=w,h=h)))
  self.x+=w+2;self.row=max(self.row,h+2)
def main():
 rows=[]
 for d in D:
  for mode,count in enumerate((ATTACK,ATTACK,ATTACK,1,SAMPLES,SAMPLES)):
   rows.extend((str(len(rows)),d,mode,k) for k in range(count))
 p=Pack();data=[]
 with ProcessPoolExecutor(max_workers=8) as pool:
  for name,raw,record in pool.map(job,rows,chunksize=4):
   p.add(name,Image.frombytes('RGBA',SIZE,raw));data.append(record)
 p.flush()
 (DIR/'atlas.json').write_text(json.dumps(dict(textures=p.pages),separators=(',',':'))+'\n')
 (OUT/'swordsmanGreatswordFrames.js').write_text('export const swordsmanGreatswordFrames='+json.dumps(base64.b64encode(b''.join(data)).decode())+';\n')
 print(len(rows),'verified poses',len(p.pages),'pages')
if __name__=='__main__':main()
