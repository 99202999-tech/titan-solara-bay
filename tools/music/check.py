"""Conformance tests run on the actual encoded files, not pre-mix buffers."""
import argparse
import importlib
import json
from pathlib import Path
import re
import subprocess
import sys

import numpy as np
from scipy import signal

from studio import SR
from render import TRACKS, BASE


def info(p):
    y = subprocess.check_output(['ffprobe','-v','error','-select_streams','a:0',
                                '-show_entries','stream=codec_name,duration_ts,sample_rate,channels:stream_tags',
                                '-of','json',str(p)])
    return json.loads(y)['streams'][0]


def decode(p):
    y = subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-f','f32le','pipe:1'])
    return np.frombuffer(y,dtype='<f4').reshape(-1,2).T


def ebu(p):
    proc = subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',str(p),'-af','ebur128=peak=true',
                           '-f','null','-'],capture_output=True,check=True)
    s = proc.stderr.decode().split('Summary:')[-1]
    result = {}
    for prop, tag in [('lufs','I'),('rangeLU','LRA'),('truePeakDb','Peak')]:
        result[prop] = float(re.search(rf'{tag}:\s*(-?[.0-9]+)',s).group(1))
    return result


def db(x):
    return round(float(10*np.log10(x+1e-14)),3)


def channels(y):
    corr = np.corrcoef(y)[0,1]
    side=(y[0]-y[1])*.5
    mid=(y[0]+y[1])*.5
    ratio=db(np.mean(side*side)/np.mean(mid*mid))
    l,r=np.mean(y*y,axis=1)
    return dict(correlation=round(float(corr),4),sideToMidDb=ratio,panBiasDb=db(l/r))


def spectrum(y):
    f,s=signal.welch(y,fs=SR,window='hann',nperseg=8192,axis=-1,scaling='density')
    s=s.mean(axis=0)
    keys=[20,60,120,240,500,1000,2000,4000,8000,16000,22050]
    return {f'{a}-{b}':db(sum(s[(f>=a)&(f<b)])*(f[1]-f[0])) for a,b in zip(keys,keys[1:])}


def boundary(y):
    # Compare the decoded loop edge to natural frame-to-frame changes within
    # 70 ms on either side. An abrupt silent hole or discontinuity would stand out.
    step = np.abs(y[:,0]-y[:,-1]).max()
    ref = np.concatenate((np.diff(y[:,-3087:]), np.diff(y[:,:3087])),axis=-1)
    ratio = step / np.percentile(abs(ref),99.9)
    am = np.mean(y[:,:500]**2)
    bm = np.mean(y[:,-500:]**2)
    return dict(step=round(float(step),6),ratio=round(float(ratio),4),
                startDb=db(am),endDb=db(bm))


def check_one(p, meta):
    fields=info(p)
    assert fields['codec_name']=='vorbis' and fields['channels']==2, fields
    assert int(fields['sample_rate'])==SR, fields
    expected=round(meta['bars']*240/meta['bpm']*SR)
    assert fields['duration_ts']==expected,fields
    assert all(fields['tags'][k]==meta[k] for k in ['artist','title'])
    y=decode(p)
    assert y.shape==(2,expected), (y.shape,expected)
    assert np.isfinite(y).all() and np.max(np.abs(y))<1.
    seconds=expected//SR
    rms=(y[:,:seconds*SR].reshape(2,seconds,SR)**2).mean(axis=(0,2))
    report=dict(file=p.name, bytes=p.stat().st_size, sampleRate=SR,
                frames=expected, seconds=round(expected/SR,6), pcmPeakDb=db(np.max(y*y)),
                minOneSecDb=db(rms.min()), maxOneSecDb=db(rms.max()),
                stereo=channels(y), edge=boundary(y), bandsDb=spectrum(y))
    report.update(ebu(p))
    print(json.dumps(report,indent=2))
    assert -18<report['lufs']<-13, report['lufs']
    assert report['truePeakDb']<=-1.,report['truePeakDb']
    assert report['minOneSecDb']>-38 and report['rangeLU']>1.5
    assert -.05<report['stereo']['correlation']<.985,report['stereo']
    assert abs(report['stereo']['panBiasDb'])<1.6
    assert report['edge']['ratio']<2.1, report['edge']
    assert min(report['edge']['startDb'],report['edge']['endDb'])>-49
    return report


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('tracks',nargs='*')
    cli.add_argument('--output',type=Path,default=BASE/'audio')
    cli.add_argument('--reports',type=Path,default=BASE/'work')
    opt=cli.parse_args()
    opt.reports.mkdir(parents=True,exist_ok=True)
    rows=[]
    for k in opt.tracks or TRACKS:
        if k not in TRACKS:
            cli.error('Choose one or more of '+', '.join(TRACKS))
        meta=importlib.import_module(k).META
        row=check_one(opt.output/f'{k}.ogg', meta)
        rows.append(row)
        (opt.reports/f'{k}-check.json').write_text(json.dumps(row,indent=2)+'\n')
    print('Checked',len(rows),'loops,',round(sum(r['seconds'] for r in rows),3),
          'seconds,',sum(r['bytes'] for r in rows),'bytes')
