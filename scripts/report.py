"""Build the Dutch technical appendix from recorded Chrome tests only.

For a new measurement, run tests/benchmark.mjs and replace matching entries
under docs/lab/runs. Before and after the rendering change are kept separate.
"""
import json,shutil,re,html
from pathlib import Path
src=Path('docs/lab')
out=Path('dist/rapport')
out.mkdir(exist_ok=True,parents=True)
report=Path('docs/report.html').read_text()
rows=[]
for file in sorted((src/'runs').glob('*.json')):
    data=json.loads(file.read_text())
    assert len(data['scenes'])==5 and data['all']['frames']==sum(s['frames'] for s in data['scenes'])
    assert data['hardware']['soft'] is True and 'SwiftShader' in data['device']
    shutil.copyfile(file,out/file.name)
    rows.append(dict(revision='Vóór' if file.stem.startswith('a-') else 'Na',
        all=data['all'],settings=dict(preset=data['settings']['preset']),renderer=data['renderer'],
        viewport=data['viewport'],filename=file.name,scenes=[dict(scaleMin=s['scaleMin'],
            scaleMax=s['scaleMax']) for s in data['scenes']]))
assert rows
order='Potato Low Medium High Ultra Extreme Cinematic'.split()
rows.sort(key=lambda r:(order.index(r['settings']['preset']),r['revision']=='Na'))
report=report.replace('MEASUREMENTS',json.dumps(rows,ensure_ascii=False))
tests=(src/'tests.txt').read_text()
count=int(re.search(r'^ℹ pass (\d+)$',tests,re.M)[1])
assert count==int(re.search(r'^ℹ tests (\d+)$',tests,re.M)[1]) and 'ℹ fail 0' in tests
report=report.replace('TESTCOUNT',str(count))
stats=json.loads(re.search(r'^ℹ ({"ticks":.*})$',tests,re.M)[1])
for k in ('ticks','crashes','maxTraffic','maxPopulation','medianMs','p95Ms'):
    report=report.replace('STRESS_'+k,str(round(stats[k],2)).replace('.',','))
shutil.copyfile(src/'tests.txt',out/'tests.txt')
for image in (src/'pictures').glob('*.webp'):
    shutil.copyfile(image,out/image.name)
links=[]
for file in sorted((src/'data').glob('*.json')):
    data=json.loads(file.read_text())
    assert not data.get('errors') and not data.get('jsErrors') and not data.get('networkErrors')
    if file.name.startswith('online-') and data.get('restored'):
        links.append('<a href="'+file.name+'">'+html.escape(data['api'])+' ↗</a>')
    shutil.copyfile(file,out/file.name)
if links:
    report=report.replace('<div id="validation"></div>','<aside><strong>Publieke websitetest in Google Chrome.</strong> In een schoon profiel op de openbare URL zijn onder andere optrekken, camerawissel, kaart, opdrachten, garage, een motorupgrade en lokale opslag na herladen getest. De logbestanden tonen de begin- en eindpositie en het aantal netwerkverzoeken. &nbsp; '+' · '.join(links)+'</aside>')
assert 'STRESS_' not in report and len(list((src/'pictures').glob('*.webp')))>=21
(out/'index.html').write_text(report)
print('Test report',count,'unit tests',len(rows),'runs',len(links),'online checks')
