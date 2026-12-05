"""Pack exact transparent wardrobe drawings at native sprite-atlas resolution."""
import base64,json,struct,sys
from pathlib import Path
from PIL import Image,ImageChops
SOURCE=Path(sys.argv[1])
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[2]) if len(sys.argv)>2 else ROOT
DIR=OUT/'assets/equipment/warrior-linen/gait'
DIR.mkdir(parents=True,exist_ok=True)
JS=OUT/'js/characters'
JS.mkdir(parents=True,exist_ok=True)
SIZE=1536;PAGE=0
sheet=Image.new('RGBA',(SIZE,SIZE))
x=y=row=0;cells=[]
def flush():
 global PAGE,sheet,x,y,row
 if y+row==0:return
 sheet.crop((0,0,SIZE,y+row)).save(DIR/f'page-{PAGE}.webp',quality=78,alpha_quality=100,method=6,exact=False)
 PAGE+=1;sheet=Image.new('RGBA',(SIZE,SIZE));x=y=row=0
def add(im):
 global x,y,row
 box=im.getbbox() or (0,0,1,1)
 a,b,c,d=box
 w,h=c-a,d-b
 if x+w+2>SIZE:x=0;y+=row;row=0
 if y+h+2>SIZE:flush()
 sheet.paste(im.crop(box),(x+1,y+1))
 cells.append(struct.pack('<7H',PAGE,x+1,y+1,w,h,a,b))
 x+=w+2;row=max(row,h+2)
# Sort by height and visual size to minimize transparent gutters. Record the
# frame-lookup array in stable logical pose/slot order instead of image order.
poses=[]
for armed,samples in [('armed',24),('plain',40)]:
 for d in range(8):
  for n in range(samples*2):
   f=d*145+97+n if armed=='armed' else 16+d*80+n
   for slot in ('pants','boots','chest','gloves'):
    im=Image.open(SOURCE/f'{armed}-{f}-{slot}.png').convert('RGBA')
    assert im.size==(100,112)
    box=im.getbbox()
    poses.append((im,0 if not box else box[3]-box[1]))
parts={}
for i in sorted(range(len(poses)),key=lambda i:-poses[i][1]):
 add(poses[i][0])
 parts[i]=cells[-1]
flush()
encoded=base64.b64encode(b''.join((parts[i] for i in range(len(poses))))).decode()
(JS/'warriorLinenGaitData.js').write_text(f'// Generated with pack_linen_gait.py.\nexport const WARRIOR_LINEN_GAIT_PAGES={PAGE};\nexport const warriorLinenGaitData={json.dumps(encoded)};\n')
print(f'{len(poses)} transparent gait frames / {PAGE} pages / {sum(p.stat().st_size for p in DIR.glob("*.webp"))+len(encoded):,} bytes')
