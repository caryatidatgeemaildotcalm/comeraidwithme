"""Post-process rendered fire with 1:4 Perlin opacity modulation.
Run BUILD-TORCH.py first for unmodified frames."""
from pathlib import Path
from PIL import Image,ImageSequence
import numpy as np
root=Path(__file__).resolve().parent/'boss-atlas'/'icons'
source=root/'flame-realistic.webp'
with Image.open(source) as im:
 frames=[np.asarray(f.convert('RGBA')).copy() for f in ImageSequence.Iterator(im)]
 duration=im.info.get('duration',40)
H,W=frames[0].shape[:2];N=len(frames)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
rng=np.random.default_rng(713)
def gradient_grid(period):
 a=rng.normal(size=(32,32,period,3)).astype(np.float32)
 return a/np.maximum(1e-6,np.linalg.norm(a,axis=-1,keepdims=True))
def perlin(x,y,t,grad):
 xi=np.floor(x).astype(np.int32);yi=np.floor(y).astype(np.int32);ti=np.floor(t).astype(np.int32)
 dx=x-xi;dy=y-yi;dt=t-ti
 fade=lambda q:q*q*q*(q*(q*6-15)+10)
 u,v,w=fade(dx),fade(dy),fade(dt);total=np.zeros_like(x)
 for ax in (0,1):
  for ay in (0,1):
   for at in (0,1):
    g=grad[(xi+ax)%32,(yi+ay)%32,(ti+at)%grad.shape[2]]
    dot=g[...,0]*(dx-ax)+g[...,1]*(dy-ay)+g[...,2]*(dt-at)
    total+=dot*(u if ax else 1-u)*(v if ay else 1-v)*(w if at else 1-w)
 return total
gradients=[gradient_grid(4),gradient_grid(8),gradient_grid(16)]
out=[]
for i,frame in enumerate(frames):
 noise=np.zeros((H,W),dtype=np.float32)
 for octave,(grad,amp) in enumerate(zip(gradients,[1.,.46,.22])):
  f=2**octave;phase=i/N*grad.shape[2]
  x=xx/W*5*f+2.31;y=yy/H*6*f+phase+3.13
  noise+=amp*perlin(x,y,np.full_like(x,phase),grad)
 # Map signed noise to [0,1]. One part mask to four parts existing opacity.
 # Multiplying the existing alpha keeps transparent pixels transparent.
 opacity_mask=np.clip(.5+noise*.87,0,1)
 alpha=frame[:,:,3].astype(np.float32)
 frame[:,:,3]=np.uint8(np.round(alpha*(.8+.2*opacity_mask)))
 out.append(Image.fromarray(frame,'RGBA'))
out[0].save(source,save_all=True,append_images=out[1:],duration=duration,loop=0,quality=92,method=4)
alt=out[37:]+out[:37]
alt[0].save(root/'flame-realistic-alt.webp',save_all=True,append_images=alt[1:],duration=duration,loop=0,quality=90,method=4)
out[0].save(root/'flame-realistic-static.png')
print('Rendered',N,'frames at',W,H,'with 1:4 Perlin opacity modulation')
