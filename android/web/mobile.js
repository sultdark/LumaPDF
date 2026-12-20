// Loaded before reader.js, only in the Android build.
(() => {
  const $ = id => document.getElementById(id);
  let reader, port, transfer;
  const post = (...args) => port.postMessage(JSON.stringify(args));
  const connect = () => { if (port && reader) post('ready'); };
  window.addEventListener('message', event => {
    if (event.data !== 'luma' || !event.ports[0] || port) return;
    port = event.ports[0];
    port.onmessage = event => receive(...JSON.parse(event.data));
    connect();
  });
  async function bytes(path) {
    const response = await fetch(path, {cache:'no-store'});
    if (!response.ok) throw Error('Unreadable file');
    const stream = response.body.getReader(), chunks = [];
    let size = 0;
    for (;;) {
      const {value, done} = await stream.read();
      if (done) break;
      size += value.byteLength;
      if (size > 128 * 1024 * 1024) {
        await stream.cancel();
        throw Error('Too large');
      }
      chunks.push(value);
    }
    const result = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { result.set(chunk,offset); offset += chunk.length; }
    return result.buffer;
  }
  function receive(action, path, title) {
    switch (action) {
      case 'sample': reader.sample(); break;
      case 'open':
        if ($('toolsDialog').open) $('toolsDialog').close();
        if ($('details').open) $('details').close();
        reader.panel(false);
        reader.openPdf(title, () => bytes(path));
        break;
      case 'oversize':
        if (!reader.viewer.pagesCount) reader.sample();
        reader.say('Choose a PDF under 128 MB for this phone.'); break;
      case 'next': {
        if (!transfer) return;
        // One chunk per acknowledgement keeps memory use independent of the export size.
        const {data, offset} = transfer;
        const end = Math.min(offset + 192 * 1024, data.length);
        let chunk = '';
        for (let i=offset; i<end; i+=8192)
          chunk += String.fromCharCode(...data.subarray(i,Math.min(i+8192,end)));
        transfer.offset = end;
        post('part', btoa(chunk), end === data.length);
        break;
      }
      case 'saved':
        reader.say(transfer?.kind === 'pdf' ? 'Annotated PDF saved.' : 'Markdown saved.');
        transfer = null; break;
      case 'cancel': transfer = null; break;
      case 'error':
        transfer = null;
        reader.say('Could not complete the action. Try a different file or folder.'); break;
      case 'back': back(); break;
    }
  }
  function back() {
    if ($('locked').open) $('cancelPass').click();
    else if ($('details').open) $('details').close();
    else if ($('toolsDialog').open) $('toolsDialog').close();
    else if (!$('noteEditor').hidden) reader.notebook.finish();
    else if (!$('side').hidden) reader.panel(false);
    else if (!$('searchbar').hidden) $('endFind').click();
    else if (document.body.classList.contains('focus')) $('exitFocus').click();
    else if (!getSelection().isCollapsed) getSelection().removeAllRanges();
    else post('leave');
  }
  function arrange() {
    const {panel, compare, container, refit} = reader;
    panel(false);
    const header = document.querySelector('header'), brand = header.querySelector('.brand');
    brand.querySelector('span').replaceChildren('Luma ', Object.assign(document.createElement('b'),{textContent:'PDF'}));
    brand.querySelector('span').append($('filename'));
    $('open').title = 'Open a PDF';
    $('open').onclick = () => { if (port && reader.notebook.finish()) post('pick'); };
    $('help').innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="4"/></svg>';
    $('help').title = 'More tools';
    $('help').setAttribute('aria-label','More tools');
    const nav = document.querySelector('nav');
    const dialog = document.createElement('dialog');
    dialog.id = 'toolsDialog';
    dialog.setAttribute('aria-labelledby','toolsTitle');
    dialog.innerHTML = '<div class="top"><h2 id="toolsTitle">Reading tools</h2><button id="closeTools" aria-label="Close"><svg class="icon"><use href="#close"/></svg></button></div>' +
      '<div class="zoomRow"><span>Zoom</span></div><div class="grid"></div>' +
      '<label class="switch row">Line numbers<input id="lineSwitch" type="checkbox"></label>' +
      '<p>Pinch the page to zoom. Long-press text to select a passage or tap a line number to write a note.</p>' +
      '<button id="welcome">Open sample PDF</button><small>Luma PDF for Android · Created by Sult</small>';
    document.body.append(dialog);
    dialog.querySelector('.zoomRow').append($('minus'),$('percent'),$('plus'));
    for (const [id,label] of [['width','Fit width'],['fit','Fit page'],['rotate','Rotate'],['focus','Focus']]) {
      const b = $(id);
      b.append(label);
      dialog.querySelector('.grid').append(b);
      b.addEventListener('click',()=>dialog.close());
    }
    $('welcome').onclick = () => { dialog.close(); reader.sample(); };
    $('help').onclick = () => { panel(false); dialog.showModal(); };
    $('closeTools').onclick = () => dialog.close();
    $('exitFocus').textContent = 'Exit focus';
    $('lineSwitch').checked = localStorage.getItem('luma.lines') !== 'off';
    function toggleLines() {
      document.body.classList.toggle('noLines',!$('lineSwitch').checked);
      try { localStorage.setItem('luma.lines',$('lineSwitch').checked?'on':'off'); } catch {}
      refit();
    }
    $('lineSwitch').onchange = toggleLines;
    toggleLines();
    const pageTools = nav.querySelector('.tools');
    $('sideBtn').innerHTML = '<span class="aa">Aa</span><span id="sideName"></span>';
    $('sideBtn').setAttribute('aria-label','Reading modes');
    $('sideBtn').title = 'Reading modes';
    $('notesBtn').title = 'Notes';
    $('notesBtn').setAttribute('aria-label','Notes');
    nav.replaceChildren(pageTools,$('sideBtn'),$('notesBtn'));
    panel(false);
    $('notesBtn').addEventListener('click',() => $('side').scrollTop = 0);
    $('sideBtn').addEventListener('click',() => $('side').scrollTop = 0);
    $('noNotes').querySelector('p').textContent = 'Long-press a few words or tap a line number. Type your note, then tap Save.';
    const heading = document.querySelector('.modes h1');
    heading.insertAdjacentHTML('beforeend','<button id="closeModes" aria-label="Close reading modes"><svg class="icon"><use href="#close"/></svg></button>');
    $('closeModes').onclick = () => panel(false);
    $('choices').insertAdjacentHTML('afterend','<button id="compare">Compare with original</button>');
    $('compare').onclick = () => { compare(); panel(false); };
    $('choices').addEventListener('click', e => {
      const id = e.target.closest('button')?.id;
      if (id && id !== 'mode6') panel(false);
    });
    $('stage').addEventListener('click', e => {
      if (!$('side').hidden) { e.stopPropagation(); panel(false); }
    },true);
    $('findBtn').addEventListener('click', () => panel(false));
    $('sideBtn').addEventListener('click', () => {if (!$('searchbar').hidden) $('endFind').click();});
    $('notesBtn').addEventListener('click', () => {if (!$('searchbar').hidden) $('endFind').click();});
    $('stage').addEventListener('pointerdown', e => {
      if ($('guide').checked) $('stage').onpointermove(e);
    });
    // Touch selection handles can move after pointerup or after a pointercancel.
    // Wait until the user finishes adjusting them before offering the note.
    let delay;
    document.addEventListener('selectionchange', () => {
      clearTimeout(delay);
      delay = setTimeout(() => {
        const s = getSelection();
        if (!s.isCollapsed && container.contains(s.anchorNode) && container.contains(s.focusNode)
            && !$('noteBody').value && document.activeElement!==$('noteBody') &&
            s.anchorNode.parentElement?.closest('.textLayer') && s.focusNode.parentElement?.closest('.textLayer'))
          reader.notebook.offerSelection();
      },350);
    });
    pinch();
  }
  function pinch() {
    const {container, viewer, scale} = reader;
    let gesture;
    const distance = ([a,b]) => Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    container.addEventListener('touchstart', e => {
      if (e.touches.length!==2 || !viewer.pagesCount) return;
      const [a,b] = e.touches, rect = container.getBoundingClientRect();
      const x = (a.clientX+b.clientX)/2-rect.left, y = (a.clientY+b.clientY)/2-rect.top;
      gesture = {start:Math.max(1,distance(e.touches)), ratio:1, scale:viewer.currentScale,
        x,y, left:container.scrollLeft+x, top:container.scrollTop+y};
      $('viewer').style.transformOrigin = gesture.left+'px '+gesture.top+'px';
      e.preventDefault();
    },{passive:false});
    container.addEventListener('touchmove',e => {
      if (!gesture || e.touches.length!==2) return;
      e.preventDefault();
      gesture.ratio = Math.max(.15/gesture.scale,Math.min(5/gesture.scale,distance(e.touches)/gesture.start));
      $('viewer').style.transform = 'scale('+gesture.ratio+')';
    },{passive:false});
    function finish() {
      if (!gesture) return;
      const g = gesture;
      gesture = null;
      $('viewer').style.transform = '';
      const before = container.scrollHeight;
      scale(g.scale*g.ratio);
      container.scrollTo(g.left*g.ratio-g.x, g.top*container.scrollHeight/before-g.y);
    }
    container.addEventListener('touchend',finish);
    container.addEventListener('touchcancel',finish);
  }
  window.lumaAndroid = {
    start(api) {
      reader = api;
      arrange();
      connect();
    },
    margin() { return document.body.classList.contains('noLines') ? 16 : 68; },
    copy(text) { post('copy',text); },
    save(kind,name,data) {
      if (transfer) { reader.say('Finish the current export first.'); return; }
      transfer = {kind,data,offset:0};
      post('save',kind,name.replace(/\.pdf$/i,'') || 'Document');
    }
  };
  setTimeout(() => {
    if (!reader || !port) $('loading').textContent = 'Update Android System WebView, then reopen Luma PDF.';
  },15000);
})();
