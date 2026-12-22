/* Spatial OCR: geometry is evidence, not a medical diagnosis. */
(function(g){
'use strict';
const mid=w=>(w.bbox.y0+w.bbox.y1)/2;
const width=w=>w.bbox.x1-w.bbox.x0;
const height=w=>w.bbox.y1-w.bbox.y0;
const norm=s=>String(s||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
function words(data){
 const input=data?.words?.length?data.words:(data?.tsv||'').split('\n').map(l=>l.split('\t')).filter(r=>r[0]==='5').map(r=>({text:r[11]||'',confidence:+r[10],bbox:{x0:+r[6],y0:+r[7],x1:+r[6]+ +r[8],y1:+r[7]+ +r[9]}}));
 return input.filter(w=>w.text?.trim()&&w.bbox&&Object.values(w.bbox).every(Number.isFinite)&&width(w)>0&&height(w)>0);
}
function layout(data,imageWidth,imageHeight){
 const all=words(data), same=(a,b)=>Math.abs(mid(a)-mid(b))<=Math.max(14,height(a)*1.3,height(b)*1.3);
 const descs=all.filter(w=>/^(DESCRIPTION|DESCRIPCION|MESSAGE|MENSAJE|DETAILS|DETALLE)$/.test(norm(w.text)));
 for(const desc of descs){
  const date=all.find(w=>/^(DATE|FECHA)$/.test(norm(w.text))&&w.bbox.x1<desc.bbox.x0&&same(w,desc));
  const time=all.find(w=>/^(TIME|HORA|TIMESTAMP)$/.test(norm(w.text))&&w.bbox.x1<desc.bbox.x0&&same(w,desc));
  const type=all.find(w=>/^(TYPE|TIPO|CODE|CODIGO)$/.test(norm(w.text))&&w.bbox.x1<desc.bbox.x0&&same(w,desc)&&(!date||w.bbox.x0>date.bbox.x1));
  if(!type&&!(date&&time))continue;
  const h=Math.max(12,height(desc),type?height(type):0);
  const gap=desc.bbox.x0-(time?.bbox.x1||date?.bbox.x1||type.bbox.x0);
  const colWidth=type?width(type):gap*.20;
  const center=type?(type.bbox.x0+type.bbox.x1)/2-colWidth*.10:desc.bbox.x0-gap*.42;
  if(colWidth<8||center<0||center>=desc.bbox.x0||desc.bbox.x0-center<colWidth*.55)continue;
  // The printed header is often shorter than the code values (e.g. CODE vs W015).
  // Expand ONLY when we have an explicit, spatially anchored code column. Never cross into DATE/TIME or DESCRIPTION.
  const priorRight=Math.max(date?.bbox.x1||0,time?.bbox.x1||0);
  const left=type?Math.max(0,priorRight+h*.35,center-colWidth*1.18):Math.max(0,center-colWidth*.83);
  const right=type?Math.min(imageWidth,Math.max(center+colWidth*1.55,type.bbox.x1+h*2),desc.bbox.x0-h*.6):Math.min(imageWidth,center+colWidth*.83,desc.bbox.x0-h*.6);
  if(right-left<8)continue;
  const top=Math.max(desc.bbox.y1,type?.bbox.y1||0);
  const times=all.filter(w=>w.bbox.x1<center-colWidth*.48&&w.bbox.y0>top&&/^(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(w.text.trim())).sort((a,b)=>mid(a)-mid(b));
  const month=/^(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|ENE|ABR|AGO|DIC)[A-Z]*$/;
  const dates=[];
  for(const year of all.filter(w=>w.bbox.x1<left&&mid(w)>top&&/^(?:19|20)\d{2}[,./-]?$/.test(w.text.trim()))){
   const m=all.find(w=>w.bbox.x1<=year.bbox.x0+h*.7&&month.test(norm(w.text))&&Math.abs(mid(w)-mid(year))<h*1.6);
   const day=m&&all.find(w=>w.bbox.x1<=m.bbox.x0+h*.7&&/^\d{1,2}$/.test(w.text.trim())&&Math.abs(mid(w)-mid(m))<h*1.1);
   if(!day)continue;
   dates.push({y:mid(day),word:year,day,month:m});
  }
  for(const word of all.filter(w=>w.bbox.x1<left&&mid(w)>top&&/^(?:\d{4}[-/.]\d{2}[-/.]\d{2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})[,]?$/.test(w.text.trim())))dates.push({y:mid(word),word});
  dates.sort((a,b)=>a.y-b.y);
  const rows=[];
  for(const date of dates){
   if(rows.some(r=>Math.abs(r.dateY-date.y)<h*1.1))continue;
   if(rows.length>=2){
    const typical=(rows[rows.length-1].dateY-rows[0].dateY)/(rows.length-1);
    if(date.y-rows[rows.length-1].dateY>Math.max(typical*1.9,h*6))break;
   }
   if(!rows.length&&date.y-top>h*9)continue;
   const stamp=times.filter(t=>mid(t)>=date.y-h*.7&&mid(t)-date.y<h*2.7).sort((a,b)=>Math.abs(mid(a)-date.y)-Math.abs(mid(b)-date.y))[0];
   const next=dates.find(t=>t.y>date.y+h*1.1), previous=dates.filter(t=>t.y<date.y-h*1.1).at(-1);
   // When date and time share one baseline, use adjacent row midpoints.
   // Fixed offsets based on the header height can include the next code
   // or exclude the current description when the table is compact.
   const singleLine=!!stamp&&Math.abs(mid(stamp)-date.y)<=h*.55;
   const singleTop=Math.max(top,previous?(date.y+previous.y)/2:date.y-h*1.20);
   const singleBottom=Math.min(imageHeight,next?(date.y+next.y)/2:date.y+h*1.30);
   const inSingleRow=w=>mid(w)>=singleTop&&mid(w)<singleBottom;
   let y=stamp?(mid(stamp)+date.y)/2:date.y+h*.85;
   const possible=all.filter(w=>w.bbox.x0>=left&&w.bbox.x1<=right&&(singleLine?inSingleRow(w):mid(w)>=date.y-h*.7&&mid(w)-date.y<h*1.8)&&candidate(w.text)).sort((a,b)=>singleLine?(Math.abs(mid(a)-date.y)-Math.abs(mid(b)-date.y)||(b.confidence||0)-(a.confidence||0)):(b.confidence||0)-(a.confidence||0));
   // Anchor to the actual glyph box if visible; never take a token from the description.
   const glyph=possible[0];
   if(glyph)y=mid(glyph);
   const rx=glyph?Math.max(left,glyph.bbox.x0-h*.45):type?left:Math.max(left,center-colWidth*.70);
   const rr=glyph?Math.min(right,glyph.bbox.x1+h*.45):type?right:Math.min(right,center+colWidth*.70);
   const cropTop=Math.max(singleLine?singleTop:top,glyph?glyph.bbox.y0-h*.40:y-h*1.03),cropBottom=Math.min(singleLine?singleBottom:imageHeight,glyph?glyph.bbox.y1+h*.40:y+h*1.03);
   const nearby=all.filter(w=>w.bbox.x0>=left&&w.bbox.x1<=right&&(singleLine?inSingleRow(w):true)&&Math.abs(mid(w)-y)<h*1.05).sort((a,b)=>a.bbox.x0-b.bbox.x0);
   const raw=glyph?glyph.text.toUpperCase():nearby.map(w=>w.text).join('').toUpperCase();
   const rowTop=singleLine?singleTop:previous?Math.max((date.y+previous.y)/2,date.y-h*2.15):date.y-h*2.15;
   const rowBottom=singleLine?singleBottom:next?Math.min(next.y-h*1.8,y+h*2.3):y+h*2.3;
   const description=all.filter(w=>w.bbox.x0>=desc.bbox.x0-h*.6&&mid(w)>top&&mid(w)>=rowTop&&mid(w)<rowBottom&&Math.abs(mid(w)-y)<h*2.3).sort((a,b)=>Math.abs(mid(a)-mid(b))>h*.65?mid(a)-mid(b):a.bbox.x0-b.bbox.x0).map(w=>w.text).join(' ');
   // If the wide crop has no legible glyph, retain a narrow alternate crop
   // centered on the header for short isolated codes (including ##).
   const narrowLeft=Math.max(left,center-colWidth*.70),narrowRight=Math.min(right,center+colWidth*.70);
   const alternateRect=type&&!glyph&&narrowRight-narrowLeft>=8?[Math.round(narrowLeft),Math.round(cropTop),Math.round(narrowRight-narrowLeft),Math.round(cropBottom-cropTop)]:null;
   rows.push({y,dateY:date.y,stamp:stamp?.text||[date.day?.text,date.month?.text,date.word.text].filter(Boolean).join(' '),rect:[Math.round(rx),Math.round(cropTop),Math.round(rr-rx),Math.round(cropBottom-cropTop)],alternateRect,raw,rawConfidence:glyph?.confidence||0,description});
   if(rows.length>=12)break;
  }
  if(rows.length)return {rows,header:!!type};
 }
 return null;
}
function candidate(text){
 const raw=norm(text).replace(/\s+/g,'');
 return /^(?:##|[A-Z]{1,4}\d{1,5}|[A-Z]{1,4}[-_.:/]\d[0-9A-Z._:/+-]{0,20}|\d{3,8})$/.test(raw)?raw:'';
}
function select(readings,raw,rawConfidence=0){
 const opts=readings.map(r=>({code:candidate(r.text),confidence:Number(r.confidence)||0})).filter(r=>r.code);
 const scores=new Map();
 for(const r of opts){const v=scores.get(r.code)||{count:0,max:0};v.count++;v.max=Math.max(v.max,r.confidence);scores.set(r.code,v);}
 const visual=candidate(raw);
 if(visual&&!scores.has(visual))scores.set(visual,{count:0,max:rawConfidence});
 const rank=[...scores].sort((a,b)=>(b[1].count+(b[0]===visual?1:0))-(a[1].count+(a[0]===visual?1:0))||b[1].max-a[1].max);
 if(!rank.length)return {code:'',alternatives:[],uncertain:true};
 const [code,best]=rank[0],votes=best.count+(visual===code?1:0);
 // A single pass or competing readings never establishes a confirmed code.
 const uncertain=votes<2||Math.max(best.max,visual===code?rawConfidence:0)<45||rank.some(([alt,v])=>alt!==code&&v.max>=55);
 return {code,uncertain,alternatives:rank.map(x=>x[0])};
}
// A numeric-only OCR result can be a mistaken I/1 or O/0 prefix when other
// rows in the same code column use letters. Flag for review, never rewrite it.
function prefixAlternatives(code,rows){
 const value=candidate(code);
 if(!/^[10]\d{2,7}$/.test(value))return [];
 const observed=rows.map(row=>candidate(row.raw)).filter(Boolean);
 const alpha=observed.filter(c=>/^[A-Z]/.test(c)).length;
 if(alpha<2||alpha*2<observed.length)return [];
 return [({1:'I',0:'O'})[value[0]]+value.slice(1)];
}
g.OcrLayout={words,layout,candidate,select,prefixAlternatives};
})(globalThis);
