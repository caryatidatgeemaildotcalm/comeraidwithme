"""Generate an original seamless, transparent flame animation offline."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
W,H=96,128;N=90
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
x=(xx-W/2)/(W/2); y=(H-1-yy)/(H-1)
rng=np.random.default_rng(19)
# Band-limited turbulent field, advected upwards. Integer temporal harmonics
# give a seamless loop while independent phases break obvious repetition.
harm=[]
for octave in range(4):
 for j in range(5):
  f=2**octave
  harm.append((rng.uniform(2,6)*f,rng.uniform(2,6)*f,rng.integers(1,5)*f,rng.uniform(0,2*np.pi),.33*(.52**octave)))
def noise(x,y,t):
 out=np.zeros_like(x)
 for fx,fy,ft,p,a in harm:
  out+=a*np.sin(fx*x+fy*y-ft*t+p)
 return out
def smooth(a,b,v):
 u=np.clip((v-a)/(b-a),0,1)
 return u*u*(3-2*u)
frames=[]
for i in range(N):
 t=2*np.pi*i/N
 n=noise(x,y,t)
 n2=noise(x+1.4,y*1.15,t+.7)
 # Main body: broad at the base, narrow and turbulent as it rises.
 centre=.09*np.sin(t*2+y*5)+.06*np.sin(t*3-y*9)+(.10+.19*y)*n2
 width=.37*(1-y)**.64+.021
 envelope=1-(np.abs(x-centre)/(width+1e-5))
 front=.91+.045*np.sin(t*3+.2)+.035*np.sin(t*5+2)+.10*n2
 density=smooth(-.26,.35,envelope+.49*n-0.20*y)*smooth(0,.10,y)*smooth(0,.13,front-y)
 # Two thin tongues detach from the core; rising turbulent eddies.
 for side,p in [(-1,1.5),(1,4.1)]:
  top=.58+.10*np.sin(t*2+p)+.11*np.sin(t*4+p*.6)
  c=side*(.19+.10*y)+.10*np.sin(y*9-t*3+p)+.13*n2
  w=.15*(1-np.minimum(y/top,1))**.62+.015
  tongue=smooth(-.30,.40,1-np.abs(x-c)/w+.45*n)*smooth(.04,.20,y)*smooth(0,.12,top-y)
  density=np.maximum(density,tongue*.72)
 # Small dark voids produce irregular tearing in the upper flame.
 density*=1-smooth(.38,.72,n2)*smooth(.22,.8,y)*.72
 # Blackbody-inspired heat ramp: amber edge, orange body, golden core,
 # small near-white region at the base. Translucent shell softens edges.
 heat=np.clip(.12+density*.54+(1-y)*.19+.14*n+.17*np.exp(-((x-centre)/(.11+.035*(1-y)))**2),0,1)
 stops=np.array([0,.23,.48,.69,.86,1.0])
 palette=np.array([[80,10,2],[174,22,3],[245,65,4],[255,139,20],[255,222,91],[255,249,211]])
 cols=np.stack([np.interp(heat,stops,palette[:,c]) for c in range(3)],-1)
 alpha=np.clip(density**1.23*(.94+.06*n),0,1)
 alpha*=smooth(0,.045,y)*smooth(0,.025,1-y)
 a=np.uint8(np.clip(alpha*255,0,255))
 frames.append(Image.fromarray(np.dstack((np.uint8(cols),a)),'RGBA'))
out=Path(__file__).resolve().parent/'boss-atlas'/'icons'/'flame-realistic.webp'
frames[0].save(out,save_all=True,append_images=frames[1:],duration=40,loop=0,quality=91,method=4,lossless=False)
offset=frames[31:]+frames[:31]
offset[0].save(out.with_name('flame-realistic-alt.webp'),save_all=True,append_images=offset[1:],duration=40,loop=0,quality=88,method=4,lossless=False)
frames[0].save(out.with_name('flame-realistic-static.png'))
sheet=Image.new('RGB',(W*6,H),(28,31,38))
for j,k in enumerate([0,15,30,45,60,75]):sheet.paste(frames[k],(j*W,0),frames[k])
sheet.resize((W*6*2,H*2)).save('/tmp/flame-contact.png')
print(out,out.stat().st_size,Image.open(out).n_frames)
