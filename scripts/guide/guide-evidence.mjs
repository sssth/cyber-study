import {parse} from '@babel/parser';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';

const manifestFile='src/features/ai/guide/catalog.json';
const hash=text=>createHash('sha256').update(text).digest('hex');

function syntaxBlocks(source) {
  const blocks=[];
  const tree=parse(source,{sourceType:'unambiguous',plugins:['jsx','importAttributes']});
  function visit(node,owner='') {
    if (!node?.type || node.type==='ImportDeclaration') return;
    const name=node.id?.name || node.declaration?.id?.name || owner;
    const text=source.slice(node.start,node.end);
    if (text.length<=2000 && /Declaration$|Statement$|^JSXElement$|^ObjectProperty$|^ObjectMethod$/.test(node.type)
      && !['BlockStatement','EmptyStatement'].includes(node.type)) {
      if (text.trim().length>=12) blocks.push({name,lines:[node.loc.start.line,node.loc.end.line],text});
      return;
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(child=>visit(child,name));
      else if (value?.type) visit(value,name);
    }
  }
  tree.program.body.forEach(node=>visit(node));
  return blocks;
}

export function buildGuidePack(root,watch=()=>{}) {
  function load(file) {const path=resolve(root,file);watch(path);return readFileSync(path,'utf8');}
  const manifest=JSON.parse(load(manifestFile));
  const files={},items={};
  const contents=new Map();
  for (const [id,item] of Object.entries(manifest.items)) {
    items[id]={use:item.selectWhen,sources:[]};
    for (const {path,ranges,sha256} of item.sources) {
      if (!/^(src|electron|shared)\/[\w./-]+\.(jsx?|cjs|mjs)$/.test(path) || path.includes('..')) throw Error('Invalid guide source: '+path);
      if (!contents.has(path)) contents.set(path,load(path));
      const source=contents.get(path);
      if (ranges && hash(source)!==sha256) throw Error('向导原文区间需要重新核对：'+path);
      const key=ranges ? id+'/'+path : path;
      if (!files[key]) {
        const lines=source.split(/\r?\n/);
        const blocks=ranges ? ranges.map(([a,b])=>({lines:[a,b],text:lines.slice(a-1,b).join('\n')})) : syntaxBlocks(source);
        if (!blocks.length) throw Error('Empty guide source: '+path);
        files[key]={path,blocks,pinned:Boolean(ranges)};
      }
      items[id].sources.push(key);
    }
  }
  return {version:hash(JSON.stringify([items,files])).slice(0,16),items,files};
}

export function guideEvidencePlugin(root) {
  return {name:'study-guide-evidence',
    resolveId(id){if(id==='virtual:guide-evidence') return '\0'+id;},
    load(id){if(id==='\0virtual:guide-evidence') return 'export default '+JSON.stringify(buildGuidePack(root,file=>this.addWatchFile(file)));}};
}
