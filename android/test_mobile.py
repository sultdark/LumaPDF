"""Exercise APK assets in touch-enabled Chromium with a mock Android message port."""
from base64 import b64decode
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from io import BytesIO
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from pypdf import PdfReader
from build import OUT, stage
import sys
import zipfile


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {'.mjs':'text/javascript', '.js':'text/javascript', '.wasm':'application/wasm'}
    def log_message(self, *args):
        pass


channel = """() => {
  const {port1,port2} = new MessageChannel();
  window.commands = [];
  window.send = (...args) => port1.postMessage(JSON.stringify(args));
  port1.onmessage = ({data}) => {
    const msg = JSON.parse(data);
    commands.push(msg);
    if(msg[0]==='ready')send('sample');
    if(msg[0]==='save')send('next');
    if(msg[0]==='part')send(msg[2]?'saved':'next');
  };
  window.postMessage('luma',location.origin,[port2]);
}"""


def test(browser, url):
    p = browser.new_page(viewport={'width':384, 'height':790}, device_scale_factor=2,
                         is_mobile=True,has_touch=True)
    p.set_default_timeout(10000)
    errors = []
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda msg: print(msg.text[:240]) if msg.type in ('warning','error') else None)
    def wait(expression):
        for _ in range(100):
            if p.evaluate(expression): return
            p.wait_for_timeout(100)
        raise AssertionError((expression, errors))
    def shot(name):
        p.screenshot(path=OUT/(name+'.png'),scale='css')
    def connect():
        p.goto(url)
        p.evaluate(channel)
        p.wait_for_selector('.page[data-loaded] canvas')
        p.wait_for_selector('.lineNo')
        p.wait_for_timeout(350)
    def tap(selector):
        p.locator(selector).first.tap()
    connect()
    shot('reader')
    assert p.inner_text('#count') == '/ 2'
    for width,height in [(320,640),(360,740),(412,874),(790,384),(900,1040),(384,790)]:
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_timeout(200)
        for tag in ['header','nav','#container']:
            assert p.eval_on_selector(tag,'n=>n.scrollWidth<=n.clientWidth+1'),(width,tag)
        if height < 400:
            shot('landscape')
    tap('#next')
    assert p.input_value('#page')=='2'
    tap('#prev')
    tap('#sideBtn')
    shot('palette')
    for i in [0,1,2,3,4,5,6]:
        if not p.is_visible('#side'):tap('#sideBtn')
        tap('#mode'+str(i))
        assert p.get_attribute('#mode'+str(i),'aria-pressed')=='true'
    p.fill('#inkHex','#ffeecc')
    p.locator('#inkHex').blur()
    tap('#mode4')
    p.wait_for_timeout(300)
    shot('dark')
    tap('#findBtn')
    p.fill('#query','colors')
    wait("document.querySelector('#matches').textContent.includes('/')")
    tap('#endFind')
    tap('#help')
    shot('tools')
    tap('#plus')
    tap('#width')
    if p.is_enabled('#prev'):
        tap('#prev')
    p.wait_for_timeout(500)
    tap('.page[data-page-number="1"] .lineNo[data-line="6"]')
    p.fill('#noteBody','ملاحظة عن القراءة · Kürzer')
    shot('note')
    tap('#saveNote')
    assert 'Line 6' in p.inner_text('.loc'), p.inner_text('.loc')
    tap('#pageNote')
    assert not p.is_visible('#side')
    p.fill('#noteBody','Review this page')
    tap('#saveNote')
    shot('notes')
    assert p.inner_text('#noteCount')=='2'
    tap('#copyAll')
    wait("commands.some(x=>x[0]==='copy')")
    copied = p.evaluate("commands.find(x=>x[0]==='copy')[1]")
    assert 'Kürzer' in copied and 'Review this page' in copied
    def export(selector):
        p.evaluate('commands.length=0')
        tap(selector)
        wait("commands.some(x=>x[0]==='part'&&x[2])")
        return b''.join(map(b64decode,p.evaluate("commands.filter(x=>x[0]==='part').map(x=>x[1])")))
    assert export('#exportNotes').decode('utf-8') == copied
    data = export('#savePdf')
    pdf = PdfReader(BytesIO(data))
    assert {a.get_object()['/Subtype'] for a in pdf.pages[0]['/Annots']}=={'/Highlight','/Text'}
    (OUT/'testassets'/'marked.pdf').write_bytes(data)
    p.evaluate("send('open','marked.pdf','Copy.pdf')")
    wait("document.querySelector('#filename').textContent==='Copy.pdf'")
    assert p.inner_text('#noteCount')=='2'
    tap('#notesBtn')
    assert 'Kürzer' in p.inner_text('#noteList')
    p.evaluate("send('back')")
    p.wait_for_selector('#side',state='hidden')
    connect()
    assert p.inner_text('#noteCount')=='2'
    assert p.get_attribute('#mode4','aria-pressed')=='true'
    tap('#open')
    wait("commands.some(x=>x[0]==='pick')")
    tap('#help')
    tap('#focus')
    assert not p.is_visible('nav')
    p.evaluate("send('back')")
    p.wait_for_selector('nav')
    p.evaluate("""() => {
        const c = document.querySelector('#container');
        const fire = (type, xs) => c.dispatchEvent(new TouchEvent(type, {
            cancelable:true, touches:xs.map((clientX,identifier) =>
              new Touch({identifier,clientX,clientY:240,target:c}))}));
        fire('touchstart',[120,220]);
        fire('touchmove',[70,270]);
        fire('touchend',[]);
    }""")
    assert int(p.inner_text('#percent').strip('%'))>80
    p.evaluate("""() => {
        commands.length=0;
        lumaAndroid.save('pdf','chunks.pdf',Uint8Array.from({length:530000},(_,i)=>i%256));
    }""")
    wait("commands.some(x=>x[0]==='part'&&x[2])")
    parts = p.evaluate("commands.filter(x=>x[0]==='part').map(x=>x[1])")
    assert len(parts)==3 and b''.join(map(b64decode,parts))==(bytes(range(256))*2071)[:530000]
    assert not errors,errors
    print('PASS: responsive viewer, modes, search, zoom, line and page notes, PDF + Markdown round trip, persistence, file request and Back.')
    p.close()


if __name__ == '__main__':
    folder = OUT/'testassets'
    if len(sys.argv)>1:
        with zipfile.ZipFile(sys.argv[1]) as apk:
            for name in apk.namelist():
                if name.startswith('assets/'):
                    dest=folder/name[7:]
                    if not dest.resolve().is_relative_to(folder.resolve()): raise ValueError(name)
                    dest.parent.mkdir(parents=True,exist_ok=True)
                    dest.write_bytes(apk.read(name))
    else:
        stage(folder)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(folder)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            test(browser,'http://127.0.0.1:%s/index.html'%server.server_port)
            browser.close()
    finally:
        server.shutdown()
