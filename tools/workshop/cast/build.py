"""Reproduce the reference character packages without Blender or a remote API."""
from pathlib import Path
from cast_profiles import ROLES
import os,subprocess,sys,argparse
root=Path(__file__).parent.resolve()
parser=argparse.ArgumentParser()
parser.add_argument('styles',nargs='*',default=['12','0','9'])
parser.add_argument('--cached',action='store_true',help='Use the verified input cache without network access')
args=parser.parse_args()
env=dict(os.environ,OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',PYTHONDONTWRITEBYTECODE='1')
for sub in ['out','tmp','public/cast']:
    (root/sub).mkdir(exist_ok=True,parents=True)
env['TMPDIR']=str(root/'tmp')
def run(*cmd):
    print(' '.join(cmd),flush=True)
    subprocess.run(cmd,cwd=root,check=True,env=env)
if not args.cached:
    run(sys.executable,'fetch.py')
    run(sys.executable,'sample.py')
for style in args.styles:
    if style not in ROLES:raise ValueError('Unknown style '+style)
    env['CAST']=style
    stage='out' if style=='12' else 'out/'+style
    run(sys.executable,'bake.py','768')
    run(sys.executable,'mesh.py')
    run(sys.executable,'pack.py',style,stage)
    run('node','test-pack.mjs',style,stage)
    run('node','test-motion.mjs',style)
