const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {query,report}=require('./aiUsageReport.cjs');

const cutoff=+new Date(2026,11,4,12);
const plan={period:'week',group:'employee',columns:['calls','inputTokens','outputTokens','totalTokens','complete'],scope:'employees',filters:{},sort:'totalTokens',direction:'desc'};
const row={startedAt:new Date(2026,10,30).toISOString(),employee:'guide',provider:'deepseek',model:'sample',status:'completed',purpose:'chat',inputTokens:40,outputTokens:10};
test('local weeks, partial usage, cache, model tests, details and limit',()=>{
  const calls=[row,{...row,outputTokens:null,cacheReadTokens:20},{...row,employee:'usage',inputTokens:null,outputTokens:null},{...row,employee:null,purpose:'model-test'},{...row,startedAt:new Date(2026,10,29,23,59).toISOString()}];
  const table=query(calls,{...plan,limit:1},cutoff);
  assert.equal(table.rowCount,2);
  assert.deepEqual(table.rows,[{groupValue:'guide',calls:2,inputTokens:80,outputTokens:10,totalTokens:90,complete:1}]);
  assert.equal(table.totals.calls,3);
  assert.equal(table.totals.cacheReadTokens,20);
  assert.equal(query(calls,{...plan,period:'lastWeek'},cutoff).totals.calls,1);
  const detail=query(calls,{...plan,group:'detail',filters:{employee:'usage'},columns:['startedAt','model','outputTokens']},cutoff);
  assert.equal(detail.rows[0].totalTokens,null);
  assert.equal(query(calls,{...plan,scope:'tests'},cutoff).totals.calls,1);
  assert.throws(()=>query(calls,{...plan,group:'path'},cutoff));
  assert.throws(()=>query(calls,{...plan,period:'custom',from:'2026-02-31',through:'2026-12-01'},cutoff));
});
test('two model calls receive only the catalog then the bounded table, follow-ups retain conditions',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'study-report-'));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const dir=path.join(root,'ai','calls','2026-11');
  await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(path.join(dir,'old.json'),JSON.stringify(row));
  const send=[];
  const deps={root,now:()=>cutoff,names:{guide:'向导'},chat:async args=>{
    assert.equal(args.employee,'usage');
    send.push(JSON.parse(args.messages[0].content));
    if (send.length===1) {
      await fs.writeFile(path.join(dir,'new.json'),JSON.stringify({...row,startedAt:new Date(cutoff).toISOString()}));
      return {content:JSON.stringify(plan)};
    }
    return {content:'50 tokens'};
  }};
  const previous={question:'上个月呢？',plan:{...plan,period:'lastMonth'}};
  const r=await report({question:'这周呢？',previous},deps);
  assert.equal(r.answer,'50 tokens');
  assert.deepEqual(send[0].previous,previous);
  assert.ok(!JSON.stringify(send[0]).includes(row.startedAt));
  assert.equal(send[1].table.totals.totalTokens,50);
  let n=0;
  const fallback=await report({question:'usage'}, {...deps,chat:async()=>{if(n++) throw Error('offline');return {content:JSON.stringify(plan)};}});
  assert.equal(fallback.table.totals.calls,1);
  assert.equal(fallback.summaryError,'offline');
  const clarification=await report({question:'cost'}, {...deps,chat:async()=>({content:'{"clarify":"Need pricing."}'})});
  assert.deepEqual(clarification,{answer:'Need pricing.'});
});
