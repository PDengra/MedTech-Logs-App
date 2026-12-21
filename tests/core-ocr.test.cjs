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
