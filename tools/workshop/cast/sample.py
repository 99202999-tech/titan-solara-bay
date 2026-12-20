"""Read the CC0 system asset index and the selected diffuse textures using byte ranges.
No other asset is downloaded. The renderer only samples head and neck faces.
"""
from pathlib import Path
import zlib, struct, zipfile, subprocess, hashlib, json
root=Path(__file__).resolve().parent
url='https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip'
def read_range(start,end):
    return subprocess.check_output(['curl','-fsS','--max-time','60','--connect-timeout','8','--range',str(start)+'-'+str(end),'--max-filesize','7000000',url])
def fetch():
    index=root/'tmp/mpfb.idx'
    index.parent.mkdir(exist_ok=True)
    if not index.exists():index.write_bytes(read_range(279689194,280737769))
    z=zipfile.ZipFile(index)
    out=root/'refs/system'
    out.mkdir(exist_ok=True,parents=True)
    lock=json.loads((root/'sources.lock.json').read_text())
    for name,expected in lock['pigment'].items():
        info=z.getinfo(name)
        dest=out/name.split('/')[-1]
        if not dest.exists():
            offset=info.header_offset+279689194
            body=read_range(offset,offset+info.compress_size+1023)
            assert body[:4]==b'PK\x03\x04'
            a,b=struct.unpack_from('<HH',body,26)
            assert body[30:30+a].decode('utf-8')==name
            begin=30+a+b
            data=zlib.decompress(body[begin:begin+info.compress_size],-15)
            assert zlib.crc32(data)==info.CRC and len(data)==info.file_size
            dest.write_bytes(data)
        data=dest.read_bytes()
        digest=hashlib.sha256(data).hexdigest()
        if digest!=expected:raise ValueError('Unexpected pigment data for '+name)
        print(digest, name, struct.unpack_from('>2I',data,16),flush=True)
if __name__=='__main__':fetch()
