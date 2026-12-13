import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGuidePack} from '../../../../scripts/guide/guide-evidence.mjs';
import {askGuide} from './workflow.js';

const pack=buildGuidePack(process.cwd());
async function run(route) {
  const calls=[];
  const chat=async req=>{
    calls.push(JSON.parse(req.messages[0].content));
    return {content:calls.length===1?route:'操作回答'};
  };
  const answer=await askGuide({pack,input:{page:{view:'all',surface:'全部书籍'},question:'为何新建有时是挑书？'},
    chat,active:()=>true,translate:k=>k,live:()=>({})});
  return {answer,calls};
}
test('route selects source evidence and only the second call receives the original code',async()=>{
  const {answer,calls:[first,second]}=await run(JSON.stringify({read:['library.import','library.display.add'],clarify:null}));
  assert.equal(answer,'操作回答');
  assert.ok(first.catalog.includes('ai.usage') && !first.evidence);
  assert.ok(!second.catalog && second.evidence.some(e=>e.content.includes('handleImport(false)')));
  assert.ok(second.evidence.some(e=>e.content.includes('beginCreate')));
  assert.ok(second.labels['i18n.importFiles']);
});
test('clarification, unsupported questions and invalid paths never proceed to the answer call',async()=>{
  for(const [route,answer] of [[{read:[],clarify:'导入还是上架？'},'导入还是上架？'],[{read:[],clarify:null},'i18n.guideNoSources']]) {
    const result=await run(JSON.stringify(route));assert.equal(result.calls.length,1);assert.equal(result.answer,answer);
  }
  await assert.rejects(run('{"read":["../../ai-settings.json"],"clarify":null}'),/guideRouteError/);
});
