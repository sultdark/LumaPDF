import {annotatedPdf,downloadPdf} from './pdf-notes.js';
import {setupLines} from './lines.js';
import {panel} from './modes.js';

const $=id=>document.getElementById(id);
function element(tag,cls,value){
  const node=document.createElement(tag);
  node.className=cls;
  node.textContent=value;
  return node;
}
function button(label,cls,act){
  const b=element('button',cls,label);
  b.type='button';
  b.onclick=act;
  return b;
}
function textRange(layer,start,end){
  const walk=document.createTreeWalker(layer,NodeFilter.SHOW_TEXT);
  const range=new Range();
  let at=0,found=false;
  for(let n=walk.nextNode();n;n=walk.nextNode()){
    const next=at+n.length;
    if(!found && start>=at && start<next){range.setStart(n,start-at);found=true}
    if(found && end<=next){range.setEnd(n,end-at);return range}
    at=next;
  }
  return null;
}
function capture(){
  const sel=getSelection();
  if(!sel.rangeCount || sel.isCollapsed)return null;
  const r=sel.getRangeAt(0);
  const layerOf=node=>(node.nodeType===1?node:node.parentElement)?.closest('#viewer .textLayer');
  const first=layerOf(r.startContainer),last=layerOf(r.endContainer);
  if(!first || !last)return null;
  const p=l=>Number(l.closest('.page').dataset.pageNumber);
  const page=p(first),end=p(last);
  const quote=sel.toString().trim();
  if(!quote || !page || !end)return null;
  const anchors=[];
  for(const layer of document.querySelectorAll('#viewer .page .textLayer')){
    const num=p(layer);
    if(num<page||num>end)continue;
    const prefix=new Range();
    prefix.selectNodeContents(layer);
    let start=0,stop=layer.textContent.length;
    if(layer===first){prefix.setEnd(r.startContainer,r.startOffset);start=prefix.toString().length}
    if(layer===last){prefix.setEnd(r.endContainer,r.endOffset);stop=prefix.toString().length}
    if(stop>start)anchors.push({page:num,start,text:layer.textContent.slice(start,stop)});
  }
  return {page,end,quote,anchors};
}

export function asMarkdown(name,pages,notes,pageLabel){
  const clean=name.replace(/[\r\n]/g,' ');
  const lines=['# PDF review notes','','**Document**  '+clean,'',
    pages+' pages · Line numbers restart on each page.',''];
  notes.forEach((n,i)=>{
    lines.push('## '+(i+1)+'. '+pageLabel(n),'');
    if(n.quote)lines.push('**Selected text**','',...n.quote.split(/\r?\n/).map(line=>'> '+line),'');
    else lines.push('_Page note without a text selection._','');
    lines.push('**My note**','',n.body,'');
  });
  lines.push('---','','Created with Luma PDF by Sult.','');
  return lines.join('\n');
}

export function setupNotes({bus,viewer,container,jump,say}){
  let pdf=null,embedded=[],writing=false;
  let filename='',key='',total=0,notes=[],draft=null,active=null;
  let scheduled=false,scrollToMark=false,dragging=false,deletePending=false;
  const editor=$('noteEditor'),body=$('noteBody'),host=window.chrome?.webview;
  const lines=setupLines({bus,viewer,onPick:note=>edit(note),onReady:p=>{
    if(notes.some(n=>n.anchors.some(a=>a.page===p)))draw();
    if(draft){$('notePage').textContent=lines.label(draft);position()}
  }});
  function refreshMarks(){
    scheduled=false;
    if(!CSS.highlights)return;
    const ordinary=new Highlight(),target=new Highlight();
    for(const n of notes){
      for(const a of n.anchors){
        const layer=viewer.getPageView(a.page-1)?.div?.querySelector('.textLayer');
        if(!layer || !layer.isConnected)continue;
        const full=layer.textContent;
        let pos=a.start;
        if(!full.startsWith(a.text,pos)){
          pos=full.indexOf(a.text);
          if(pos<0 || full.indexOf(a.text,pos+1)>=0)continue;
        }
        const range=textRange(layer,pos,pos+a.text.length);
        if(!range)continue;
        (n.id===active?target:ordinary).add(range);
        if(scrollToMark && n.id===active && n.page===a.page){
          const rect=range.getBoundingClientRect(),area=container.getBoundingClientRect();
          container.scrollTop+=rect.top-area.top-area.height*.3;
          if(rect.left<area.left||rect.right>area.right)container.scrollLeft+=rect.left-area.left-24;
          scrollToMark=false;
        }
      }
    }
    if(draft)position();
    lines.mark(notes,draft);
    CSS.highlights.set('luma-mark',ordinary);
    CSS.highlights.set('luma-target',target);
  }
  function queueMarks(){
    if(!scheduled){scheduled=true;requestAnimationFrame(refreshMarks)}
  }
  new MutationObserver(()=>{if(notes.length)queueMarks()}).observe($('viewer'),{childList:true,subtree:true});
  bus.on('textlayerrendered',queueMarks);
  function showPanel(){
    if(document.body.classList.contains('focus'))$('exitFocus').click();
    panel(true,true);
  }
  function iconButton(label,cls,icon,act){
    const b=button('',cls,act);
    b.title=label;b.setAttribute('aria-label',label);
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use=document.createElementNS(svg.namespaceURI,'use');
    svg.classList.add('icon');use.setAttribute('href','#'+icon);
    svg.append(use);b.append(svg);return b;
  }
  $('filterNotes').oninput=()=>draw();
  function draw(){
    const list=$('noteList');
    list.replaceChildren();
    $('noteCount').textContent=String(notes.length);
    $('noteCount').hidden=!notes.length;
    $('boardCount').textContent=String(notes.length);
    $('shareBox').hidden=!notes.length&&!embedded.length;
    $('filterNotes').parentElement.hidden=notes.length<4;
    const search=notes.length>=4?$('filterNotes').value.trim().toLowerCase():'';
    $('noNotes').hidden=notes.length>0;
    for(const n of notes){
      if(search&&![n.body,n.quote,lines.label(n)].some(t=>t.toLowerCase().includes(search)))continue;
      const card=element('article','entry','');
      card.classList.toggle('selected',active===n.id);
      card.dataset.key=n.id;
      const head=element('div','row',''),actions=element('div','actions','');
      actions.append(iconButton('Copy note','copyOne','copy',()=>share([n],false)),iconButton('Edit note','editOne','pen',()=>{
        if(innerWidth<=800)panel(false);
        edit(n);
      }));
      head.append(button(lines.label(n),'loc',()=>{
        if(innerWidth<=800)panel(false);
        active=n.id;scrollToMark=!!n.anchors.length;
        for(const el of list.children)el.classList.toggle("selected",el===card);
        jump(n.page);queueMarks();
      }),actions);
      card.append(head);
      const text=element('p','',n.body);
      text.dir='auto';card.append(text);
      if(n.quote){
        const q=element('blockquote','',n.quote);
        q.title=n.quote;q.onclick=()=>q.classList.toggle('expanded');
        q.dir='auto';card.append(q);
      }
      list.append(card);
    }
    if(search&&!list.childElementCount)list.append(element('p','emptyResult','No matching notes.'));
    queueMarks();
  }
  function rangeOf(a){
    const layer=viewer.getPageView(a.page-1)?.div?.querySelector('.textLayer');
    if(!layer?.isConnected||!layer.textContent.startsWith(a.text,a.start))return null;
    return textRange(layer,a.start,a.start+a.text.length);
  }
  function position(makeRoom=false){
    if(!draft)return;
    const rects=[];
    const marks=new Highlight();
    for(const a of draft.anchors){
      const range=rangeOf(a);
      if(!range)continue;
      marks.add(range);
      for(const rect of range.getClientRects())if(rect.width>0&&rect.height>0)rects.push(rect);
    }
    // Keep normal selection available to Ctrl+C until the user starts writing.
    if(!getSelection().isCollapsed&&!editor.contains(document.activeElement))marks.clear();
    CSS.highlights?.set('luma-draft',marks);
    const area=container.getBoundingClientRect();
    const right=area.left+container.clientWidth-9,bottom=area.top+container.clientHeight-9;
    const visible=rects.filter(r=>r.bottom>area.top&&r.top<bottom&&r.right>area.left&&r.left<right);
    const last=visible.at(-1),first=visible[0];
    const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
    editor.style.maxWidth=Math.max(180,container.clientWidth-20)+'px';
    const w=editor.offsetWidth,h=editor.offsetHeight;
    let x=area.left+(container.clientWidth-w)/2,y=area.top+24,above=false;
    if(last){
      const sameLine=visible.filter(r=>Math.abs(r.bottom-last.bottom)<Math.max(3,r.height*.3));
      const l=Math.min(...sameLine.map(r=>r.left)),r=Math.max(...sameLine.map(r=>r.right));
      const point=clamp((l+r)/2,area.left+14,right-5);
      x=clamp(point-w/2,area.left+8,right-w);
      y=last.bottom+10;
      if(makeRoom&&y+h>bottom&&last.top>area.top+h+30){
        // Keep the passage and its editor together near the bottom of the window.
        const delta=Math.ceil(y+h-bottom+10);
        if(container.scrollTop+delta>container.scrollHeight-container.clientHeight)
          $('viewer').style.paddingBottom=(h+50)+'px';
        container.scrollTop+=delta;
        return position();
      }
      if(y+h>bottom&&first.top-10-h>=area.top+6){
        above=true;y=first.top-10-h;
      }
      const tip=above?(first.left+first.right)/2:point;
      editor.style.setProperty('--tip',clamp(tip-x-5,13,w-24)+'px');
    }else if(draft.anchors.length){
      if(!draft.id&&!body.value&&!editor.contains(document.activeElement)){closeEditor(false);return}
      y=bottom-h;
    }
    editor.classList.toggle('above',above);
    editor.classList.toggle('detached',!last);
    editor.style.left=Math.round(x)+'px';
    editor.style.top=Math.round(clamp(y,area.top+6,bottom-h))+'px';
  }
  function fit(){
    body.style.height='auto';
    body.style.height=body.scrollHeight+'px';
    $('saveNote').disabled=!body.value.trim();
    position(true);
  }
  function closeEditor(clear=true){
    draft=null;editor.hidden=true;body.value='';$('viewer').style.paddingBottom='';
    CSS.highlights?.delete('luma-draft');
    if(clear)getSelection().removeAllRanges();
    lines.mark(notes,null);
  }
  function finish(){
    if(!draft)return true;
    if(body.value.trim()&&body.value.trim()!==(draft.body||''))save(false,false);
    else closeEditor(false);
    return !draft;
  }
  function edit(note,focus=true){
    if(!key||!$('loading').hidden||!finish())return;
    if(note.id){
      active=note.id;scrollToMark=!!note.anchors.length;
      jump(note.page);queueMarks();
    }
    draft={...note};deletePending=false;
    $('notePage').textContent=lines.label(note);
    $('removeNote').hidden=!note.id;
    $('removeNote').textContent='Delete';
    $('noteError').hidden=true;
    body.value=note.body||'';
    editor.hidden=false;
    if(focus){getSelection().removeAllRanges();body.focus({preventScroll:true})}
    fit();lines.mark(notes,draft);
    for(const p of new Set(note.anchors.map(a=>a.page)))lines.ensure(p);
  }
  function newPage(){
    if(window.lumaAndroid)panel(false);
    const page=viewer.currentPageNumber;
    edit({page,end:page,quote:'',anchors:[]});
  }
  function add(){
    const data=capture();
    if(data)edit(data);else newPage();
  }
  function offer(){
    if(!key||dragging||draft||!$('loading').hidden)return;
    const data=capture();
    if(data)edit(data,false);
  }
  document.addEventListener('pointerdown',e=>{
    if(draft&&!editor.contains(e.target)&&!finish()){
      e.stopPropagation();e.preventDefault();
    }
  },true);
  container.addEventListener('pointerdown',e=>{dragging=!e.target.closest('.lineRail')});
  window.addEventListener('pointerup',()=>{if(dragging){dragging=false;requestAnimationFrame(offer)}});
  window.addEventListener('pointercancel',()=>{dragging=false});
  container.addEventListener('scroll',()=>{if(draft)position()},{passive:true});
  new ResizeObserver(()=>{if(draft)position()}).observe(container);
  body.oninput=()=>{deletePending=false;$('removeNote').textContent='Delete';$('noteError').hidden=true;fit()};
  body.onfocus=()=>{getSelection().removeAllRanges();position()};
  body.onpaste=()=>requestAnimationFrame(()=>{if(draft)fit()});
  window.addEventListener('keydown',e=>{
    if(!draft||e.isComposing||['Shift','Control','Alt','Meta'].includes(e.key))return;
    if(!editor.contains(e.target)&&e.ctrlKey&&!['c','n','enter','control'].includes(e.key.toLowerCase())){finish();return}
    if(e.key==='Escape'){e.preventDefault();closeEditor();container.focus({preventScroll:true})}
    else if(e.ctrlKey&&e.key==='Enter'){e.preventDefault();save()}
    else if(e.ctrlKey&&e.key.toLowerCase()==='n'){e.preventDefault();body.focus({preventScroll:true})}
    else if(!editor.contains(e.target)&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key.length===1){
      e.preventDefault();
      body.focus({preventScroll:true});
      body.setRangeText(e.key,body.selectionStart,body.selectionEnd,'end');
      fit();
    }else if(!editor.contains(e.target)&&!e.ctrlKey&&!e.metaKey&&e.key!=='Tab')finish();
  });

  function fail(msg){$('noteError').textContent=msg;$('noteError').hidden=false;position(true)}
  function read(){
    const stored=localStorage.getItem(key);
    const data=stored===null?embedded.slice():JSON.parse(stored);
    if(!Array.isArray(data))throw Error('Unknown notes format');
    return data;
  }
  function save(remove=false,show=true){
    if(!draft)return;
    const body=$('noteBody').value.trim();
    if(!remove&&!body){fail('Write a note or question first.');$('noteBody').focus();return}
    const id=draft.id||crypto.randomUUID();
    try{
      const latest=read();
      if(draft.id && latest.find(n=>n.id===draft.id)?.body!==draft.body){
        fail('This note changed in another window. Copy your draft and reopen the note.');return;
      }
      const next=latest.filter(n=>n.id!==id);
      if(!remove)next.push({...draft,id,body});
      next.sort((a,b)=>a.page-b.page||(a.anchors[0]?.start??-1)-(b.anchors[0]?.start??-1));
      if(next.length||embedded.length)localStorage.setItem(key,JSON.stringify(next));else localStorage.removeItem(key);
      notes=next;
    }catch{fail('Could not save locally. Copy your note before closing and check available storage.');return}
    active=remove?null:id;
    scrollToMark=false;
    $('filterNotes').value='';closeEditor();draw();
    if(!show){say('Note saved.');return}
    showPanel();
    const card=Array.from($('noteList').children).find(el=>el.dataset.key===id);
    card?.scrollIntoView({block:'nearest'});
  }
  $('saveNote').onclick=()=>save();
  $('removeNote').onclick=()=>{
    if(deletePending)save(true);
    else{deletePending=true;$('removeNote').textContent='Confirm delete';fail('This permanently deletes this local note. Click again to confirm.')}
  };
  $('cancelNote').onclick=()=>closeEditor();
  $('pageNote').onclick=newPage;
  $('notesBtn').onclick=()=>{if(!$('notesPane').hidden&&!$('side').hidden)panel(false);else showPanel()};
  $('hideNotes').onclick=()=>panel(false);
  async function share(which,exportFile){
    await Promise.all([...new Set(which.flatMap(n=>n.anchors.map(a=>a.page)))].map(lines.ensure));
    const payload=asMarkdown(filename,total,which,lines.label);
    if(window.lumaAndroid){
      if(exportFile)window.lumaAndroid.save('md',filename,new TextEncoder().encode(payload));
      else window.lumaAndroid.copy(payload);
      return;
    }
    if(host){
      if(exportFile){
        const stem=filename.replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|\r\n]/g,'_').slice(0,100);
        host.postMessage('export:'+stem+'-notes.md\n'+payload);
      }else host.postMessage('copy:'+payload);
      return;
    }
    if(!exportFile){
      try{await navigator.clipboard.writeText(payload);say('Copied notes to clipboard.')}
      catch{say('Clipboard unavailable. Use Save notes as Markdown.')}
    }else{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([payload],{type:'text/markdown;charset=utf-8'}));
      a.download=filename.replace(/\.pdf$/i,'')+'-notes.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }
  }
  host?.addEventListener('message',e=>{
    if(e.data==='pdfsaved')say('PDF with notes saved.');
    if(e.data==='pdferror')say('Could not save this copy. Try a new filename or location.');
    if(e.data==='copied')say('Copied notes to clipboard.');
    if(e.data==='saved')say('Markdown saved.');
    if(e.data==='copyfail')say('Clipboard unavailable. Use Save notes as Markdown.');
    if(e.data==='savefail')say('Could not save the file. Try another location.');
  });
  function setWriting(busy){
    writing=busy;$('savePdf').disabled=busy;
    $('savePdf').querySelector('span').textContent=busy?'Preparing PDF…':'Save PDF with notes';
  }
  async function savePdf(){
    if(!finish()||!pdf||writing)return;
    if(!notes.length&&!embedded.length){say('Add a note before saving an annotated copy.');return}
    const source=pdf,entries=notes.slice(),name=filename;
    setWriting(true);
    try{
      await Promise.all([...new Set(entries.flatMap(n=>n.anchors.map(a=>a.page)))].map(lines.ensure));
      if(source!==pdf)return;
      const {bytes,fallback}=await annotatedPdf(source,entries,lines.label,textRange);
      if(source!==pdf)return;
      if(window.lumaAndroid)window.lumaAndroid.save('pdf',name,bytes);
      else downloadPdf(bytes,name);
      if(fallback)say('Some passages could only be saved as page comments.');
    }catch(error){
      console.warn('PDF export',error.name,error.message);
      if(source===pdf)say(/^This PDF is /.test(error.message)?error.message:'Could not create the PDF. Your local notes are still here.');
    }finally{setWriting(false)}
  }
  $('savePdf').onclick=savePdf;
  window.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&!document.querySelector('dialog[open]')){
      e.preventDefault();savePdf();
    }
  },true);
  $('copyAll').onclick=()=>share(notes,false);
  $('exportNotes').onclick=()=>share(notes,true);
  window.addEventListener('storage',e=>{if(e.key===key){notes=read();draw()}});
  return {
    add,finish,
    offerSelection(){
      if(draft?.id || body.value || document.activeElement===body)return;
      const selected=capture();
      if(selected)edit(selected,false);
    },
    async identify(bytes){
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      return 'luma.notes.1.'+Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('');
    },
    load(name,digest,source,imported){
      pdf=source;embedded=imported;$('filterNotes').value='';
      if(draft)closeEditor();
      getSelection().removeAllRanges();active=null;scrollToMark=false;
      filename=name;key=digest;total=pdf.numPages;lines.load(pdf);
      try{notes=read()}catch{notes=[];say('Local notes could not be read. Check your storage settings.')}
      draw();
      for(const page of new Set(notes.flatMap(n=>n.anchors.map(a=>a.page))))lines.ensure(page);
    }
  };
}
