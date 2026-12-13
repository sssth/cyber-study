import messages from '../../../../electron/i18n/zh-CN.json' with {type:'json'};
import { parseStructuredReply } from '../../../../electron/ai/structuredReply.mjs';
import prompts from './prompts.json' with {type:'json'};

export function listGuideIndex(pack) {
  return Object.entries(pack.items).map(([id,item])=>
    [id,item.use,[...new Set(item.sources.map(key=>pack.files[key].path.split('/').pop()))].join(', ')].join(' | ')).join('\n');
}

function parseSelection(text,items) {
  const value=parseStructuredReply(text);
  if (Object.keys(value).length !== 2 || !Array.isArray(value.read) || value.read.length>4 || new Set(value.read).size!==value.read.length ||
      !value.read.every(id=>typeof id==='string' && Object.hasOwn(items,id)) ||
      !(value.clarify===null || (!value.read.length && typeof value.clarify==='string' && value.clarify.trim() && value.clarify.length<=400))) throw Error('route');
  return value;
}

function words(text) {
  const tokens=text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  for(const [word] of text.matchAll(/[\p{Script=Han}]+/gu)) {
    for(let i=1;i<word.length;i++) tokens.push(word.slice(i-1,i+1));
  }
  return new Set(tokens);
}
function labelKeys(text) {
  const keys = new Set();
  for (const match of text.matchAll(/i18n\.[\w.]+/g)) {
    const key = match[0];
    if (key.endsWith('.') || key.endsWith('_')) {
      for (const full of dynamicLabels.get(key) ?? []) keys.add(full);
    } else keys.add(key);
  }
  return [...keys];
}

const dynamicLabels = new Map();
for (const prefix of ['i18n.statsItem_', 'i18n.statsPeriod_', 'i18n.statsGroup_', 'i18n.employee.']) {
  dynamicLabels.set(prefix, Object.keys(messages).filter(key =>
    key.startsWith(prefix) && !key.slice(prefix.length).includes('.')));
}

export function resolveGuideEvidence(pack,ids,input,translate) {
  const result={version:pack.version,...input,evidence:[],labels:{},missing:[]};
  const seen=new Map();
  const query=words([input.question,input.tip,input.page.surface,input.followUp?.question].filter(Boolean).join(' '));
  let used=0;
  const groups=ids.map(id=>{
    const item=pack.items[id];
    const topic=words(item.use+' '+id.replaceAll('.',' '));
    const candidates=item.sources.flatMap(key=>{
      const file=pack.files[key];
      return file.blocks.map(block=>{
        const labels={};
        for(const label of labelKeys(block.text)) {
          if(Object.hasOwn(messages,label)) labels[label]=translate(label);
        }
        const haystack=words([block.name,block.text.replace(/([a-z])([A-Z])/g,'$1 $2'),...Object.values(labels)].join(' '));
        let score=0;
        for(const word of query) if(haystack.has(word)) score+=4;
        for(const word of topic) if(haystack.has(word)) score++;
        return {key,block,file,labels,score};
      });
    }).sort((a,b)=>b.score-a.score);
    return {id,candidates,required:item.required ?? [],references:new Set(),included:0,missing:[]};
  });

  function include(group,candidate,limit) {
    const {block,file,labels}=candidate;
    const key=file.path+':'+block.lines.join('-')+':'+block.text;
    let entry=seen.get(key);
    if (!entry) {
      entry={id:group.id,path:file.path,lines:block.lines,kind:'source',content:block.text};
      const extra=Object.fromEntries(Object.entries(labels).filter(([k])=>!Object.hasOwn(result.labels,k)));
      const cost=JSON.stringify(entry).length+JSON.stringify(extra).length+1;
      if (used+cost>limit) return false;
      used+=cost;
      result.evidence.push(entry);
      seen.set(key,entry);
      Object.assign(result.labels,extra);
    } else if(entry.id!==group.id) {
      (entry.alsoFor ??= []).push(group.id);
    }
    group.included++;
    for(const match of block.text.matchAll(/(?:onClick|onSubmit|run)=\{(\w+)\}|\b([a-zA-Z_$]\w*)\(/g)) group.references.add(match[1]||match[2]);
    return true;
  }

  // Reserve named declarations first. Fixed excerpts share the remaining space
  // across topics, then optional context uses only the normal budget.
  const normal=16000, extended=24000;
  for(const group of groups) {
    for(const {key,symbol} of group.required) {
      const index=group.candidates.findIndex(c=>c.key===key && c.block.symbol===symbol);
      if(index<0) group.missing.push({path:pack.files[key]?.path ?? key,symbol,reason:'unavailable'});
      else if(!include(group,group.candidates.splice(index,1)[0],extended))
        group.missing.push({path:pack.files[key].path,symbol,reason:'budget'});
    }
  }

  function take(group,pinned) {
    const list=group.candidates;
    while(list.length) {
      let index=pinned ? list.findIndex(c=>c.file.pinned) :
        list.findIndex(c=>c.block.name && group.references.has(c.block.name));
      if(index<0 && pinned) return false;
      if(index<0) index=0;
      const [c]=list.splice(index,1);
      if(!pinned && group.included && !c.score && !group.references.has(c.block.name)) continue;
      if(include(group,c,pinned || !group.included ? extended : normal)) return true;
      if(pinned) group.missing.push({path:c.file.path,lines:c.block.lines,reason:'budget'});
    }
    return false;
  }
  for(const pinned of [true,false]) {
    let pending=groups;
    while(pending.length) pending=pending.filter(group=>take(group,pinned));
  }
  for(const {id,included,missing} of groups) {
    if(!included || missing.length) result.missing.push({id,reason:included?'partial':'unavailable',details:missing});
  }
  return result;
}

export async function askGuide({pack,input,live,chat,translate,active}) {
  const call=(phase,system,data)=>chat({employee:'guide',phase,system,messages:[{role:'user',content:JSON.stringify(data)}]});
  const hints = input.tip && Array.isArray(input.tipTopics)
    ? [...new Set(input.tipTopics.filter(id=>typeof id==='string' && Object.hasOwn(pack.items,id)))].slice(0,4) : [];
  const asksAboutTip = hints.length && /^(?:这个|这条|这一步|这个建议|这条建议|具体|那|请问|请教我)?\s*(?:具体)?(?:怎么(?:弄|做|用|操作|办|实现|理解)|什么意思|是什么意思|教我|详细说说|how do i do (?:it|this|that)|how|what does this mean)[呢啊呀？?！!。\s]*$/iu.test(input.question.trim());
  const context={...input,tipTopics:hints.length ? hints : undefined};
  const routing=await call('route',prompts.router,{version:pack.version,...context,catalog:listGuideIndex(pack)});
  if(!active()) return;
  let selected;
  try {selected=parseSelection(routing.content,pack.items);}
  catch {throw Error(translate('i18n.guideRouteError'));}
  // Explicit questions can change topic. A bare “how?” refers to the attached tip.
  if (asksAboutTip) selected={read:[...new Set([...hints,...selected.read])].slice(0,4),clarify:null};
  if(selected.clarify) return selected.clarify;
  if(!selected.read.length) return translate('i18n.guideNoSources');
  const relevant = hints.length===0 || selected.read.some(id=>hints.includes(id));
  const packet=resolveGuideEvidence(pack,selected.read,relevant ? context :
    {...context,tip:undefined,tipTopics:undefined,tipProgress:undefined},translate);
  packet.live=live(selected.read);
  return (await call('answer',prompts.answer,packet)).content;
}
