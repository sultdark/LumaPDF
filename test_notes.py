"""Exercise the local reader in an isolated Chromium test profile using sample PDFs."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import functools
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
    def snap(name):
        p.mouse.move(1,1);p.wait_for_timeout(300)
        p.screenshot(path=root/(name+'.png'))
    def select(phrase,endphrase=None):
        span=p.locator('.textLayer span').filter(has_text=phrase).first
        span.scroll_into_view_if_needed()
        box=span.evaluate("""(s,phrase)=>{const range=document.createRange();range.setStart(s.firstChild,s.textContent.indexOf(phrase));range.setEnd(s.firstChild,s.textContent.indexOf(phrase)+phrase.length);return range.getBoundingClientRect().toJSON()}""",phrase)
        end=box
        if endphrase:
            end=p.locator('.textLayer span').filter(has_text=endphrase).first.evaluate("""(s,phrase)=>{const range=document.createRange();range.setStart(s.firstChild,s.textContent.indexOf(phrase));range.setEnd(s.firstChild,s.textContent.indexOf(phrase)+phrase.length);return range.getBoundingClientRect().toJSON()}""",endphrase)
        y=box['y']+box['height']*.48
        p.mouse.move(box['x']+1,y)
        p.mouse.down()
        p.mouse.move(end['x']+end['width']-1,end['y']+end['height']*.48,steps=12)
        p.mouse.up()
        expect(e('noteBody')).to_be_visible(timeout=5000)
        print('Selection',p.evaluate('getSelection().toString()'))
    p.wait_for_selector('.lineNo')
    snap('cream')
    e('mode4').click();snap('charcoal')
    e('mode2').click()
    e('percent').click()
    e('container').evaluate('(c)=>c.scrollTop=235')
    select('Compare 0.018 with 0.081.')
    print('Line label',e('notePage').text_content())
    expect(e('notePage')).to_contain_text('Line')
    assert not p.locator('dialog[open]').count()
    print('popup',e('noteEditor').bounding_box(),p.evaluate('getSelection().getRangeAt(0).getBoundingClientRect().toJSON()'))
    assert p.evaluate('''() => {const a=getSelection().getRangeAt(0).getBoundingClientRect(),b=document.querySelector('#noteEditor').getBoundingClientRect();return b.width<340 && b.height<100 && b.top>=a.bottom && b.top<a.bottom+20}''')
    snap('select')
    p.keyboard.press('Control+c')
    assert p.evaluate('navigator.clipboard.readText()').strip()=='Compare 0.018 with 0.081.'
    p.keyboard.type('Test')
    expect(e('noteBody')).to_have_value('Test')
    e('noteBody').click()
    expect(e('noteEditor')).to_be_visible()
    question='Check the decimal place against the original table.'
    e('noteBody').fill(question)
    snap('editor')
    e('noteBody').press('Control+Enter')
    expect(e('noteCount')).to_have_text('1')
    p.wait_for_function("CSS.highlights.get('luma-target')?.size>0")
    snap('first-note')
    p.keyboard.press('0');p.keyboard.press('5')
    p.keyboard.press('f');p.wait_for_timeout(450)
    e('next').click()
    expect(e('page')).to_have_value('2')
    p.wait_for_selector('[data-page-number="2"] .textLayer span')
    select('The weekday peak','MW on the weekend.')
    p.keyboard.press('Control+n')
    expect(e('noteEditor')).to_be_visible()
    question2='Compare these two peaks with the chart before citing the figures.'
    e('noteBody').fill(question2)
    e('saveNote').click()
    expect(e('noteCount')).to_have_text('2')
    p.wait_for_timeout(300)
    snap('notebook')
    with p.expect_download() as annotated:e('savePdf').click()
    annotated.value.save_as(root/'example-with-notes.pdf')
    e('prev').click();e('percent').click();e('mode2').evaluate('b=>b.click()')
    e('container').evaluate('(c)=>c.scrollTop=185')
    p.wait_for_timeout(350)
    select('Which one lets you follow the next line without losing your place?')
    e('noteBody').fill('Compare Cream and Charcoal again in low light.')
    snap('example')
    p.keyboard.press('Escape')
    e('copyAll').click()
    expect(e('message')).to_contain_text('Copied')
    clip=p.evaluate('navigator.clipboard.readText()')
    print(clip)
    assert 'Welcome.pdf' in clip and 'Page 1' in clip and 'Page 2' in clip and question in clip and question2 in clip
    assert 'Page 1 · Line' in clip and 'Page 2 · Line' in clip and 'by Sult' in clip
    assert '81' in clip and '0.018' in clip and '0.081' in clip
    assert 'Select a line of text' not in clip
    with p.expect_download() as exported:e('exportNotes').click()
    dl=exported.value
    dl.save_as(root/'example-notes.md')
    assert (root/'example-notes.md').read_text(encoding='utf-8')==clip.replace('\r\n','\n')
    p.reload();p.wait_for_selector('.page[data-loaded] .textLayer span')
    e('notesBtn').click();expect(e('noteCount')).to_have_text('2')
    p.wait_for_function("CSS.highlights.get('luma-mark')?.size>0")
    p.locator('.loc').last.click()
    expect(e('page')).to_have_value('2')
    p.locator('.editOne').last.click()
    e('noteBody').fill('راجع القيم بالألمانية. Größe × 2')
    e('saveNote').click()
    p.locator('.copyOne').last.click();p.wait_for_timeout(250)
    clip=p.evaluate('navigator.clipboard.readText()')
    assert 'راجع القيم' in clip and 'Größe' in clip and question not in clip
    e('file').set_input_files({'name':'renamed.pdf','mimeType':'application/pdf','buffer':(root/'LumaPDF'/'reader'/'Welcome.pdf').read_bytes()})
    expect(e('filename')).to_have_text('renamed.pdf')
    expect(e('noteCount')).to_have_text('2')
    p.locator('.editOne').last.click();e('removeNote').click();e('removeNote').click()
    expect(e('noteCount')).to_have_text('1')
    e('file').set_input_files({'name':'renamed.pdf','mimeType':'application/pdf','buffer':(root/'long.pdf').read_bytes()})
    expect(e('count')).to_have_text('/ 50');expect(e('noteCount')).to_be_hidden()
    e('pageNote').click()
    e('noteBody').fill('Check figure 1');e('saveNote').click();expect(e('noteCount')).to_have_text('1')
    e('copyAll').click();p.wait_for_timeout(250)
    assert 'Page note without a text selection' in p.evaluate('navigator.clipboard.readText()')
    print('PASS notes, highlights, quotes, clipboard, Markdown, reopening, editing, UTF-8, document identity and page-only notes')
    assert not errors,errors
    b.close()
svr.shutdown()
