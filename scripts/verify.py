"""Download a deployed game archive and verify integrity and safe extraction."""
from pathlib import Path
import urllib.request,json,sys,hashlib,zipfile,io,subprocess
from concurrent.futures import ThreadPoolExecutor
root=sys.argv[1].rstrip('/')+'/'
def read(f):
    return subprocess.check_output(["curl","-fsSL","--retry","2","--max-time","60",root+f])
meta=json.loads(read('broncode.json'))
with ThreadPoolExecutor(4) as pool:
    buf=b''.join(pool.map(read,meta['parts']))
assert len(buf)==meta['size'] and hashlib.sha256(buf).hexdigest()==meta['sha256']
with zipfile.ZipFile(io.BytesIO(buf),'r') as z:
    assert z.testzip() is None and len(z.namelist())==meta['files']
    for name in z.namelist():
        assert name.startswith('TITAN/') and '..' not in Path(name).parts
        if '--git' in sys.argv:
            assert z.read(name)==subprocess.check_output(['git','show',meta['revision']+':'+name[6:]])
    if '--extract' in sys.argv:
        temp=Path('.cache/check-'+meta['revision'][:8])
        temp.mkdir(exist_ok=True,parents=True)
        z.extractall(temp)
print('OK',meta['revision'],meta['files'],meta['size'],meta['sha256'])
