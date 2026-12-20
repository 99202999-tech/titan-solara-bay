"""Fetch only the MPFB data files listed in the checked source tree.
This is asset retrieval. No add-on is installed or executed.
"""
from pathlib import Path
import json, hashlib, subprocess, sys
root=Path(__file__).resolve().parent
lock=json.loads((root/'sources.lock.json').read_text())
def get(item):
    key=item if item.startswith('LICENSE') else 'src/mpfb/data/'+item
    if item not in lock['mpfb']:raise ValueError('Asset is not recorded')
    expected=lock['mpfb'][item]
    dest=root/'refs/mpfb'/item
    dest.parent.mkdir(parents=True, exist_ok=True)
    for branch in [lock['revision'],'master']:
        if not dest.exists():
            u='https://raw.githubusercontent.com/makehumancommunity/mpfb2/'+branch+'/'+key
            status=subprocess.run(['curl','-sSfL','--connect-timeout','8','--max-time','34','--max-filesize','7000000','-o',str(dest),u])
            if status.returncode:
                dest.unlink(missing_ok=True)
                continue
        data=dest.read_bytes()
        digest=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
        if digest==expected:
            print(item,len(data),'verified',flush=True)
            return
        dest.unlink()
    raise ValueError('Asset could not be verified against source tree: '+item)
if __name__=='__main__':
    for item in sys.argv[1:] or lock['mpfb']:
        get(item)
