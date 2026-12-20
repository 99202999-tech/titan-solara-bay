#!/usr/bin/env python3
"""Build TITAN's mobile-friendly PBR maps from pinned Poly Haven CC0 assets."""
import argparse
from hashlib import md5, sha256
import math
import io
import json
from pathlib import Path
import time
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageStat, ImageChops, features, __version__ as pillow_version

ROOT = Path(__file__).resolve().parents[2]
SOURCES = json.loads(Path(__file__).with_name('polyhaven-sources.json').read_text(encoding='utf-8'))
UA = 'TITAN/1.0 (Solara Bay; noncommercial game visual development; https://titan-solara-bay.pages.dev)'


def acquire(record, directory):
    url = record['url']
    path = directory / url.rsplit('/',1)[1]
    cached = path.is_file()
    if not cached:
        if not url.startswith('https://dl.polyhaven.org/file/ph-assets/Textures/'):
            raise ValueError(f'Unexpected host for {url}')
        for attempt in range(3):
            time.sleep(.8 + 4*attempt)
            print('Reading',path.name,flush=True)
            try:
                with urlopen(Request(url,headers={'User-Agent':UA}),timeout=60) as response:
                    data = response.read(record['size']+1)
                break
            except OSError:
                if attempt==2:
                    raise
    else:
        data = path.read_bytes()
    if len(data)!=record['size'] or md5(data).hexdigest()!=record['md5']:
        raise ValueError(f'Poly Haven file changed or incomplete: {url}')
    if not cached:
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(data)
    return path


LEVELS = (512, 1024, 2048)
BUDGET = {512:3_000_000,1024:9_000_000,2048:28_000_000}
CHANNELS = {'c': ('Diffuse',), 'n': ('X','Y'), 'p': ('Displacement','Rough','AO')}
TO_LINEAR = np.arange(256,dtype=np.float32)/255
TO_LINEAR = np.where(TO_LINEAR<=.04045,TO_LINEAR/12.92,((TO_LINEAR+.055)/1.055)**2.4)
TO_SRGB = np.arange(65536,dtype=np.float32)/65535
TO_SRGB = np.round(255*np.where(TO_SRGB<=.0031308,TO_SRGB*12.92,1.055*TO_SRGB**(1/2.4)-.055)).astype(np.uint8)


def prepare(image,asset,channel):
    """Replace stitched seams with neighbouring weave, keeping all maps registered."""
    if asset.get('patches'):
        for centre,half,fade,offset in asset['patches']:
            start,end=centre-half-fade,centre+half+fade
            patch=image.crop((start+offset,0,end+offset,image.height))
            mix=np.clip((half+fade-np.abs(np.arange(start,end)-centre))/fade,0,1)
            mask=Image.fromarray(np.round(255*mix*mix*(3-2*mix)).astype(np.uint8)[None,:])
            image.paste(patch,(start,0),mask.resize(patch.size,Image.Resampling.NEAREST))
        if channel in ('X','Y','Displacement'):
            # Remove the broad scanned fold from tiled garments. Keep the
            # local weave, and avoid giving the entire jacket a surface tilt.
            data=np.asarray(image,dtype=np.float32)
            mean=data.mean(axis=0)
            centre=127.5 if channel in ('X','Y') else mean.mean()
            image=Image.fromarray(np.clip(np.rint(data-mean+centre),0,255).astype(np.uint8))
    if channel in ('X','Y'):
        # A directional bias in a scan becomes an artificial tilt when the
        # tile is repeated across a road or cliff. Correct only clear bias.
        tilt=round(ImageStat.Stat(image).mean[0]-127.5)
        if abs(tilt)>=2:
            image=image.point(lambda x:x-tilt)
    return image


def resample(image,size):
    """Full Lanczos support across a repeating tile, including the corners."""
    w,h=image.size
    if w==size and h==size:return image
    pad=math.ceil(3*w/size)+1
    tile=Image.new(image.mode,(w+2*pad,h+2*pad))
    for x in (-w,0,w):
        for y in (-h,0,h):tile.paste(image,(pad+x,pad+y))
    return tile.resize((size,size),Image.Resampling.LANCZOS,box=(pad,pad,pad+w,pad+h))


def colour(image,size):
    if image.size==(size,size):return image
    # Filter energy in linear light. Re-encode as plain sRGB bytes only at
    # the end. Scalar and normal maps never pass through either transfer curve.
    bands=[]
    for channel in image.split():
        linear=Image.fromarray(TO_LINEAR[np.asarray(channel)])
        target=np.asarray(resample(linear,size))
        index=np.clip(np.rint(target*65535),0,65535).astype(np.uint16)
        bands.append(Image.fromarray(TO_SRGB[index]))
    return Image.merge('RGB',tuple(bands))


def pack(maps,key,size):
    if key=='c':
        return colour(maps['Diffuse'],size)
    # Lossy WebP is 4:2:0. Keeping each data plane monochrome prevents
    # cross-channel bleed and protects both axes of the OpenGL normal map.
    plane=Image.new('L',(size,size*len(CHANNELS[key])))
    for i,channel in enumerate(CHANNELS[key]):
        plane.paste(resample(maps[channel],size),(0,i*size))
    return plane


def read_maps(asset,cache):
    result={}
    for key,record in asset['maps'].items():
        with Image.open(acquire(record,cache)) as src:
            if src.size!=(2048,2048):
                raise ValueError(f'Expected square 2k data for {asset["id"]} {key}')
            if key=='nor_gl':
                for axis,band in zip(('X','Y'),src.convert('RGB').split()):
                    result[axis]=prepare(band,asset,axis)
            else:
                result[key]=prepare(src.convert('RGB' if key=='Diffuse' else 'L'),asset,key)
    return result


def write_plane(source,quality,target):
    data=io.BytesIO()
    source.save(data,'WEBP',method=4,quality=quality)
    raw=data.getvalue()
    if len(raw)>=2_730_000:
        raise ValueError(f'{target} exceeds the per-file transfer budget')
    with Image.open(io.BytesIO(raw)) as packed:
        if packed.size!=source.size or packed.mode!='RGB' or packed.info.get('icc_profile'):
            raise ValueError(f'Invalid texture layout: {target}')
        decoded=packed.convert(source.mode)
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_bytes(raw)
    rmse=ImageStat.Stat(ImageChops.difference(source,decoded)).rms
    return dict(width=source.width,height=source.height,quality=quality,bytes=len(raw),
                sha256=sha256(raw).hexdigest(),rmse=[round(x,3) for x in rmse])


def calibration(asset,maps):
    average={}
    for name,img in maps.items():
        average[name]=[round(c/255,6) for c in ImageStat.Stat(img).mean]
    hist=np.asarray(maps['Diffuse'].histogram()).reshape((3,256))
    linear=np.sum(hist*TO_LINEAR,axis=1)/np.sum(hist,axis=1)
    # Regress normal slopes against derivatives of the displacement scan.
    # This is an estimate, not a measured physical range or a mesh scale.
    array=lambda k: np.asarray(maps[k],dtype=np.float32)/255
    h=array('Displacement')
    dx=(h[4::8,5::8]-h[4::8,3::8])*1024/asset['meters']
    dy=(h[5::8,4::8]-h[3::8,4::8])*1024/asset['meters']
    x=array('X')[4::8,4::8]*2-1
    y=array('Y')[4::8,4::8]*2-1
    nz=np.sqrt(np.clip(1-x*x-y*y,.13,1))
    value=((dy*y-dx*x)/nz).mean()/max((dx**2+dy**2).mean(),1e-8)
    return dict(srgb=average['Diffuse'],linear=np.round(linear,6).tolist(),
                nxy=[average['X'][0],average['Y'][0]],height=average['Displacement'][0],
                roughness=average['Rough'][0],ao=average['AO'][0],
                estimatedReliefMeters=round(float(value),6))


def credits(directory):
    lines=['TITAN · Solara Bay','Photographic surface materials from Poly Haven',
           'https://polyhaven.com/','https://polyhaven.com/license',
           'Creative Commons CC0 1.0 Universal','https://creativecommons.org/publicdomain/zero/1.0/',
           'Donations support Poly Haven. https://polyhaven.com/support-us','',
           'TITAN adapts the scans into repeating colour, relief and lighting maps.',
           'The denim and leather tiles use neighbouring fabric in place of stitched seams.','']
    for asset in SOURCES:
        names=', '.join(f'{name} ({role})' for name,role in asset['artists'].items())
        lines += [asset['name'],names,'https://polyhaven.com/a/'+asset['id'],'']
    directory.mkdir(exist_ok=True,parents=True)
    (directory/'CREDITS.txt').write_text('\n'.join(lines),encoding='utf-8')


def build(args):
    targets=set(args.assets) if args.assets else {asset['id'] for asset in SOURCES}
    if targets-{s['id'] for s in SOURCES}:
        raise ValueError('Unknown Poly Haven asset ID')
    output=ROOT/'public/surfaces/photo'
    manifest=Path(__file__).with_name('photo-layers.json')
    old={e['id']:e for e in json.loads(manifest.read_text())} if manifest.exists() else {}
    print(f'Pillow {pillow_version}, libwebp {features.version("webp")}, NumPy {np.__version__}',flush=True)
    credits(output)
    for i,asset in enumerate(SOURCES):
        key=asset['id']
        if key not in targets:continue
        maps=read_maps(asset,args.cache)
        entry=old[key]=dict(id=key,index=i,meters=asset['meters'],sourcePixels=2048,
                            mean=calibration(asset,maps),levels=old.get(key,{}).get('levels',{}))
        for level in args.levels:
            recipe=asset['recipes'][str(level)]
            parts=entry['levels'][str(level)]={}
            for suffix in CHANNELS:
                side,quality=recipe[suffix]
                plane=pack(maps,suffix,side)
                target=output/str(level)/f'{key}-{suffix}.webp'
                parts[suffix]=write_plane(plane,quality,target)
                del plane
            sizes=[r['bytes'] for r in parts.values()]
            print(key,level,*sizes,'total',sum(sizes),flush=True)
        del maps
        manifest.write_text(json.dumps(sorted(old.values(),key=lambda e:e['index']),indent=2)+'\n')
    too_large=False
    for level in LEVELS:
        files=[v for record in old.values() for v in record['levels'].get(str(level),{}).values()]
        total=sum(record['bytes'] for record in files)
        print(level,len(files),'files,',total,'bytes, budget',BUDGET[level])
        if total>=BUDGET[level]:too_large=True
    if too_large:raise SystemExit('One or more levels exceeded their transfer budget')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',type=Path,default=ROOT/'.cache/cc0-photos',help='Pinned original JPEG files')
    parser.add_argument('--levels',type=int,nargs='+',choices=LEVELS,default=LEVELS)
    parser.add_argument('--assets',nargs='+',metavar='ASSET_ID',help='Regenerate a subset')
    build(parser.parse_args())
