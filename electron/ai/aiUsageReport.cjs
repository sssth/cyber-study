const fs = require('node:fs/promises');
const path = require('node:path');

const periods = ['today','week','lastWeek','month','lastMonth','last7','all','custom'];
const dimensions = ['employee','provider','model','status','purpose'];
const metrics = ['calls','inputTokens','outputTokens','totalTokens','complete','cacheReadTokens','cacheWriteTokens'];
const detailFields = ['startedAt', ...dimensions, ...metrics.filter(k => !['calls','complete'].includes(k))];

async function loadCalls(root, cutoff) {
  const directory = path.join(root, 'ai', 'calls');
  let months;
  try { months = await fs.readdir(directory, {withFileTypes:true}); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const rows = [];
  for (const month of months.filter(m => m.isDirectory() && /^\d{4}-\d{2}$/.test(m.name))) {
    const folder = path.join(directory,month.name);
    for (const file of await fs.readdir(folder, {withFileTypes:true})) {
      if (!file.isFile() || !file.name.endsWith('.json')) continue;
      const r = JSON.parse(await fs.readFile(path.join(folder,file.name),'utf8'));
      if (!r.startedAt || !Number.isFinite(Date.parse(r.startedAt))) throw Error('无法读取调用记录的时间。');
      if (Date.parse(r.startedAt) >= cutoff) continue;
      if (Date.parse(r.finishedAt) >= cutoff) {
        Object.assign(r,{status:'pending',inputTokens:null,outputTokens:null,cacheReadTokens:null,cacheWriteTokens:null});
      }
      rows.push(r);
    }
  }
  return rows;
}

function invalid() { throw Error('查询条件无效，请换一种说法再试。'); }
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid();
  const [y,m,d] = value.split('-').map(Number);
  const result = new Date(y,m-1,d);
  if (result.getFullYear()!==y || result.getMonth()!==m-1 || result.getDate()!==d) invalid();
  return result;
}
function range(plan, cutoff) {
  const start = new Date(cutoff);
  start.setHours(0,0,0,0);
  let end = cutoff;
  switch (plan.period) {
    case 'week': case 'lastWeek':
      start.setDate(start.getDate() - (start.getDay()+6)%7);
      if (plan.period==='lastWeek') { end=+start; start.setDate(start.getDate()-7); }
      break;
    case 'month': case 'lastMonth':
      start.setDate(1);
      if (plan.period==='lastMonth') { end=+start; start.setMonth(start.getMonth()-1); }
      break;
    case 'last7': start.setDate(start.getDate()-6); break;
    case 'today': break;
    case 'all': return [null,cutoff];
    case 'custom': {
      const from=date(plan.from), until=date(plan.through);
      if (from>until) invalid();
      until.setDate(until.getDate()+1);
      return [+from,Math.min(+until,cutoff)];
    }
    default: invalid();
  }
  return [+start,end];
}

function validate(p) {
  if (!p || typeof p!=='object' || Object.keys(p).some(k=>!['period','from','through','group','columns','filters','sort','direction','limit','scope'].includes(k))) invalid();
  if (!periods.includes(p.period) || ![...dimensions,'detail','all'].includes(p.group)) invalid();
  const allowed = p.group==='detail' ? detailFields : metrics;
  if (!Array.isArray(p.columns) || !p.columns.length || !p.columns.every(k=>allowed.includes(k)) || new Set(p.columns).size!==p.columns.length) invalid();
  if (!allowed.includes(p.sort) || !['asc','desc'].includes(p.direction)) invalid();
  if (p.limit!==undefined && (!Number.isInteger(p.limit)||p.limit<1||p.limit>100)) invalid();
  if (!['employees','all','tests'].includes(p.scope)) invalid();
  if (p.filters === undefined || !p.filters || typeof p.filters!=='object' || Array.isArray(p.filters)) invalid();
  for (const [key,value] of Object.entries(p.filters)) if (!dimensions.includes(key)||typeof value!=='string'||!value.trim()) invalid();
}
function blank() {
  return {calls:0, complete:0,inputTokens:null,outputTokens:null,totalTokens:null,cacheReadTokens:null,cacheWriteTokens:null};
}
function add(row,call) {
  row.calls++;
  if (call.inputTokens!=null && call.outputTokens!=null) row.complete++;
  for (const key of ['inputTokens','outputTokens','cacheReadTokens','cacheWriteTokens']) {
    if (Number.isSafeInteger(call[key])) row[key]=(row[key]??0)+call[key];
  }
  if (row.inputTokens!=null || row.outputTokens!=null) row.totalTokens=(row.inputTokens??0)+(row.outputTokens??0);
}
function query(calls, p, cutoff) {
  validate(p);
  const [from,until]=range(p,cutoff);
  const totals=blank(), groups=new Map(), details=[];
  for (const r of calls) {
    const time=Date.parse(r.startedAt);
    if (time>=until || (from!==null && time<from)) continue;
    if (p.scope==='employees' && !r.employee || p.scope==='tests' && r.purpose!=='model-test') continue;
    if (!Object.entries(p.filters).every(([k,v])=>r[k]===v)) continue;
    add(totals,r);
    if (p.group==='detail') {
      details.push({...r,totalTokens:r.inputTokens==null && r.outputTokens==null ? null : (r.inputTokens??0)+(r.outputTokens??0)});
    } else {
      const name=p.group==='all'?'all':r[p.group]??null;
      if (!groups.has(name)) groups.set(name,{...blank(),groupValue:name});
      add(groups.get(name),r);
    }
  }
  const list=p.group==='detail'?details:[...groups.values()];
  list.sort((a,b)=>{
    const x=a[p.sort], y=b[p.sort];
    if (x==null || y==null) return Number(x==null)-Number(y==null);
    const cmp=typeof x==='string'?x.localeCompare(y):x-y;
    return (p.direction==='asc'?cmp:-cmp) || String(a.groupValue??a.id).localeCompare(String(b.groupValue??b.id));
  });
  const fields=[...new Set([...(p.group==='detail'?[]:['groupValue']),...p.columns,p.sort])];
  return {from:from===null?null:new Date(from).toISOString(),until:new Date(until).toISOString(),cutoff:new Date(cutoff).toISOString(),fields,
    rows:list.slice(0,p.limit??100).map(row=>Object.fromEntries(fields.map(k=>[k,row[k]??null]))),rowCount:list.length,totals};
}
const instructions = `Plan a local usage query. Return only one JSON object. For unclear or unsupported requests (including prices) return {"clarify":"short explanation or question in the user's language"}. Otherwise return {period,group,columns,filters,sort,direction,scope,limit?}. Periods: ${periods}; week starts Monday; last7 includes today; custom requires from and through as inclusive local YYYY-MM-DD. Groups: ${dimensions}, all (one aggregate), detail (one row per call). Summary columns: ${metrics}. Detail columns: ${detailFields}. Filters are exact string matches on dimensions, or {}. Sort by a field available for the mode, direction asc or desc. Scope employees by default, tests for configuration probes, all to include unassigned. Optional limit 1..100. Who means employee. Most usage means totalTokens descending; most calls means calls descending. Default period all if unspecified. Use previous question and plan for follow-ups. For token rankings include calls,inputTokens,outputTokens,totalTokens,complete. Return all ranked groups unless a specific top N is requested. Cache fields are subsets of input. Use catalog IDs as values. Never invent facts.`;
async function report({question,previous,language}, {root,chat,names,now=Date.now}) {
  if (typeof question!=='string' || !question.trim() || question.length>2000) invalid();
  const cutoff=now();
  const calls=await loadCalls(root,cutoff);
  const catalog=Object.fromEntries(dimensions.map(k=>[k,[...new Set(calls.map(r=>r[k]).filter(Boolean))]]));
  const ask=(system,data)=>chat({employee:'usage',system,messages:[{role:'user',content:JSON.stringify(data)}]});
  const context={question,previous,language,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,cutoff:new Date(cutoff).toISOString(),catalog,names};
  const first=await ask(instructions,context);
  let plan;
  const {parseStructuredReply}=await import('./structuredReply.mjs');
  try { plan=parseStructuredReply(first.content); } catch { invalid(); }
  if (Object.keys(plan).length===1 && typeof plan.clarify==='string' && plan.clarify.trim()) return {answer:plan.clarify};
  const table=query(calls,plan,cutoff);
  const result={plan,table};
  try {
    const second=await ask('Answer the question in the user’s language using only this local table. Explain incomplete coverage, including partially known token totals. Null means unknown. Totals cover all matches, rows may be limited. Cache is included in input. No monetary estimates. Be concise.',{question,language,names,timeZone:context.timeZone,...result});
    return {...result,answer:second.content};
  } catch (error) { return {...result,summaryError:error.message}; }
}
module.exports={query,report};
