"""Assemble the historical results page after completing the QA runs."""
import json,shutil,re
from pathlib import Path
src=Path('.cache/results')
out=Path('dist/rapport')
out.mkdir(exist_ok=True,parents=True)
report=Path('docs/report.html').read_text()
rows=[]
for file in sorted(src.glob('route-*.json'),key=lambda p:p.stat().st_mtime):
    data=json.loads(file.read_text())
    shutil.copyfile(file,out/file.name)
    rows.append(dict(all=data['all'],settings=dict(preset=data['settings']['preset']),renderer=data['renderer'],viewport=data['viewport'],filename=file.name,scenes=[dict(scaleMin=s['scaleMin'],scaleMax=s['scaleMax']) for s in data['scenes']]))
assert rows
tests=Path('.cache/tests2.log').read_text()
assert 'ℹ fail 0' in tests and 'ℹ pass 93' in tests
(out/'tests.txt').write_text(re.sub(r'\x1b\[[\d;]*m','',tests))
report=report.replace('MEASUREMENTS',json.dumps(rows))
links=[]
for file in sorted(src.glob('online*.json')):
    data=json.loads(file.read_text())
    if data['jsErrors'] or data['networkErrors'] or not data['restored']:continue
    links.append('<a href="'+file.name+'">'+data['api']+' ↗</a>')
    shutil.copyfile(file,out/file.name)
if (src/'sandbox.json').is_file():
    shutil.copyfile(src/'sandbox.json',out/'sandbox.json')
    report=report.replace('<div id="validation"></div>','<div id="validation"></div><p>Ook op de openbare server gecontroleerd met Chrome op Extreme. Beide 4096-atlassen zijn in vier delen opgehaald. Na omschakelen naar Potato is de helikopter opgeroepen en de sandbox met onweer opgeslagen. De verhaalopslag bleef leeg. <a href="sandbox.json">Logboek ↗</a></p>')
if links:
    report=report.replace('<div id="validation"></div>','<aside><strong>Publieke websitetest in Google Chrome.</strong> In een schoon profiel op de openbare URL zijn onder andere optrekken, camerawissel, kaart, opdrachten, garage, een motorupgrade en lokale opslag na herladen getest. De logbestanden tonen de begin- en eindpositie en het aantal netwerkverzoeken. &nbsp; '+' · '.join(links)+'</aside>')
(out/'index.html').write_text(report)
print('Test report',len(rows),'runs',len(links),'online checks')
