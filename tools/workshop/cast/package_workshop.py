"""Create a reproducible workshop archive with editable Blender sources."""
import argparse,zipfile,hashlib
from pathlib import Path
from cast_profiles import ACTORS,ROLES
base=Path(__file__).parent.resolve()
parser=argparse.ArgumentParser()
stored=[k for k,name in ROLES.items() if (base/'studio'/k/(name+'.blend')).is_file()]
parser.add_argument('ids',nargs='*',default=stored)
args=parser.parse_args()
if not args.ids:parser.error('No stored Blender scenes found')
if len(set(args.ids))!=len(args.ids):parser.error('Repeated cast slot')
if any(k not in ROLES for k in args.ids):parser.error('Unknown cast slot')
files=[
    'README.md','WORKSHOP.md','CREDITS.md','sources.lock.json','package.json',
    'workshop.py','package_workshop.py','build.py','source.py','sample.py','fetch.py',
    'cache.py','cast_profiles.py','cast_fit.py','measure.py','head.py','groom.py','mesh.py','bake.py','bake.cpp','pack.py','trial_atlas.py',
    'blender_bob.py','blender_styles.py','blender_export.py','blender_face.py','blender_look.py','blender_neck.py','blender_verify.py',
    'test-neck.py','test-pack.mjs','test-motion.mjs','test-cast.mjs','src/assets/face-format.js',
    'studio-browser.mjs','studio-decode.mjs','preview.mjs','portrait.js','portrait.vert','portrait.frag','native.py'
]
styles=ROLES
for actor in args.ids:
    files.append('studio/'+actor+'/'+styles[actor]+'.blend')
target=base/'studio'/('TITAN-Blender-Characters.zip' if any(slot in ACTORS for slot in args.ids) else 'TITAN-Blender-Cast.zip' if '9' in args.ids else 'TITAN-Blender-Faces.zip')
tmp=target.with_suffix('.tmp')
digests=[]
def write(file,data):
    name='TITAN Blender Faces/'+file
    item=zipfile.ZipInfo(name,date_time=(2026,1,1,0,0,0))
    item.external_attr=0o100644<<16
    item.compress_type=zipfile.ZIP_STORED if file.endswith('.blend') else zipfile.ZIP_DEFLATED
    archive.writestr(item,data)
with zipfile.ZipFile(tmp,'w') as archive:
    for file in sorted(files):
        data=(base/file).read_bytes()
        if not file.endswith('.blend'):
            assert str(base).encode() not in data,file
        digests.append(hashlib.sha256(data).hexdigest()+'  '+file)
        write(file,data)
    write('SHA256SUMS',('\n'.join(digests)+'\n').encode())
with zipfile.ZipFile(tmp) as archive:
    assert archive.testzip() is None
    assert len(archive.infolist())==1+len(files)
tmp.replace(target)
print(target.name,len(files),'sources',target.stat().st_size,'bytes',hashlib.sha256(target.read_bytes()).hexdigest())

