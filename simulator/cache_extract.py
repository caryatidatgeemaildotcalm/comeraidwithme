"""Read local LIVE cache and export static meshes. Python 3, standard library."""
import argparse,bz2,gzip,json,struct,zipfile,io,colorsys
from pathlib import Path
class Cache:
 def __init__(self,path):
  self.z=zipfile.ZipFile(path) if path.is_file() else None
  self.path=path; self.prefix=next((n.rsplit('/',1)[0]+'/' for n in self.z.namelist() if n.endswith('LIVE/main_file_cache.dat2')),None) if self.z else None
  self.dat=io.BytesIO(self.read('dat2')) if self.z else (path/'main_file_cache.dat2').open('rb'); self.indices={}
 def read(self,s):
  return self.z.read(self.prefix+'main_file_cache.'+s) if self.z else (self.path/('main_file_cache.'+s)).read_bytes()
 def group(self,i,g):
  if i not in self.indices:self.indices[i]=self.read('idx'+str(i))
  b=self.indices[i][g*6:g*6+6]; n=int.from_bytes(b[:3],'big'); s=int.from_bytes(b[3:],'big'); out=bytearray(); p=0
  if not n or not s:raise ValueError(f'Missing group {i}/{g}')
  while len(out)<n:
   self.dat.seek(s*520); k=4 if g>65535 else 2; h=self.dat.read(k+6)
   if len(h)!=k+6 or int.from_bytes(h[:k],'big')!=g or int.from_bytes(h[k:k+2],'big')!=p or h[-1]!=i:raise ValueError('Invalid sector chain')
   s=int.from_bytes(h[k+2:k+5],'big'); count=min(520-len(h),n-len(out)); chunk=self.dat.read(count)
   if len(chunk)!=count:raise ValueError('Truncated sector')
   out.extend(chunk); p+=1
  t=out[0]; l=int.from_bytes(out[1:5],'big')
  if t==0:return bytes(out[5:5+l])
  if t==1:r=bz2.decompress(b'BZh1'+out[9:9+l])
  elif t==2:r=gzip.decompress(out[9:9+l])
  else:raise ValueError(f'Unsupported compression {t}')
  if len(r)!=int.from_bytes(out[5:9],'big'):raise ValueError('Length mismatch')
  return r
class Cursor:
 def __init__(self,b,p):self.b=b;self.p=p
 def u8(self):v=self.b[self.p];self.p+=1;return v
 def u16(self):v=struct.unpack_from('>H',self.b,self.p)[0];self.p+=2;return v
 def smart(self):return self.u8()-64 if self.b[self.p]<128 else self.u16()-49152

def decode(b,id,include_groups=False,include_textures=False):
 sig=b[-2:]; modern=sig in (b'\xff\xff',b'\xff\xfd'); skeletal=sig in (b'\xff\xfe',b'\xff\xfd'); footer=26 if modern and skeletal else 23 if modern or skeletal else 18
 f=Cursor(b,len(b)-footer); nv,nt,tex=f.u16(),f.u16(),f.u8(); flags,priority,alpha,skin=f.u8(),f.u8(),f.u8(),f.u8(); materials=f.u8() if modern else 0; vs=f.u8(); bones=f.u8() if skeletal else 0; lx,ly,lz,li=f.u16(),f.u16(),f.u16(),f.u16(); ti=f.u16() if modern else 0; sk=f.u16() if skeletal else nv*vs
 p=tex if modern else 0
 def take(n):
  nonlocal p
  c=Cursor(b,p);p+=n;return c
 vf=take(nv)
 if modern:ft=take(nt if flags&1 else 0)
 typ=take(nt); take(nt if priority==255 else 0);face_data=take(nt if skin else 0)
 if not modern:ft=take(nt if flags else 0)
 vertex_data=take(sk); al=take(nt if alpha else 0); inds=take(li)
 if modern:mt=take(nt*2 if materials else 0);tc=take(ti)
 col=take(nt*2)
 if not modern:tri=take(tex*6)
 x,y,z=take(lx),take(ly),take(lz)
 if include_textures:
  if modern:tri=take(b[:tex].count(0)*6)
  texture_triangles=[None if modern and b[i] else [tri.u16(),tri.u16(),tri.u16()] for i in range(tex)]
  face_textures={}
 if p>len(b)-footer:raise ValueError('Invalid offsets')
 verts=[];v=[0,0,0]
 for _ in range(nv):
  mask=vf.u8()
  for j,c in enumerate((x,y,z)):
   if mask&(1<<j):v[j]+=c.smart()
  verts.append(v.copy())
 faces=[];a=c=d=last=0
 for _ in range(nt):
  t=typ.u8()
  if t==1:a=last+inds.smart();c=a+inds.smart();d=c+inds.smart()
  elif t==2:c=d;d=last+inds.smart()
  elif t==3:a=d;d=last+inds.smart()
  elif t==4:a,c=c,a;d=last+inds.smart()
  else:raise ValueError('Invalid face opcode')
  last=d
  if not all(0<=q<nv for q in (a,c,d)):raise ValueError('Invalid vertex index')
  color=col.u16()
  if modern:
   material=mt.u16()-1 if materials else -1
   textured=material>=0
   if include_textures and textured:
    coordinate=tc.u8()-1 if tex else -1
  else:
   flags_byte=ft.u8() if flags else 0
   textured=bool(flags_byte&2)
   if include_textures and textured:
    material=color
    coordinate=flags_byte>>2
  if include_textures and textured:
   basis=texture_triangles[coordinate] if 0<=coordinate<len(texture_triangles) else None
   face_textures[len(faces)]=[material,basis]
  faces.append([a,c,d,color,al.u8() if alpha else 0,int(textured)])
 model=dict(id=id,vertices=verts,faces=faces,signature=sig.hex())
 if include_textures and face_textures:model['textures']=face_textures
 if include_groups:
  model['groups']=[vertex_data.u8() for _ in range(nv)] if vs else [-1]*nv
  if bones:
   model['weights'] = [[(vertex_data.u8(), vertex_data.u8()) for _ in range(vertex_data.u8())]
                       for _ in range(nv)]
  model['faceGroups']=[face_data.u8() for _ in range(nt)] if skin else [-1]*nt
 return model

def main():
 p=argparse.ArgumentParser();p.add_argument('cache',type=Path);p.add_argument('--models',nargs='+',type=int,default=[12076,12075,12074,12077]);p.add_argument('--output',type=Path,default=Path(__file__).parent/'assets'/'mole.json');a=p.parse_args();c=Cache(a.cache); models=[decode(c.group(7,m),m) for m in a.models];a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_text(json.dumps({'models':models},separators=(',',':')));print([(m['id'],len(m['vertices']),len(m['faces'])) for m in models])
if __name__=='__main__':main()
