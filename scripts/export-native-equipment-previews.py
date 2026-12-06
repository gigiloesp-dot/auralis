"""Pack only the approved front idle source frames, before runtime gait reduction."""
from pathlib import Path
import json
import sys
from PIL import Image

root=Path(__file__).resolve().parents[1]
cannon=root/'scripts/cannoneer-rig'
warrior=root/'scripts/swordsman-rig'
sys.path[:0]=[str(cannon),str(warrior/'greatsword'),str(warrior),str(root/'scripts/assassin-rig')]
from carry_poses import ARMS
from export_dressed import exact
from all_angles_preview import CW,CH,C_OFF,art_pose,clean_waist
from greatsword_preview import v
from left_grip_game_preview import render_display_sword
from math import cos,sin

def cannon_frame(source):
 out=Image.new('RGBA',(192,262))
 out.alpha_composite(source)
 return out

def sword_frames():
 d='s'
 body,hands,pos,angle,length,_=art_pose(d)
 body=clean_waist(body,d)
 off=tuple(map(int,C_OFF))
 unarmed=Image.new('RGBA',(CW,CH));unarmed.alpha_composite(body,off)
 hand=Image.new('RGBA',(CW,CH));hand.alpha_composite(hands[0],off)
 armed=Image.new('RGBA',(CW,CH))
 render_display_sword(armed,pos['rightHand']+C_OFF,v((cos(angle),sin(angle))),length,d,1)
 armed.alpha_composite(body,off)
 return {k:pic.crop((-2,0,438,310)) for k,pic in dict(swordArmed=armed,swordClean=unarmed,swordHand=hand).items()}

images={'cannonArmed':cannon_frame(ARMS['s']),'cannonStarter':cannon_frame(exact('s'))}
images.update(sword_frames())
page=Image.new('RGBA',(1024,640))
x=y=1
row=0
frames={}
for key,source in images.items():
 a,b,c,d=source.getbbox()
 w,h=c-a,d-b
 if x+w+1>page.width:
  x=1;y+=row+1;row=0
 page.alpha_composite(source.crop((a,b,c,d)),(x,y))
 frames[key]={
  'frame':dict(x=x,y=y,w=w,h=h),'rotated':False,'trimmed':True,
  'spriteSourceSize':dict(x=a,y=b,w=w,h=h),'sourceSize':dict(w=source.width,h=source.height)
 }
 x+=w+2;row=max(row,h+1)
output=root/'assets/ui/equipment-preview'
output.mkdir(parents=True,exist_ok=True)
page.crop((0,0,page.width,y+row)).save(output/'native-idle.webp',lossless=True,method=6)
(output/'native-idle.json').write_text(json.dumps({'frames':frames},separators=(',',':'))+'\n')
