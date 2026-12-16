"""Pack base strikes separately from skill poses for independent testing."""
from cast_poses import *
from export_gait import Atlas,R,ASSET,ProcessPoolExecutor,base64,json
from pathlib import Path
import export_gait as gait
import sys
import struct
ROWS=12
DIR=ASSET/'mage-combo'
def generate(z):
 d,i,f=z
 track=BASIC[i]
 # The impact frame is exact 2/3 through this normalized sequence.
 t=(f/7*.64 if f<=7 else .64+(f-7)/4*.36)
 im,arms,legs,hip,neck,theta,right=animated(d,track,t)
 a=[neck+v((0,-27)),neck,hip]
 a.extend(v(arms[j][key])for key in ('shoulder','elbow','hand')for j in(right,1-right))
 a.extend(v(legs[j][key])for key in ('hip','knee','toe','ankle')for j in(right,1-right))
 points=np.asarray(a)-v((96,246))
 c=Image.new('RGBA',(192,262));c.alpha_composite(im.crop((0,0,192,262)))
 return c.resize((96,131),Image.Resampling.LANCZOS).tobytes(),np.asarray(np.round(points*4),dtype='<i2').tobytes()+struct.pack('<h',round(theta*8192))
def main():
 DIR.mkdir(parents=True,exist_ok=True)
 gait.DIR=DIR
 a=Atlas();dat=bytearray()
 jobs=[(d,i,f)for d in D for i in range(len(BASIC))for f in range(ROWS)]
 with ProcessPoolExecutor(max_workers=8)as pool:
  for i,(plain,b)in enumerate(pool.map(generate,jobs,chunksize=8)):
   a.add(str(i),Image.frombytes('RGBA',(96,131),plain));dat+=b
 a.flush()
 (DIR/'atlas.json').write_text(json.dumps({'textures':a.pages},separators=(',',':'))+'\n')
 (R/'js/characters/animations/mageComboFrames.js').write_text('export const mageComboFrames='+json.dumps(base64.b64encode(dat).decode())+';\n')
 print(len(jobs),'Mage basic action poses')
if __name__=='__main__':main()
