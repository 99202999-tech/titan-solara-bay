"""Run from any directory. Renders remain local and require no online services."""
import argparse
import importlib
import json
from pathlib import Path
import time

from studio import SR, encode
from synth import make

BASE=Path(__file__).resolve().parents[1]
TRACKS=('golden','redline','night','tropic','afterglow')


def render(key,output,reports):
    make.cache_clear()
    fields=importlib.import_module(key)
    meta=fields.META.copy()
    meta['file']=f"{key}.ogg"
    start=time.monotonic()
    print('Scoring',meta['title'],flush=True)
    s=fields.render()
    print('Mixing',s.events,'notes in',s.bars,'bars',flush=True)
    x,d=s.finish(target=fields.META.get('lufs',-15.35))
    meta['duration']=s.n/SR
    dest=output/meta['file']
    encode(dest,x,dict(title=meta['title'],artist=meta['artist'],album='TITAN • Solara Bay',
                       genre=meta['station'],bpm=meta['bpm'],track=TRACKS.index(key)+1))
    d.update(meta)
    (reports/f'{key}-mix.json').write_text(json.dumps(d,indent=2,ensure_ascii=False)+'\n')
    print('Encoded',dest.name,dest.stat().st_size,'bytes',round(time.monotonic()-start,1),'s elapsed',flush=True)
    return meta


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('tracks',nargs='*')
    cli.add_argument('--output',type=Path,default=BASE/'audio')
    cli.add_argument('--reports',type=Path,default=BASE/'work')
    opt=cli.parse_args()
    opt.output.mkdir(parents=True,exist_ok=True)
    opt.reports.mkdir(parents=True,exist_ok=True)
    tracks=opt.tracks or TRACKS
    if any(key not in TRACKS for key in tracks):
        cli.error('Choose one or more of '+', '.join(TRACKS))
    rows=[render(k,opt.output,opt.reports) for k in tracks]
    if tuple(tracks)==TRACKS:
        (opt.output/'tracks.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
