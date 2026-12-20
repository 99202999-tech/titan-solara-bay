"""Build, edit and export the Blender branch without replacing reference actors."""
from pathlib import Path
from cast_profiles import ROLES
import argparse,sys,os,subprocess,shutil
base=Path(__file__).parent.resolve()
parser=argparse.ArgumentParser()
stored=[k for k,name in ROLES.items() if (base/'studio'/k/(name+'.blend')).is_file()]
parser.add_argument('styles',nargs='*',default=stored or ['12','0','9'])
parser.add_argument('--blender',default=os.getenv('BLENDER') or shutil.which('blender'))
parser.add_argument('--render',action='store_true',help='Render a small Cycles proof in addition to the live game files')
parser.add_argument('--preview-size',type=int,default=76,help='Cycles proof resolution as a percentage of the studio camera')
parser.add_argument('--samples',type=int,default=4,help='Cycles samples per pixel for the proof')
parser.add_argument('--test-edit',action='store_true',help='Test a reversible in-memory edit on a freshly built hairstyle')
parser.add_argument('--compact',action='store_true',help='Discard the temporary unpacked geometry after a successful export and all tests')
args=parser.parse_args()
if any(k not in ROLES for k in args.styles):parser.error('Unknown cast slot')
if not 1<=args.preview_size<=200 or not 1<=args.samples<=1024:
    parser.error('Invalid proof size or sample count')
if not args.blender:parser.error('Pass --blender with the path to the Blender 5.3.1 executable')
env=dict(os.environ,STUDIO='1',OPENBLAS_NUM_THREADS='1',OMP_NUM_THREADS='1',LP_NUM_THREADS='1',MKL_NUM_THREADS='1',PYTHONDONTWRITEBYTECODE='1')
for key,path in [('HOME','home'),('TMPDIR','temp'),('BLENDER_USER_CONFIG','config'),('BLENDER_USER_SCRIPTS','scripts'),('XDG_CACHE_HOME','cache'),('MESA_SHADER_CACHE_DIR','cache')]:
    folder=base/'tmp'/'blender'/path
    folder.mkdir(exist_ok=True,parents=True)
    env[key]=str(folder)
def run(*cmd):
    print(' '.join(str(x) for x in cmd),flush=True)
    subprocess.run(cmd,cwd=base,check=True,env=env)
for style in args.styles:
    character=ROLES[style]
    env['CAST']=style
    dest=base/'studio'/style
    scene=dest/(character+'.blend')
    raw=(base/'out' if style=='12' else base/'out'/style)/'head.bin'
    if not scene.exists() and not raw.exists():
        run(sys.executable,'build.py',style)
    flags=['--open',str(scene)] if scene.exists() else []
    if args.test_edit:flags.append('--test-edit')
    if args.render:flags+=['--render','--preview-size',str(args.preview_size),'--samples',str(args.samples)]
    priority=['nice','-n','15'] if sys.platform.startswith('linux') else []
    run(*priority,args.blender,'--factory-startup','--background','--threads','1',
        '--disable-autoexec','--python-exit-code','1','--python','blender_face.py','--',style,*flags)
    run(*priority,sys.executable,'pack.py',style,str(dest))
    run(*priority,'node','test-pack.mjs',style,str(dest))
    run(*priority,'node','test-motion.mjs',style)
    run(*priority,sys.executable,'test-neck.py',style)
    if args.compact:
        # Retain the source scene, maps and a verified independent game copy.
        # Blender recreates this one unpacked intermediate on every export.
        (dest/'head.bin').unlink()
