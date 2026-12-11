"""Pack eight-direction Mage skill gestures and matching staff sockets."""
import struct
from cast_poses import *
from skill_tracks import TRACKS
from export_gait import Atlas,R,ASSET,ProcessPoolExecutor,base64,json
import export_gait as gait

N=10
W0,H0=72,98
DIR=ASSET/'mage-skills'
def generate(z):
 d,i,f=z
 # Keep the action accents continuous through the clip and include endpoints.
 t=f/(N-1)
 im,arms,legs,hip,neck,theta,right=animated(d,TRACKS[i],t)
 a=[neck+v((0,-27)),neck,hip]
 a.extend(v(arms[j][key])for key in ('shoulder','elbow','hand')for j in(right,1-right))
 a.extend(v(legs[j][key])for key in ('hip','knee','toe','ankle')for j in(right,1-right))
 c=Image.new('RGBA',(192,262));c.alpha_composite(im.crop((0,0,192,262)))
 points=np.asarray(a)-v((96,246))
 return c.resize((W0,H0),Image.Resampling.LANCZOS).tobytes(),np.asarray(np.round(points*4),dtype='<i2').tobytes()+struct.pack('<h',round(theta*8192))
def main():
 DIR.mkdir(parents=True,exist_ok=True)
 gait.DIR=DIR
 a=Atlas();dat=bytearray()
 jobs=[(d,i,f)for i in range(len(TRACKS))for d in D for f in range(N)]
 with ProcessPoolExecutor(max_workers=8)as pool:
  for i,(plain,b)in enumerate(pool.map(generate,jobs,chunksize=8)):
   a.add(str(i),Image.frombytes('RGBA',(W0,H0),plain));dat+=b
 a.flush()
 (DIR/'atlas.json').write_text(json.dumps({'textures':a.pages},separators=(',',':'))+'\n')
 (R/'js/characters/animations/mageSkillFrames.js').write_text('export const mageSkillFrames='+json.dumps(base64.b64encode(dat).decode())+';\n')
 print(len(jobs),'Mage skill action poses')
if __name__=='__main__':main()
