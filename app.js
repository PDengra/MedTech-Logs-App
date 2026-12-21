'use strict';const $=id=>document.getElementById(id),v=id=>$(id).value,e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),status=s=>$('status').textContent=s;let db,state,report;const id=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);function request(r){return new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}async function open(){const r=indexedDB.open('medtech-local',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');db=await request(r);state=await request(db.transaction('data').objectStore('data').get('state'));if(!state){state={devices:[{id:'local',maker:'Equipo',model:'local',rules:{},docs:[],cases:[],samples:[]}],history:[],glossary:{}};await save()}refresh();status('Listo · almacenamiento local');}function save(){return new Promise((ok,no)=>{const t=db.transaction('data','readwrite');t.objectStore('data').put(state,'state');t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error||Error('No se guardaron los datos'))})}function device(lib=false){return state.devices.find(d=>d.id===v(lib?'libdevice':'device'))}function refresh(){for(const k of ['device','libdevice']){const prev=v(k)||state.active;$(k).innerHTML=state.devices.map(d=>`<option value="${e(d.id)}">${e(d.maker+' '+d.model)}</option>`).join('');if(state.devices.some(d=>d.id===prev))$(k).value=prev}library();history()}function coverage(){
 const d=device();if(!d)return;
 const count=Object.keys(d.rules).length;
 $('coverage').textContent=d.maker+' '+d.model+' · '+count+' fichas · '+d.docs.length+' manuales en este navegador. '+(!count?'El PDF aporta referencias y lecturas automáticas. Importa fichas para consultar comprobaciones específicas. ':'')+(!d.docs.length?'Añade el PDF para ver extractos.':'');
}
function activate(){
 state.active=v('device');$('libdevice').value=state.active;library();
 $('codeReview').replaceChildren();$('result').replaceChildren();report=null;
}
$('device').onchange=()=>{activate();save().catch(err=>status(err.message))};
$('toRules').onclick=()=>{tab('settings');$('rulesFile').scrollIntoView({block:'center'})};
$('toManual').onclick=()=>{if(!state||!device())return;$('libdevice').value=v('device');library();tab('library');$('manual').closest('details').open=true;$('manual').scrollIntoView({block:'center'})};
function library(){coverage();const d=device(true);if(!d)return;$('libraryinfo').innerHTML=`<div class="panel">${Object.keys(d.rules).length} fichas · ${d.docs.length} manuales · ${d.samples.length} muestras · ${d.cases.length} reparaciones</div>`+d.docs.map(x=>`<p>${e(x.name)} · ${x.pages.length} páginas/fragmentos <button data-doc="${e(x.id)}">Abrir original</button></p>`).join('')+Object.entries(d.rules).map(([k,r])=>`<small>${e(k)} — ${e(r.title)}</small>`).join('');}function history(){$('historylist').innerHTML=state.history.map((r,i)=>`<article><strong>${e(r.label)}</strong><small>${e(r.date)} · ${e(r.serial||'Sin serie')}</small><p>${e(r.status)}</p><button data-report="${i}">Abrir</button> <button data-delete="${i}">Eliminar</button></article>`).join('')||'<p>Sin análisis guardados.</p>'}function tab(t){document.querySelectorAll('main>section').forEach(x=>x.hidden=x.id!==t);document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('active',x.dataset.tab===t))}document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));$('libdevice').onchange=library;function action(k,fn){$(k).onclick=async()=>{if(!state)return;$(k).disabled=true;status('Procesando en el teléfono…');try{await fn();status('Operación completada.')}catch(err){status('Error: '+err.message)}finally{$(k).disabled=false}}}function required(s){if(!s.trim())throw Error('Completa los campos necesarios');return s.trim()}function download(name,data,type='application/json'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}async function gunzip(b){if(!globalThis.DecompressionStream)throw Error('Este navegador no admite GZ; actualízalo o descomprime el archivo.');const reader=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();let parts=[],size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>64*1024*1024){await reader.cancel();throw Error('GZ demasiado grande')}parts.push(value)}return new Blob(parts).text()}async function unpack(name,b){if(b.byteLength>64*1024*1024)throw Error('Límite de archivo: 64 MB');if(/\.zip$/i.test(name)){const z=await JSZip.loadAsync(b);let out=[],size=0;for(const f of Object.values(z.files)){if(f.dir||!/(?:\.log(?:\.\d+)?|\.txt|\.csv)(?:\.gz)?$/i.test(f.name))continue;if((f._data?.uncompressedSize||0)>64*1024*1024)throw Error('Entrada demasiado grande');const a=await f.async('uint8array');const t=/\.gz$/i.test(f.name)?await gunzip(a):new TextDecoder().decode(a);size+=t.length;if(size>64*1024*1024)throw Error('ZIP supera límite de texto');out.push({name:f.name,text:t})}return out}return [{name,text:/\.gz$/i.test(name)?await gunzip(b):new TextDecoder().decode(b)}]}
function refs(d,q){if(!q.trim())return [];const re=new RegExp('(^|[^\\w])'+q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[^\\w])','i'),out=[];for(const doc of d.docs)for(let i=0;i<doc.pages.length;i++){const t=doc.pages[i],m=re.exec(t);if(m)out.push({name:doc.name,page:i+1,text:t.slice(Math.max(0,m.index-240),m.index+1100)})}return out.slice(0,12)}function literalCode(code){return Array.from(String(code),c=>/[a-z0-9]/i.test(c)?c:'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')).join('')}
function manualEvidence(d,x){
 const code=String(x.code||'').toUpperCase();
 if(!isVisualCode(code))return [];
 const matches=[];
 for(const doc of d.docs||[])for(let i=0;i<(doc.pages||[]).length;i++){
  const page=String(doc.pages[i]||'');if(!page)continue;
  const re=new RegExp('(^|[^A-Za-z0-9_.:/+#-])'+literalCode(code)+'(?=[^A-Za-z0-9_.:/+#-]|$)','gi');let m;
  while((m=re.exec(page))!==null){
   const at=m.index+m[1].length;
   const near=page.slice(Math.max(0,at-150),Math.min(page.length,at+500));
   if(!/(?:error|warning|fault|message|cause|solution|troubleshoot|description|table|notification|code|issue|mcu|temperature|communication|sensor|stimulator|fallo|alarma|aviso|código|causa|solución|descripción|tabla|avería)/i.test(near))continue;
   matches.push({name:doc.name,page:i+1,...manualFragment(page,at,code)});
   if(matches.length>=4)return matches;
   re.lastIndex=at+code.length;
  }
 }
 return matches;
}
function manualFragment(page,at,code){
 const heads=[...page.matchAll(/\b(?:table|tabla)\s+(\d{1,4})\s*[:.\-–]/gi)];
 const prior=heads.filter(m=>m.index<at).pop();
 const end=heads.find(m=>m.index>at)?.index??page.length;
 const table=prior&&at-prior.index<=300&&/\b(?:code|código|malfunction|description|descripción|cause)\b/i.test(page.slice(prior.index,at))?prior:null;
 const start=table?table.index:Math.max(prior?.index||0,at-130);
 const after=page.slice(at+code.length,end);
 const next=after.search(/\b(?:[A-Z]{1,3}\d{2,4})\s+(?=[A-Z][a-z]+\s+[A-Z])/);
 const limit=Math.min(end,at+(table?6000:800),next<0?Infinity:at+code.length+next);
 const body=page.slice(at,limit).trim();
 return {text:page.slice(start,limit).trim(),body,table:table?.[1]||'',clipped:limit<end&&next<0};
}
function spanishNotes(hit,x){
 const body=hit.body.slice(x.code.length).replace(/[\uE000-\uF8FF•■▪]/g,' ').replace(/\s+/g,' ').trim();
 const notes=[];
 const add=(label,value)=>notes.push([label,value]);
 const sections=body.split(/\b(telephone instructions?|site visit instructions?|IFU|soluci[oó]n)\b/i);
 const main=sections[0];
 if(/^DAM communication failure\b/i.test(main)){
  add('Incidencia','Fallo de comunicación con el módulo DAM.');
  if(/problem persists/i.test(main)&&/technical support/i.test(main))add('Si persiste','El manual indica contactar con el soporte técnico del fabricante.');
 }else if(/^power loss\b/i.test(main)){
  add('Incidencia','Pérdida de alimentación eléctrica.');
  if(/electricity shutdown/i.test(main)&&/image/i.test(main)&&/not as (?:a )?pop.?up/i.test(main))
   add('Cómo aparece','Cuando se interrumpe el suministro, el equipo muestra una imagen en lugar de una ventana emergente.');
  if(/event table/i.test(main)&&/\blog\b/i.test(main))add('Dónde se registra','En la tabla de eventos y en el archivo de registro.');
 }else if(/^high coil temperature\b/i.test(main)){
  add('Incidencia',/reached (?:the )?maximum/i.test(main)?'La bobina alcanzó la temperatura máxima.':'Temperatura elevada de la bobina.');
  if(/only (?:a )?pop.?up appears/i.test(main))add('Cómo aparece','El manual describe un aviso en pantalla.');
  else if(/treatment (?:was )?stopped/i.test(main))add('Efecto registrado','El tratamiento se detuvo.');
  if(/sensor failure/i.test(main))add('Posible causa','El manual menciona un posible fallo del sensor.');
 }else if(/^low coil temperature\b/i.test(main)){
  add('Incidencia','Temperatura baja de la bobina.');
  if(/cooling system fault/i.test(main))add('Indicación del manual','Se menciona un fallo del sistema de refrigeración.');
 }else if(/^MCU communication failure\b/i.test(main)){
  add('Incidencia','Fallo de comunicación con la unidad de control (MCU).');
 }else if(/^error from MCU\b/i.test(main)){
  add('Incidencia','Error comunicado por la unidad de control (MCU).');
 }
 for(let i=1;i<sections.length;i+=2){
  const part=(sections[i+1]||'').trim();
  if(/^telephone/i.test(sections[i])){
   if(/^(?:1[.)]\s*)?restart the system\s*\./i.test(part))add('Asistencia telefónica','El primer paso que indica el manual es reiniciar el sistema.');
   if(/if the error\b.{0,45}\brepeatedly\b.{0,15}\bsite visit is required/i.test(part))add('Si el error se repite','El manual indica que se requiere una visita técnica.');
  }
  if(/^site visit/i.test(sections[i])&&/^replace the stimulator\s*\./i.test(part))
   add('Servicio técnico presencial','El procedimiento de visita contempla sustituir el estimulador. Esta indicación corresponde al personal autorizado y requiere verificar el procedimiento original.');
 }
 return notes;
}
function formatManualHit(hit,x){
 const notes=spanishNotes(hit,x);
 const meta=[hit.table?'Tabla '+hit.table:'Referencia','Página '+hit.page].join(' · ');
 const labels=notes.map(([key,value])=>'<dt>'+e(key)+'</dt><dd>'+e(value)+'</dd>').join('');
 const original=(hit.table?hit.text:hit.body).replace(/[\uE000-\uF8FF]/g,'•').replace(/\s+(?=(?:Telephone Instructions?|Site Visit Instructions?|IFU)\b)/gi,'\n\n').replace(/\s+(?=\d{1,2}\. [A-Z])/g,'\n');
 return '<section class="manual-extract"><div class="manual-meta"><strong>'+e(x.code)+' · '+e(meta)+'</strong><small>'+e(hit.name)+'</small></div>'+
 (labels?'<h4>Resumen en español</h4><dl>'+labels+'</dl>':'<p>Sin resumen específico. Puedes consultar el original o traducirlo si el navegador lo permite.</p>')+
 '<small>Extracto de la página'+(hit.clipped?' · texto recortado':'')+'. Comprueba la tabla original antes de intervenir.</small>'+
 ('Translator' in globalThis?'<button type="button" class="translate-local">Traducir el extracto al español</button><div class="translated" role="status"></div>':'')+
 '<details><summary>Ver texto original</summary><div class="manual-source" lang="en">'+e(original)+'</div></details></section>';
}
async function translateExcerpt(button){
 const block=button.closest('.manual-extract'),output=block.querySelector('.translated');
 const original=block.querySelector('.manual-source').textContent;
 button.disabled=true;
 let translator;
 try{
  output.textContent='Preparando el traductor local…';
  translator=await globalThis.Translator.create({sourceLanguage:'en',targetLanguage:'es',monitor:m=>m.addEventListener('downloadprogress',ev=>{output.textContent='Descargando el idioma · '+Math.round(ev.loaded*100)+'%'})});
  const paragraphs=[];
  for(const part of original.split(/\n+/).filter(Boolean))paragraphs.push(await translator.translate(part));
  output.textContent='Traducción automática · comprueba el original\n\n'+paragraphs.join('\n\n');
  button.hidden=true;
 }catch{
  output.textContent='No se ha podido traducir en este navegador. Comprueba si admite la traducción local de inglés a español y si puede descargar el idioma.';
 }finally{translator?.destroy?.();button.disabled=false}
}
function excerpt(a){
 return '<small>'+e(a.name)+(a.number?' · línea '+e(a.number):'')+'</small><pre>'+e(a.line)+'</pre>';
}
function review(r){
 if(r.results.length)return '';
 return '<div class="panel">'+(!r.lines?'No hay líneas de texto. Comprueba el archivo seleccionado.':'Se ha leído el texto, pero no se ha podido asignar un código. Esto no descarta incidencias. Revisa las líneas originales, el equipo seleccionado y las fichas locales. Si usaste una foto, corrige el texto en el cuadro de análisis.')+
 (r.preview?.length?'<details open><summary>Primeras líneas leídas</summary>'+r.preview.map(excerpt).join('')+'</details>':'')+'</div>';
}
function cleanScreen(data,w,h,threshold=32){
 const stride=w+1, integral=new Float64Array(stride*(h+1));
 for(let y=0;y<h;y++){
  let sum=0;
  for(let x=0;x<w;x++){
   const k=4*(y*w+x);
   sum+=(data[k]+2*data[k+1]+data[k+2])>>2;
   integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+sum;
  }
 }
 function mean(x,y,r){
  const a=Math.max(0,x-r), b=Math.min(w,x+r+1), c=Math.max(0,y-r), d=Math.min(h,y+r+1);
  return (integral[d*stride+b]-integral[c*stride+b]-integral[d*stride+a]+integral[c*stride+a])/((b-a)*(d-c));
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=4*(y*w+x);
  data[k]=data[k+1]=data[k+2]=mean(x,y,1)<mean(x,y,15)-threshold?0:255;
 }
}
function ocrWords(data){
 return data.words?.length?data.words:(data.tsv||'').split('\n').map(l=>l.split('\t')).filter(r=>r[0]==='5').map(r=>({text:r[11]||'',bbox:{x0:+r[6],y0:+r[7],x1:+r[6]+ +r[8],y1:+r[7]+ +r[9]}}));
}
function typeBox(data,w,h){
 const words=ocrWords(data).filter(w=>w.bbox&&[w.bbox.x0,w.bbox.y0,w.bbox.x1,w.bbox.y1].every(Number.isFinite));
 const label=words.find(x=>/^(TYPE|TIPO|CODE|CÓDIGO|CODIGO|ERROR|FAULT|ALARM)$/i.test(x.text.trim()));
 if(!label)return null;
 const {x0,y0,x1,y1}=label.bbox, size=x1-x0;
 const left=Math.max(0,Math.round(x0-size*.35)),top=Math.round(y1+(y1-y0)*.2);
 if(size<12||size>w/4||top>=h)return null;
 return [left,top,Math.min(w-left,Math.round(size*1.7)),h-top];
}
function isVisualCode(value){
 return /^(?:#{2}|#?[A-Z0-9][A-Z0-9_.:/+#-]{0,39})$/i.test(value);
}
function readColumn(text){
 const headers=new Set(['TYPE','TIPO','CODE','CODIGO','CÓDIGO','ERROR','FAULT','ALARM','STATUS','ESTADO','DESCRIPTION','DESCRIPCION','MESSAGE','MENSAJE']);
 return text.toUpperCase().split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!headers.has(x)).map(x=>x.replace(/^([A-Z]{1,4})[ \t]+(?=\d)/,'$1')).filter(x=>isVisualCode(x)&&!headers.has(x)).map(c=>'TYPE: '+c).join('\n');
}
function documented(d,code){
 return Object.hasOwn(d.rules,code)||manualEvidence(d,{code}).length>0;
}
function digitOptions(code){
 const out=new Set();
 if(!/^[A-Z]{1,3}\d{1,5}$/.test(code))return [];
 const groups=['39','368','56','08','17','25','OQ','IL','SZ','B8','G6','Z2','O0','I1','S5'];
 for(let i=0;i<code.length;i++)for(const group of groups){
  if(!group.includes(code[i]))continue;
  for(const other of group){
   const candidate=code.slice(0,i)+other+code.slice(i+1);
   if(candidate!==code&&/^[A-Z]{1,3}\d{1,5}$/.test(candidate))out.add(candidate);
  }
 }
 return [...out];
}
function agreeColumn(initial,attempts,d,changes){
 const rows=initial.split('\n'),others=attempts.map(t=>t.split('\n')).filter(lines=>lines.length===rows.length);
 if(others.length<2)return initial;
 return rows.map((row,i)=>{
  const raw=row.slice(6);
  if(!digitOptions(raw).length||documented(d,raw))return row;
  const code=others[0][i].slice(6);
  if(!digitOptions(raw).includes(code)||!others.every(lines=>lines[i]==='TYPE: '+code)||!documented(d,code))return row;
  changes.push(raw+' → '+code);
  return 'TYPE: '+code;
 }).join('\n');
}
function offerReview(input,d){
 const area=$('codeReview');
 area.replaceChildren();
 const seen=new Set(),lines=input.split('\n');
 for(const [index,line] of lines.entries()){
  const m=/^\s*(?:TYPE\s*:\s*)?([A-Z]{1,3}\d{2,4})\s*$/i.exec(line);
  if(!m||seen.size>=30)continue;
  const raw=m[1].toUpperCase();
  if(seen.has(raw)||!digitOptions(raw).length)continue;
  seen.add(raw);
  for(const code of digitOptions(raw)){
   if(!documented(d,code))continue;
   const rule=d.rules[code]||documentRule(d,{code});
   const btn=document.createElement('button');
   btn.type='button';
   btn.className='primary';btn.textContent='Línea '+(index+1)+' · ¿Es '+code+' en vez de '+raw+'? '+rule.title+' · Confirmar y analizar';
   btn.onclick=()=>{
    if(input!==v('logText')||device()!==d||ocrBusy)return;
    const updated=lines.slice();
    updated[index]=line.replace(m[1],code);
    $('logText').value=updated.join('\n');
    area.replaceChildren();
    $('run').click();
   };
   area.append(btn);
  }
 }
}
$('logText').oninput=()=>{$('codeReview').replaceChildren();$('result').replaceChildren();report=null};
// Mantener la geometría: una descripción de otra fila no puede justificar un cambio.
function byDescription(column,first,region,box,zoom,d,changes){
 if(!d.docs?.length||!region)return column;
 const full=ocrWords(first), rows=column.split('\n');
 const words=ocrWords(region).filter(w=>/^[A-Z]{1,3}\d{1,5}$/i.test(w.text.trim()));
 const center=w=>(w.bbox.y0+w.bbox.y1)/2;
 const right=box[0]+box[2];
 const fixed=rows.map((line,i)=>{
  const raw=line.slice(6), options=digitOptions(raw);
  if(!options.length||documented(d,raw))return line;
  const matches=words.filter(w=>w.text.trim().toUpperCase()===raw);
  const which=rows.slice(0,i).filter(s=>s===line).length;
  let y,height;
  if(matches.length===rows.filter(s=>s===line).length){
   const word=matches[which];
   y=box[1]+center(word)/zoom;
   height=(word.bbox.y1-word.bbox.y0)/zoom;
  }else{
   const anchors=full.filter(w=>w.bbox.x0>=box[0]&&w.bbox.x0<right&&w.bbox.y0>=box[1]&&[raw,...options].includes(w.text.trim().toUpperCase()));
   if(anchors.length!==1||rows.filter(s=>s===line).length!==1)return line;
   y=center(anchors[0]);height=anchors[0].bbox.y1-anchors[0].bbox.y0;
  }
  const radius=Math.min(box[2]*.32,Math.max(1.3*height,box[2]*.23));
  const near=full.filter(w=>w.bbox.x0>=right&&Math.abs(center(w)-y)<=radius&&/[a-z]/i.test(w.text)).sort((a,b)=>a.bbox.x0-b.bbox.x0);
  if(near.length<2||near[0].bbox.x0-right>box[2]*1.3)return line;
  const phrases=near.filter(w=>w.bbox.x0-right<box[2]*1.3).map(start=>
   near.filter(w=>Math.abs(center(w)-center(start))<=height*.55).slice(0,6).map(w=>w.text.toLowerCase().replace(/[^a-z]/g,'')));
  const found=[];
  for(const code of options){
   for(const hit of manualEvidence(d,{code})){
    const parts=hit.text.split(new RegExp('(?:^|[^a-z0-9_.:/+#-])'+literalCode(code)+'(?![a-z0-9_.:/+#-])','i'));
    if(parts.length!==2||!/(?:root\s+cause|displayed\s+message|malfunction)/i.test(parts[0]))continue;
    const title=parts[1].trim().replace(/ Note:/i,'•').split(/[\uE000-\uF8FF•■▪:|\n]/)[0].trim();
    const tokens=title.toLowerCase().split(/\s+/);
    if(tokens.length<2||tokens.length>6||!phrases.some(phrase=>tokens.every((t,k)=>t===phrase[k]&&/^[a-z]+$/.test(t))))continue;
    found.push({code,title,page:hit.page});
   }
  }
  if(found.length!==1)return line;
  const hit=found[0];
  // Descartar títulos que también identifican otro código del mismo manual.
  const key=hit.title.toUpperCase().replace(/\s+/g,' ');
  for(const doc of d.docs)for(const page of doc.pages){
   const normalized=String(page||'').toUpperCase().replace(/\s+/g,' ');
   if(!normalized.includes(key))continue;
   for(const m of normalized.matchAll(/\b([A-Z]{1,3}\d{1,5}) /g)){
    if(m[1]!==hit.code&&normalized.startsWith(key,m.index+m[0].length))return line;
   }
  }
  changes.push(raw+' → '+hit.code+' ('+hit.title+', pág. '+hit.page+')');
  return 'TYPE: '+hit.code;
 });
 return fixed.join('\n');
}
function timedRows(first,box){
 const [left,top,width]=box,words=ocrWords(first);
 const mid=w=>(w.bbox.y0+w.bbox.y1)/2;
 const times=words.filter(w=>w.bbox.x1<=left&&w.bbox.y0>top&&/^(?:[01]?\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(w.text.trim())).sort((a,b)=>mid(a)-mid(b));
 return times.map(t=>{
  const y=mid(t),right=left+width;
  const nearby=words.filter(w=>w.bbox.x0>=right&&Math.abs(mid(w)-y)<width*.32&&/[a-z]/i.test(w.text)).sort((a,b)=>a.bbox.x0-b.bbox.x0);
  const connected=nearby.some((w,i)=>/^helmet$/i.test(w.text)&&w.bbox.x0-right<width&&nearby.slice(i+1).some(n=>/^connected[:.]?$/i.test(n.text)&&Math.abs(mid(w)-mid(n))<width*.1&&n.bbox.x0-w.bbox.x1<width*.35));
  return {y,connected};
 });
}

// OCR multivariante: preservar proporciones y contrastar polaridad.
function ocrCellVariant(img,rect,mode){
 const [x,y,w,h]=rect, c=document.createElement('canvas');
 const factor=Math.min(5,Math.max(1,100/h),640/w);
 const pad=16, cw=Math.max(1,Math.round(w*factor)),ch=Math.max(1,Math.round(h*factor));
 c.width=cw+2*pad;c.height=ch+2*pad;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
 ctx.drawImage(img,x,y,w,h,pad,pad,cw,ch);
 const p=ctx.getImageData(pad,pad,cw,ch),a=p.data,hist=new Uint32Array(256);
 for(let i=0;i<a.length;i+=4){const g=(a[i]+2*a[i+1]+a[i+2])>>2;hist[g]++;a[i]=a[i+1]=a[i+2]=g;}
 let lo=0,hi=255,n=0;const limit=cw*ch*.02;
 while(lo<255&&(n+=hist[lo])<limit)lo++;
 n=0;while(hi>lo&&(n+=hist[hi])<limit)hi--;
 const invert=mode===2;
 for(let i=0;i<a.length;i+=4){let g=Math.max(0,Math.min(255,255*(a[i]-lo)/Math.max(1,hi-lo)));if(invert)g=255-g;a[i]=a[i+1]=a[i+2]=g;}
 if(mode===1)cleanScreen(a,cw,ch,18);
 ctx.putImageData(p,pad,pad);return c;
}
async function cellConsensus(worker,img,rect){
 const votes=new Map();
 for(const mode of [0,1,2]){
  const result=(await worker.recognize(ocrCellVariant(img,rect,mode))).data;
  const line=readColumn(result.text);
  if(!line.startsWith('TYPE: ')||!isVisualCode(line.slice(6)))continue;
  const code=line.slice(6),v=votes.get(code)||{count:0,confidence:0};
  v.count++;v.confidence+=Number(result.confidence)||0;votes.set(code,v);
 }
 const ranked=[...votes].sort((a,b)=>b[1].count-a[1].count||b[1].confidence-a[1].confidence);
 const best=ranked[0];
 return {code:best&&best[1].count>=2&&best[1].confidence/best[1].count>=65?best[0]:'',alternatives:ranked.map(x=>x[0])};
}

async function checkCells(worker,img,scale,box,first,region,zoom,column,d,changes){
 const rows=timedRows(first,box);
 if(!rows.length||rows.length>6)return null;
 const [left,,width]=box;
 const anchors=ocrWords(region).map(w=>({code:w.text.trim().toUpperCase(),y:box[1]+(w.bbox.y0+w.bbox.y1)/(2*zoom)})).filter(w=>isVisualCode(w.code));
 if(anchors.some(a=>!rows.some(r=>Math.abs(a.y-r.y)<width*.35)))return null;
 const lines=column?column.split('\n'):[];
 if(lines.length>rows.length||lines.length!==anchors.length)return null;
 const out=[],edits=[];
 await worker.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#-_.:/+'});
 for(const row of rows){
  const index=anchors.findIndex(a=>Math.abs(a.y-row.y)<width*.35);
  const old=index<0?'':lines[index].slice(6);
  let code=old;
  if(old!=='##'){
   const result=await cellConsensus(worker,img,[left/scale,(row.y-width*.26)/scale,width/scale,width*.48/scale]);
   const single=result.code;
   if(single&&(!old||single===old)){code=single;if(!old)edits.push('Fila recuperada: '+single+' (consenso OCR)');}
   else if(single&&single!==old){edits.push('Lecturas discrepantes '+old+' / '+single+' (verificar fotografía)');}
   else if(result.alternatives.some(c=>c!==old)){edits.push('Celda dudosa '+[old,...result.alternatives].filter(Boolean).join(' / ')+' (verificar fotografía)');}

  }
  if(!code)return null;
  out.push('TYPE: '+code+(row.connected&&code!=='##'?' | Helmet Connected':''));
 }
 changes.push(...edits);
 return out.join('\n');
}

// Estimate small skew from horizontal text projections, without changing source pixels.
function estimateSkew(canvas){
 const c=document.createElement('canvas'),f=Math.min(1,600/canvas.width,600/canvas.height);
 c.width=Math.max(1,Math.round(canvas.width*f));c.height=Math.max(1,Math.round(canvas.height*f));
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0,c.width,c.height);
 const w=c.width,h=c.height,a=ctx.getImageData(0,0,w,h).data,points=[];
 for(let y=2;y<h-2;y+=2)for(let x=2;x<w-2;x+=2){
  const i=4*(y*w+x);if(a[i]<80)points.push([x-w/2,y-h/2]);
 }
 if(points.length<100||points.length>w*h*.16)return 0;
 function score(deg){
  const rad=deg*Math.PI/180,bins=new Float64Array(h+w+4),sin=Math.sin(rad),cos=Math.cos(rad);
  for(const [x,y] of points)bins[Math.round(y*cos+x*sin+(h+w)/2)]++;
  return bins.reduce((sum,n)=>sum+n*n,0);
 }
 const base=score(0);let best=base,angle=0;
 for(let deg=-8;deg<=8;deg+=.5){const value=score(deg);if(value>best){best=value;angle=deg;}}
 return best>base*1.12?angle:0;
}
function rotateOcrSource(img,angle){
 const c=document.createElement('canvas'),rad=angle*Math.PI/180;
 const f=Math.min(1,2600/Math.max(img.width,img.height)),w=img.width*f,h=img.height*f;
 c.width=Math.ceil(Math.abs(w*Math.cos(rad))+Math.abs(h*Math.sin(rad)));
 c.height=Math.ceil(Math.abs(w*Math.sin(rad))+Math.abs(h*Math.cos(rad)));
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
 ctx.translate(c.width/2,c.height/2);ctx.rotate(rad);ctx.drawImage(img,-w/2,-h/2,w,h);return c;
}

let cvLoading;
function loadOpenCV(){
 if(!cvLoading)cvLoading=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Tiempo de carga OpenCV agotado')),20000);
  const ready=async()=>{try{const lib=await window.cv;if(lib?.Mat){clearTimeout(timer);resolve(lib);}else if(lib){lib.onRuntimeInitialized=()=>{clearTimeout(timer);resolve(lib)};}else throw Error('OpenCV no disponible');}catch(e){clearTimeout(timer);reject(e)}};
  if(window.cv){ready();return;}
  const script=document.createElement('script');script.src='https://docs.opencv.org/4.10.0/opencv.js';script.async=true;script.onload=ready;script.onerror=()=>{clearTimeout(timer);reject(Error('No se pudo cargar OpenCV'))};document.head.append(script);
 }).catch(e=>{cvLoading=null;throw e});
 return cvLoading;
}
async function cvScreen(img){
 const cv=await loadOpenCV(),c=document.createElement('canvas'),f=Math.min(2,2600/Math.max(img.width,img.height));
 c.width=Math.max(1,Math.round(img.width*f));c.height=Math.max(1,Math.round(img.height*f));c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 const src=cv.imread(c),gray=new cv.Mat(),smooth=new cv.Mat(),out=new cv.Mat();
 try{cv.cvtColor(src,gray,cv.COLOR_RGBA2GRAY);cv.GaussianBlur(gray,smooth,new cv.Size(5,3),0,0,cv.BORDER_DEFAULT);cv.adaptiveThreshold(smooth,out,255,cv.ADAPTIVE_THRESH_GAUSSIAN_C,cv.THRESH_BINARY,31,9);cv.imshow(c,out);return c;}finally{src.delete();gray.delete();smooth.delete();out.delete();}
}
async function nativeScreen(img){
 if(!('TextDetector' in window))return null;
 const detector=new window.TextDetector(),items=await detector.detect(img);
 return items.sort((a,b)=>a.boundingBox.y-b.boundingBox.y||a.boundingBox.x-b.boundingBox.x).map(x=>x.rawValue).join('\n');
}
async function scanScreen(worker,img,d,alreadyRotated=false){
 const scale=Math.min(2,2600/Math.max(img.width,img.height));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(img,0,0,w,h);
 const pixels=ctx.getImageData(0,0,w,h);
 cleanScreen(pixels.data,w,h);
 ctx.putImageData(pixels,0,0);
 await worker.setParameters({tessedit_pageseg_mode:'6'});
 const skew=alreadyRotated?0:estimateSkew(canvas);
 let first=(await worker.recognize(canvas,{}, {text:true,blocks:true,tsv:true})).data;
 const binary=first;
 ctx.drawImage(img,0,0,w,h);
 const original=(await worker.recognize(canvas,{}, {text:true,blocks:true,tsv:true})).data;
 const quality=a=>Number(a.confidence)||0;
 if(!first.text.trim()||(original.text.trim()&&quality(original)>quality(first)+5))first=original;
 ctx.putImageData(pixels,0,0);
 const changes=[];
 let bestConfidence=quality(first);
 let full=first.text.trim(),alt=[...new Set([original.text.trim(),binary.text.trim()].filter(t=>t&&t!==first.text.trim()))].join('\n\n'),column='',aligned=false;
 if(skew){
  const rotated=rotateOcrSource(img,skew);
  const corrected=(await worker.recognize(rotated)).data;
  if(corrected.text.trim()&&quality(corrected)>bestConfidence+5&&corrected.text.trim().length>=full.length*.75){
   alt=[full,alt].filter(Boolean).join('\n\n');full=corrected.text.trim();bestConfidence=quality(corrected);
   changes.push('Lectura con inclinación corregida: '+skew+'°');
  }else if(corrected.text.trim()&&corrected.text.trim()!==full){alt=[alt,corrected.text.trim()].filter(Boolean).join('\n\n');}
 }
 try{
  const box=typeBox(first,w,h);
  if(box){
   const crop=document.createElement('canvas'),zoom=Math.min(3,3600/box[3]);
   crop.width=Math.round(box[2]*zoom);crop.height=Math.round(box[3]*zoom);
   crop.getContext('2d').drawImage(canvas,...box,0,0,crop.width,crop.height);
   await worker.setParameters({tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#-_.:/+'});
   const region=(await worker.recognize(crop,{}, {text:true,tsv:true,blocks:true})).data;
   const initialZoom=crop.height/box[3];
   column=readColumn(region.text);
   // Documentary matches must not silently change a visual reading.
   const uncertain=!!column;
   if(uncertain){
    const attempts=[];
    for(const threshold of [22,38]){
     ctx.drawImage(img,0,0,w,h);
     const [left,top,cw,ch]=box;
     const part=ctx.getImageData(left,top,cw,ch);
     cleanScreen(part.data,cw,ch,threshold);
     ctx.putImageData(part,left,top);
     const factor=Math.min(2.5,3600/ch);
     crop.width=Math.round(cw*factor);crop.height=Math.round(ch*factor);
     crop.getContext('2d').drawImage(canvas,...box,0,0,crop.width,crop.height);
     attempts.push(readColumn((await worker.recognize(crop)).data.text));
    }
    const originalRows=column.split('\n');
    for(const attempt of attempts){
     const rows=attempt.split('\n');
     if(rows.length!==originalRows.length)continue;
     rows.forEach((row,i)=>{if(row!==originalRows[i]){const note='Lecturas alternativas: '+originalRows[i]+' / '+row;if(!changes.includes(note))changes.push(note);}});
    }
   }
   const checked=await checkCells(worker,img,scale,box,first,region,initialZoom,column,d,changes);
   if(checked){column=checked;aligned=true}
  }
  {
   await worker.setParameters({tessedit_char_whitelist:'',tessedit_pageseg_mode:'6'});
   ctx.drawImage(img,0,0,w,h);
   await worker.setParameters({tessedit_pageseg_mode:'11'});
   const sparseResult=(await worker.recognize(canvas)).data;
   const sparse=sparseResult.text.trim();
   const inverted=document.createElement('canvas');inverted.width=w;inverted.height=h;
   const ic=inverted.getContext('2d',{willReadFrequently:true});ic.drawImage(img,0,0,w,h);
   const ip=ic.getImageData(0,0,w,h);for(let i=0;i<ip.data.length;i+=4){ip.data[i]=255-ip.data[i];ip.data[i+1]=255-ip.data[i+1];ip.data[i+2]=255-ip.data[i+2];}ic.putImageData(ip,0,0);
   await worker.setParameters({tessedit_pageseg_mode:'6'});
   const inverse=(await worker.recognize(inverted)).data;
   if(inverse.text.trim()&&quality(inverse)>bestConfidence+8&&inverse.text.trim().length>=full.length*.75){alt=[alt,full].filter(Boolean).join('\n\n');full=inverse.text.trim();bestConfidence=quality(inverse);changes.push('Lectura de pantalla invertida seleccionada por confianza OCR');}
   else if(inverse.text.trim()&&inverse.text.trim()!==full)alt=[alt,inverse.text.trim()].filter(Boolean).join('\n\n');
   alt=[...new Set([alt,sparse].filter(t=>t&&t!==full))].join('\n\n');
  }
 }catch(err){changes.push('Lectura adicional incompleta: '+(err?.message||'error OCR'));}
 
 try{
 const enhanced=await cvScreen(img);await worker.setParameters({tessedit_char_whitelist:'',tessedit_pageseg_mode:'6'});
 const result=(await worker.recognize(enhanced)).data;
 const candidate=result.text.trim();
 if(candidate&&(!full||(quality(result)>bestConfidence+5&&candidate.length>=full.length*.75))){alt=[alt,full].filter(Boolean).join('\n\n');full=candidate;bestConfidence=quality(result);changes.push('Lectura OpenCV seleccionada');}
 else if(candidate&&candidate!==full)alt=[alt,candidate].filter(Boolean).join('\n\n');
 }catch(e){changes.push('OpenCV no disponible: '+e.message);}
 try{const native=await nativeScreen(img);if(native&&native!==full){alt=[alt,native].filter(Boolean).join('\n\n');changes.push('Lectura independiente del navegador disponible para revisión');}}catch(e){changes.push('Motor nativo no disponible: '+e.message);}
 if(!full){const options=alt.split('\n\n').filter(t=>t.trim());full=options.shift()||column;alt=options.join('\n\n');}
 alt=[...new Set(alt.split('\n\n').filter(t=>t.trim()&&t.trim()!==full.trim()))].join('\n\n');
 if(column){
  return {text:full||column,other:[...new Set([column,alt].filter(t=>t&&t!==full))].join('\n\n'),confidence:bestConfidence,changes};
 }
 return {text:full,other:alt,confidence:bestConfidence,changes};
}
function sameModel(a,b){
 const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
 const model=s=>norm(s).replace(/^model(?:o)?\s+(?=\d)/,'');
 return !!norm(a.maker)&&!!model(a.model)&&norm(a.maker)===norm(b.maker)&&model(a.model)===model(b.model);
}
function documentRule(d,x){
 const hits=manualEvidence(d,x);
 if(!hits.length)return null;
 const rows=hits.map(hit=>{
  const match=new RegExp('(?:^|[^A-Z0-9_.:/+#-])'+literalCode(x.code)+'(?![A-Z0-9_.:/+#-])','i').exec(hit.text);
  if(!match)return null;
  const before=hit.text.slice(0,match.index);
  if(!/(?:displayed\s+message|root\s+cause|mensaje\s+mostrado|causa\s+raíz)/i.test(before))return null;
  const row=hit.text.slice(match.index+match[0].length).trim().replace(/\s+/g,' ').split(/\b(?:IFU|Table\s+\d+|[A-Z]{1,3}\d{1,5})\b/)[0].slice(0,310);
  return {hit,row};
 }).filter(Boolean);
 const source=h=>h.name+' · pág. '+h.page;
 const base={documentary:true,severity:'unknown',steps:[],title:'Referencia en el manual',cause:'Hay una referencia al código. Comprueba el contexto en el extracto antes de clasificarlo.',source:source(hits[0])};
 if(rows.length!==1)return base;
 const {hit,row}=rows[0];
 base.source=source(hit);
 if(/^DAM\s+communication\s+failure\b/i.test(row))return {...base,severity:'error',title:'Fallo de comunicación con el módulo DAM',cause:'El equipo registró un fallo de comunicación. Este evento por sí solo no identifica el componente responsable.'};
 if(/^power\s+loss\b/i.test(row))return {...base,severity:'warning',title:'Pérdida de alimentación eléctrica',cause:'El registro indica una interrupción de alimentación. El código por sí solo no permite determinar su origen.'};
 const high=/^high\s+coil\s+temperature\b/i.test(row);
 const title=row.split(/[\uE000-\uF8FF•■▪]/)[0].trim();
 if(high)base.title='Temperatura elevada de la bobina';
 else if(title.length>2&&title.length<70)base.title=title;
 if(!high)return base;
 const stop=/\btreatment (?:was |is )?stopped\b/i.test(row);
 const notice=/\bonly (?:a )?pop[- ]?up appears\b/i.test(row);
 const max=/\breached (?:the )?maximum\b/i.test(row);
 if(stop&&!notice&&max)return {...base,severity:'error',title:'Temperatura máxima de la bobina',cause:'El manual describe una parada del tratamiento por temperatura máxima. El registro por sí solo no identifica el componente responsable.'};
 if(notice&&!stop&&!max)return {...base,severity:'warning',cause:'El manual describe un aviso en pantalla al alcanzar el umbral de temperatura elevada. El código por sí solo no confirma una avería de la refrigeración.'};
 return base;
}
function withManual(report,d){
 let changed=false;
 const results=report.results.map(x=>{
  if(x.rule.severity!=='unknown'||Object.hasOwn(d.rules,x.code))return x;
  const connection=x.count===x.examples.length&&x.examples.length>0&&x.examples.every(a=>a.line.trim()==='TYPE: '+x.code+' | Helmet Connected');
  const rule=documentRule(d,x)||(connection?{title:'Casco conectado',severity:'info',cause:'La descripción de la fila indica que se conectó el casco.',source:'Descripción de la pantalla · lectura OCR sin ficha del manual',steps:[]}:null);
  if(!rule)return x;
  changed=true;return {...x,rule};
 });
 if(!changed)return report;
 const order={error:0,warning:1,unknown:2,info:3};
 results.sort((a,b)=>order[a.rule.severity]-order[b.rule.severity]||b.count-a.count);
 return {...report,results,status:results.some(x=>x.rule.severity==='error')?'Posible fallo registrado · revisar':'Referencias del manual · revisar'};
}
function severityText(rule){
 const label={warning:'Aviso',error:'Error',info:'Información'}[rule.severity];
 return (label?label+' · ':'')+rule.title+(rule.documentary?' (lectura automática)':'');
}
function manualSummary(r,d){
 if(!d)return '';
 const lead=r.photo?'<h2>Lectura provisional · verifica la foto</h2><p>Solo texto acumulado del cuadro de análisis. Comprueba si falta alguna fila.</p>':'';
 if(!d.docs.length)return lead+'<p>Sin manual local para este modelo. Pulsa Añadir manual y vuelve a analizar.</p>';
 const hits=r.results.map(x=>{
  const found=manualEvidence(d,x);
  if(!found.length)return '';
  const best=found.find(h=>/displayed message|root cause|descripci[oó]n/i.test(h.text))||found[0];
  const pos=best.text.toUpperCase().indexOf(x.code);
  const title=best.text.slice(pos+x.code.length).trim().split(/[\uE000-\uF8FF•■▪\n]/)[0].trim();
  return '<p><strong>'+e(x.code)+'</strong> · '+e(best.name)+' · pág. '+best.page+'<br>'+e(x.rule?.documentary||x.rule?.severity&&x.rule.severity!=='unknown'?severityText(x.rule):title.slice(0,100))+'</p>';
 }).join('');
 return lead+'<section class="panel"><h3>Consulta del manual local</h3>'+(hits||'<p>Sin coincidencias verificables. Revisa el texto OCR y el modelo.</p>')+'<small>Contrasta cada referencia con la página original. Abre cada código para ver los extractos disponibles.</small></section>';
}
function render(r){const d=state.devices.find(x=>x.id===r.device);report=r;$('result').innerHTML=manualSummary(r,d)+`<article><h2>${e(r.photo?"Resultado OCR · revisar":r.status)}</h2><p>${e(r.label)} · ${r.lines.toLocaleString('es')} líneas · ${r.results.length} códigos · ${r.unknown} avisos sin código</p><p>No certifica aptitud clínica. Los códigos pueden ser históricos y no equivalen a averías independientes.</p><button id="store">Guardar informe</button> <button id="print">Imprimir / PDF</button> <button id="json">Exportar informe</button></article>`+(r.suggestions?.length?'<article><h3>Comprueba estos caracteres en la foto</h3><p>Posibles coincidencias con tus fichas. Corrige el texto y vuelve a analizar si las confirmas.</p>'+r.suggestions.map(x=>'<p>'+e(x.raw)+' → ¿'+e(x.code)+'?</p>').join('')+'</article>':'')+review(r)+r.results.map(x=>`<article class="log-card"><details class="log-details" ${x.rule.documentary&&r.results.length<=5?"open":""}><summary class="log-summary"><span class="log-dot ${e(x.rule.severity)}" aria-hidden="true"></span><span class="log-title ${e(x.rule.severity)}">${e(x.code)} · ${e(severityText(x.rule))}</span><span class="log-chevron" aria-hidden="true">⌄</span></summary><div class="log-body"><small>${x.count} coincidencias${x.spaced?' · Revisa los espacios del código en el original':''}${x.inferred?' · '+x.inferred+' por descripción (código inferido; verificar fotografía)':''}</small><p><strong>Significado / causas posibles:</strong> ${e(x.rule.cause)}</p>${x.rule.documentary?'<p>Interpretación automática del PDF local. Verifica la página original antes de intervenir.</p>':['error','warning'].includes(String(x.rule.severity).toLowerCase())?`<h3>Guía técnica · comprobaciones</h3>${(x.rule.steps||[]).map(s=>`<p class="tech-step">${e(s)}</p>`).join('')}`:x.rule.severity!=='info'?'<p>Sin validar. Revisar la documentación del equipo.</p>':'<p class="event-info">Evento informativo. No se requieren comprobaciones por este registro aislado; no acredita el estado general del equipo.</p>'}<small>${e(x.rule.source||(x.rule.pages?.length?'Manual local · páginas impresas '+x.rule.pages.join(', '):'Referencia sin verificar'))}</small><details><summary>Original y traducción parcial</summary>${x.examples.map(a=>`${excerpt(a)}<pre>${e(Core.translate(a.line,state.glossary))}</pre>`).join('')}</details>${`<details class="manual-details"><summary>Extracto y traducción · ${e(x.code)}</summary>${d?.docs?.length?(manualEvidence(d,x).map(hit=>formatManualHit(hit,x)).join('')||'<p>No se ha localizado un extracto verificable para este código en los manuales indexados.</p>'):'<p>El manual no está disponible en el almacenamiento local de este equipo. Entra en Equipos, selecciona el dispositivo y adjunta el manual para consultar sus extractos.</p>'}<p><small>Los extractos proceden de documentos indexados en este dispositivo y navegador. Comprueba el manual completo antes de intervenir.</small></p></details>`}${(d?.cases||[]).filter(c=>c.code===x.code).map(c=>`<p><strong>Experiencia técnica registrada:</strong> ${e(c.cause)} · ${e(c.action)}</p>`).join('')}${(d?.samples||[]).filter(s=>s.report.results.some(y=>y.code===x.code)).map(s=>`<small>Muestra anterior: ${e(s.name)} · ${s.report.results.find(y=>y.code===x.code).count} coincidencias</small>`).join('')}</div></details></article>`).join('')+(r.unknown>0?`<details open><summary>Avisos sin código (${r.examples.length} de ${r.unknown})</summary>${r.examples.map(a=>`${excerpt(a)}<p>Traducción parcial: ${e(Core.translate(a.line,state.glossary))}</p>`).join('')}</details>`:'');action('store',async()=>{state.history.unshift(r);await save();history()});$('print').onclick=()=>{document.querySelectorAll('#result details').forEach(x=>x.open=true);window.print()};$('json').onclick=()=>download('informe-medtech.json',JSON.stringify(r,null,2));}
action('run',async()=>{$('codeReview').replaceChildren();$('result').replaceChildren();report=null;let sources=[];for(const f of $('logs').files)sources.push(...await unpack(f.name,await f.arrayBuffer()));if(v('logText').trim())sources.push({name:'Texto revisado',text:v('logText')});if(!sources.length)throw Error($('logs').files.length?'El ZIP no contiene archivos LOG, TXT o CSV compatibles.':'Selecciona un archivo, pega texto o revisa el resultado del OCR.');const d=device();const result=withManual(Core.analyze(sources,d),d);offerReview(v('logText'),d);render({...result,suggestions:Core.candidates(v('logText'),d.rules),label:d.maker+' '+d.model,serial:v('serial')})});$('demo').onclick=()=>{
 const demo={id:'demo-synthetic',maker:'Simulación',model:'Banco virtual',rules:{
 DEMO01:{title:'Aviso ficticio de prueba',severity:'warning',cause:'Evento sintético para probar la aplicación.',steps:['Revisar el registro de ejemplo.'],source:'Demostración ficticia'}
 }};
 render({...Core.analyze([{name:'Ejemplo ficticio',text:'Event Code: DEMO01'}],demo),label:'Demostración ficticia',serial:''});
};
action('importRules',async()=>{
 const file=$('rulesFile').files[0];
 if(!file||file.size>2e6)throw Error('Selecciona un JSON de fichas de hasta 2 MB');
 const pack=JSON.parse(await file.text());
 if(pack?.format!=='medtech-rules-1'||typeof pack.maker!=='string'||!pack.maker.trim()||typeof pack.model!=='string'||!pack.model.trim()||!pack.rules||Array.isArray(pack.rules)||typeof pack.rules!=='object')throw Error('Biblioteca incompatible');
 const entries=Object.entries(pack.rules);
 if(!entries.length||entries.length>500||entries.some(([k,r])=>!(/^[A-Z0-9_.-]{1,32}$/.test(k)||k==='##')||!r||typeof r.title!=='string'||typeof r.cause!=='string'||!['info','warning','error','unknown'].includes(r.severity)||!Array.isArray(r.steps)||!r.steps.every(s=>typeof s==='string')||(r.source!=null&&typeof r.source!=='string')))throw Error('Fichas inválidas');
 const previous=state;
 const next=structuredClone(state);
 const compatible=next.devices.filter(x=>sameModel(x,pack));
 let d=compatible.find(x=>x.id===next.active)||compatible.find(x=>x.maker===pack.maker&&x.model===pack.model);
 if(!d&&compatible.length===1)d=compatible[0];
 if(!d&&compatible.length>1)throw Error('Selecciona primero el equipo de destino en Analizar.');
 if(!d){d={id:id(),maker:pack.maker,model:pack.model,rules:{},docs:[],cases:[],samples:[]};next.devices.push(d)}
 const add=entries.filter(([k])=>!Object.hasOwn(d.rules,k));
 if(!confirm(d.maker+' '+d.model+' · Añadir '+add.length+' fichas locales y conservar las existentes. ¿Continuar?'))return;
 for(const [k,r] of add)d.rules[k]={title:r.title,cause:r.cause,steps:r.steps,severity:r.severity,source:r.source||''};
 next.active=d.id;state=next;
 try{await save()}catch(err){state=previous;throw err}
 refresh();$('device').value=d.id;$('libdevice').value=d.id;library();$('rulesFile').value='';
});
action('add',async()=>{const d={id:id(),maker:required(v('maker')),model:required(v('model')),rules:{},docs:[],cases:[],samples:[]};state.devices.push(d);await save();refresh();$('libdevice').value=d.id;library()});action('rule',async()=>{const d=device(true),code=required(v('code')).toUpperCase();if(!/^[A-Z0-9_.-]{1,32}$/.test(code)||['__PROTO__','CONSTRUCTOR','PROTOTYPE'].includes(code))throw Error('Código no válido');d.rules[code]={title:required(v('title')),severity:v('severity'),cause:required(v('cause')),steps:required(v('steps')).split('\n').filter(Boolean),source:required(v('source'))};await save();library()});action('case',async()=>{device(true).cases.push({code:required(v('casecode')).toUpperCase(),cause:required(v('casecause')),action:required(v('caseaction'))});await save();library()});action('addsample',async()=>{const f=$('sample').files[0];if(!f)throw Error('Selecciona archivo');const d=device(true),sources=await unpack(f.name,await f.arrayBuffer());if(!sources.length)throw Error('Sin logs');d.samples.push({name:f.name,report:Core.analyze(sources,d)});await save();library()});
async function dataURL(f){return new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)})}action('addmanual',async()=>{const target=device(true),f=$('manual').files[0];if(!f)throw Error('Selecciona manual');if(f.size>64*1024*1024)throw Error('Límite 64 MB');let pages=[];if(/\.pdf$/i.test(f.name)){const pdf=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';const doc=await pdf.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false}).promise;for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i);pages.push((await p.getTextContent()).items.map(x=>x.str).join(' '));if(i%25===0)status(`Indexando ${i}/${doc.numPages}`)}await doc.destroy()}else if(/\.txt$/i.test(f.name))pages=(await f.text()).split('\f');else throw Error('Formato no admitido');const original=await dataURL(f);
if(!state.devices.includes(target))throw Error('El equipo cambió. Vuelve a añadir el manual.');
const previous=state.active;
target.docs.push({id:id(),name:f.name,pages,original});state.active=target.id;
try{await save()}catch(err){target.docs.pop();state.active=previous;throw err}
$('device').value=target.id;activate();$('manual').value='';if(!pages.some(p=>p.trim()))alert('El documento no tiene texto extraíble. Se necesita OCR o una copia con texto.');else status('Manual indexado: '+pages.length+' páginas. Se consultará automáticamente en los próximos análisis.')});action('search',async()=>{$('hits').innerHTML=refs(device(true),required(v('query'))).map(x=>`<article><small>${e(x.name)} · pág. ${x.page}</small><pre>${e(x.text)}</pre></article>`).join('')||'Sin coincidencias'});let selectedPhoto=null,photoURL=null,ocrBusy=false;
async function recognizePhoto(append=false){
 if(ocrBusy||!state)return;
 if(!selectedPhoto){status('Selecciona o captura una fotografía');return;}
 $('codeReview').replaceChildren();$('result').replaceChildren();report=null;ocrBusy=true;
 $('second').hidden=true;$('alternative').value='';

 for(const k of ['ocr','clearphoto','run','demo','camera','photo'])$(k).disabled=true;
 $('photostatus').textContent='Reconociendo imagen…';
 let worker,watchdog,partial='';
 const limit=(promise,ms,label)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' agotó el tiempo máximo')),ms)})]).finally(()=>clearTimeout(timer));};
 try{
 if(!window.Tesseract)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=ok;s.onerror=()=>no(Error('No se pudo descargar OCR'));document.head.append(s)});
 worker=await Tesseract.createWorker(['eng','spa'],1,{logger:m=>{$('photostatus').textContent='OCR: '+m.status+' '+Math.round((m.progress||0)*100)+'%';status($('photostatus').textContent)}});
 const img=await createImageBitmap(selectedPhoto);
 let scan;
 try{const raw=worker.recognize.bind(worker);worker.recognize=async(...args)=>{const result=await limit(raw(...args),18000,'Lectura OCR');if(!partial&&result.data?.text?.trim()){partial=result.data.text.trim();$('logText').value=append&&v('logText').trim()?v('logText').trim()+'\n'+partial:partial;}return result;};const previous=v('logText');try{scan=await limit(scanScreen(worker,img,device()),65000,'Análisis completo');}catch(e){if(!partial)throw e;scan={text:partial,other:'',changes:['Resultado parcial: '+e.message],confidence:0};}finally{$('logText').value=previous;}}finally{img.close?.()}
 const t=scan.text;
 if(scan.other&&scan.other!==t){
  $('alternative').value=scan.other;$('second').hidden=false;$('second').open=!!scan.changes?.length;
 }
 if(!t)throw Error('No se reconoció texto nuevo. Repite la foto o pega el texto manualmente. El texto anterior no ha cambiado.');
 $('logText').value=append&&v('logText').trim()?v('logText').trim()+'\n'+t:t;
 const d=device(),input=v('logText');
 const analysis=withManual(Core.analyze([{name:'Texto de las capturas',text:input}],d),d);
 offerReview(input,d);
 render({...analysis,photo:true,suggestions:Core.candidates(input,d.rules),serial:v('serial'),label:d.maker+' '+d.model});
 $('photostatus').textContent=(scan.changes?.length?'Revisión de la lectura OCR: '+scan.changes.join(', ')+'. Comprueba el original. ':'')+'Informe automático debajo del texto. Comprueba los códigos en la foto. Si corriges el texto o quieres incluir archivos, pulsa Analizar registros.';
 status('OCR completado · confianza estimada '+Math.round(scan.confidence||0)+' % · revisa el informe provisional');
 }catch(err){$('photostatus').textContent='Error OCR: '+err.message;status($('photostatus').textContent)}
 finally{if(worker)try{await limit(worker.terminate(),3000,'Cierre OCR')}catch{}ocrBusy=false;for(const k of ['ocr','clearphoto','run','demo','camera','photo']){const el=$(k);if(el)el.disabled=false}}
}
function selectPhoto(input){const f=input.files[0];if(!f)return;selectedPhoto=f;input.value='';if(photoURL)URL.revokeObjectURL(photoURL);photoURL=URL.createObjectURL(f);const p=$('preview');p.src=photoURL;p.hidden=false;p.style.display='block';recognizePhoto(true)}


$('camera').onchange=()=>selectPhoto($('camera'));
$('photo').onchange=()=>selectPhoto($('photo'));
$('ocr').onclick=()=>{if(v('logText').trim()&&!confirm('¿Reemplazar el texto actual por el OCR de la última imagen?'))return;recognizePhoto(false)};
$('clearphoto').onclick=()=>{if(!confirm('¿Limpiar las capturas y el texto de análisis actual?'))return;$('codeReview').replaceChildren();$('result').replaceChildren();report=null;selectedPhoto=null;$('second').hidden=true;$('alternative').value='';if(photoURL)URL.revokeObjectURL(photoURL);photoURL=null;$('preview').removeAttribute('src');$('preview').hidden=true;$('preview').style.display='none';$('logText').value='';$('photostatus').textContent='Listo para fotografiar.'};
action('persist',async()=>{alert(await navigator.storage?.persist?.()?'Persistencia concedida':'No concedida. Exporta copias de seguridad regularmente.')});action('backup',async()=>download('medtech-copia.json',JSON.stringify(state)));action('restore',async()=>{const f=$('restorefile').files[0];if(!f)throw Error('Selecciona copia');const s=JSON.parse(await f.text());if(!Array.isArray(s.devices)||!s.devices.length||!Array.isArray(s.history)||!s.glossary||!s.devices.every(d=>typeof d.id==='string'&&d.rules&&Array.isArray(d.docs)&&Array.isArray(d.cases)&&Array.isArray(d.samples)))throw Error('Copia incompatible');if(confirm('¿Reemplazar todos los datos locales?')){state=s;await save();refresh()}});action('addterm',async()=>{state.glossary[required(v('term'))]=required(v('translation'));await save()});$('theme').value=localStorage.getItem('theme')||'dark';document.documentElement.dataset.theme=v('theme');$('theme').onchange=()=>{document.documentElement.dataset.theme=v('theme');localStorage.setItem('theme',v('theme'))};function openManual(doc){if(!doc?.original)throw Error('El archivo original no está disponible. Vuelve a adjuntarlo.');const bytes=atob(doc.original.split(',')[1]||'');const arr=new Uint8Array(bytes.length);for(let i=0;i<bytes.length;i++)arr[i]=bytes.charCodeAt(i);const type=/\.pdf$/i.test(doc.name)?'application/pdf':'text/plain';const url=URL.createObjectURL(new Blob([arr],{type}));const link=document.createElement('a');link.href=url;link.download=doc.name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);status('Manual abierto o descargado. En iPhone, consulta Descargas / Archivos.');}
document.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b||!state)return;try{if(b.classList.contains('translate-local')){await translateExcerpt(b);return}if(b.dataset.report!==undefined){render(state.history[Number(b.dataset.report)]);tab('analysis')}if(b.dataset.delete!==undefined&&confirm('¿Eliminar informe?')){state.history.splice(Number(b.dataset.delete),1);await save();history()}if(b.dataset.doc){openManual(device(true).docs.find(x=>x.id===b.dataset.doc))}if(b.dataset.openDoc){const d=state.devices.find(x=>x.id===b.dataset.deviceId);openManual(d?.docs.find(x=>x.id===b.dataset.openDoc))}if(b.dataset.useDevice){$('device').value=b.dataset.useDevice;activate();status('Equipo seleccionado: '+state.devices.find(x=>x.id===b.dataset.useDevice)?.model+'. Vuelve a analizar los logs para consultar sus manuales.')}if(b.dataset.manualSetup){tab('library');$('libdevice').value=b.dataset.manualSetup;library();$('manual').closest('details').open=true;$('manual').scrollIntoView({behavior:'smooth',block:'center'})}}catch(err){status(err.message)}});open().catch(err=>status('No se pudo iniciar: '+err.message));if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('./sw.js').catch(err=>status('Sin modo offline: '+err.message));tab('analysis');
