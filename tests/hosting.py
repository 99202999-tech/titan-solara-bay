"""Read the public files of this build, compare each response with dist/."""
import subprocess,json,sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
root=(sys.argv[1] if len(sys.argv)>1 else 'https://titan-solara-bay.pages.dev').rstrip('/')
assets=json.loads(subprocess.check_output(['node','scripts/assets.mjs']))
def check(entry):
    url=entry['file']
    path=Path('dist'+url)
    if url.endswith('/index.html'):
        url=url[:-10]
    data=subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','60',root+url])
    return url if data!=path.read_bytes() else None
with ThreadPoolExecutor(4) as executor:
    failures=list(filter(bool,executor.map(check,assets)))
if failures:
    print('Unexpected content',failures)
    raise SystemExit(1)
print(root,'verified',len(assets),'files',sum(item['size'] for item in assets),'bytes')
