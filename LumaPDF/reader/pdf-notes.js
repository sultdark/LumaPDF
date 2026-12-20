import {TextLayer} from './pdfjs/build/pdf.min.mjs';

// Luma writes standard PDF annotations. A private entry on each of our
// annotations keeps the exact character offsets for editing on another PC.
const marker='/LumaPDFNote';
const writeOptions={useObjectStreams:false,updateFieldAppearances:false};
const library=()=>import('./pdflib/pdf-lib.esm.min.js');
function containsMarker(bytes){
  for(let i=bytes.indexOf(47);i>=0;i=bytes.indexOf(47,i+1)){
    if(bytes[i+1]!==76)continue;
    let j=2;
    while(j<marker.length&&bytes[i+j]===marker.charCodeAt(j))j++;
    if(j===marker.length)return true;
  }
  return false;
}
function validAnchor(a,p){
  return a&&a.page===p&&Number.isSafeInteger(a.start)&&a.start>=0&&typeof a.text==='string'&&a.text.length>0;
}
function hasSignatures(doc,PDFName){
  return doc.context.enumerateIndirectObjects().some(([,o])=>{
    if(typeof o.get!=='function'||typeof o.keys!=='function'||!o.dict)return false;
    return o.get(PDFName.of('ByteRange'))&&o.get(PDFName.of('Contents'));
  });
}
export async function unpackNotes(bytes){
  const original={bytes,notes:[]};
  if(!containsMarker(bytes))return original;
  try{
    const {PDFDocument,PDFName,PDFRef}=await library();
    const doc=await PDFDocument.load(bytes,{updateMetadata:false});
    if(hasSignatures(doc,PDFName))return original;
    const groups=new Map();
    for(const [index,page] of doc.getPages().entries()){
      const list=page.node.Annots();
      if(!list)continue;
      for(let i=list.size()-1;i>=0;i--){
        const ref=list.get(i),a=doc.context.lookup(ref);
        const entry=a?.get?.(PDFName.of('LumaPDFNote'));
        if(!entry?.decodeText)continue;
        const meta=JSON.parse(entry.decodeText()),p=index+1;
        const body=a.get(PDFName.of('Contents'))?.decodeText?.();
        if(meta.version!==1||typeof body!=='string'||typeof meta.quote!=='string'||
           typeof meta.id!=='string'||!/^[\da-f-]{36}$/i.test(meta.id)||
           !Array.isArray(meta.anchors)||!meta.anchors.every(v=>validAnchor(v,p)))continue;
        let note=groups.get(meta.id);
        if(!note){
          note={id:meta.id,page:p,end:p,quote:meta.quote,anchors:[],body};
          groups.set(meta.id,note);
        }
        note.anchors.push(...meta.anchors);
        note.end=p;
        // Only the in-memory reading copy changes. Render these as editable
        // Luma highlights so revising or removing a note leaves no duplicate.
        list.remove(i);
        if(ref instanceof PDFRef)doc.context.delete(ref);
      }
    }
    if(!groups.size)return original;
    const notes=[...groups.values()].sort((a,b)=>a.page-b.page||(a.anchors[0]?.start||0)-(b.anchors[0]?.start||0));
    return {bytes:await doc.save(writeOptions),notes};
  }catch{return original}
}

// Measure only pages that have selections. A separate unrotated layer keeps
// export independent of scroll position, display zoom and the page cache.
async function measure(page,anchors,textRange){
  const viewport=page.getViewport({scale:1,rotation:0});
  const host=document.createElement('div'),layer=document.createElement('div');
  host.style.cssText='position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;overflow:hidden';
  host.style.width=viewport.width+'px';host.style.height=viewport.height+'px';
  layer.className='textLayer';
  layer.style.setProperty('--total-scale-factor',String(viewport.scale*viewport.userUnit));
  host.append(layer);document.body.append(host);
  try{
    const content=await page.getTextContent({includeMarkedContent:true,disableNormalization:true});
    const text=new TextLayer({textContentSource:content,container:layer,viewport});
    await text.render();
    layer.style.width=viewport.width+'px';layer.style.height=viewport.height+'px';
    await document.fonts.ready;
    const base=layer.getBoundingClientRect(),full=layer.textContent;
    const result=new Map();
    for(const a of anchors){
      const rects=[];
      if(full.startsWith(a.text,a.start)){
        const range=textRange(layer,a.start,a.start+a.text.length);
        for(const r of range?.getClientRects()||[]){
          if(r.width<.2||r.height<.2)continue;
          const [x0,y1]=viewport.convertToPdfPoint(r.left-base.left,r.top-base.top);
          const [x1,y0]=viewport.convertToPdfPoint(r.right-base.left,r.bottom-base.top);
          if([x0,x1,y0,y1].every(Number.isFinite))rects.push({x0,x1,y0,y1});
        }
      }
      result.set(a,rects);
    }
    return result;
  }finally{host.remove()}
}
export async function annotatedPdf(pdf,notes,label,textRange){
  const {PDFDocument,PDFName,PDFHexString}=await library();
  const data=await pdf.getData();
  let doc;
  try{doc=await PDFDocument.load(data,{updateMetadata:false})}
  catch(err){
    if(/encrypted/i.test(err.message))throw Error('This PDF is protected. Save the notes as Markdown instead.');
    throw err;
  }
  if(hasSignatures(doc,PDFName))throw Error('This PDF is signed. Save the notes as Markdown to preserve its signature.');
  const pages=new Map(),str=s=>PDFHexString.fromText(s);
  for(const n of notes){
    for(const p of new Set(n.anchors.length?n.anchors.map(a=>a.page):[n.page])){
      if(!pages.has(p))pages.set(p,[]);
      pages.get(p).push({n,anchors:n.anchors.filter(a=>a.page===p)});
    }
  }
  let fallback=false;
  for(const [p,entries] of pages){
    const page=doc.getPage(p-1),anchors=entries.flatMap(e=>e.anchors);
    const crop=page.getCropBox();
    const positions=anchors.length?await measure(await pdf.getPage(p),anchors,textRange):new Map();
    let stickies=0;
    for(const {n,anchors} of entries){
      const rects=anchors.flatMap(a=>positions.get(a));
      const annotation={
        Type:'Annot',Subtype:rects.length?'Highlight':'Text',P:page.ref,F:4,
        T:str('Luma PDF'),Subj:str(label(n)),Contents:str(n.body),C:[1,.78,.12],
        NM:str('LumaPDF-'+n.id+'-'+p),
        LumaPDFNote:str(JSON.stringify({version:1,id:n.id,quote:n.quote,anchors}))
      };
      if(rects.length){
        const bounds=rects.reduce((b,r)=>[Math.min(b[0],r.x0),Math.min(b[1],r.y0),Math.max(b[2],r.x1),Math.max(b[3],r.y1)],[Infinity,Infinity,-Infinity,-Infinity]);
        annotation.Rect=bounds;
        annotation.QuadPoints=rects.flatMap(r=>[r.x0,r.y1,r.x1,r.y1,r.x0,r.y0,r.x1,r.y0]);
      }else{
        if(anchors.length)fallback=true;
        const rows=Math.max(1,Math.floor((crop.height-24)/24));
        const x=crop.x+10+24*Math.floor(stickies/rows),y=crop.y+crop.height-12-24*(stickies%rows);
        annotation.Rect=[x,y-18,x+18,y];annotation.Name='Comment';annotation.Open=false;
        stickies++;
      }
      page.node.addAnnot(doc.context.register(doc.context.obj(annotation)));
    }
  }
  return {bytes:await doc.save(writeOptions),fallback};
}
export function downloadPdf(bytes,filename){
  const a=document.createElement('a');
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  a.href=url;
  a.download=(filename.replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|\r\n]/g,'_').slice(0,100)||'Document')+'-notes.pdf';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),120000);
}
