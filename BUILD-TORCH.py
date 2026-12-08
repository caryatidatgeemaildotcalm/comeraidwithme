"""Original offline-rendered volumetric torch flame. Seamless turbulent animation."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image
W,H=112,160;N=100
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);x=(xx-W/2)/(W/2);y=(H-1-yy)/(H-1)
rng=np.random.default_rng(832)
# Periodic temporal noise fields, with independent frequencies at each scale.
# Spatially advected along an upward flow; all temporal coordinates wrap.
fields=[rng.random((16,16,20),dtype=np.float32) for _ in range(5)]
def noise(x,y,z,t,shift=0):
 out=np.zeros_like(x);amp=0.5
 for o,g in enumerate(fields):
  f=2**o
  # Large-scale turbulence changes slowly; fine folds move more quickly.
  coords=[(x*2.1*f+z*1.8*f+3.3+shift*2.1)%16,(y*2.9*f+z*.6*f+6.1-t*20/(2*np.pi)*(o+1))%16,np.full_like(x,(t/(2*np.pi)*20*(o+1)+shift*3.1)%20)]
  out+=amp*(map_coordinates(g,coords,order=1,mode='grid-wrap')*2-1)
  amp*=.56
 return out
def smooth(a,b,v):
 u=np.clip((v-a)/(b-a),0,1);return u*u*(3-2*u)
frames=[]
for i in range(N):
 t=2*np.pi*i/N
 rgb=np.zeros((H,W,3),np.float32);alpha=np.zeros((H,W),np.float32)
 # Composite several independently warped depth slices back to front.
 for z in np.linspace(1,-1,7):
  n=noise(x,y,z,t,0);n2=noise(x,y,z,t,2)
  center=.10*np.sin(t*2+y*6+z)+.04*np.sin(t*5-y*13)+(.15+.40*y)*n2
  width=(.48*(1-y)**.75+.018)*np.sqrt(max(.10,1-z*z*.76))
  height=.79+.12*np.sin(t*3+z*2)+.055*np.sin(t*7+z)+.20*n
  # Shape is repeatedly pinched and torn by the turbulent flow.
  envelope=1-np.abs(x-center)/(width+1e-5)
  edge=envelope+.85*n-.15*y
  den=smooth(-.16,.42,edge)*smooth(.025,.105,y)*smooth(0,.13,height-y)
  # Rising secondary flame tongues and curling eddies.
  for sign,phase in [(-1,.8),(1,3.6)]:
   th=.45+.19*np.sin(t*2+phase+z)+.12*np.sin(t*5+phase)+.23*n2
   c=sign*(.19+.17*y)+.11*np.sin(y*10-t*2+phase+z)+.35*n
   w=.19*np.maximum(0,1-y/np.maximum(th,.15))**.6+.015
   d=smooth(-.35,.28,1-np.abs(x-c)/w+.8*n2)*smooth(.035,.12,y)*smooth(0,.13,th-y)
   den=np.maximum(den,d*.83)
  # Folded flame fronts: dark rolls alternating with thin radiant sheets.
  folds=noise(x+.23*n2,y+.12*n,z,t,4)
  ridge=np.exp(-((folds+.085)/(.10+.06*(1-y)))**2)
  den*=.38+.62*smooth(-.27,.22,folds)
  heat=np.clip(.12+.60*den+.31*(1-y)+.22*ridge+.12*n,0,1)
  heat*=.80+.20*smooth(.0,.4,den)
  stops=np.array([0,.24,.44,.61,.77,.89,1])
  pal=np.array([[43,4,1],[122,13,1],[218,42,2],[255,86,5],[255,156,21],[255,218,84],[255,250,213]],np.float32)/255
  col=np.stack([np.interp(heat,stops,pal[:,j]) for j in range(3)],-1)
  # Transparent flame surface, colored emission with a compact bright core.
  a=np.clip(den**1.60*(.20+.21*ridge),0,.47)
  rgb=col*a[...,None]+rgb*(1-a[...,None]);alpha=a+alpha*(1-a)
 straight=rgb/np.maximum(alpha[...,None],1e-6)
 # Subtle bloom from hottest volume, without making edges opaque.
 glow=gaussian_filter(alpha*np.maximum(0,straight[:,:,0]-.50),sigma=1.6)*.11
 glowcol=np.array([1,.42,.04]);rgb=rgb+glow[...,None]*glowcol*(1-alpha[...,None]);alpha=alpha+glow*(1-alpha)
 straight=rgb/np.maximum(alpha[...,None],1e-6)
 a=np.uint8(np.clip(alpha*255,0,255));c=np.uint8(np.clip(straight*255,0,255))
 frames.append(Image.fromarray(np.dstack((c,a)),'RGBA'))
out=Path(__file__).resolve().parent/'boss-atlas'/'icons'/'flame-realistic.webp'
frames[0].save(out,save_all=True,append_images=frames[1:],duration=40,loop=0,quality=90,method=4)
offset=frames[37:]+frames[:37]
offset[0].save(out.with_name('flame-realistic-alt.webp'),save_all=True,append_images=offset[1:],duration=40,loop=0,quality=88,method=4)
frames[0].save(out.with_name('flame-realistic-static.png'))
sheet=Image.new('RGB',(W*5,H),(28,31,38))
for j,k in enumerate([0,20,40,60,80]):sheet.paste(frames[k],(j*W,0),frames[k])
sheet.resize((W*10,H*2)).save('/tmp/torch-contact.png')
print(out.stat().st_size,Image.open(out).n_frames)
