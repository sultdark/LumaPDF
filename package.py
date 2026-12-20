from pathlib import Path
import zipfile,struct,hashlib
base=Path(__file__).parent.resolve()
app=base/'LumaPDF'
out=base/'dist'/'LumaPDF-1.3.0-Windows-x64.zip'
out.parent.mkdir(exist_ok=True)
items={}
for p in app.rglob('*'):
    if not p.is_file():continue
    f=p.relative_to(app).as_posix()
    if f in ['WebView2Loader.dll','Microsoft.Web.WebView2.WinForms.dll','Microsoft.Web.WebView2.Core.dll','LumaPDF.exe','licenses/WebView2-LICENSE.txt','licenses/WebView2-NOTICE.txt'] or f.startswith('reader/'):
        items[f]=p.read_bytes()
items['README.txt']=(base/'QUICKSTART.txt').read_text(encoding='utf-8').replace('\n','\r\n').encode()
for f in ['Luma.cs','app.manifest','Luma.ico','build.ps1']:
    items['source/'+f]=(base/f).read_bytes()
items['source/build.ps1']=items['source/build.ps1'].replace(b'Push-Location $PSScriptRoot',b'Push-Location (Split-Path -Parent $PSScriptRoot)').replace(b'LumaPDF\\',b'.\\').replace(b':Luma.ico',b':source\\Luma.ico').replace(b':app.manifest',b':source\\app.manifest').replace(b'@options Luma.cs',b'@options source\\Luma.cs')
items['source/BUILD.txt']=b'''Luma PDF 1.3 by Sult  /  source and reproducibility

The distributed Windows program is already built. To rebuild the host
on Windows with the .NET Framework C# compiler, use a copy of the full
extracted folder, close the reader and run .\\source\\build.ps1 in PowerShell.
The script uses the two included managed WebView2 assemblies and icon.
Use the normal release build. The optional -TestBuild switch creates
a separate Check.exe development build with a hidden test window.
When using Check.exe, run from the application folder. This test writes
a test profile, a log and two preview images in the parent folder. Use
only the included sample for testing.

The application UI sources are one level up in the reader folder.
The sample and icon are original static assets. Third party binaries
and library resources are unmodified components distributed under their
respective licenses. For dependency updates, see the Microsoft.Web.WebView2
NuGet package and the pdfjs-dist package on npm. Do not mix versions of
the PDF.js compatibility viewer, PDF runtime and worker.
'''
required=['LumaPDF.exe','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','reader/index.html','reader/reader.js','reader/reader.css','reader/modes.js','reader/notes.js','reader/pdf-notes.js','reader/pdflib/pdf-lib.esm.min.js','reader/pdflib/LICENSE.md','reader/lines.js','reader/notes.css','reader/Welcome.pdf','reader/pdfjs/build/pdf.min.mjs','reader/pdfjs/build/pdf.worker.min.mjs','reader/pdfjs/web/pdf_viewer.mjs','reader/pdfjs/web/pdf_viewer.css','reader/pdfjs/LICENSE','licenses/WebView2-LICENSE.txt','README.txt']
assert all(items[x] for x in required)
exe=items['LumaPDF.exe']
offset=struct.unpack_from('<I',exe,60)[0]
assert exe[offset:offset+6]==b'PE\0\0\x64\x86'
assert b'n\x00a\x00t\x00i\x00v\x00e\x00.\x00l\x00o\x00g' not in exe
assert sum(f.endswith('.exe') for f in items)==1
with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=8) as z:
    for f,data in sorted(items.items()):
        z.writestr('LumaPDF/'+f,data)
with zipfile.ZipFile(out) as z:
    assert z.testzip() is None
    for f,data in items.items():assert z.read('LumaPDF/'+f)==data
    print(z.read('LumaPDF/source/build.ps1').decode())
print(out, out.stat().st_size, len(items),hashlib.sha256(out.read_bytes()).hexdigest())
