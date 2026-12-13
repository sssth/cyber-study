const{app,BrowserWindow}=require('electron');const fs=require('fs'),os=require('os'),path=require('path');app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'study-map-')));
app.whenReady().then(async()=>{
 const w=new BrowserWindow({width:1440,height:1000,show:true,webPreferences:{backgroundThrottling:false}});w.webContents.on('console-message',(_e,details)=>{if(details?.level==='error')console.log('RENDERER',details.message)});const run=async s=>{try{return await w.webContents.executeJavaScript(s)}catch(e){console.error('FAILED',s);throw e;}},pause=ms=>new Promise(r=>setTimeout(r,ms||250));
 const wait=async expr=>{for(let i=0;i<80;i++){if(await run(expr))return;await pause(100);}throw Error('Timeout: '+expr);};
 const key=async(k,mods=[])=>{w.focus();w.webContents.sendInputEvent({type:'keyDown',keyCode:k,modifiers:mods});w.webContents.sendInputEvent({type:'keyUp',keyCode:k,modifiers:mods});await pause();};
 const press=()=>key('X',['meta','shift']);
 const choose=async label=>{await run(`document.querySelector('.display-menu-toggle').click();[...document.querySelectorAll('button')].find(b=>b.textContent==='${label}').click()`);await pause();};
 const scope=async ids=>{const actual=await run(`mapScope().entities.map(e=>e.id).sort()`);if(JSON.stringify(actual)!==JSON.stringify([...ids].sort()))throw Error('Scope '+JSON.stringify(actual));};
 const highlight=async ids=>{await wait(`!!document.querySelector('.map-projection .memory-atlas')`);const value=await run(`document.querySelector('.map-projection .memory-atlas').getAttribute('data-highlight-ids')`);if(value.split(',').sort().join(',')!==(ids??'').split(',').sort().join(','))throw Error('Highlight '+value+' expected '+ids);};
 const snapshot = async (count, prefix) => {
   const markdown = await run('savePreviewSnapshot()');
   if (!markdown?.includes('结果列表 · '+count+' 项') || markdown.match(/^## /gm)?.length !== count ||
       new Set(markdown.match(new RegExp(prefix+'[0-9]+','g'))).size !== count) {
     throw Error('Unexpected snapshot: '+markdown);
   }
 };
 await w.loadURL(new URL('/tests/ui/map-projection.html', process.env.STUDY_TEST_URL || 'http://127.0.0.1:5173').href);await wait(`!!mapScope()`);
 await scope(['m1','t1']);await run(`previewEdit()`);await pause();await press();await highlight('p1,p3');await key('Escape');await wait(`!document.querySelector('.map-projection')`);await scope(['m1','t1']);await wait(`document.querySelector('input[aria-label="待保存内容"]').value==='未保存内容' && document.querySelector('dialog[aria-label="编辑验证"]').open`);await run(`document.querySelector('dialog[aria-label="编辑验证"]').dispatchEvent(new Event('cancel',{cancelable:true}))`);await pause();
 await choose('便签');await scope(['m1','m2']);
 await run(`previewPage('diary')`);await pause();await choose('阅读模式');const diaries = Array.from({length:12},(_,i)=>'d'+i);
 await scope(diaries);
 const matchingDiaries = diaries.filter(id=>id!=='d2' && id!=='d3');
 await key('Z',['meta','shift']);await w.webContents.insertText('甲');await pause();await scope(matchingDiaries);
 await snapshot(10,'甲日记');
 await run("document.querySelector('.diary-book-pagination button[aria-label=下一页]').click()");
 await wait("document.querySelector('.diary-book-pagination span').textContent==='2 / 10'");
 await snapshot(10,'甲日记');
 await press();await highlight('p1,p2');await key('Escape');await wait(`!!document.querySelector('.unified-search')`);await scope(matchingDiaries);
 await run(`previewPage('scene')`);await pause();await press();await highlight(null);await wait(`document.querySelector('.map-projection').dataset.projectionMode==='plain'`);await key('Escape');
 await key('Z',['meta','shift']);await w.webContents.insertText('测试书');await wait(`mapScope()?.entities.length===45`);await press();await highlight('p4');await key('Escape');
 await run(`previewPage('globe')`);await pause(700);await press();await wait(`!document.querySelector('.map-projection')`);await choose('记忆点');await scope(['p1','p2','p3','p4']);await press();await highlight('p1,p2,p3,p4');await key('Escape');
 await choose('旅程');await scope(['j1','j2']);await press();await highlight('p1,p2,p3');
 await wait(`!!document.querySelector('.map-projection canvas')`);await run(`document.querySelector('.map-projection .atlas-stage').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))`);await pause();await wait(`!!document.querySelector('.map-projection dialog[open]')`);
 const checked=async(section,labels)=>{const actual=await run(`[...document.querySelectorAll('.map-projection fieldset')].find(f=>f.querySelector('legend')?.textContent==='${section}').querySelectorAll('input:checked').length`);if(actual!==labels)throw Error('Checkbox count '+section+': '+actual);};
 const toggle=async label=>{await run(`[...document.querySelectorAll('.map-projection label')].find(l=>l.textContent==='${label}').querySelector('input').click()`);await pause();};
 await checked('记忆点',3);await checked('旅途',2);
 await toggle('p1');await highlight('p2,p3');await checked('记忆点',2);await checked('旅途',1);
 await toggle('旅途甲');await highlight('p1,p2,p3');await checked('记忆点',3);
 await toggle('旅途甲');await highlight('p3');await checked('记忆点',1);await checked('旅途',1);
 await toggle('p3');await highlight('');await checked('记忆点',0);await checked('旅途',0);
 await key('Escape');await wait(`!document.querySelector('.map-projection')`);await pause(1000);fs.writeFileSync('/tmp/study-map-projection.png',(await w.webContents.capturePage()).toPNG());
 await run(`previewPage('library')`);await pause();await scope(Array.from({length:45},(_,i)=>'b'+i));
 await run(`previewPage('movie')`);await pause();await scope(['f1','f2']);await run(`filterPreview('movie','甲')`);await pause();await scope(['f1']);
 await run(`previewPage('typewriter')`);await pause();await scope(['w2']);await choose('已完成作品');await scope(['w1']);
 await run(`previewPage('music')`);await pause();await choose('歌单');await run("filterPreview('music','歌曲')");
 await wait("previewSearchCount('music')===10");
 await scope(['s1','s2','s3','s4','s5']);
 await snapshot(5,'歌曲');
 await run(`previewPage('annotations')`);await pause();await scope(['n1','n1','n2']);await run(`filterPreview('annotations:n1','甲')`);await pause();await scope(['n1','n1']);
 await run(`previewPage('reader')`);await pause();await scope(['b0']);
 await run(`window.dispatchEvent(new CustomEvent('cyber-show-relations',{detail:{source:{key:'book:b44',type:'book',id:'b44',title:'测试书44',element:document.body}}}))`);await wait(`mapScope()?.priority===100&&!mapScope().loading`);await scope(['p4']);await press();await highlight('p4');await key('Escape');await wait(`!!document.querySelector('.content-relation-dialog[open]')`);
 console.log('MAP_PROJECTION_PASS: board-only items, all filtered diary pages, restored search, plain scene, 45 global results, 3D no-op, points, journeys, library');app.quit();
}).catch(e=>{console.error(e);app.exit(1)});
