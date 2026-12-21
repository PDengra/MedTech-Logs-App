(function(g){const glossary={error:'error',warning:'advertencia',failure:'fallo',temperature:'temperatura','power supply':'fuente de alimentación'};const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');function translate(s,extra={}){for(const [a,b] of Object.entries({...glossary,...extra}).sort((a,b)=>b[0].length-a[0].length))s=s.replace(new RegExp(escape(a),'gi'),()=>b);return s}
const warning=/\b(?:errors?|err|warn(?:ing)?|fatal|fault|failure|failed|critical|alarma|alarm|fallos?|advertencia|timeout|exception|overheat|cr[ií]tico)\b/i;
const field=/^(?:type|tipo|event code|error code|fault code|alarm code|code|error|fault|alarm|c[oó]digo(?: de (?:error|evento))?)$/i;
function cells(line,sep){
 const parts=[];let value='',quoted=false;
 for(let i=0;i<line.length;i++){
  const ch=line[i];
  if(ch==='"'){if(quoted&&line[i+1]==='"'){value+='"';i++}else quoted=!quoted}
  else if(ch===sep&&!quoted){parts.push(value.trim());value=''}
  else value+=ch;
 }
 parts.push(value.trim());return parts;
}
// Sugiere solo códigos de fichas locales. No cambia la lectura original.
function candidates(text,rules){
 const keys=Object.keys(rules).filter(k=>/^[A-Z][0-9]{2,4}$/.test(k));
 const out=[];
 if(!keys.length)return out;
 for(const line of text.split(/\r?\n/)){
  for(const m of line.toUpperCase().matchAll(/(?:^|[^A-Z0-9_.-])([A-Z][ \t]?[0-9OIL|](?:[ \t]?[0-9OIL|]){1,3})(?![A-Z0-9_.-])/g)){
   const raw=m[1],code=raw.replace(/[ \t]/g,'').replace(/O/g,(c,i)=>i?'0':c).replace(/[IL|]/g,(c,i)=>i?'1':c);
   if(raw!==code&&/\d/.test(raw)&&keys.includes(code)&&!out.some(x=>x.raw===raw))out.push({raw,code});
   if(out.length>=15)return out;
  }
 }
 return out;
}
function analyze(sources,device){
 let lines=0,unknown=0,examples=[],preview=[],items=new Map(),unmatched=0;
 const rules=device.rules||{},keys=Object.keys(rules);
 const pat=keys.length?new RegExp('(?<![\\w.-])(?:'+keys.sort((a,b)=>b.length-a.length).map(escape).join('|')+')(?![\\w.-])','gi'):null;
 for(const {name,text} of sources){
  let header=null,number=0;
  for(const line of text.split(/\r\n?|\n/)){
   number++;
   if(!line.trim())continue;
   lines++;
   const sample={name,number,line:line.slice(0,1200)};
   if(preview.length<8)preview.push(sample);
   const clean=line.normalize('NFKC').replace(/[–—]/g,'-');
   if(!header&&number<=20&&/\b(?:code|type|tipo|c[oó]digo|error|fault|alarm)\b/i.test(clean)){
    for(const sep of [';','\t','|',',']){
     if(!clean.includes(sep))continue;
     const row=cells(clean,sep),index=row.findIndex(c=>field.test(c));
     if(index>=0&&row.some(c=>/^(?:time|date|fecha|hora|message|mensaje|description|descripci[oó]n|timestamp|log|event|details|detalle)$/i.test(c))){
      header={sep,index,descriptionIndex:row.findIndex(c=>/^(?:message|mensaje|description|descripci[oó]n|details|detalle)$/i.test(c))};break;
     }
    }
    if(header)continue;
   }
   const codes=new Map();
   function add(raw,explicit=false){
    const code=raw.toUpperCase().replace(/^([A-Z]{1,4})\s+(?=\d)/,'$1');
    if(!Object.hasOwn(rules,code)&&((!explicit&&/^(?:COM|USB|V|IP|ID|CH)\d+$/.test(code))||!/^(?:##|#?[A-Z0-9][A-Z0-9_.:/+#-]{0,39})$/.test(code)||(!explicit&&!/\d/.test(code))||/^(INFO|ERROR|WARN|WARNING|DEBUG|FATAL|CRITICAL|NONE|NULL|OK)$/.test(code)))return;
    if(!codes.has(code))codes.set(code,/\s/.test(raw));
   }
   const column=header?cells(clean,header.sep)[header.index]:'';
   if(column)add(column,true);
   const eventRow=clean.match(/^\s*(?:(?:\d{1,2}[-/. ](?:[A-Za-z]{3,9}|\d{1,2})[-/. ]\d{2,4})[, ]*|\d{4}-\d{2}-\d{2}[T ]*)?(?:\d{1,2}:\d{2}(?::\d{2})?\s*)?([A-Z]{1,4}\s?\d{1,5})\s+(?=[A-Za-z])/i);
   if(!header&&eventRow&&(!/\s/.test(eventRow[1])||Object.hasOwn(rules,eventRow[1].toUpperCase().replace(/\s/g,''))))add(eventRow[1],true);
   if(!header&&!eventRow)for(const m of clean.matchAll(/\b(event\s*code|error\s*code|fault\s*code|alarm\s*code|code|c[oó]digo(?: de (?:error|evento))?|type|tipo)["']?\s*[:=]\s*["']?([a-z]{1,4}\s+\d{1,5}|[#\w.:/+\-]{1,40})(?![#\w.:/+\-])/gi)){if(/^(?:type|tipo)$/i.test(m[1])&&(/\b(?:helmet|casco|coil|bobina|sensor|device|module|módulo)\b/i.test(clean.slice(0,m.index))||/^\s*(?:type|tipo)\s*[:=].*\b(?:ID|serial|serie)\s*[:=]/i.test(clean)&&!clean.includes('|')))continue;add(m[2],true);}
   if(!codes.size&&!header&&!/\b(?:helmet|casco|coil|bobina|sensor|device|module|módulo)\b.*\b(?:type|tipo)\s*[:=]|^\s*(?:type|tipo)\s*[:=].*\b(?:ID|serial|serie)\s*[:=]/i.test(clean)){
    for(const m of clean.matchAll(/(?:^|[\s|,;:])([A-Z]\s+\d{2,4})(?![\w.-])/gi)){
     if(Object.hasOwn(rules,m[1].toUpperCase().replace(/\s/g,'')))add(m[1]);
    }
    if(/(?:^|\s)##(?=\s|$)/.test(clean)&&Object.hasOwn(rules,'##'))add('##');
    if(pat)for(const c of clean.match(pat)||[])add(c);
    for(const m of clean.matchAll(/(?:^|[\s|,;:[("'=])([A-Z]{1,3}[-_]?\d{1,5})(?![\w.-])/gi))add(m[1]);
    for(const m of clean.matchAll(/(?:^|[|;\t,])\s*([A-Z]\s+\d{2,3})(?=\s|[|;,]|$)/gi))add(m[1],true);
   }
   // Attach only a description that belongs unambiguously to this code's row.
   if(codes.size===1){
    const explicit=clean.match(/^\s*(?:TYPE|TIPO|CODE|C[ÓO]DIGO)\s*:\s*[^|]+\|\s*(.+)$/i);
    const description=header?(header.descriptionIndex>=0?cells(line,header.sep)[header.descriptionIndex]:''):explicit?explicit[1]:eventRow?clean.slice(eventRow[0].length):'';
    if(description?.trim()&&!(!header&&!explicit&&/^(?:[A-Z]{1,4}[-_.:/]?\d{1,8})(?:\s+[A-Z]{1,4}[-_.:/]?\d{1,8})*$/i.test(description.trim())))sample.description=description.trim().slice(0,1200);
   }
   if(!codes.size){
    unmatched++;
    if(warning.test(clean.replace(/\b(?:no|0|without)\s+errors?\b/gi,''))){
     unknown++;if(examples.length<40)examples.push(sample);
    }
   }
   for(const [code,spaced] of codes){
    if(!items.has(code))items.set(code,{code,count:0,examples:[],rule:rules[code]||{title:'Código sin validar',severity:'unknown',cause:'Sin ficha para este equipo. Verifica el código original antes de interpretarlo.',steps:[]}});
    const x=items.get(code);x.count++;
    if(spaced)x.spaced=(x.spaced||0)+1;
    if(x.examples.length<3)x.examples.push(sample);
   }
  }
 }
 const rank={error:0,warning:1,unknown:2,info:3};
 const results=[...items.values()].sort((a,b)=>(rank[a.rule.severity]??2)-(rank[b.rule.severity]??2)||b.count-a.count);
 const status=!lines?'Registro vacío':!results.length?(unknown?'Avisos sin código · revisar':'Texto leído sin códigos reconocibles'):results.some(x=>x.rule.severity==='error')?'Fallo registrado':unknown||results.some(x=>x.rule.severity!=='info')?'Requiere revisión':'Eventos informativos encontrados';
 return {lines,unknown,examples,unmatched,preview:results.length?[]:preview,results,status,files:sources.map(x=>x.name),date:new Date().toISOString(),device:device.id};
}
g.Core={analyze,translate,candidates};})(globalThis);
