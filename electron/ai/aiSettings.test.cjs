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
  const calls = [], requests = [];
  t.mock.method(global,'fetch',async (_url,req)=>{
    requests.push(JSON.parse(req.body).messages);
    calls.push([JSON.parse(req.body).model,req.headers.Authorization]);
    return Response.json({choices:[{message:{content:'OK'}}]});
  });
  assert.ok((await service.testModel(target)).elapsedMs >= 0);
  const messages = [{role:'user',content:'test'}];
  await service.chatCurrent({employee:'expression',messages,system:'Return a query.'});
  await service.chatCurrent({employee:'snapshot',messages});
  assert.deepEqual(requests[0],[{role:'user',content:'Reply only with OK.'}]);
  assert.equal(requests[1][0].role,'system');
  assert.match(requests[1][0].content,/Return a query/);
  assert.doesNotMatch(requests[1][0].content,/你负责快照总结/);
  assert.equal(requests[2][0].role,'system');
  assert.match(requests[2][0].content,/你负责快照总结/);
  assert.match(requests[2][0].content,/资料分析/);
  assert.deepEqual(requests[2].slice(1), messages);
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

test('fresh settings assign DeepSeek Flash to all employees and send the framing image', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'study-ai-defaults-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const settingsId = require.resolve('./aiSettings.cjs');
  const electronId = require.resolve('electron');
  const previous = [require.cache[settingsId], require.cache[electronId]];
  t.after(() => { [require.cache[settingsId], require.cache[electronId]] = previous; });
  delete require.cache[settingsId];
  require.cache[electronId] = {exports:{app:{isPackaged:true,getPath:()=>dir}}};
  const service = require('./aiSettings.cjs');
  service.initialize();
  const {assignments, providers} = service.describe();
  assert.ok(providers.every(p => !p.hasApiKey));
  for (const id of ['snapshot','expression','guide','usage','framing']) {
    assert.deepEqual(assignments[id], {provider:'deepseek',model:'deepseek-flash'});
  }
  service.update({action:'key',provider:'deepseek',apiKey:'fixture'});
  const image = 'data:image/jpeg;base64,YWJj';
  t.mock.method(global, 'fetch', async (url, request) => {
    const body = JSON.parse(request.body);
    assert.equal(url, 'https://api.deepseek.com/chat/completions');
    assert.equal(body.model, 'deepseek-flash');
    assert.deepEqual(body.messages.at(-1).content[1], {type:'image_url',image_url:{url:image}});
    return Response.json({choices:[{message:{content:'OK'}}]});
  });
  await service.chatCurrent({employee:'framing',image,messages:[{role:'user',content:'center'}]});
});
