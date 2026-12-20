const $ = id => document.getElementById(id);
const modes = [
  ['Normal','Original PDF colors','#151515','#FFFFFF','Original view','See figures, maps and photographs as they were published. Press 0 to return to the last filter.'],
  ['Proofreading','Crisp black on white','#000000','#FFFFFF','Buchner & Baumgartner · 2007','Readers caught more errors with dark type on light pages. This preset also deepens faint strokes.'],
  ['Cream','Soft black on warm paper','#242424','#F5EEDC','Warm paper · adapted','A softer take on dark text over a light page. Try this when a white background feels too bright.'],
  ['Peach','Warm study palette','#000000','#EDD1B0','Rello & Bigham · 2017','Peach was among the faster backgrounds for reading in a study of 341 people. The study compared colored pages.'],
  ['Charcoal','Light gray on dark gray','#F2F2F2','#1A1A1A','Xie et al. · 2021','Some eye measures favored this high-contrast dark setting at night. Readers reported less fatigue in light mode.'],
  ['Midnight','White on pure black','#FFFFFF','#000000','Muhamad & Mokhtar · 2024','Thirty young adults read faster on average with white text on black. Reading errors were similar across modes.'],
  ['Custom','Choose text and page colors','#E8E6DF','#202124','Personal colors','Select the swatches or enter hex values. Press 0 to check the original document.']
];
const quotes = [
  ['Proofreading  ·  #000000 on #FFFFFF','Buchner & Baumgartner (2007), Ergonomics. Proofreading was more accurate with dark letters on light pages under both lighting conditions. The extra contrast adjustment in this preset is a design choice.','10.1080/00140130701306413'],
  ['Cream  ·  #242424 on #F5EEDC','Piepenbrock, Mayr & Buchner (2014), Ergonomics. A light background was associated with smaller pupils and better proofreading. Luma uses a warm variant. The researchers did not test these specific cream tones.','10.1080/00140139.2014.948496'],
  ['Peach  ·  #000000 on #EDD1B0','Rello & Bigham (2017), ASSETS, Figure 1. The authors compared ten colored backgrounds in 341 readers with and without dyslexia. Peach was one of the faster options. The experiment did not compare peach with white or focus on nighttime use.','10.1145/3132525.3132546'],
  ['Charcoal  ·  #F2F2F2 on #1A1A1A','Xie et al. (2021), IEEE Access, Tables I and II. These are the RGB values of the highest contrast dark condition. Blink and pupil measures favored dark mode at night, while participants rated light mode as less tiring.','10.1109/ACCESS.2021.3061770'],
  ['Midnight  ·  #FFFFFF on #000000','Muhamad & Mokhtar (2024), Journal of Health Science and Medical Research. Readers averaged 136 words per minute on black and 128 on white. The experiment used 30 young adults and 200 lux of room light.','10.31584/jhsmr.20241095']
];
export function info(title,html){
  $('modalHeading').textContent=title;
  $('detailsContent').innerHTML=html; // Developer-authored help only, never document data.
  $('details').showModal();$('details').scrollTop=0;
}
$('dismiss').onclick=()=>$('details').close();
$('sources').onclick=()=>info('Studies & colors',
  '<p>These studies measured different tasks. No single setting worked best for everyone. The colors below describe black text on a white PDF with dimming at 0%. Your display and room lighting affect the result.</p>'+
  quotes.map(([title,summary,doi])=>'<div class="ref"><h3>'+title+'</h3><p>'+summary+'</p><div class="citation">doi.org/'+doi+'</div></div>').join('')+
  '<p>Normal bypasses all color changes. Custom uses your own pair. Use Normal to check figures before drawing conclusions.</p>');
$('help').onclick=()=>{
  const keys=[['Open a local PDF','Ctrl + O'],['Add a selection or page note','Ctrl + N'],['Save a note','Ctrl + Enter'],['Save PDF with notes','Ctrl + S'],['Cancel a note','Esc'],['Show or hide notes','Ctrl + Shift + N'],['Find text','Ctrl + F'],['Next or previous match','Enter / Shift + Enter'],['Previous or next page','← / →'],['First or last page','Home / End'],['Zoom','− / + or Ctrl + wheel'],['Fit page or width','F / W'],['Rotate clockwise','R'],['Normal ↔ last filter','0'],['Select mode in list order','1 – 7'],['Reading modes panel','M'],['Reading guide','G'],['Focus mode','F11'],['Exit focus or search','Esc']];
  info('Using Luma PDF','<p>Created by Sult</p><p>Open a PDF, drop one into the reader, or use Windows “Open with”. To copy text, select it and press Ctrl + C.</p><p>Lines start at 1 on each page. Select text or click its line number to write a note. Save with Ctrl + Enter or click outside to save a nonempty note. Esc cancels. In Notes, click the page and line to return to the passage. Save PDF with notes creates a separate copy with standard comments. Reopen that copy in Luma PDF to continue editing.</p><dl>'+keys.map(k=>'<dt>'+k[0]+'</dt><dd>'+k[1]+'</dd>').join('')+'</dl><p>Color filters affect the whole page, including images. Keep color accents retains some color differences. Turn it off for two-tone reading. Page dimming affects the PDF only. The guide follows your pointer.</p><p>Scanned pages need an existing text layer for search and selection. External PDF links and scripts are disabled. The reader saves display preferences locally and leaves your PDFs unchanged.</p><button id="welcome" class="primary">Open sample PDF</button>');
  $('welcome').onclick=()=>{$('details').close();window.dispatchEvent(new Event('sample'))};
};
let saved={};
try{saved=JSON.parse(localStorage.getItem('luma.settings.1'))||{}}catch{}
const valid = t=>typeof t==='string' && /^#[\da-f]{6}$/i.test(t);
if(valid(saved.text))modes[6][2]=saved.text;
if(valid(saved.bg))modes[6][3]=saved.bg;
let selected=Number.isInteger(saved.mode)&&modes[saved.mode]?saved.mode:2;
let last=selected||((Number.isInteger(saved.last)&&saved.last>0&&modes[saved.last])?saved.last:2);
let dimLevel=Number.isFinite(saved.dim)?Math.min(65,Math.max(0,saved.dim)):0;
$('dim').value=dimLevel;
$('colorful').checked=saved.colorful!==false;
function persist(){
  try{localStorage.setItem('luma.settings.1',JSON.stringify({mode:selected,last,dim:dimLevel,colorful:$('colorful').checked,text:modes[6][2],bg:modes[6][3]}))}catch{}
}
const RGB=t=>t.slice(1).match(/../g).map(c=>parseInt(c,16)/255);
const w=[.2126,.7152,.0722];
const Y=rgb=>rgb.reduce((s,n,i)=>s+w[i]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4),0);
function paint(){
  const m=modes[selected], ink=RGB(m[2]),paper=RGB(m[3]);
  const keep=$('colorful').checked?1:0;
  const dim=selected?dimLevel:0;
  $('dim').value=dim;
  const gain=1-dim/100;
  const root=document.documentElement.style;
  // Transform neutral input t into ink + t * (paper - ink). Optionally add back chroma.
  const matrix=[];
  for(let i=0;i<3;i++){
    const scale=selected===1?1.18:paper[i]-ink[i];
    for(let j=0;j<3;j++)matrix.push(w[j]*(scale-keep)+(i===j?keep:0));
    matrix.push(0,selected===1?-.09:ink[i]);
  }
  $('tones').setAttribute('values',matrix.concat([0,0,0,1,0]).join(' '));
  root.setProperty('--tone',selected?'url("#tint") brightness('+gain+')':'none');
  root.setProperty('--page','rgb('+paper.map(v=>Math.round(v*255*gain)).join(',')+')');
  $('dimValue').textContent=dim+'%';
  $('dim').disabled=$('colorful').disabled=selected===0;
  $('dim').title=selected?'Dim the document only':'Select a filter to dim the page';
  if(selected===6){
    const swatch=$('mode6').querySelector('.swatch');
    swatch.style.color=m[2];swatch.style.background=m[3];
    const a=Y(ink.map(v=>v*gain)), b=Y(paper.map(v=>v*gain));
    const cr=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    $('contrast').textContent='Contrast '+cr.toFixed(1)+'∶1'+(cr<4.5?'  ·  Low contrast':'');
    $('contrast').classList.toggle('low',cr<4.5);
  }
  persist();
}
modes.forEach(([title,desc,ink,paper],idx)=>{
  const btn=document.createElement('button');
  btn.className='mode';btn.id='mode'+idx;btn.title=title+' ('+(idx+1)+')';
  btn.innerHTML='<span aria-hidden="true" class="swatch" style="color:'+ink+';background:'+paper+'">Aa</span><span class="meta">'+title+'<small>'+desc+'</small></span><svg class="icon"><use href="#check"/></svg>';
  btn.onclick=()=>choose(idx);
  $('choices').append(btn);
});
export function choose(n){
  selected=n;if(n)last=n;
  modes.forEach((m,i)=>$('mode'+i).setAttribute('aria-pressed',String(n===i)));
  $('studyName').textContent=modes[n][4];$('note').textContent=modes[n][5];
  $('customPanel').hidden=n!==6;
  $('sideName').textContent=$('side').hidden||!$('notesPane').hidden?modes[n][0]:'Reading modes';
  paint();
  if(n===6&&!$('side').hidden)$('customPanel').scrollIntoView({block:'nearest'});
}
export function compare(){choose(selected===0?last:0)}
export function panel(visible=$('side').hidden||!$('notesPane').hidden,notes=false){
  $('notesPane').hidden=!notes;
  $('readingPane').hidden=notes;
  $('notesBtn').setAttribute('aria-expanded',String(visible&&notes));
  $('side').classList.toggle('notebook',notes);
  $('side').hidden=!visible;
  $('sideBtn').setAttribute('aria-expanded',String(visible&&!notes));
  $('sideName').textContent=visible&&!notes?'Reading modes':modes[selected][0];
}
$('sideBtn').onclick=()=>panel();
$('dim').oninput=()=>{dimLevel=+$('dim').value;paint()};$('colorful').onchange=paint;
$('guide').onchange=()=>{$('ruler').hidden=!$('guide').checked};
$('stage').onpointermove=e=>{if($('guide').checked)$('ruler').style.top=Math.max(0,Math.min($('stage').clientHeight-36,e.clientY-$('stage').getBoundingClientRect().top-17))+'px'};
['ink','paper'].forEach((id,j)=>{
  const swatch=$(id), box=$(id+'Hex');
  swatch.value=box.value=modes[6][2+j];
  swatch.oninput=()=>{box.value=modes[6][2+j]=swatch.value.toUpperCase();paint()};
  box.onchange=()=>{
    const s='#'+box.value.trim().replace(/^#/,'').toUpperCase();
    if(valid(s)){swatch.value=modes[6][2+j]=s;paint()}
    box.value=modes[6][2+j];
  };
  box.onkeydown=e=>{if(e.key==='Enter')box.blur()};
});
choose(selected);
if(innerWidth<=800)panel(false);
