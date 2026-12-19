"""Render local OSRS item inventory icons from cache item and model definitions."""
import argparse
import colorsys
import json
import math
import struct
import zlib
from functools import lru_cache
from pathlib import Path

from cache_archives import ArchiveReader
from cache_extract import Cache, decode


def item_icon_fields(data):
    fields = {'model': -1, 'zoom': 2000, 'xan': 0, 'yan': 0, 'zan': 0, 'xoff': 0, 'yoff': 0,
              'resize': [128, 128, 128], 'ambient': 0, 'contrast': 0, 'recolors': {},
              'femaleModels': [-1, -1, -1], 'femaleOffset': 0, 'hideSlots': [], 'retextures': {}, 'linkedItem': -1, 'name': ''}
    pos = 0
    while pos < len(data):
        op = data[pos]; pos += 1
        if not op: break
        if op in (1, 4, 5, 6, 7, 8, 95, 110, 111, 112):
            if pos + 2 > len(data): break
            value = struct.unpack_from('>H', data, pos)[0]; pos += 2
            if op == 1: fields['model'] = value
            elif op == 4: fields['zoom'] = value
            elif op == 5: fields['xan'] = value
            elif op == 6: fields['yan'] = value
            elif op == 7: fields['xoff'] = value - 65536 if value > 32767 else value
            elif op == 8: fields['yoff'] = value - 65536 if value > 32767 else value
            elif op == 95: fields['zan'] = value
            else: fields['resize'][op - 110] = value
        elif op == 44:
            if pos + 4 > len(data): break
            fields['model'] = struct.unpack_from('>I', data, pos)[0]; pos += 4
        elif op in (2, 3, 9, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39):
            end=data.find(b'\0',pos)
            if end<0:break
            if op==2: fields['name']=data[pos:end].decode('cp1252',errors='replace')
            pos=end+1
        elif op == 12:
            pos+=4
        elif op in (11, 15, 16, 65, 160, 251):
            pass
        elif op == 40:
            if pos>=len(data):break
            count=data[pos];pos+=1
            for _ in range(count):
                if pos+4>len(data):break
                old,new=struct.unpack_from('>HH',data,pos);pos+=4;fields['recolors'][old]=new
        elif op == 41:
            count=data[pos];pos+=1
            for _ in range(count):
                old,new=struct.unpack_from('>HH',data,pos);pos+=4
                fields['retextures'][old]=new
        elif op in (113, 114):
            value = struct.unpack_from('b', data, pos)[0]
            fields['ambient' if op == 113 else 'contrast'] = value if op == 113 else value * 5
            pos += 1
        elif op in (14,27):
            fields['hideSlots'].append(data[pos]);pos+=1
        elif op in (13,42,115):pos+=1
        elif op in (25,48):
            length=2 if op==25 else 4
            fields['femaleModels'][0]=int.from_bytes(data[pos:pos+length],'big')
            fields['femaleOffset']=data[pos+length]
            pos+=length+1
        elif op in (26,49,79,50):
            length=2 if op in (26,79) else 4
            fields['femaleModels'][1 if op in (26,49) else 2]=int.from_bytes(data[pos:pos+length],'big')
            pos+=length
        elif op==23:pos+=3
        elif op==24:pos+=2
        elif op==45:pos+=5
        elif op in (46, 47, 51, 52, 53, 54):pos+=4
        elif 30<=op<40:
            end=data.find(b'\0',pos)
            if end<0:break
            pos=end+1
        elif op==43:
            pos+=1
            while pos<len(data):
                sub=data[pos];pos+=1
                if not sub:break
                end=data.find(b'\0',pos)
                if end<0:break
                pos=end+1
        elif op in (139,148):
            fields['linkedItem']=struct.unpack_from('>H',data,pos)[0];pos+=2
        elif op in (75,78,90,91,92,93,94,97,98,99,140,149):pos+=2
        elif 100<=op<110:pos+=4
        elif op==161:
            count=struct.unpack_from('>H',data,pos)[0];pos+=2+count*2
        elif op==249:
            count=data[pos];pos+=1
            for _ in range(count):
                is_string=data[pos];pos+=1+3
                if is_string:
                    end=data.find(b'\0',pos)
                    if end<0:break
                    pos=end+1
                else:pos+=4
        else:
            break
    return fields


@lru_cache(maxsize=8192)
def color_hsl(code, brightness):
    hue = (((code >> 10) & 63) + .5) / 64
    sat = (((code >> 7) & 7) + .5) / 8
    light = min(126, max(2, (code & 127) * brightness / 128)) / 128
    return tuple(int(channel ** .8 * 255) for channel in colorsys.hls_to_rgb(hue, light, sat))


def item_light(vertices, faces, fields):
    pitch, yaw, roll = (fields[key] * math.tau / 2048 for key in ('xan', 'yan', 'zan'))
    # Bring the upper-left camera light into model space for shading.
    x, y, z = -.42, -.66, -.62
    y, z = y * math.cos(pitch) + z * math.sin(pitch), z * math.cos(pitch) - y * math.sin(pitch)
    x, z = x * math.cos(yaw) - z * math.sin(yaw), z * math.cos(yaw) + x * math.sin(yaw)
    x, y = x * math.cos(roll) - y * math.sin(roll), y * math.cos(roll) + x * math.sin(roll)
    light = (x, y, z)
    normals = []
    vertex_normals = [[0., 0., 0.] for _ in vertices]
    for a, b, c, _, alpha, _ in faces:
        ux, uy, uz = (vertices[b][axis] - vertices[a][axis] for axis in range(3))
        vx, vy, vz = (vertices[c][axis] - vertices[a][axis] for axis in range(3))
        nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
        length = math.hypot(nx, ny, nz)
        unit = (nx / length, ny / length, nz / length) if length else (0., 0., 0.)
        normals.append(unit)
        if alpha != 255:
            for index in (a, b, c):
                for axis in range(3):
                    vertex_normals[index][axis] += unit[axis]

    strength = 256 / max(1, 768 + fields['contrast'])
    ambient = 64 + fields['ambient']
    directional = 128 * strength
    face_light = [ambient + directional * sum(a * b for a, b in zip(normal, light))
                  for normal in normals]
    vertex_light = [ambient + directional * sum(a * b for a, b in zip(normal, light)) / (math.hypot(*normal) or 1)
                    for normal in vertex_normals]
    return face_light, vertex_light


def project_icon(vertices, fields, size):
    # Use the item definition camera rather than fitting each mesh to the cell.
    pitch, yaw, roll = (fields[key] * math.tau / 2048 for key in ('xan', 'yan', 'zan'))
    sin_pitch, cos_pitch = math.sin(pitch), math.cos(pitch)
    sin_yaw, cos_yaw = math.sin(yaw), math.cos(yaw)
    sin_roll, cos_roll = math.sin(roll), math.cos(roll)
    model_height = max(0, -min(vertex[1] for vertex in vertices))
    offset_y = model_height / 2 + fields['zoom'] * sin_pitch + fields['yoff']
    offset_z = fields['zoom'] * cos_pitch + fields['yoff']
    points = []
    for x, y, z in vertices:
        x, y = x * cos_roll + y * sin_roll, y * cos_roll - x * sin_roll
        x, z = x * cos_yaw + z * sin_yaw + fields['xoff'], z * cos_yaw - x * sin_yaw
        y, z = y + offset_y, z + offset_z
        y, z = y * cos_pitch - z * sin_pitch, y * sin_pitch + z * cos_pitch
        if z <= 0:
            points.append(None)
        else:
            points.append((size / 2 - 2 + x * 512 / z, size / 2 + y * 512 / z, 1 / z))
    return points


def raster(model, fields, size=40):
    verts = [tuple(value * scale / 128 for value, scale in zip(vertex, fields['resize']))
             for vertex in model['vertices']]
    if not verts:
        raise ValueError('empty item model')
    projected = project_icon(verts, fields, size)
    face_light, vertex_light = item_light(verts, model['faces'], fields)
    rgba = bytearray(size * size * 4); depth = [float('-inf')] * (size * size)
    for index, face in enumerate(model['faces']):
        a, b, c, code, alpha, _ = face
        p0, p1, p2 = projected[a], projected[b], projected[c]
        if alpha == 255 or p0 is None or p1 is None or p2 is None:
            continue
        area = (p1[0]-p0[0])*(p2[1]-p0[1])-(p1[1]-p0[1])*(p2[0]-p0[0])
        if area >= -1e-5:
            continue
        x0=max(0,int(min(p0[0],p1[0],p2[0])));x1=min(size-1,int(max(p0[0],p1[0],p2[0])+1))
        y0=max(0,int(min(p0[1],p1[1],p2[1])));y1=min(size-1,int(max(p0[1],p1[1],p2[1])+1))
        # Keep some flat lighting so edges in low-poly silhouettes stay readable.
        flat = face_light[index] * .35
        light_a, light_b, light_c = (flat + vertex_light[vertex] * .65 for vertex in (a, b, c))
        color = fields['recolors'].get(code, code)
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                w0=((p1[0]-x)*(p2[1]-y)-(p1[1]-y)*(p2[0]-x))/area
                w1=((p2[0]-x)*(p0[1]-y)-(p2[1]-y)*(p0[0]-x))/area
                w2=1-w0-w1
                if min(w0,w1,w2)<-1e-5: continue
                z=w0*p0[2]+w1*p1[2]+w2*p2[2]; idx=y*size+x
                if z<=depth[idx]: continue
                depth[idx]=z
                brightness = round((w0 * light_a * p0[2] + w1 * light_b * p1[2] + w2 * light_c * p2[2]) / z)
                out = idx * 4
                rgba[out:out + 4] = bytes((*color_hsl(color, brightness), 255 - alpha))
    coverage = rgba[3::4]
    for y in range(1, size - 1):
        for x in range(1, size - 1):
            index = y * size + x
            if coverage[index]:
                continue
            if any(coverage[neighbor] >= 128 for neighbor in (index - 1, index + 1, index - size, index + size)):
                rgba[index * 4:index * 4 + 4] = b'\x10\x0e\x0b\xff'
    return bytes(rgba)


def png(width, height, rgba):
    def chunk(kind, data): return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
    rows=b''.join(b'\0'+rgba[y*width*4:(y+1)*width*4] for y in range(height))
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(rows,6))+chunk(b'IEND',b'')


def export(cache_path, item_ids, output):
    cache=Cache(cache_path); archives=ArchiveReader(cache); item_files=archives.files(2,10); models={}; output.mkdir(parents=True,exist_ok=True)
    manifest={};icons=[]
    for item_id in sorted(set(map(int,item_ids))):
        raw=item_files.get(item_id)
        if raw is None: continue
        fields=item_icon_fields(raw); model_id=fields['model']
        if model_id<0: continue
        try:
            model=models.get(model_id)
            if model is None: model=decode(cache.group(7,model_id),model_id);models[model_id]=model
            pixels = raster(model, fields)
            if any(pixels[3::4]):
                icons.append((item_id, model_id, pixels))
        except (ValueError,IndexError,struct.error): continue
    page_size,columns,rows=256,16,16
    for page_start in range(0,len(icons),page_size):
        page=page_start//page_size;rgba=bytearray(page_size*40*40*4)
        for index,(item_id,model_id,pixels) in enumerate(icons[page_start:page_start+page_size]):
            x=(index%columns)*40;y=(index//columns)*40
            for row in range(40):
                dst=((y+row)*columns*40+x)*4;src=row*40*4;rgba[dst:dst+160]=pixels[src:src+160]
            manifest[str(item_id)]={'page':page,'x':x,'y':y,'model':model_id}
        (output/f'item-icons-{page:02d}.png').write_bytes(png(columns*40,rows*40,bytes(rgba)))
    for old in output.glob('*.png'):
        if old.stem.isdigit(): old.unlink()
    (output/'manifest.json').write_text(json.dumps(manifest,separators=(',',':')))
    return manifest


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('cache',type=Path);p.add_argument('items',type=Path);p.add_argument('--output',type=Path,default=Path(__file__).parent/'assets'/'items');a=p.parse_args()
    print(f'Exported {len(export(a.cache,json.loads(a.items.read_text()),a.output))} item thumbnails.')
