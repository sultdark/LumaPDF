"""Restore only the Windows x64 runtime files used by Luma PDF."""
import io,requests,hashlib,tarfile,zipfile,base64,concurrent.futures
from pathlib import Path
src=Path(__file__).resolve().parent
app=src/'LumaPDF'
web=app/'reader'
def save(root,name,data):
    to=root/name
    if not to.resolve().is_relative_to(root.resolve()):
        raise ValueError('Invalid dependency path')
    to.parent.mkdir(exist_ok=True,parents=True)
    to.write_bytes(data)
def browser():
    v='1.0.4402.50'
    n='microsoft.web.webview2'
    a=requests.get(f'https://api.nuget.org/v3-flatcontainer/{n}/{v}/{n}.{v}.nupkg',timeout=70)
    a.raise_for_status()
    if hashlib.sha256(a.content).hexdigest()!='ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b':
        raise ValueError('WebView2 package differs from the pinned build')
    z=zipfile.ZipFile(io.BytesIO(a.content))
    for f in z.namelist():
        if f in ('lib/net462/Microsoft.Web.WebView2.WinForms.dll','lib/net462/Microsoft.Web.WebView2.Core.dll','runtimes/win-x64/native/WebView2Loader.dll'):
            save(app,Path(f).name,z.read(f))
        elif f in ('LICENSE.txt','NOTICE.txt'):
            save(app/'licenses','WebView2-'+f,z.read(f))
    print('WebView2',v)
def pdfjs():
    v='6.5.438'
    a=requests.get(f'https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-{v}.tgz',timeout=90)
    a.raise_for_status()
    expected='vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA=='
    if base64.b64encode(hashlib.sha512(a.content).digest()).decode()!=expected:
        raise ValueError('PDF.js package differs from the pinned build')
    print('PDF.js',v,len(a.content))
    t=tarfile.open(fileobj=io.BytesIO(a.content),mode='r:gz')
    for f in t.getmembers():
        name=f.name.removeprefix('package/')
        if not f.isfile():continue
        if name.startswith(('cmaps/','standard_fonts/','wasm/','iccs/','web/images/')) or name in ('LICENSE','legacy/web/pdf_viewer.css','legacy/web/pdf_viewer.mjs','legacy/build/pdf.min.mjs','legacy/build/pdf.worker.min.mjs'):
            save(web/'pdfjs',name.removeprefix('legacy/'),t.extractfile(f).read())
def pdflib():
    v='1.17.1'
    a=requests.get(f'https://registry.npmjs.org/pdf-lib/-/pdf-lib-{v}.tgz',timeout=70)
    a.raise_for_status()
    expected='V/mpyJAoTsN4cnP31vc0wfNA1+p20evqqnap0KLoRUN0Yk/p3wN52DOEsL4oBFcLdb76hlpKPtzJIgo67j/XLw=='
    if base64.b64encode(hashlib.sha512(a.content).digest()).decode()!=expected:
        raise ValueError('pdf-lib package differs from the pinned build')
    t=tarfile.open(fileobj=io.BytesIO(a.content),mode='r:gz')
    for f in ('dist/pdf-lib.esm.min.js','LICENSE.md'):
        save(web/'pdflib',Path(f).name,t.extractfile('package/'+f).read())
    print('pdf-lib',v)
if __name__=="__main__":
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        for fut in (pool.submit(pdfjs),pool.submit(browser),pool.submit(pdflib)):fut.result()
