from contextlib import contextmanager
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright
import functools,sys
from PIL import Image
root=Path(__file__).parent.resolve()
class Static(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    extensions_map={'.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm'}
svr=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(root/'LumaPDF'/'reader')))
Thread(target=svr.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True)
    p=b.new_page(viewport={'width':1260,'height':865})
    p.set_default_timeout(6000)
    errors=[]
    def error(e):
        print('ERROR',e,flush=True)
        errors.append(str(e))
    p.on('pageerror',error)
    p.on("console",lambda msg:print(msg.type,msg.text[:320],flush=True) if msg.type!='debug' else None)
    p.on("response",lambda r:print('http',r.status,r.url,flush=True) if r.status>=400 else None)
    p.goto('http://127.0.0.1:'+str(svr.server_port)+'/index.html')
    p.wait_for_timeout(1250)
    p.screenshot(path=root/'start.png')
    print('state',p.locator('#viewer').inner_html()[:600],flush=True)
    p.wait_for_selector('.page[data-loaded] canvas')
    for idx in [4,0,1,2,3,5,6]:
        p.click('#mode'+str(idx))
        p.wait_for_timeout(150)
        page=p.locator('.page').first
        r=page.bounding_box()
        path=root/('s'+str(idx)+'.png')
        p.screenshot(path=path)
        with Image.open(path) as im: print('mode',idx,'paper',im.getpixel((int(r['x']+16),int(r['y']+12))),'scroll',p.eval_on_selector('#side','e=>[e.scrollHeight,e.clientHeight]'),flush=True)
    p.keyboard.press('0')
    p.keyboard.press('Control+f')
    p.locator('#query').fill('compare')
    p.wait_for_timeout(650)
    print('Matches',p.locator('#matches').inner_text(),flush=True)
    p.screenshot(path=root/'find.png')
    p.keyboard.press('Escape')
    p.click('#fit');p.click('#next');p.wait_for_timeout(400)
    print('page',p.locator('#page').input_value(),p.locator('#percent').inner_text())
    p.click('#rotate');p.wait_for_timeout(400);p.screenshot(path=root/'turn.png')
    p.set_viewport_size({'width':960,'height':645});p.wait_for_timeout(300)
    p.click('#mode4');p.screenshot(path=root/'small.png')
    p.click('#sources');p.screenshot(path=root/'sources.png')
    print('errors',errors,flush=True)
    b.close()
svr.shutdown()
