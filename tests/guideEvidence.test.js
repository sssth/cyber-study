import {readFileSync} from 'node:fs';
import {parseUsageTips} from '../src/features/ai/guide/offline/usageTips.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGuidePack} from '../scripts/guide/guide-evidence.mjs';
import {askGuide,resolveGuideEvidence} from '../src/features/ai/guide/workflow.js';
import {translate} from '../src/i18n/index.js';
import en from '../electron/i18n/en.json' with {type:'json'};

const pack = buildGuidePack(process.cwd());
// Each row fixes the first model's selection and checks the actual second request.
const probes=`room.enter room 怎么从房间开灯 featureBindings.js toggleLights
room.back catalog 跨区打开后怎么记住来源 useStudyNavigation.js function rememberOrigin
room.settings room 默认快捷键有哪些 src/data/shortcuts.js function shortcutGroups
room.tips room 为什么建议前六条后会穿插全局建议 src/features/ai/guide/offline/usageTips.js Math.min(6
common.search diary-read 在当前页怎么选筛选条件 UnifiedSearch.jsx i18n.filters
search.global room 跨书房搜到的结果在哪里看 GlobalSearch.jsx i18n.globalSearchResults
search.syntax catalog 与或非谁优先 logicQuery.js RELATED:40
common.create memo-memo 新建快捷键怎么触发 commands.js function handleCommandKey
common.edit movie 双击怎么进入编辑 editGesture.js function editActivationProps
common.bulk catalog 批量编辑怎么确定共有字段 bulkFields.js function sharedFields
common.relate movie 怎么建立关联 ContentRelationshipPanel.jsx onClick={() => connect(item)}
common.results catalog 多个页面都有结果优先用哪个 activeResults.js b.priority
results.snapshot diary-read 保存快照成功会提示吗 SnapshotCommand.jsx i18n.snapshotSaved
results.map globe-point 哪些结果能投到地球仪 resolveMemoryPoints.js function collectMemoryIds
library.views library 怎么切换到摘录和批注 shelfViews.js i18n.excerptsAndAnnotations
library.search library 书库怎么匹配正文段落 useLibrarySearch.js parseBook(book.content)
library.import library 怎么导入整个文件夹 ReaderOverlay.jsx handleImport(true)
library.files library 能导入EPUB吗 books.cjs convertEpub
library.book.edit library 怎么改书名和作者 LibraryShelf.jsx i18n.author
library.display.add display-shelf 怎么从书库挑书摆上架 DisplayShelf.jsx function beginCreate
library.display.arrange display-shelf 书能平躺叠放吗 shelfArrangement.js 平躺叠放
reader.read reading 书内检索怎么匹配 readingSearch.js function readingMatches
reader.excerpts excerpts 修改摘录如何保存 src/features/library/excerptPersistence.js function persistExcerptChange
movie.collection movie 影片怎么筛选 movieSearch.js function matchesMovie
movie.import movie 哪些豆瓣链接可以导入 doubanMovie.js function doubanSubjectId
music.play music-player 关闭面板音乐还会继续吗 MusicPlayer.jsx i18n.playPlaylistsOrLocalAudioMusicKeeps
music.collection music-playlists 歌单曲目怎么排序 MusicPlayer.jsx const tracksInPlaylist
diary.workspace diary-write 怎么匹配日记正文 diarySearch.js function diarySearchRanges
memo.board memo-todo 点击待办会改变什么 memoLayout.js function clickedTodo
globe.browse globe-browse 如何按地理范围筛选 filterMemories.js function filterGlobeMemories
globe.records globe-journey 记忆点和旅程的归属怎么查 src/features/globe/searchMemberships.js function searchMemberships
typewriter.work typewriter-original 送入打字机如何处理 copyDelivery.js function deliverCopy
knowledge.catalog catalog 实体目录怎么汇总 src/entities/catalog.js function buildCatalog
knowledge.graph graph 图上三种连接是什么意思 edges.js relationLabels
knowledge.stats statistics 活动统计怎么计算 statistics.js function activityMetric
knowledge.trash trash 为什么不能先恢复批注 recycleStorage.js 请先恢复这条批注所属的摘录
ai.team crystal 怎么启用快捷员工 CrystalChat.jsx i18n.quickEnabled
ai.settings ai-settings 怎样测试模型 AISettings.jsx i18n.aiTest
ai.snapshot crystal 只发附件默认做什么 snapshotPrompt.js question
ai.expression crystal 怎样判断表达式可用 expressionAssistant.js function validCandidate
ai.framing crystal 裁切放大比例如何校验 src/features/ai/framing/geometry.js function cropFromReply
ai.guide room 问向导怎么识别当前页面 src/ui/AIWindow.jsx const guidePage=
life.pet room 摸猫怎样改变状态 petStore.js function petCat
life.plant room 浇水如何影响植物 plantStore.js function waterPlant
ai.usage crystal 用量排名如何汇总 electron/ai/aiUsageReport.cjs function query`.split('\n').map(line=>line.split(' '));

test('guide delivers a source for each audited operation, even when the page label is unavailable', async () => {
  for (const [id,view,question,file,...parts] of probes) {
    let packet;
    await askGuide({
      pack, input:{page:{view},question}, translate, active:()=>true, live:()=>({}),
      chat:async request=>{
        if (request.phase==='route') return {content:JSON.stringify({read:[id],clarify:null})};
        packet=JSON.parse(request.messages[0].content);
        return {content:'ok'};
      }
    });
    assert.deepEqual(packet.missing,[],id);
    assert.ok(packet.evidence.some(e=>e.path.endsWith(file) && e.content.includes(parts.join(' '))),id);
  }
});

test('guide keeps primary evidence for combined music and library questions', () => {
  for (const ids of [['music.play','music.collection'],['library.book.edit','library.display.add','library.import','library.search']]) {
    const packet=resolveGuideEvidence(pack,ids,{page:{},question:'这些功能怎么配合使用？'},translate);
    assert.deepEqual(packet.missing,[]);
    for(const id of ids) {
      for (const key of pack.items[id].sources) {
        const file=pack.files[key];
        if (!file.pinned) continue;
        for (const block of file.blocks) {
          assert.ok(packet.evidence.some(e=>e.path===file.path && e.content===block.text),key);
        }
      }
    }
  }
});

test('receiving other globe code cannot mask a missing or oversized membership rule', () => {
  const id='globe.records';
  const key='src/features/globe/searchMemberships.js';
  for(const reason of ['unavailable','budget']) {
    const changed=structuredClone(pack);
    if(reason==='unavailable') changed.files[key].blocks=[];
    else changed.files[key].blocks[0].text='x'.repeat(25000);
    const packet=resolveGuideEvidence(changed,[id],{page:{},question:'怎么找一条记忆所属的旅途？'},translate);
    assert.ok(packet.evidence.length);
    assert.deepEqual(packet.missing,[{id,reason:'partial',details:[{path:key,symbol:'searchMemberships',reason}]}]);
  }
});

test('guide expands real UI labels and uses the selected tip for follow-ups', () => {
  for(const lookup of [translate,key=>en[key] ?? key]) {
    for(const [id,key] of [['knowledge.stats','i18n.statsItem_books'],['ai.team','i18n.employee.guide']]) {
      const packet=resolveGuideEvidence(pack,[id],{page:{},question:'这个页面怎么用？'},lookup);
      assert.equal(packet.labels[key],lookup(key));
      assert.ok(!Object.keys(packet.labels).some(k=>k.endsWith('_') || k==='i18n.employee'));
    }
  }
  const evidence=tip=>resolveGuideEvidence(pack,['room.tips'],{page:{},question:'这是什么意思？',tip},translate).evidence;
  assert.notDeepEqual(evidence('快捷键'),evidence('建议轮换'));
});


test('bundled bilingual tips bind to existing topics without displaying metadata',()=>{
  const pages=parseUsageTips(readFileSync('src/features/ai/guide/offline/使用建议.md','utf8'));
  const tips=[...pages.values()].flat();
  assert.ok(tips.length>=231);
  for(const [view,entries] of pages) for(const tip of entries) {
    assert.ok(tip.topics?.length && tip.topics.length<=4,tip['zh-CN']);
    for(const id of tip.topics) assert.ok(Object.hasOwn(pack.items,id),id);
    for(const language of ['zh-CN','en']) {
      assert.doesNotMatch(tip[language],/^\{/);
      const question=language==='en'?'How do I do this?':'怎么做？';
      const packet=resolveGuideEvidence(pack,tip.topics,{page:{view},tip:tip[language],question},
        language==='en'?key=>en[key] ?? key:translate);
      assert.deepEqual(packet.missing,[],tip[language]);
    }
  }
});

test('guide keeps a tip for a short question and drops it for a topic change',async()=>{
  for(const question of ['这个怎么弄？','How do I do this?','改问怎么导入电影']) {
    const changed=question.startsWith('改问');
    const packets=[];
    await askGuide({pack,translate,active:()=>true,live:()=>({}),
      input:{page:{view:'room'},question,tip:'使用建议',tipProgress:{visit:2},tipTopics:['bad','room.tips','room.tips']},
      chat:async req=>{
        packets.push(JSON.parse(req.messages[0].content));
        return {content:JSON.stringify(changed ? {read:['movie.import'],clarify:null} : {read:[],clarify:'哪一条？'})};
      }});
    assert.deepEqual(packets[0].tipTopics,['room.tips']);
    assert.equal(packets[1].tip,changed ? undefined : '使用建议');
    assert.equal(packets[1].tipProgress?.visit,changed ? undefined : 2);
    assert.equal(packets[1].evidence[0].id,changed ? 'movie.import' : 'room.tips');
  }
});
