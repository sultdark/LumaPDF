"""Exercise the local reader in an isolated Chromium test profile using sample PDFs."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import functools,re
root=Path(__file__).parent.resolve()
class Static(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    extensions_map={'.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm'}
svr=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(root/'LumaPDF'/'reader')))
Thread(target=svr.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(headless=True)
    ctx=b.new_context(viewport={'width':1270,'height':865},permissions=['clipboard-read','clipboard-write'])
    p=ctx.new_page()
    p.set_default_timeout(10000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda msg:print(msg.type,msg.text[:320]) if msg.type!='debug' else None)
    p.on('request',lambda r:errors.append(r.url[:100]) if r.url.startswith('http') and not r.url.startswith('http://127.0.0.1:') else None)
    p.goto('http://127.0.0.1:'+str(svr.server_port)+'/index.html')
    p.wait_for_selector('.page[data-loaded] .textLayer span')
    e=lambda id:p.locator('#'+id)
    def load(name):
        e('file').set_input_files(str(root/name))
        expect(e('filename')).to_have_text(name)
        p.wait_for_selector('.lineNo')
    def nums(page):
        return p.locator(f'[data-page-number="{page}"] .lineNo')
    def line(page,num):
        return p.locator(f'[data-page-number="{page}"] .lineNo[data-line="{num}"]')
    p.wait_for_selector('.lineNo')
    def export(name,shortcut=False):
        with p.expect_download(timeout=12000) as dl:
            if shortcut:p.keyboard.press('Control+s')
            else:e('savePdf').click()
        dl.value.save_as(root/name)
        assert dl.value.suggested_filename.endswith('-notes.pdf')
        assert (root/name).read_bytes().startswith(b'%PDF')
    p.on('console', lambda msg:print(msg.text) if msg.type=='error' else None)
    line(1,8).click()
    e('noteBody').fill('Review the decimal place. مراجعة')
    e('saveNote').click()
    e('pageNote').click()
    e('noteBody').fill('Check the figure.')
    e('saveNote').click()
    e('next').click()
    line(2,16).click()
    e('noteBody').fill('Prüfen – 93 MW')
    e('saveNote').click()
    e('rotate').click()
    export('with-notes.pdf')
    load('with-notes.pdf')
    expect(e('noteCount')).to_have_text('3')
    expect(p.locator('.loc').last).to_have_text('Page 2 · Line 16')
    p.locator('.editOne').last.click()
    expect(e('noteBody')).to_have_value('Prüfen – 93 MW')
    e('noteBody').fill('Updated comment')
    e('saveNote').click()
    export('revised.pdf',True)
    p.evaluate('localStorage.clear()')
    load('revised.pdf')
    expect(e('noteCount')).to_have_text('3')
    expect(p.locator('.entry p').last).to_have_text('Updated comment')
    expect(p.locator('.entry p').first).to_have_text('Check the figure.')
    expect(p.locator('.entry p').nth(1)).to_contain_text('مراجعة')
    e('pageNote').click()
    e('noteBody').fill('Extra note')
    e('saveNote').click()
    e('filterNotes').fill('Extra')
    expect(p.locator('.entry')).to_have_count(1)
    assert not errors,errors
    from pypdf import PdfReader
    reader=PdfReader(root/'revised.pdf')
    assert len(reader.pages)==2
    exported=[a.get_object() for pg in reader.pages for a in pg['/Annots']]
    assert len(exported)==3
    assert {str(a['/Subtype']) for a in exported}=={'/Highlight','/Text'}
    mark=next(a for a in exported if 'decimal' in a['/Contents'])
    x,y,x2,y2=mark['/Rect']
    assert 47<x<53 and 220<y<259 and x2>460 and y2-y>9,(x,y,x2,y2)
    assert 'مراجعة' in mark['/Contents']
    assert 'Updated comment' in {a['/Contents'] for a in exported}
    print('PASS PDF with native comments, reopen, edit, save again, clean profile import and filtering')
    b.close()
svr.shutdown()
