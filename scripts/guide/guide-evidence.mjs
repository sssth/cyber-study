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
    const declaration=node.declaration ?? node;
    const symbol=declaration.id?.name ?? declaration.declarations?.[0]?.id?.name;
    const name=declaration.id?.name || owner;
    const text=source.slice(node.start,node.end);
    if (text.length<=2000 && /Declaration$|Statement$|^JSXElement$|^ObjectProperty$|^ObjectMethod$/.test(node.type)
      && !['BlockStatement','EmptyStatement'].includes(node.type)) {
      if (text.trim().length>=12) blocks.push({name,symbol,lines:[node.loc.start.line,node.loc.end.line],text});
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
    items[id]={use:item.selectWhen,sources:[],required:[]};
    for (const {path,ranges,supplementary,sha256,required=[]} of item.sources) {
      if (!/^(src|electron|shared)\/[\w./-]+\.(jsx?|cjs|mjs)$/.test(path) || path.includes('..')) throw Error('Invalid guide source: '+path);
      if (!contents.has(path)) contents.set(path,load(path));
      const source=contents.get(path);
      if (ranges && hash(source)!==sha256) throw Error('向导原文区间需要重新核对：'+path);
      const key=ranges ? id+'/'+path : path;
      const lines=ranges && source.split(/\r?\n/);
      function excerpt([a,b]) {
        if (!Number.isInteger(a) || !Number.isInteger(b) || a<1 || b<a || b>lines.length)
          throw Error('向导引用区间越界：'+path);
        return {lines:[a,b],text:lines.slice(a-1,b).join('\n')};
      }
      if (!files[key]) {
        const blocks=ranges ? ranges.map(excerpt) : syntaxBlocks(source);
        if (!blocks.length) throw Error('Empty guide source: '+path);
        files[key]={path,blocks,pinned:Boolean(ranges)};
      }
      for (const symbol of required) {
        const matches=files[key].blocks.filter(block=>block.symbol===symbol);
        if (matches.length!==1) throw Error('向导必要依据未唯一定位：'+id+' '+path+' '+symbol);
        items[id].required.push({key,symbol});
      }
      items[id].sources.push(key);
      if (supplementary) {
        if (!ranges) throw Error('补充区间需要固定来源：'+path);
        const extra=key+'#extra';
        files[extra]={path,blocks:supplementary.map(excerpt),pinned:false};
        items[id].sources.push(extra);
      }
    }
  }
  return {version:hash(JSON.stringify([items,files])).slice(0,16),items,files};
}

export function guideEvidencePlugin(root) {
  return {name:'study-guide-evidence',
    resolveId(id){if(id==='virtual:guide-evidence') return '\0'+id;},
    load(id){if(id==='\0virtual:guide-evidence') return 'export default '+JSON.stringify(buildGuidePack(root,file=>this.addWatchFile(file)));}};
}
