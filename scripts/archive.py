"""Pack only checked-in game files. Reusing the front of the ZIP keeps incremental uploads cheap."""
import tarfile, io, pathlib, hashlib, subprocess, sys, json, zipfile, shutil
P=pathlib.Path
def git(*args):
    return subprocess.check_output(['git',*args])
rev=git('rev-parse','HEAD').decode().strip()
dest=P('.cache/backup') if '--backup' in sys.argv else P('dist/downloads')
dest.mkdir(parents=True,exist_ok=True)
for path in dest.glob('part-*.bin'):
    path.unlink()
allowed={'README.md','package.json','package-lock.json','.gitignore','LICENSE.md'}
roots=('public/','docs/','src/','scripts/','tools/','tests/')
def include(path):
    # Unmerged Blender drafts belong in recovery archives only.
    if path.startswith('tools/workshop/') and '--backup' not in sys.argv:
        return path=='tools/workshop/README.md'
    if path.startswith(('tools/workshop/FARO/Assets/', 'tools/workshop/FARO/Packages/', 'tools/workshop/FARO/ProjectSettings/')):
        return P(path).suffix in {'.cs','.jslib','.bytes','.shader','.unity','.meta','.json','.asset','.txt','.policy'}
    if path in allowed: return True
    if not path.startswith(roots): return False
    return not any(x.startswith('.') or x=='__pycache__' for x in path.split('/')) and P(path).suffix in {'.png','.webp','.jpg','.glb','.blend','.bin','.cs','.jslib','.shader','.frag','.vert','.patch','.md','.html','.css','.js','.mjs','.ogg','.svg','.py','.cpp','.h','.txt','.json','.sh'}
# Keep immutable large assets at the front. Edits to dialogue or a screenshot
# should never require re-uploading the Unity player and the whole soundtrack.
stored={'.blend','.webp','.ogg','.png','.jpg','.bin'}
def order(path):
    if path.startswith('tools/workshop/'):return 6,path
    if path.startswith('tools/') and path.endswith('.blend'):return 5,'$'+path
    if path.startswith(('public/models/lucero.', 'public/models/avenida.', 'public/models/forest', 'public/models/hal.', 'public/models/pier', 'public/models/market', 'public/models/taxi-', 'public/models/patrol-', 'public/models/saloon-', 'public/models/bosque', 'public/models/comet-', 'public/models/park-', 'public/models/vista', 'public/models/palms', 'public/models/boardwalk', 'public/models/carousel')): return 5,'('+path
    if path.startswith('public/surfaces/photo/'): return 5,'!'+path

    if path.startswith(('public/surfaces/palm-', 'public/vehicles/')): return 5,'#'+path
    if path.startswith(('public/surfaces/','public/audio/','public/studio/runtime/')): return 0,path
    if path.startswith('public/models/'): return 1,path
    if path.startswith(('public/art/','public/fonts/')): return 2,path
    if path.startswith('public/atelier/'): return 3,path
    if path.startswith('public/cues/'): return 4,path
    return 5,path
paths=sorted((f for f in git('ls-tree','-r','-z','--name-only',rev).decode('utf-8').split('\0') if include(f)),key=order)
buf=io.BytesIO()
snapshot=io.BytesIO(git('archive','--format=tar',rev,'--',*paths))
with tarfile.open(fileobj=snapshot) as source,zipfile.ZipFile(buf,'w') as archive:
    for f in paths:
        member=source.getmember(f)
        assert member.isfile()
        raw=source.extractfile(member).read()
        entry=zipfile.ZipInfo('TITAN/'+f, (2026,1,1,0,0,0))
        entry.compress_type=zipfile.ZIP_STORED if P(f).suffix in stored else zipfile.ZIP_DEFLATED
        entry.external_attr=0o100644<<16
        archive.writestr(entry,raw)
with zipfile.ZipFile(buf,'r') as archive:
    assert not archive.testzip()
data=buf.getvalue()
parts=[]
step=2740000
# Split on logical ZIP entry boundaries, without adding padding or altering
# the byte stream. Editing a scene or adding a character never invalidates
# unrelated Blender masters. The central directory is the final chunk.
def family(name):
    if name.endswith('.blend'):return name
    if name.startswith('docs/lab/pictures/'):return 'still-images'
    if name.startswith('public/cast/'):return '/'.join(name.split('/')[:3])
    if name.startswith('public/surfaces/photo/'):return 'photographs'
    if name.startswith('public/surfaces/palm-'):return 'leaves'
    if name.startswith('public/models/') and order(name)[0]==5:return name
    if name.startswith('public/studio/runtime/'):return 'runtime'
    if name.startswith('public/atelier/'):return 'gallery'
    if name.startswith('public/cues/'):return 'voice'
    return 'prefix' if order(name)[0]<3 else 'code'

with zipfile.ZipFile(buf) as archive:
    pivot=0
    group=None
    breaks=[]
    for f in archive.infolist():
        name=f.filename[6:]
        key=family(name)
        if key!=group:breaks.append(f.header_offset)
        group=key
    breaks.append(len(data))
for left,right in zip(breaks,breaks[1:]):
    for i in range(left,right,step):
        chunk=data[i:min(right,i+step)]
        filename='part-'+str(len(parts)).zfill(2)+'-'+hashlib.sha256(chunk).hexdigest()[:14]+'.bin'
        (dest/filename).write_bytes(chunk)
        parts.append(filename)
assert sum((dest/part).stat().st_size for part in parts)==len(data)
meta=dict(revision=rev,files=len(paths),size=len(data),sha256=hashlib.sha256(data).hexdigest(),parts=parts)
(dest/'broncode.json').write_text(json.dumps(meta,indent=2))
html="""<!doctype html><html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>TITAN · Broncode</title><style>body{display:grid;place-items:center;min-height:100dvh;background:radial-gradient(ellipse at 82% 0,#294462,transparent 58%),linear-gradient(145deg,#132233,#07111c);color:#fff7e2;font:17px/1.5 system-ui;margin:0}main{max-width:610px;padding:34px}strong{color:#51ebdc;text-transform:uppercase;letter-spacing:3px;font-size:13px}h1{font-size:clamp(48px,8vw,95px);margin:0;letter-spacing:-.05em;line-height:1.28;font-style:italic}p,small{color:#bdcbdb}button{background:#ffbc55;color:#0b1524;font:800 17px system-ui;cursor:pointer;border:none;padding:17px 26px;border-radius:4px}button:hover{background:#ffdf95}a{color:#65edde}code{color:#fff8e4}output{display:block;color:#ffbd61;margin:1em 0;min-height:1.6em}small{display:block;overflow-wrap:anywhere;font-size:12px}hr{border:none;border-top:1px solid #fff3;margin:24px 0}</style>
<main><strong>Solara Bay  /  Ontwikkeling</strong><h1>TITAN</h1><h2>Volledige broncode</h2><p>Inclusief bewerkbare Blender-scènes, de Unity-studio, de browserengine, materiaalkaarten, muziek en tests. Je hebt dit bestand alleen nodig als je zelf met de broncode aan de slag wilt.</p>
<button type="button">Download ZIP · SIZE MB</button><output role="status">Versie REVISION · FILES bestanden</output>
<small>SHA-256 · CHECKSUM</small><hr><p>Voor ontwikkelaars met Node.js 24. Pak het archief uit, open de map TITAN en voer <code>npm ci</code>, <code>npm run build</code> en <code>npm start</code> uit.</p>
<a href="https://titan-solara-bay.pages.dev/">Speel TITAN in Chrome →</a></main>
<script>
const meta=METADATA,btn=document.querySelector('button'),statusText=document.querySelector('output')
btn.onclick=async()=>{
 btn.disabled=true
 try{
  const parts=new Array(meta.parts.length)
  let cursor=0,done=0
  async function nextPart(){
    while(cursor<meta.parts.length){
      const i=cursor++
      const response=await fetch('./'+meta.parts[i])
      if(!response.ok)throw Error(response.status)
      parts[i]=await response.arrayBuffer()
      statusText.textContent='Broncode ophalen · '+(++done)+' / '+meta.parts.length
    }
  }
  await Promise.all(Array.from({length:4},nextPart))
  const blob=new Blob(parts,{type:'application/zip'})
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('')
  if(digest!==meta.sha256)throw Error('Controle mislukt')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download='TITAN-'+meta.revision.slice(0,8)+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  statusText.textContent='Gecontroleerd · Download gestart'
 }catch(e){statusText.textContent='Download mislukt. Vernieuw de pagina en probeer het opnieuw.'}
 finally{btn.disabled=false}
}
</script></html>"""
(dest/'index.html').write_text(html.replace('METADATA',json.dumps(meta)).replace('SIZE',str(round(len(data)/1e6,1))).replace('REVISION',rev[:8]).replace('FILES',str(len(paths))).replace('CHECKSUM',meta['sha256']))
print(rev,len(paths),len(data),meta['sha256'])
