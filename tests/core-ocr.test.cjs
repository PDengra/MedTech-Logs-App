const assert = require('node:assert/strict');
const {test} = require('node:test');
require('../core.js');
const device={id:'synthetic',rules:{}};
const analyze=text=>globalThis.Core.analyze([{name:'synthetic',text}],device);
for(const code of ['M98','M38','00154','0x80004005','FAULT-001','E.01.05','ERR/025','SYSTEM_ERR_01','#001','##','A12+B4','E:123']){
 test('explicit code '+code,()=>{
  const result=analyze('TYPE: '+code);
  assert.deepEqual(result.results.map(x=>x.code),[code.toUpperCase()]);
  assert.equal(result.results[0].rule.severity,'unknown');
 });
}
test('fault table',()=>assert.deepEqual(analyze('Fault;Description\n001;Power loss').results.map(x=>x.code),['001']));
test('alarm table',()=>assert.deepEqual(analyze('Alarm|Message\nERR/025|Test').results.map(x=>x.code),['ERR/025']));
test('ordinary status is not a code',()=>assert.equal(analyze('TYPE: INFO').results.length,0));
test('repeated codes retain counts',()=>assert.equal(analyze('TYPE: E-105\nTYPE: E-105').results[0].count,2));
test('unknown warning remains visible',()=>assert.equal(analyze('Critical failure').unknown,1));
test('empty input',()=>assert.equal(analyze('').lines,0));

test('helmet metadata is not an event code',()=>assert.deepEqual(analyze('C10 Sensor Mismatch\nC10 Sensor Mismatch\nC09 Helmet Connected: type: H1, ID: HEL280224027').results.map(x=>[x.code,x.count]),[['C10',2],['C09',1]]));
test('description type cannot override table code',()=>assert.deepEqual(analyze('TYPE;DESCRIPTION\nC09;Helmet Connected: type: H1').results.map(x=>x.code),['C09']));
test('standalone helmet metadata is not a code',()=>assert.equal(analyze('Helmet Connected: type: H1').results.length,0));

require('../ocr-layout.js');
const spatialWord=(text,x,y,w=42,h=18,confidence=90)=>({text,bbox:{x0:x,y0:y,x1:x+w,y1:y+h},confidence});
const header=[spatialWord('DATE',50,100),spatialWord('TIME',110,100),spatialWord('TYPE',220,100),spatialWord('DESCRIPTION',300,100,100)];
function date(y,code,time){return [spatialWord('16',50,y,20),spatialWord('Nov',76,y,30),spatialWord('2026,',112,y,50),...(time?[spatialWord(time,50,y+25,90)]:[]),spatialWord(code,221,y+15,30)]}
test('wrapped rows remain separate, even when a timestamp is unreadable',()=>{
 const rows=OcrLayout.layout({words:[...header,...date(155,'X10','12:00:00'),...date(225,'X10'),...date(295,'X09'),spatialWord('Helmet',300,310,55),spatialWord('Connected',360,310,75),spatialWord('type:',440,310),spatialWord('H1',490,310,22),spatialWord('2023',30,550),spatialWord('14:45:19',100,550,80)]},650,700).rows;
 assert.deepEqual(rows.map(x=>x.raw),['X10','X10','X09']);
 assert.ok(rows.every(r=>r.rect[0]+r.rect[2]<300));
 assert.match(rows[2].description,/H1/);
 const result=Core.analyze([{name:'synthetic',text:rows.map(x=>'TYPE: '+x.raw+' | '+x.description).join('\n')}],{id:'local',rules:{}});
 assert.deepEqual(result.results.map(x=>[x.code,x.count]),[['X10',2],['X09',1]]);
});
test('date day and month bounding boxes may overlap slightly',()=>{
 const rows=OcrLayout.layout({words:[...header,spatialWord('20',50,155,27),spatialWord('Nov',73,155,32),spatialWord('2026,',112,155,50),spatialWord('12:00:00',160,155,45),spatialWord('X01',220,155,32)]},650,700).rows;
 assert.equal(rows.length,1);assert.equal(rows[0].raw,'X01');
});
test('missing header abstains rather than treating descriptive H1 as event',()=>assert.equal(OcrLayout.layout({words:[spatialWord('TYPE',100,20),spatialWord('H1',100,50),spatialWord('Helmet',300,50)]},500,600),null));
test('single low-confidence OCR reading is not automatically accepted',()=>assert.equal(OcrLayout.select([{text:'##',confidence:32}], 'HH',0).uncertain,true));
test('two matching readings support event; competing strong reading requires review',()=>{
 assert.deepEqual(OcrLayout.select([{text:'X01',confidence:87},{text:'X01',confidence:83}], 'X01',75),{code:'X01',uncertain:false,alternatives:['X01']});
 assert.equal(OcrLayout.select([{text:'X01',confidence:81},{text:'X07',confidence:87}], 'X01',90).uncertain,true);
});
test('no general OCR text promotes a different column identifier',()=>{
 assert.deepEqual(Core.analyze([{name:'synthetic',text:'TYPE: X09 | Helmet Connected: type: H1, ID: ABC123'}],{rules:{}}).results.map(r=>r.code),['X09']);
});

// Severity and presentation are checked with synthetic records, never private documentation.
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','app.js'),'utf8');
const dom={};
const get=id=>dom[id]??={value:'',files:[],replaceChildren(){this.innerHTML=''}};
const context=vm.createContext({document:{getElementById:get,querySelectorAll:()=>[]},Core,console});
vm.runInContext(source.slice(0,source.indexOf("$('demo').onclick")),context);
const manual={id:'synthetic',maker:'Demo',model:'Synthetic',rules:{},docs:[{name:'example.pdf',pages:['Table 7: Example Code Malfunction Description Root Cause Parts X10 Sensor Mismatch Example discrepancy, reference X10 in the same row. Telephone Instructions: verify the source.']}],cases:[],samples:[]};
test('duplicate manual references no longer suppress a valid classification',()=>{
 const x={code:'X10'};
 const hits=vm.runInContext('manualEvidence',context)(manual,x);
 assert.equal(hits.length,1);
 const rule=vm.runInContext('documentRule',context)(manual,x);
 assert.equal(rule.severity,'error');
 assert.match(rule.title,/Discordancia/);
 assert.equal(vm.runInContext('spanishNotes',context)(hits[0],x)[0][0],'Incidencia');
});
test('photo descriptions classify events without confusing identifiers',()=>{
 const raw=analyze('TYPE: X10 | Sensor Mismatch\nTYPE: X10 | Sensor Mismatch\nTYPE: X09 | Helmet Connected: type H1, ID: ABC123\nTYPE: M12 | Power Loss\nTYPE: Z42 | Unknown condition');
 const r=vm.runInContext('withManual',context)(raw,manual);
 assert.deepEqual(Array.from(r.results,x=>[x.code,x.rule.severity,x.count]),[['X10','error',2],['M12','warning',1],['Z42','unknown',1],['X09','info',1]]);
 const cards=vm.runInContext('severityOverview',context)(r);
 for(const name of ['sev-error','sev-warning','sev-info','sev-unknown'])assert.match(cards,new RegExp(name));
 assert.match(cards,/<strong>2<\/strong><span>Errores/);
});
test('a bare code with no corroboration remains unknown',()=>{
 const r=vm.runInContext('withManual',context)(analyze('TYPE: Z42'),manual);
 assert.equal(r.results[0].rule.severity,'unknown');
});
test('conflicting classifications are not silently promoted',()=>{
 const r=vm.runInContext('withManual',context)(analyze('TYPE: X10 | Helmet Connected'),manual);
 assert.equal(r.results[0].rule.severity,'unknown');
});
test('explicit user rules take precedence',()=>{
 const d={...manual,rules:{X10:{severity:'warning',title:'Reviewed local rule'}}};
 const result=Core.analyze([{name:'synthetic',text:'TYPE: X10 | Sensor Mismatch'}],d);
 assert.equal(vm.runInContext('withManual',context)(result,d).results[0].rule.severity,'warning');
});

test('manual repair sections preserve order, conditions and separate sources',()=>{
 const hit={name:'synthetic-guide.txt',page:4,table:'7',body:'X10 Sensor Mismatch. Telephone Instructions 1. Record the error code. 2. If the problem persists, contact technical support. Site Visit Instructions: 1. Consult the approved checklist. 2. Document the result.'};
 const groups=vm.runInContext('procedureSections',context)(hit,'X10');
 assert.equal(groups.length,2);
 assert.deepEqual(Array.from(groups[0].steps),['Record the error code.','If the problem persists, contact technical support.']);
 assert.match(groups[0].source,/pág. 4 · tabla 7/);
 assert.equal(groups[1].label,'Intervención técnica presencial');
});
test('steps come from the matching code, not the next row',()=>{
 const d={...manual,docs:[{name:'synthetic-guide.txt',pages:['Table 7: Example Code Malfunction Description Root Cause Parts X10 Sensor Mismatch. Telephone Instructions 1. Record the error code. 2. Contact technical support. X11 Motor Fault. Telephone Instructions 1. UNRELATED INSTRUCTION.']}]};
 const x={code:'X10',rule:{severity:'error'}};
 const html=vm.runInContext('repairGuidance',context)(d,x);
 assert.match(html,/Pautas para reparar o comprobar/);
 assert.match(html,/Registrar el código de error/);
 assert.match(html,/synthetic-guide.txt · pág. 1 · tabla 7/);
 assert.doesNotMatch(html,/UNRELATED INSTRUCTION/);
});
test('original text and the full condition are preserved',()=>{
 const translator=vm.runInContext('procedureTranslation',context);
 assert.match(translator('If the problem persists, contact technical support.'),/^Si el problema persiste/);
 assert.equal(translator('Restart the system only under specific conditions.'),'');
});
test('missing manual procedures do not invent a repair',()=>{
 const html=vm.runInContext('repairGuidance',context)({...manual,docs:[]},{code:'X10',rule:{severity:'error'}});
 assert.match(html,/No hay pautas específicas verificables/);
 assert.doesNotMatch(html,/<ol>/);
 assert.equal(vm.runInContext('repairGuidance',context)(manual,{code:'X09',rule:{severity:'info'}}),'');
});
test('locally validated rule procedures remain visible',()=>{
 const d={...manual,docs:[],rules:{X10:{title:'Local review',severity:'error',steps:['Paso revisado <x>'],source:'Local authorized procedure'}}};
 const html=vm.runInContext('repairGuidance',context)(d,{code:'X10',rule:d.rules.X10});
 assert.match(html,/Paso revisado &lt;x&gt;/);
 assert.match(html,/Ficha técnica local|ficha técnica local/);
 assert.match(html,/Local authorized procedure/);
});
test('conflicting classifications do not offer automatic manual procedures',()=>{
 const d={...manual,docs:[{name:'synthetic-guide.txt',pages:['Table 7: Code Description Root Cause X10 Sensor Mismatch. Telephone Instructions 1. Record the error code.']}]};
 const groups=vm.runInContext('repairGroups',context)(d,{code:'X10',rule:{severity:'error',conflicting:true}});
 assert.equal(groups.length,0);
});

test('A1 explains the Linux event without promoting it to an error or information',()=>{
 const d={...manual,docs:[]};
 const result=vm.runInContext('withManual',context)(analyze('TYPE: A1 | Code received from the linux operating system\nTYPE: M99 | MCU Communication Failure\nTYPE: C09 | Helmet Connected'),d);
 assert.deepEqual(result.results.map(x=>[x.code,x.rule.severity]),[['M99','error'],['A1','unknown'],['C09','info']]);
 assert.match(result.results.find(x=>x.code==='A1').rule.title,/sistema operativo Linux/);
});
test('AI prompt contains only model, code and safe recognized event description',()=>{
 const d={...manual,maker:'Synthetic manufacturer',model:'Demo model',serial:'PRIVATE_SERIAL',docs:[{name:'PRIVATE_MANUAL',pages:['PRIVATE_CONTENT']}]};
 const x=analyze('TYPE: A1 | Code received from the linux operating system PRIVATE_PATIENT_ID').results[0];
 const prompt=vm.runInContext('aiConsultationPrompt',context)(d,x);
 assert.match(prompt,/Fabricante: Synthetic manufacturer/);
 assert.match(prompt,/Modelo: Demo model/);
 assert.match(prompt,/Código de evento: A1/);
 assert.match(prompt,/Code received from the Linux operating system/);
 assert.match(prompt,/Fuentes consultadas/);
 assert.doesNotMatch(prompt,/PRIVATE/);
});
test('external consultation is included when documentation is insufficient, not for confirmed info',()=>{
 const eligible=vm.runInContext('needsAIConsultation',context);
 assert.equal(eligible(manual,{code:'A1',rule:{severity:'unknown'}}),true);
 assert.equal(eligible({...manual,docs:[]},{code:'M99',rule:{severity:'error'}}),true);
 assert.equal(eligible(manual,{code:'C09',rule:{severity:'info'}}),false);
 const d={...manual,rules:{X10:{severity:'error',steps:['Approved step']}}};
 assert.equal(eligible(d,{code:'X10',rule:d.rules.X10}),false);
});
test('external handoff is an explicit action with escaped prompt and no query-string log data',()=>{
 const d={...manual,model:'<script>test</script>'};
 const html=vm.runInContext('aiConsultation',context)(d,{code:'A1',rule:{severity:'unknown'},examples:[]});
 assert.match(html,/Copiar consulta y abrir ChatGPT/);
 assert.match(html,/href="https:\/\/chatgpt\.com\/" target="_blank" rel="noopener noreferrer"/);
 assert.match(html,/&lt;script&gt;test&lt;\/script&gt;/);
 assert.doesNotMatch(html,/<script>/);
 assert.doesNotMatch(html,/chatgpt\.com\/\?q=/);
});

test('manual repair translation button exists with no Translator API',()=>{
 const d={...manual,docs:[{name:'synthetic-guide.txt',pages:['Table 7: Code Description Root Cause X10 Sensor Mismatch. Telephone Instructions 1. Consult the approved checklist. 2. Document the result.']}]};
 const html=vm.runInContext('repairGuidance',context)(d,{code:'X10',rule:{severity:'error'}});
 assert.match(html,/Traducir pautas al español/);
 assert.match(html,/translation-fallback" hidden/);
 assert.match(html,/Texto original completo/);
 assert.match(html,/Consultar|Consult the approved checklist/);
});
test('recognized repair phrases can be shown locally without browser AI',()=>{
 const d={...manual,docs:[{name:'synthetic-guide.txt',pages:['Table 7: Code Description Root Cause X10 Sensor Mismatch. Telephone Instructions 1. Record the error code.']}]};
 const html=vm.runInContext('repairGuidance',context)(d,{code:'X10',rule:{severity:'error'}});
 assert.match(html,/translation-known" hidden/);
 assert.match(html,/Registrar el código de error/);
 assert.match(html,/Record the error code/);
});
test('translation handoff preserves original and does not send anything automatically',()=>{
 const p=vm.runInContext('translationPrompt',context)('1. Do not remove <cover>.\n2. If the warning persists, consult the manufacturer.');
 assert.match(p,/negaciones, condiciones y advertencias/);
 assert.match(p,/No añadas pautas/);
 assert.match(p,/1\. Do not remove <cover>/);
 const html=vm.runInContext('translationControls',context)('Traducir');
 assert.match(html,/Mostrar traducción en la app/);
 assert.match(html,/No se envía nada automáticamente/);
 assert.match(html,/href="https:\/\/chatgpt\.com\/" target="_blank" rel="noopener noreferrer"/);
});
test('manual extract translation button no longer depends on browser API',()=>{
 const html=vm.runInContext('formatManualHit',context)({name:'demo',page:1,body:'X10 Example',text:'X10 Example'},{code:'X10'});
 assert.match(html,/Traducir el extracto al español/);
 assert.match(html,/Ver texto original/);
});

test('automatic repair translation is attached only to untranslated manual steps',()=>{
 const d={...manual,docs:[{name:'synthetic-guide.txt',pages:['Table 7: Code Description Root Cause X10 Sensor Mismatch. Telephone Instructions 1. Consult the approved checklist. 2. Record the error code.']}]};
 const html=vm.runInContext('repairGuidance',context)(d,{code:'X10',rule:{severity:'error'}});
 assert.match(html,/data-auto-translate="true"/);
 assert.match(html,/data-translated="no"/);
 assert.match(html,/data-translated="yes"/);
 assert.match(html,/repair-step-source" lang="en">Consult the approved checklist/);
 assert.match(html,/Cancelar traducción/);
 assert.match(html,/130–150 MB/);
});
test('translation guard preserves numbers and explicit negations and conditions',()=>{
 const safe=vm.runInContext('repairTranslationSafe',context);
 assert.equal(safe('Check 12.5 V.','Compruebe 12,5 V.'),true);
 assert.equal(safe('Check 12 V.','Compruebe 24 V.'),false);
 assert.equal(safe('Do not remove the cover.','Retire la cubierta.'),false);
 assert.equal(safe('Do not remove the cover.','No retire la cubierta.'),true);
 assert.equal(safe('If the fault persists, contact support.','Contacte con soporte.'),false);
 assert.equal(safe('If the fault persists, contact support.','Si persiste el fallo, contacte con soporte.'),true);
});
test('repair worker uses pinned public model, CPU WASM and on-device pipeline',()=>{
 const worker=fs.readFileSync(require('node:path').join(__dirname,'..','translation-worker.js'),'utf8');
 assert.match(worker,/Xenova\/opus-mt-en-es/);
 assert.match(worker,/revision:REVISION,device:'wasm',dtype:'q8'/);
 assert.match(worker,/wasm.numThreads=1/);
 assert.match(worker,/await pipe\(steps\[i\]/);
 assert.match(worker,/max_new_tokens:512/);
 assert.doesNotMatch(worker,/api\.openai\.com|inference\.huggingface\.co/);
});

test('analysis screen omits redundant manual panel and optional serial, preserving library controls',()=>{
 const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
 const analysis=html.slice(html.indexOf('<section id="analysis"'),html.indexOf('<section id="library"'));
 assert.doesNotMatch(analysis,/id="(?:coverage|toRules|toManual|serial)"/);
 assert.match(analysis,/id="device"/);
 assert.match(analysis,/id="run"/);
 assert.match(html,/id="manual"/);
 assert.match(html,/id="rulesFile"/);
 assert.doesNotMatch(source,/v\('serial'\)|\$\('coverage'\)|\$\('toRules'\)|\$\('toManual'\)/);
});

test('log text editor is nested in a closed-by-default native disclosure',()=>{
 const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
 const match=html.match(/<details id="logInputDetails"[^>]*>.*?<\/details>/s);
 assert.ok(match);
 assert.doesNotMatch(match[0].split('>')[0],/\bopen\b/);
 assert.match(match[0],/<summary>Texto del registro o de la fotografía/);
 assert.match(match[0],/<textarea id="logText"/);
 assert.match(source,/if\(v\('logText'\)\.trim\(\)\)sources\.push/);
});

test('photo attachment badge replaces the preview without removing the OCR source file',()=>{
 const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
 assert.match(html,/id="photoAttachment"[^>]*hidden/);
 assert.match(html,/Fichero añadido/);
 assert.match(html,/id="photoFilename"/);
 assert.doesNotMatch(html,/<img id="preview"/);
 assert.match(source,/selectedPhoto=f;input\.value='';\$\('photoFilename'\)\.textContent=f\.name/);
 assert.match(source,/createImageBitmap\(selectedPhoto\)/);
 assert.match(source,/\$\('photoAttachment'\)\.hidden=true;\$\('photoFilename'\)\.textContent=''/);
});

test('manual deletion is scoped to the selected device and document ID and requires confirmation',()=>{
 assert.match(source,/data-delete-doc="\$\{e\(x\.id\)\}"/);
 assert.match(source,/data-device-id="\$\{e\(d\.id\)\}"/);
 assert.match(source,/d\.docs\.findIndex\(doc=>doc\.id===button\.dataset\.deleteDoc\)/);
 assert.match(source,/if\(!confirm\('¿Eliminar el manual/);
 assert.match(source,/d\.docs\.splice\(index,1\)/);
 assert.match(source,/catch\(err\)\{d\.docs\.splice\(index,0,doc\)/);
});

test('explicit code column expands beyond a short CODE header, not into the description',()=>{
 const hdr=[spatialWord('DATE',50,100,60),spatialWord('TIME',124,100,62),spatialWord('CODE',400,100,64),spatialWord('DESCRIPTION',600,100,150)];
 const row=[spatialWord('21',55,160,29),spatialWord('Dec',98,160,46),spatialWord('2026',155,160,63),spatialWord('14:31:08',55,195,109),spatialWord('WO15',400,179,93),spatialWord('Warning:',600,179,105),spatialWord('H1',710,179,24)];
 const layout=OcrLayout.layout({words:[...hdr,...row]},1400,850);
 assert.equal(layout.rows[0].raw,'WO15');
 assert.ok(layout.rows[0].rect[0]+layout.rows[0].rect[2]>=493,'must include full glyph');
 assert.ok(layout.rows[0].rect[0]+layout.rows[0].rect[2]<600,'must not enter description');
});
test('mixed alphanumeric column flags leading I/1 ambiguity without rewriting numeric codes',()=>{
 const rows=['E201','WO15','1004','F032','E201'].map(raw=>({raw}));
 assert.deepEqual(OcrLayout.prefixAlternatives('1004',rows),['I004']);
 assert.deepEqual(OcrLayout.prefixAlternatives('1004',[{raw:'1004'},{raw:'0023'}]),[]);
 assert.deepEqual(OcrLayout.prefixAlternatives('E201',rows),[]);
 const choice=OcrLayout.select([{text:'1004',confidence:96},{text:'1004',confidence:95}], '1004',96);
 assert.equal(choice.code,'1004');
});
test('explicit generic severity labels classify without any manual, not a component diagnosis',()=>{
 const d={...manual,docs:[]};
 const text='TYPE: E201 | Error: control module communication failure\nTYPE: W015 | Warning: cooling fan speed below threshold\nTYPE: I004 | Information: self-test completed\nTYPE: F032 | Fault: internal temperature sensor signal lost\nTYPE: E201 | Error: control module communication failure';
 const result=vm.runInContext('withManual',context)(analyze(text),d);
 const summary=Object.fromEntries(result.results.map(x=>[x.code,[x.count,x.rule.severity]]));
 assert.deepEqual(summary,{E201:[2,'error'],F032:[1,'error'],W015:[1,'warning'],I004:[1,'info']});
 assert.ok(result.results.every(x=>x.rule.steps.length===0));
});

test('structured log keeps the original event description independently of manuals',()=>{
 const r=analyze('TYPE: E201 | Error: control module communication failure\nTYPE: I004 | Information: self-test completed');
 assert.equal(r.results.find(x=>x.code==='E201').examples[0].description,'Error: control module communication failure');
 const csv=analyze('DATE;CODE;DESCRIPTION\n2026-12-21;X234;"Warning: fan stopped"');
 assert.equal(csv.results[0].examples[0].description,'Warning: fan stopped');
 const unscoped=analyze('X123 Y456');
 assert.ok(unscoped.results.every(x=>!x.examples[0].description));
});
test('generic log descriptions have immediate Spanish translations without a manual',()=>{
 const translate=vm.runInContext('quickLogTranslation',context);
 assert.equal(translate('Error: control module communication failure'),'Error: fallo de comunicación con el módulo de control');
 assert.equal(translate('Warning: cooling fan speed below threshold'),'Aviso: velocidad del ventilador de refrigeración por debajo del umbral');
 assert.equal(translate('Information: self-test completed'),'Información: autocomprobación completada');
 assert.equal(translate('Fault: internal temperature sensor signal lost'),'Fallo: pérdida de señal del sensor de temperatura interno');
 assert.equal(translate('Error: arbitrary unrecognized description no power 24 V'),'');
});
test('card description is visible without expanding and original is preserved',()=>{
 const x=analyze('TYPE: E201 | Error: control module communication failure').results[0];
 const preview=vm.runInContext('descriptionPreview',context)(x);
 const section=vm.runInContext('logDescriptionSection',context)(x);
 assert.match(preview,/log-description-preview/);
 assert.match(preview,/fallo de comunicación con el módulo de control/);
 assert.match(section,/Texto original/);
 assert.match(section,/Error: control module communication failure/);
 assert.match(section,/no un diagnóstico/);
 assert.equal(vm.runInContext('logDescription',context)({line:'TYPE: E201 | Error: control module communication failure'}),'Error: control module communication failure');
});
test('unrecognized messages retain original and offer local translation, not a fictional Spanish summary',()=>{
 const r=analyze('TYPE: X101 | Error: pressure near the lower limit <raw>');
 const preview=vm.runInContext('descriptionPreview',context)(r.results[0]);
 assert.match(preview,/data-translated="no"/);
 assert.match(preview,/&lt;raw&gt;/);
 assert.match(vm.runInContext('logTranslationControls',context)(r),/Traducir descripciones al español/);
 assert.match(vm.runInContext('logTranslationControls',context)(r),/sin manual ni API/);
});

test('compact one-line timestamps associate both code and description with the correct row',()=>{
 const codes=['ALM-207','W204','5027','EVT-18','E507','ALM-207'];
 const word=(text,x0,x1,y,confidence=92)=>({text,confidence,bbox:{x0,x1,y0:y-10,y1:y+10}});
 for(const pitch of [24,30,36,45,65]){
  const words=[word('DATE',30,95,30),word('TIME',170,222,30),word('CODE',270,329,30),word('DESCRIPTION',420,550,30)];
  codes.forEach((code,i)=>{
   const y=65+pitch*i;
   words.push(word('2026-12-21',30,137,y),word('09:1'+i+':03',150,233,y),word(code,261,347,y,80+i*3),word('Message',420,510,y),word('row-'+i,520,599,y));
  });
  const result=OcrLayout.layout({words},680,520);
  assert.ok(result,'pitch '+pitch);
  assert.deepEqual(result.rows.map(r=>r.raw),codes,'codes pitch '+pitch);
  assert.deepEqual(result.rows.map(r=>r.description),codes.map((_,i)=>'Message row-'+i),'description pitch '+pitch);
  assert.ok(result.rows.every((r,i)=>i===0||r.rect[1]>=result.rows[i-1].rect[1]+result.rows[i-1].rect[3]-1),'crops must not overlap');
 }
});
