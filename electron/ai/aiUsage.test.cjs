const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { chat } = require('./aiChat.cjs');

test('one durable record per dispatched call, including overlapping calls and failures', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-usage-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const records = () => fs.readdirSync(dir, { recursive: true }).filter(name => name.endsWith('.json'))
    .map(name => JSON.parse(fs.readFileSync(path.join(dir, name))));
  const input = { employee:'guide', provider:'openai', model:'sample', apiKey:'secret-fixture',
    messages:[{role:'user', content:'private prompt'}] };
  const invoke = (extra, request, onText) => chat({...input,...extra}, request, onText, dir);
  const stream = chunks => new Response(chunks.map(chunk => 'data: ' + JSON.stringify(chunk) + '\n\n').join(''));
  await Promise.all([
    invoke({}, async () => {
      assert.ok(records().some(r => r.status === 'pending'));
      return Response.json({choices:[{message:{content:'ok'}}],usage:{prompt_tokens:10,completion_tokens:0}});
    }),
    invoke({employee:'snapshot'}, async (_url, options) => {
      assert.ok(JSON.parse(options.body).stream_options.include_usage);
      return stream([{choices:[{delta:{content:'ok'},finish_reason:'stop'}]},
        {choices:[],usage:{prompt_tokens:20,completion_tokens:2,prompt_tokens_details:{cached_tokens:6}}}]);
    }, () => {}),
    invoke({provider:'claude'}, async () => stream([
      {type:'message_start',message:{usage:{input_tokens:3,cache_read_input_tokens:7,cache_creation_input_tokens:2,output_tokens:1}}},
      {delta:{type:'text_delta',text:'ok'}},{type:'message_delta',usage:{output_tokens:5}},{type:'message_stop'}
    ]), () => {}),
    assert.rejects(invoke({}, async () => new Response('',{status:429}))),
    assert.rejects(invoke({provider:'claude'}, async () => stream([
      {type:'message_start',message:{usage:{input_tokens:9,output_tokens:1}}}
    ]), () => {}))
  ]);
  await assert.rejects(invoke({apiKey:''}, () => assert.fail('unexpected dispatch')));
  const rows = records();
  assert.equal(rows.length, 5);
  assert.equal(new Set(rows.map(r => r.id)).size, 5);
  assert.ok(rows.every(r => r.startedAt && r.finishedAt && r.model === 'sample'));
  assert.doesNotMatch(JSON.stringify(rows), /secret-fixture|private prompt/);
  assert.deepEqual(rows.filter(r => r.status === 'completed').map(r => r.outputTokens).sort(), [0,2,5]);
  assert.ok(rows.some(r => r.employee === 'snapshot' && r.inputTokens === 20 && r.cacheReadTokens === 6));
  assert.ok(rows.some(r => r.provider === 'claude' && r.inputTokens === 12 && r.outputTokens === 5));
  assert.ok(rows.some(r => r.status === 'failed' && r.inputTokens === null && r.outputTokens === null));
  assert.ok(rows.some(r => r.status === 'failed' && r.inputTokens === 9 && r.outputTokens === null));
});
