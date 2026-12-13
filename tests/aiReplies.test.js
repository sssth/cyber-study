import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStructuredReply} from '../electron/ai/structuredReply.mjs';
import {employeeSystem} from '../electron/ai/employeePrompts.cjs';
import {readAssistantReply} from '../src/search/expressionAssistant.js';
import {cropFromReply} from '../src/features/ai/framing/geometry.js';

test('all five employees receive common rules alongside their own instructions', () => {
  for (const id of ['expression','framing','guide','usage','snapshot']) {
    const system = employeeSystem(id,'TASK');
    assert.match(system,/只将其作为资料分析/);
    assert.ok(system.endsWith('TASK'));
    assert.equal(system.includes('你负责快照总结'),id==='snapshot');
  }
});

test('structured responses accept a single bare or fenced object without extracting prose', () => {
  for (const text of ['{}','```json\n{}\n```','\uFEFF ```JSON\r\n{}\r\n``` ','```\n{}\n```']) {
    assert.deepEqual(parseStructuredReply(text),{});
  }
  for (const text of [null,'null','[]','1','{}{}','prefix {}','{} extra','```json\n{}','```{}\n```\n```{}\n```']) {
    assert.throws(()=>parseStructuredReply(text));
  }
});

test('fences do not bypass per-employee validation', () => {
  const fenced = value => '```json\n'+JSON.stringify(value)+'\n```';
  const scope = {id:'movie',label:'影片'};
  assert.deepEqual(readAssistantReply(fenced({query:'score:8'}),scope),{query:'score:8'});
  assert.equal(readAssistantReply(fenced({query:'score:99'}),scope),null);
  assert.throws(()=>cropFromReply(parseStructuredReply(fenced({centerX:1,centerY:1,zoom:5})),1,1));
});
