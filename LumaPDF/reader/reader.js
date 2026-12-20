import * as pdf from './pdfjs/build/pdf.min.mjs';
import {EventBus,PDFViewer,PDFFindController,PDFLinkService,FindState} from './pdfjs/web/pdf_viewer.mjs';
import {choose,compare,panel} from './modes.js';
import {unpackNotes} from './pdf-notes.js';
import {setupNotes} from './notes.js';
const $=id=>document.getElementById(id);
const container=$('container');
const host=window.chrome?.webview;
const mobile=window.lumaAndroid;
const notifyHost=s=>host?.postMessage(s);
const url=path=>new URL(path,location.href).href;
pdf.GlobalWorkerOptions.workerSrc=url('pdfjs/build/pdf.worker.min.mjs');
const bus=new EventBus();
const links=new PDFLinkService({eventBus:bus,ignoreDestinationZoom:true});
links.externalLinkEnabled=false;
const finder=new PDFFindController({eventBus:bus,linkService:links,delay:180});
const viewer=new PDFViewer({
  container,viewer:$('viewer'),eventBus:bus,linkService:links,findController:finder,
  removePageBorders:true,annotationMode:pdf.AnnotationMode.ENABLE,
  annotationEditorMode:pdf.AnnotationEditorType.DISABLE,
  imageResourcesPath:url('pdfjs/web/images/'),enableAutoLinking:false,
  enableSelectionRendering:false,maxCanvasPixels:mobile?5242880:16777216,enableDetailCanvas:true
});
links.setViewer(viewer);
const notebook=setupNotes({bus,viewer,container,jump,say});
let documentTask=null,pending=null,generation=0,mode='auto',ready=false,timeout,resizeTimer,pwSubmit;
function say(t){
  $('message').textContent=t;$('message').hidden=false;
  clearTimeout(timeout);timeout=setTimeout(()=>$('message').hidden=true,4200);
}
function display(){
  const n=viewer.currentPageNumber,N=viewer.pagesCount;
  $('page').value=String(n);$('count').textContent='/ '+(N||'–');
  $('prev').disabled=n<=1;$('next').disabled=n>=N;
  $('percent').textContent=Math.round(viewer.currentScale*100)+'%';
  $('fit').setAttribute('aria-pressed',mode==='page-fit');
  $('width').setAttribute('aria-pressed',mode==='page-width');
}
function jump(n){
  if(ready && Number.isFinite(n))viewer.currentPageNumber=Math.max(1,Math.min(viewer.pagesCount,Math.round(n)));
  display();
}
function scale(v){
  if(!ready)return;
  const page=viewer.currentPageNumber;
  mode=typeof v==='string'?v:'manual';
  if(mode==='manual')viewer.currentScale=Math.min(5,Math.max(.15,v));
  else{
    const pv=viewer.getPageView(page-1);
    const w=Math.max(.1,(container.clientWidth-(mobile?mobile.margin():76))*pv.scale/pv.width);
    const h=Math.max(.1,(container.clientHeight-(viewer.pagesRotation%180?70:32))*pv.scale/pv.height);
    viewer.currentScale=mode==='page-width'?w:mode==='page-fit'?Math.min(w,h):Math.min(1.25,w,pv.width>pv.height?h:Infinity);
  }
  if(mode==='page-fit')viewer.currentPageNumber=page;
  display();
}
function zoom(dir){scale(Math.round(viewer.currentScale * (dir>0?1.15:1/1.15)*100)/100)}
bus.on('pagesinit',()=>{
  ready=true;
  scale(mode==='manual'?'auto':mode);
  if(mode!=='page-fit')container.scrollTop=0;
  container.scrollLeft=0;
  $('loading').hidden=true;container.focus({preventScroll:true});display();
});
bus.on('pagechanging',display);
bus.on('scalechanging',()=>requestAnimationFrame(display));
bus.on('pagerendered',({error})=>{if(error)say('A page could not be displayed correctly.')});
new ResizeObserver(()=>{
  clearTimeout(resizeTimer);
  resizeTimer=setTimeout(()=>{if(ready && mode!=='manual')scale(mode);if(ready)viewer.update()},80);
}).observe(container);
function password(update,reason){
  pwSubmit=update;
  $('password').value='';
  $('passNote').textContent=reason===pdf.PasswordResponses.INCORRECT_PASSWORD?'Incorrect password. Try again.':'Enter the password to open this PDF.';
  if(!$('locked').open)$('locked').showModal();$('password').focus();
}
function sendPass(){
  const value=$('password').value;$('password').value='';$('locked').close();pwSubmit?.(value);pwSubmit=null;
}
function cancelPass(){
  $('password').value='';$('locked').close();
  pwSubmit?.(new Error('Canceled'));pwSubmit=null;
}
$('sendPass').onclick=sendPass;$('cancelPass').onclick=cancelPass;
$('locked').oncancel=e=>{e.preventDefault();cancelPass()};
$('password').onkeydown=e=>{if(e.key==='Enter')sendPass()};
async function openPdf(name,getBytes){
  if(!notebook.finish())return;
  const ticket=++generation;
  if($('locked').open)cancelPass();
  if(pending){pending.destroy().catch(()=>{});pending=null}
  $('loading').hidden=false;$('message').hidden=true;
  let task;
  try{
    const buffer=await getBytes();
    if(ticket!==generation)return;
    const bytes=new Uint8Array(buffer);
    if(bytes.length<5||!new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-'))throw Error('Invalid PDF');
    const key=await notebook.identify(bytes);
    if(ticket!==generation)return;
    const unpacked=await unpackNotes(bytes);
    if(ticket!==generation)return;
    task=pending=pdf.getDocument({
      data:unpacked.bytes,standardFontDataUrl:url('pdfjs/standard_fonts/'),cMapUrl:url('pdfjs/cmaps/'),cMapPacked:true,
      wasmUrl:url('pdfjs/wasm/'),iccUrl:url('pdfjs/iccs/'),enableXfa:false,isEvalSupported:false
    });
    task.onPassword=(fn,reason)=>{if(ticket===generation)password(fn,reason)};
    const doc=await task.promise;
    await doc.getPage(1);
    if(ticket!==generation){await task.destroy();return}
    const old=documentTask;
    closeSearch();$('query').value='';ready=false;
    $('viewer').classList.remove('sideways');viewer.setDocument(null);links.setDocument(null);
    if(old)old.destroy().catch(()=>{});
    documentTask=task;pending=null;
    $('filename').textContent=name;$('filename').title=name;document.title=name+' – Luma PDF by Sult';
    notebook.load(name,key,doc,unpacked.notes);
    links.setDocument(doc);viewer.setDocument(doc);
    if(innerWidth<=800)panel(false);
  }catch(err){
    if(task && task!==documentTask)task.destroy().catch(()=>{});
    if(ticket!==generation)return;
    pending=null;$('loading').hidden=true;
    if($('locked').open)$('locked').close();
    if(err?.message!=='Canceled')say('Could not open this file. Choose a readable PDF and try again.');
    if(!documentTask && name!=='Welcome.pdf')setTimeout(()=>{if(ticket===generation)sample()},4500);
  }
}
function fileOpen(file){if(file)openPdf(file.name,()=>file.arrayBuffer())}
async function request(path){
  const res=await fetch(url(path),{cache:'no-store'});
  if(!res.ok)throw Error('File missing'); return res.arrayBuffer();
}
function sample(){openPdf('Welcome.pdf',()=>request('Welcome.pdf'))}
window.addEventListener('sample',sample);
$('open').onclick=()=>$('file').click();
$('file').onchange=e=>{fileOpen(e.target.files[0]);e.target.value=''};
let dragDepth=0;
window.addEventListener('dragenter',e=>{
  if(e.dataTransfer.types.includes('Files')){e.preventDefault();dragDepth++;$('drop').hidden=false}
});
window.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'});
window.addEventListener('dragleave',()=>{if(--dragDepth<=0){dragDepth=0;$('drop').hidden=true}});
window.addEventListener('drop',e=>{
  e.preventDefault();dragDepth=0;$('drop').hidden=true;
  if(!document.querySelector('dialog[open]'))fileOpen(e.dataTransfer.files[0]);
});
$('prev').onclick=()=>jump(viewer.currentPageNumber-1);
$('next').onclick=()=>jump(viewer.currentPageNumber+1);
$('page').onfocus=e=>e.target.select();
$('page').onchange=e=>jump(parseInt(e.target.value,10));
$('page').onkeydown=e=>{if(e.key==='Enter')e.target.blur();if(e.key==='Escape'){display();e.target.blur()}};
$('minus').onclick=()=>zoom(-1);$('plus').onclick=()=>zoom(1);$('percent').onclick=()=>scale(1);
$('width').onclick=()=>scale('page-width');$('fit').onclick=()=>scale('page-fit');
$('rotate').onclick=()=>{if(ready){viewer.pagesRotation=(viewer.pagesRotation+90)%360;
  $('viewer').classList.toggle('sideways',!!(viewer.pagesRotation%180));if(mode!=='manual')scale(mode)}};
container.addEventListener('wheel',e=>{
  if(e.ctrlKey){e.preventDefault();if(e.deltaY)zoom(e.deltaY<0?1:-1)}
},{passive:false});
function showSearch(){
  $('searchbar').hidden=false;$('findBtn').setAttribute('aria-pressed','true');
  $('query').focus();$('query').select();if($('query').value)search();
}
function closeSearch(){
  if($('searchbar').hidden)return;
  $('searchbar').hidden=true;$('matches').textContent='';$('findBtn').setAttribute('aria-pressed','false');
  bus.dispatch('findbarclose',{source:window});container.focus();
}
function search(again=false,prev=false){
  if(!ready)return;
  const query=$('query').value;
  bus.dispatch('find',{source:window,type:again?'again':'',query,caseSensitive:false,entireWord:false,
    highlightAll:true,findPrevious:prev,matchDiacritics:false,phraseSearch:true});
  if(!query)$('matches').textContent='';
}
function showCount(m){if(m&&$('query').value)$('matches').textContent=m.total?m.current+' / '+m.total:'No matches'}
bus.on('updatefindmatchescount',e=>showCount(e.matchesCount));
bus.on('updatefindcontrolstate',e=>{
  if(!$('query').value)return;
  if(e.state===FindState.PENDING)$('matches').textContent='Searching…';
  else if(e.state===FindState.NOT_FOUND)$('matches').textContent='No matches';
  else showCount(e.matchesCount);
});
$('findBtn').onclick=()=>$('searchbar').hidden?showSearch():closeSearch();
$('endFind').onclick=closeSearch;$('nextMatch').onclick=()=>search(true);$('prevMatch').onclick=()=>search(true,true);
$('query').oninput=()=>search();
$('query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search(true,e.shiftKey)}};
function focusMode(){
  const active=document.body.classList.toggle('focus');
  $('exitFocus').hidden=!active;container.focus({preventScroll:true});
  notifyHost(active?'focus':'restore');
}
$('exitFocus').onclick=$('focus').onclick=focusMode;
window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||!$('noteEditor').hidden||document.querySelector('dialog[open]')||e.altKey||e.isComposing)return;
  const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
  if(ctrl&&k==='o')$('open').click();
  else if(ctrl&&k==='n'){if(e.shiftKey)$('notesBtn').click();else notebook.add()}
  else if(ctrl&&k==='f')showSearch();
  else if(k==='f1')$('help').click();
  else if(k==='f11')focusMode();
  else if(k==='escape'&&!$('searchbar').hidden)closeSearch();
  else if(k==='escape'&&document.body.classList.contains('focus'))focusMode();
  else if(k==='escape'&&innerWidth<=800)panel(false);
  else if(k==='f3'){if($('searchbar').hidden)showSearch();else search(true,e.shiftKey)}
  else if(e.target.matches('input:not([type=checkbox]):not([type=range])'))return;
  else if(k==='='||k==='+')zoom(1);
  else if(k==='-'||k==='_')zoom(-1);
  else if(ctrl&&k==='0')scale(1);
  else if(ctrl)return;
  else if(k==='0')compare();
  else if(/^[1-7]$/.test(k)){choose(+k-1);if(k==='7')panel(true)}
  else if(k==='m')panel();
  else if(k==='r')$('rotate').click();
  else if(k==='g')$('guide').click();
  else if(k==='w')scale('page-width');
  else if(k==='f')scale('page-fit');
  else if(e.target.matches('input'))return;
  else if(k==='arrowleft')$('prev').click();
  else if(k==='arrowright')$('next').click();
  else if(k==='home'){jump(1);container.scrollTop=0}
  else if(k==='end')jump(viewer.pagesCount);
  else if(k==='pageup'||k==='pagedown')container.scrollBy(0,container.clientHeight*(k==='pageup'?-.9:.9));
  else if(k==='arrowdown'||k==='arrowup')container.scrollBy(0,k==='arrowdown'?45:-45);
  else if(k===' '&&!e.target.closest('button'))container.scrollBy(0,container.clientHeight*(e.shiftKey?-.9:.9));
  else return;
  e.preventDefault();
});
if(mobile){
  mobile.start({viewer,container,notebook,openPdf,sample,say,panel,compare,scale,bus,
    refit:()=>{if(ready)scale(mode==='manual'?'page-width':mode)}});
}else if(host){
  host.addEventListener('sharedbufferreceived',e=>{
    const shared=e.getBuffer();
    try{
      const local=new Uint8Array(shared).slice().buffer;
      openPdf(decodeURIComponent(e.additionalData.file),()=>local);
    } finally {host.releaseBuffer(shared)}
  });
  host.addEventListener('message',e=>{
    if(e.data==='sample')sample();
    else if(e.data==='unreadable'){sample();say('Windows could not read this file. Try Open PDF.')}
  });
  notifyHost('ready');
}else sample();
