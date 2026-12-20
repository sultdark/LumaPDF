// Character offsets follow the PDF.js text layer, including spaces but not <br>.
// Compute geometry in the original viewport so line references survive zoom and rotation.
function rowsOnPage(page,items){
  const v=page.getViewport({scale:1}),runs=[];
  let offset=0;
  for(const item of items){
    if(typeof item.str!=='string')continue;
    const start=offset;
    offset+=item.str.length;
    if(!item.str.trim())continue;
    const t=item.transform,[x,y]=v.convertToViewportPoint(t[4],t[5]);
    const h=Math.max(1,Math.hypot(t[2],t[3])*v.scale);
    const dx=(v.transform[0]*t[0]+v.transform[2]*t[1])/(Math.hypot(t[0],t[1])||1)*item.width;
    const dy=(v.transform[1]*t[0]+v.transform[3]*t[1])/(Math.hypot(t[0],t[1])||1)*item.width;
    runs.push({start,text:item.str,x:Math.min(x,x+dx),right:Math.max(x,x+dx),y:y+dy/2,h,rtl:item.dir==='rtl'});
  }
  runs.sort((a,b)=>a.y-b.y||a.x-b.x);
  const rows=[];
  for(const run of runs){
    let row=rows.at(-1);
    const small=row&&Math.min(row.h,run.h),big=row&&Math.max(row.h,run.h);
    if(!row||run.y-row.y>Math.max(1,small*.29,small<big*.77?big*.48:0)){
      row={y:run.y,h:run.h,parts:[]};rows.push(row);
    }
    row.parts.push(run);
    if(run.h>row.h){row.y=run.y;row.h=run.h}
  }
  // Require repeated starts on the far side of a clear gutter. Short labels,
  // isolated equations and ordinary spaces should not split a paragraph.
  const starts=new Map();
  for(const row of rows){
    row.parts.sort((a,b)=>a.x-b.x);
    for(const a of row.parts){
      if(a.x<v.width*.42||a.x>v.width*.65)continue;
      if(row.parts.some(b=>b!==a&&b.x<a.x&&b.right>a.x-v.width*.022))continue;
      const bin=Math.round(a.x/4);
      starts.set(bin,(starts.get(bin)||0)+1);
    }
  }
  let split=null;
  for(const [bin,count] of [...starts].sort((a,b)=>b[1]-a[1])){
    if(count<3)break;
    const mid=bin*4-v.width*.012;
    const left=rows.filter(r=>r.parts.some(a=>a.right<mid&&a.x<v.width*.35));
    const right=rows.filter(r=>r.parts.some(a=>a.x>=mid));
    if(left.length<3||right.length<3)continue;
    const lo=Math.max(left[0].y,right[0].y),hi=Math.min(left.at(-1).y,right.at(-1).y);
    const spans=rows.filter(r=>r.y>=lo&&r.y<=hi&&r.parts.some(a=>a.x<mid&&a.right>mid));
    if(hi>lo&&spans.length<count*.55){split=mid;break}
  }
  const lines=[],left=[],right=[];
  const rtl=runs.filter(r=>r.rtl).length>runs.length/2;
  function flush(){
    if(rtl)lines.push(...right,...left);else lines.push(...left,...right);
    left.length=right.length=0;
  }
  function line(parts,side){
    const ref=parts.reduce((a,b)=>a.h>b.h?a:b);
    const y=Math.min(.998,Math.max(.002,(ref.y-.34*ref.h)/v.height));
    return {parts,y,side};
  }
  for(const row of rows){
    if(!split||row.parts.some(a=>a.x<split&&a.right>split)){
      flush();lines.push(line(row.parts,'left'));
    }else{
      const a=row.parts.filter(r=>r.x<split),b=row.parts.filter(r=>r.x>=split);
      if(a.length)left.push(line(a,'left'));
      if(b.length)right.push(line(b,'right'));
    }
  }
  flush();
  lines.forEach((l,i)=>l.number=i+1);
  return lines;
}
function intersects(a,r){
  const lo=Math.max(a.start,r.start),hi=Math.min(a.start+a.text.length,r.start+r.text.length);
  return lo<hi && !!a.text.slice(lo-a.start,hi-a.start).trim();
}
function intervals(numbers){
  const groups=[];
  for(const n of numbers){
    const last=groups.at(-1);
    if(last&&last[1]===n-1)last[1]=n;else groups.push([n,n]);
  }
  return groups.map(([a,b])=>a===b?a:a+'–'+b).join(', ');
}
export function setupLines({bus,viewer,onPick,onReady}){
  let doc,cache,pending;
  const pageView=p=>viewer.getPageView(p-1);
  function paint(p){
    const page=pageView(p)?.div,lines=cache?.get(p);
    if(!page?.querySelector('.textLayer')||!lines?.length)return;
    const rot=viewer.pagesRotation;
    let host=page.querySelector('.lineRail');
    if(host?.dataset.rotation===String(rot))return;
    host?.remove();
    host=document.createElement('div');
    host.className='lineRail';host.dataset.rotation=rot;
    const sideways=rot%180!==0;
    for(const line of lines){
      const b=document.createElement('button');
      b.type='button';b.tabIndex=-1;b.className='lineNo';
      b.dataset.line=line.number;
      b.title='Add a note to line '+line.number;
      b.setAttribute('aria-label',b.title);
      const side=line.side==='right'?2:0;
      b.dataset.edge=['left','top','right','bottom'][(side+rot/90)%4];
      b.style[sideways?'left':'top']=100*([90,180].includes(rot)?1-line.y:line.y)+'%';
      b.onclick=()=>{
        const parts=line.parts.slice().sort((a,b)=>a.start-b.start);
        const anchors=parts.map(r=>({page:p,start:r.start,text:r.text}));
        const quote=parts.map(r=>r.text).join(' ').replace(/\s+/g,' ').trim();
        onPick({page:p,end:p,anchors,quote});
      };
      host.append(b);
    }
    page.append(host);
    // Stagger very close baselines (footnotes, chart ticks) in two lanes.
    const prev={};
    const length=sideways?page.clientWidth:page.clientHeight;
    for(const [i,l] of lines.entries()){
      const last=prev[l.side],pos=l.y*length;
      const near=last&&pos-last.pos<(sideways?19:12);
      const lane=near&&!last.lane?1:0;
      if(near){
        host.children[i].classList.add('dense');
        last.el.classList.add('dense');
      }
      if(lane)host.children[i].classList.add('outer');
      prev[l.side]={pos,lane,el:host.children[i]};
    }
  }
  function ensure(p){
    if(!doc||p<1||p>doc.numPages)return;
    if(cache.has(p)){paint(p);return}
    if(pending.has(p))return pending.get(p);
    const current=doc;
    const job=current.getPage(p).then(async page=>{
      const content=await page.getTextContent({includeMarkedContent:true,disableNormalization:true});
      if(doc!==current)return;
      cache.set(p,rowsOnPage(page,content.items));
      paint(p);onReady(p);
    }).catch(()=>{/* Page notes still work when PDF text extraction fails. */})
      .finally(()=>{if(doc===current)pending.delete(p)});
    pending.set(p,job);
    return job;
  }
  bus.on('textlayerrendered',({pageNumber,source})=>{
    if(pageView(pageNumber)?.textLayer===source||pageView(pageNumber)?.div?.querySelector('.textLayer'))ensure(pageNumber);
  });
  function numbers(n,p){
    const anchors=n.anchors.filter(a=>a.page===p);
    return (cache?.get(p)||[]).filter(l=>l.parts.some(r=>anchors.some(a=>intersects(a,r)))).map(l=>l.number);
  }
  function label(n){
    if(!n.anchors.length)return 'Page '+n.page;
    return [...new Set(n.anchors.map(a=>a.page))].map(p=>{
      const nums=numbers(n,p);
      return 'Page '+p+(nums.length?' · Line'+(nums.length===1?' ':'s ')+intervals(nums):'');
    }).join(' / ');
  }
  function mark(notes,draft){
    const marked=new Set(),current=new Set();
    for(const n of [...notes,...(draft?[draft]:[])]){
      for(const p of new Set(n.anchors.map(a=>a.page))){
        for(const i of numbers(n,p))(n===draft?current:marked).add(p+'-'+i);
      }
    }
    for(const el of document.querySelectorAll('.lineRail')){
      const prefix=el.parentElement.dataset.pageNumber+'-';
      for(const b of el.children){
        b.classList.toggle('noted',marked.has(prefix+b.dataset.line));
        b.classList.toggle('current',current.has(prefix+b.dataset.line));
      }
    }
  }
  return {load(pdf){doc=pdf;cache=new Map();pending=new Map()},ensure,label,mark};
}
