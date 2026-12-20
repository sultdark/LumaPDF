"""Build with the Android SDK and Java 17. See android/README.md."""
from pathlib import Path
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
import xml.etree.ElementTree as ET
from sample import create

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = HERE/'out'
WEB = ROOT/'LumaPDF'/'reader'
SDK = Path(os.environ.get("ANDROID_HOME", Path.home()/"Android"/"Sdk"))
TOOLS = Path(os.environ.get("LUMA_TOOLS", SDK/"build-tools"/"36.0.0"))
ANDROID = Path(os.environ.get("LUMA_PLATFORM", SDK/"platforms"/"android-36"))/"android.jar"
JAVA = Path(os.environ.get("JAVA_HOME", ""))/"bin"
VERSION = ET.parse(HERE/'AndroidManifest.xml').getroot().get(
    '{http://schemas.android.com/apk/res/android}versionName')

def run(*args):
    subprocess.run([str(x) for x in args], check=True)

def stage(assets):
    assets.mkdir(parents=True,exist_ok=True)
    if not (WEB/"pdfjs/build/pdf.worker.min.mjs").exists() or not (WEB/"pdflib/pdf-lib.esm.min.js").exists():
        sys.path.insert(0,str(ROOT))
        import deps
        deps.pdfjs()
        deps.pdflib()
    for folder in ("pdfjs","pdflib"):
        shutil.copytree(WEB/folder, assets/folder, dirs_exist_ok=True)
    for name in ("reader.js","lines.js","modes.js","notes.js","pdf-notes.js","reader.css","notes.css"):
        shutil.copyfile(WEB/name, assets/name)
    for name in ("mobile.js","mobile.css"):
        shutil.copyfile(HERE/"web"/name, assets/name)
    html = (WEB/"index.html").read_text(encoding="utf-8")
    html = html.replace("</head>", '<link rel="stylesheet" href="mobile.css">\n</head>')
    html = html.replace('<script type="module"', '<script src="mobile.js"></script>\n<script type="module"')
    html = html.replace("in WebView2","in Android System WebView")
    (assets/"index.html").write_text(html,encoding="utf-8")
    create(assets/"Welcome.pdf")

def build(work):
    assets = work/"assets"
    stage(assets)
    res = work/"res"
    shutil.copytree(HERE/"res",res)
    (res/"drawable-nodpi").mkdir()
    shutil.copyfile(ROOT/"docs/icon.png",res/"drawable-nodpi/luma.png")
    compiled = work/"resources.zip"
    package = work/"base.apk"
    resources = work/"resources.apk"
    run(TOOLS/"aapt2","compile","--dir",res,"-o",compiled)
    run(TOOLS/"aapt2","link","-I",ANDROID,"--manifest",HERE/"AndroidManifest.xml",
        "-A",assets,"-o",resources,compiled)
    classes, dex = work/"classes", work/"dex"
    classes.mkdir()
    dex.mkdir()
    run(JAVA/"javac","-encoding","UTF-8","-source","8","-target","8",
        "-bootclasspath",str(TOOLS/"core-lambda-stubs.jar")+os.pathsep+str(ANDROID),
        "-d",classes,*sorted((HERE/"src").rglob("*.java")))
    run(JAVA/"java","-cp",TOOLS/"lib/d8.jar","com.android.tools.r8.D8","--release",
        "--min-api","29","--lib",ANDROID,"--output",dex,*sorted(classes.rglob("*.class")))
    # Write fresh headers before alignment. Appending to the aapt2 archive can
    # leave its streaming ZIP headers inconsistent with the central directory.
    with zipfile.ZipFile(resources) as src, zipfile.ZipFile(package,"w") as z:
        for entry in src.infolist():
            z.writestr(entry.filename,src.read(entry),compress_type=entry.compress_type)
        z.write(dex/"classes.dex","classes.dex",compress_type=zipfile.ZIP_DEFLATED)
    unsigned = OUT/f"LumaPDF-{VERSION}-Android-unsigned.apk"
    run(TOOLS/"zipalign","-f","4",package,unsigned)
    key = os.environ.get("LUMA_KEYSTORE")
    if not key:
        print("Unsigned package",unsigned)
        return
    signed = OUT/f"LumaPDF-{VERSION}-Android.apk"
    signer = (JAVA/"java","-jar",TOOLS/"lib/apksigner.jar")
    run(*signer,"sign","--ks",key,"--ks-pass","env:LUMA_STORE_PASS",
        "--ks-key-alias",os.environ.get("LUMA_KEY_ALIAS","luma"),
        "--v4-signing-enabled","false","--out",signed,unsigned)
    run(*signer,"verify","--verbose","--print-certs",signed)
    run(TOOLS/"zipalign","-c","4",signed)
    print(signed.name,signed.stat().st_size,"bytes\nSHA-256",hashlib.sha256(signed.read_bytes()).hexdigest())

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    if "--assets-only" in sys.argv:
        stage(OUT/"assets")
    else:
        with tempfile.TemporaryDirectory(dir=OUT) as work:
            build(Path(work))
