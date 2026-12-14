import test from 'node:test';
import assert from 'node:assert/strict';
import {appliedExpression,changeFilter,filterBoundary,completeFilterInput,expressionState,restoreExpression} from './filterExpression.js';
import {movieFilters,matchesMovie} from '../features/movies/movieSearch.js';
import {matchesItem} from './searchCore.js';

const catalog={id:'entity-catalog',filters:[{key:'type',options:[['book','书籍'],['movie','电影']]}]};
const movie={id:'movie',filters:movieFilters};

test('visual type and typed type execute the same predicate and preserve grouped logic',()=>{
 const original='杭州 RELATED OR NOT title:"TYPE book"';
 const selected=changeFilter(original,catalog,'type','book');
 assert.equal(selected,'TYPE book AND ('+original+')');
 assert.deepEqual(expressionState(selected,catalog).values,{type:'book'});
 assert.equal(changeFilter(selected,catalog,'type',''),original);
 assert.equal(changeFilter(selected,catalog,'type','movie'),'TYPE movie AND ('+original+')');
 assert.deepEqual(expressionState('TYPE book OR TYPE movie',catalog).values,{});
 assert.equal(matchesItem('book',{},appliedExpression('TYPE movie',catalog,{filters:{type:'book'}})),false);
});

test('visual score and date bounds support zero, replacement, and single-sided ranges',()=>{
 let q=changeFilter('',movie,'scoreMin','0');
 q=changeFilter(q,movie,'scoreMax','6');
 q=changeFilter(q,movie,'from','2021-01-01');
 assert.deepEqual(expressionState(q,movie).values,{scoreMin:'0',scoreMax:'6',from:'2021-01-01'});
 const state=appliedExpression(q,movie,{filters:{}});
 assert.ok(matchesMovie({score:0,watchedOn:'2021年1月1号'},state));
 assert.equal(matchesMovie({watchedOn:'2021-01-01'},state),false);
 assert.equal(changeFilter(q,movie,'scoreMin',''),'score:TO 6 AND watchedOn:FROM 2021-01-01');
 assert.match(changeFilter(q,movie,'scoreMin','8'),/score:FROM 8 TO 8/);
});

test('page search modes are visible, preserve the reader text, and can be deleted',()=>{
 const scope={id:'book:b',filters:[{key:'context',options:[['chapter','章'],['paragraph','段']]}]};
 const expression=restoreExpression({query:'杭州  雨天',filters:{context:'chapter'}},scope);
 assert.deepEqual(appliedExpression(expression,scope,{filters:{id:'b'}}),{expression,query:'杭州  雨天',filters:{context:'chapter',id:'b'}});
 assert.equal(changeFilter(expression,scope,'context',''),'杭州  雨天');
 assert.deepEqual(appliedExpression('雨天',scope,{filters:{context:'chapter'}}).filters,{});
});

test('qualified date pasted from the slash menu reflects in both date controls',()=>{
 const diary={id:'diary',filters:[{key:'from',type:'date'},{key:'to',type:'date'}]};
 assert.deepEqual(expressionState('diary.date:FROM 2021年1月1号 TO 2021-2-1',diary).values,{from:'2021-01-01',to:'2021-02-01'});
 assert.equal(changeFilter('diary.date:FROM 2021-1-1',diary,'to','2021-02-01'),'date:FROM 2021-01-01 TO 2021-02-01');
});

test('music picker generates scoped titles and artist fields, including before typing',()=>{
 const scope={id:'music',filters:[]};
 for(const [option,query] of [['song','TYPE music AND title:晴天'],['artist','artist:晴天'],['playlist','TYPE playlist AND title:晴天']]){
   assert.equal(changeFilter('晴天',scope,'musicTarget',option),query);
   assert.equal(expressionState(query,scope).values.musicTarget,option);
   assert.equal(changeFilter(query,scope,'musicTarget',''),'晴天');
 }
 assert.equal(changeFilter('TYPE music AND title:',scope,'musicTarget','artist'),'artist:');
});

test('only visual filters insert and remove the keyword separator',()=>{
 const base=changeFilter('',catalog,'type','book');
 const start=filterBoundary(base,catalog);
 const edit=(state,text)=>completeFilterInput(state,text,text.length);
 assert.equal(edit(start,base).text,base);
 const first=edit(start,base+'杭');
 assert.equal(first.text,'TYPE book AND 杭');
 const full=edit(first.boundary,first.text+'州');
 assert.equal(full.text,'TYPE book AND 杭州');
 assert.equal(matchesItem('book',{title:'杭州'},appliedExpression(full.text,catalog,{})),true);
 assert.equal(matchesItem('movie',{title:'杭州'},appliedExpression(full.text,catalog,{})),false);
 assert.deepEqual(edit(full.boundary,base+' AND '),{text:base,boundary:start});
 assert.equal(edit(start,'TYPE boo').boundary,null);
 assert.equal(edit(null,base+'杭州').text,base+'杭州');
 assert.equal(edit(start,base+'/').text,base+'/');
 assert.equal(filterBoundary('TYPE music AND title:',{id:'music',filters:[]}),null);
});

test('manual operators, multiple filters, and existing keywords stay editable',()=>{
 const base='TYPE book';
 for(const op of ['AND','OR','NOT','RELATED']){
   let state={text:base,boundary:filterBoundary(base,catalog)};
   for(const c of op+' 杭州'){
     const text=state.text+c;
     state=completeFilterInput(state.boundary,text,text.length);
   }
   assert.equal(state.text,base+' '+op+' 杭州');
 }
 let word={text:base,boundary:filterBoundary(base,catalog)};
 for(const c of 'ORANGE'){
   const text=word.text+c;
   word=completeFilterInput(word.boundary,text,text.length);
 }
 assert.equal(word.text,'TYPE book AND ORANGE');
 const filters=changeFilter(changeFilter('',movie,'scoreMin','0'),movie,'from','2021-01-01');
 const input=filters+' 西湖';
 assert.equal(completeFilterInput(filterBoundary(filters,movie),input,input.length).text,filters+' AND 西湖');
 const mixed=changeFilter('西湖',movie,'scoreMin','0');
 assert.equal(completeFilterInput(filterBoundary(mixed,movie),mixed+'边',mixed.length+1).text,mixed+'边');
});
