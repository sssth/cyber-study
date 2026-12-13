const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

test('employee configuration, probe and chat share model resolution without exposing keys', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'study-ai-settings-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  require.cache[require.resolve('electron')] = {exports:{app:{isPackaged:true,getPath:()=>dir}}};
  const service = require('./aiSettings.cjs');
  const file = path.join(dir,'ai-settings.json');
  const state = {current:{provider:'openai',model:'default'}, extra:{keep:true},
    providers:{openai:{apiKey:'first-test-key'},deepseek:{models:['custom']}},
    _模型参考:{deepseek:['candidate','custom']}};
  fs.writeFileSync(file,JSON.stringify(state));
  const settings = service.update({action:'key',provider:'deepseek',apiKey:'second-test-key'});
  assert.deepEqual(settings.providers.find(p=>p.id==='deepseek').models,['candidate','custom']);
  assert.doesNotMatch(JSON.stringify(settings),/test-key/);
  const target = {provider:'deepseek',model:'custom'};
  service.update({action:'assignment',employee:'expression',target});
  const calls = [];
  t.mock.method(global,'fetch',async (_url,req)=>{
    calls.push([JSON.parse(req.body).model,req.headers.Authorization]);
    return Response.json({choices:[{message:{content:'OK'}}]});
  });
  assert.ok((await service.testModel(target)).elapsedMs >= 0);
  const messages = [{role:'user',content:'test'}];
  await service.chatCurrent({employee:'expression',messages});
  await service.chatCurrent({employee:'snapshot',messages});
  const beforeAssignment = fs.readFileSync(file,'utf8');
  service.update({action:'assignment',employee:'expression',target:state.current});
  assert.equal(fs.readFileSync(file,'utf8'),beforeAssignment);
  assert.equal(JSON.parse(beforeAssignment).employees,undefined);
  assert.equal(JSON.parse(beforeAssignment).current,undefined);
  const team = JSON.parse(fs.readFileSync(path.join(dir,'ai','team.json')));
  assert.equal(team.expression.model,'default');
  assert.doesNotMatch(JSON.stringify(team),/test-key/);
  await service.chatCurrent({employee:'expression',messages});
  assert.deepEqual(calls.map(c=>c[0]),['custom','custom','default','default']);
  const callsDir = path.join(dir, 'ai', 'calls');
  const logged = fs.readdirSync(callsDir, {recursive:true}).filter(name => name.endsWith('.json'))
    .map(name => JSON.parse(fs.readFileSync(path.join(callsDir,name))));
  assert.equal(logged.length, 4);
  assert.ok(logged.some(r => r.purpose === 'model-test' && r.employee === null));
  assert.ok(logged.some(r => r.employee === 'snapshot' && r.model === 'default'));
  assert.equal(logged.filter(r => r.employee === 'expression').length, 2);
  assert.equal(calls[1][1],'Bearer second-test-key');
  assert.deepEqual(JSON.parse(fs.readFileSync(file)).extra,{keep:true});
  assert.throws(()=>service.update({action:'assignment',employee:'expression',target:{...target,model:'unknown'}}));
  assert.equal(service.providerKey('deepseek'),'second-test-key');
  const edit = (previous,model)=>service.update({action:'model',provider:'openai',previous,model});
  edit(null,'second');
  service.update({action:'assignment',employee:'snapshot',target:state.current});
  assert.equal(edit('default','renamed').assignments.snapshot.model,'renamed');
  const after = edit('renamed',null);
  assert.equal(after.assignments.snapshot,undefined);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)).availableModels.openai,['second']);
  assert.throws(()=>service.chatCurrent({employee:'snapshot',messages}));
  service.update({action:'model',provider:'deepseek',previous:'candidate',model:null});
  assert.deepEqual(service.describe().providers.find(p=>p.id==='deepseek').models,['custom']);
  const cleared = service.update({action:'key',provider:'deepseek',apiKey:''});
  assert.equal(cleared.providers.find(p=>p.id==='deepseek').hasApiKey,false);
  assert.equal(service.providerKey('deepseek'),'');
  assert.equal(service.providerKey('openai'),'first-test-key');
});
