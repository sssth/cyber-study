import prompts from './prompts.json' with {type:'json'};

export function listGuideIndex(pack) {
  return Object.entries(pack.items).map(([id,item])=>
    [id,item.use,item.sources.map(key=>pack.files[key].path.split('/').pop()).join(', ')].join(' | ')).join('\n');
}

function parseSelection(text,items) {
  const json=text.trim().replace(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i,'$1');
  const value=JSON.parse(json);
  if (!Array.isArray(value?.read) || value.read.length>4 || new Set(value.read).size!==value.read.length ||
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
export function resolveGuideEvidence(pack,ids,input,translate) {
  const result={version:pack.version,...input,evidence:[],labels:{},missing:[]};
  const seen=new Set();
  for (const id of ids) {
    const item=pack.items[id];
    const query=words([input.question,input.page.surface,input.followUp?.question].filter(Boolean).join(' '));
    const topic=words(item.use+' '+id.replaceAll('.',' '));
    const candidates=item.sources.flatMap(key=>{
      const file=pack.files[key];
      return file.blocks.map(block=>{
        const keys=block.text.match(/i18n\.\w+/g) ?? [];
        const haystack=words([block.name,block.text.replace(/([a-z])([A-Z])/g,'$1 $2'),...keys.map(translate)].join(' '));
        let score=0;
        for(const word of query) if(haystack.has(word)) score+=4;
        for(const word of topic) if(haystack.has(word)) score++;
        return {block,file,keys,score};
      });
    }).sort((a,b)=>Number(b.file.pinned)-Number(a.file.pinned)||b.score-a.score);
    let remaining=Math.floor(16000/ids.length);
    let included=0;
    let omittedPinned=false;
    const references=new Set();
    while(candidates.length && remaining>0) {
      const next=candidates.findIndex(c=>!c.file.pinned && c.block.name && references.has(c.block.name));
      const [c]=candidates.splice(!candidates[0].file.pinned && next>=0?next:0,1);
      const {file,block,keys}=c;
      const key=file.path+':'+block.lines.join('-')+':'+block.text.length;
      if(seen.has(key)) {included++;continue;}
      const labels=Object.fromEntries(keys.filter(k=>!Object.hasOwn(result.labels,k)).map(k=>[k,translate(k)]));
      const cost=block.text.length+JSON.stringify(labels).length+file.path.length+90;
      if(cost>remaining) {if(file.pinned) omittedPinned=true;continue;}
      if(included && !file.pinned && !c.score && !references.has(block.name)) continue;
      remaining-=cost;included++;seen.add(key);
      result.evidence.push({id,path:file.path,lines:block.lines,kind:'source',content:block.text});
      Object.assign(result.labels,labels);
      for(const match of block.text.matchAll(/(?:onClick|onSubmit|run)=\{(\w+)\}|\b([a-zA-Z_$]\w*)\(/g)) references.add(match[1]||match[2]);
    }
    if(!included || omittedPinned) result.missing.push({id,reason:included?'partial':'unavailable'});
  }
  return result;
}

export async function askGuide({pack,input,live,chat,translate,active}) {
  const call=(phase,system,data)=>chat({employee:'guide',phase,system,messages:[{role:'user',content:JSON.stringify(data)}]});
  const routing=await call('route',prompts.router,{version:pack.version,...input,catalog:listGuideIndex(pack)});
  if(!active()) return;
  let selected;
  try {selected=parseSelection(routing.content,pack.items);}
  catch {throw Error(translate('i18n.guideRouteError'));}
  if(selected.clarify) return selected.clarify;
  if(!selected.read.length) return translate('i18n.guideNoSources');
  const packet=resolveGuideEvidence(pack,selected.read,input,translate);
  packet.live=live(selected.read);
  return (await call('answer',prompts.answer,packet)).content;
}
