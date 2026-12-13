const {app, BrowserWindow} = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'study-ai-team-')));

app.whenReady().then(async () => {
  const win = new BrowserWindow({show:false});
  const run = source => win.webContents.executeJavaScript(source);
  async function wait(condition) {
    for (let attempt = 0; attempt < 900; attempt++) {
      if (await run(condition)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw Error('Missing ' + condition);
  }
  const click = selector => run('document.querySelector(' + JSON.stringify(selector) + ').click()');
  async function enterTeam() {
    await wait("document.querySelector('.interaction-menu > button')");
    await click('.interaction-menu > button');
    await run("[...document.querySelectorAll('#room-interactions button')].find(b => b.textContent.includes('AI 对话')).click()");
    await wait("document.querySelectorAll('.ai-roster section').length === 4");
  }
  const shortcut = () => run("window.dispatchEvent(new KeyboardEvent('keydown', {key:'d',metaKey:true,shiftKey:true,bubbles:true}))");
  await win.loadURL(new URL('/tests/ui/usage-tips.html', process.env.STUDY_TEST_URL || 'http://127.0.0.1:5173').href);
  await enterTeam();
  await run(`{
    const settings = {assignments:{snapshot:{provider:'demo',model:'A'},expression:{provider:'demo',model:'A'}},providers:[
      {id:'demo',name:'Demo',hasApiKey:true,models:['A','B']}]};
    let savedKey = 'saved-fixture';
    window.cyberStudy.ai = {
      providerKey: async () => savedKey,
      getSettings: async () => settings,
      update: async change => {
        if (change.action === 'key') { savedKey = change.apiKey; settings.providers[0].hasApiKey = !!savedKey; }
        else if (change.action === 'model') {
          const p = settings.providers[0];
          p.models = change.previous === null ? [...p.models,change.model] :
            p.models.flatMap(id=>id!==change.previous ? [id] : change.model ? [change.model] : []);
        } else settings.assignments[change.employee] = change.target;
        return structuredClone(settings);
      },
      testModel: async () => ({elapsedMs:123})
    };
    true;
  }`);
  async function checkCenter(selector,vertical=false) {
    const offset = await run(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return [r.x+r.width/2-innerWidth/2,r.y+r.height/2-innerHeight/2]})()`);
    if (Math.abs(offset[0])>1 || (vertical && Math.abs(offset[1])>1)) throw Error(selector+' center offset '+offset);
  }
  await checkCenter('.ai-roster',true);
  await wait("document.querySelectorAll('.employee-entry span').length===5 && [...document.querySelectorAll('.employee-entry span')].every(s=>s.textContent.trim() && !s.textContent.includes('employeeDetail.'))");
  if (await run("[...document.querySelectorAll('.employee-list')].some(list=>list.scrollHeight>list.clientHeight+1 || list.scrollWidth>list.clientWidth+1)")) throw Error('Employee summaries clipped');
  await run("[...document.querySelectorAll('.employee-entry')].find(b=>b.querySelector('strong').textContent==='书房向导').click()");
  await wait("document.querySelector('.employee-detail')?.textContent.includes('展示书架') && !document.querySelector('.crystal-workspace textarea')");
  await click('.employee-detail-back');
  const rosterTop = await run("document.querySelector('.ai-roster h3').getBoundingClientRect().top");
  await click('.display-menu-toggle');
  await wait("document.querySelector('.globe-mode-switch button').checkVisibility()");
  await wait("document.querySelector('.ai-roster section').getBoundingClientRect().left >= document.querySelector('.globe-mode-switch').getBoundingClientRect().right");
  if (await run("document.querySelector('.ai-roster h3').getBoundingClientRect().top") !== rosterTop) throw Error('Employee groups moved');
  await wait("getComputedStyle(document.querySelector('.ai-roster')).gridTemplateColumns.split(' ').length===2 && getComputedStyle(document.querySelector('.ai-roster')).gridTemplateRows.split(' ').length===2");
  await checkCenter('.ai-roster',true);
  await click('.avatar-trigger');
  await click('.avatar-options button:last-child');
  await wait("localStorage.getItem('cyber-study.employee-avatar.expression')==='bear'");
  await click('.globe-mode-switch button:nth-child(2)');
  await wait("document.querySelector('.provider-grid input[type=password]')?.value === 'saved-fixture'");
  await wait("document.querySelector('.provider-grid article').getBoundingClientRect().left >= document.querySelector('.globe-mode-switch').getBoundingClientRect().right");
  await checkCenter('.employee-settings');
  await click('.display-menu-toggle');
  await checkCenter('.employee-settings');
  await click('.display-menu-toggle');
  await click('.provider-key button');
  await wait("document.querySelector('.provider-key input[type=text]')?.value === 'saved-fixture'");
  await click('.provider-key button');
  await type('.provider-grid input','');
  await wait("!document.querySelector('.provider-grid [role=status]') && document.querySelectorAll('.provider-key button').length === 1 && document.querySelector('.model-list li button:last-child').disabled");
  await click('.globe-mode-switch button');
  await click('.globe-mode-switch button:nth-child(2)');
  await wait("document.querySelector('.provider-grid input[type=password]:enabled')?.value === ''");
  await type('.provider-grid input','fixture');
  await wait("document.querySelector('.provider-grid input[type=password]')?.value === 'fixture' && !document.querySelector('.model-list li button:last-child').disabled");
  await click('.model-list li button:last-child');
  await wait("document.querySelector('.provider-grid [role=status]')?.textContent.includes('123')");
  async function type(selector,value) {
    await run(`{
      const field = document.querySelector(${JSON.stringify(selector)});
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,${JSON.stringify(value)});
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }`);
  }
  await type('.model-edit input','C');
  await click('.model-edit button');
  await wait("document.querySelectorAll('.model-list li').length === 3 && [...document.querySelector('.employee-assignment select').options].some(o=>o.textContent.endsWith('/ C'))");
  win.setContentSize(800,600);
  await wait("innerWidth <= 800 && [...document.querySelectorAll('.model-list li')].every(row=>{const [name,test]=row.children;return row.children.length === 2 && name.offsetLeft+name.offsetWidth <= test.offsetLeft && test.textContent === '测试';})");
  await run("document.querySelector('.model-list li:last-child span').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");
  await type('.model-list li:last-child input','D');
  await click('.model-list li:last-child button');
  await wait("document.querySelector('.model-list li:last-child span')?.textContent === 'D'");
  await run("document.querySelector('.model-list li:last-child span').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");
  await type('.model-list li:last-child input','E');
  await run("document.querySelector('.model-list li:last-child input').dispatchEvent(new KeyboardEvent('keydown',{key:'s',metaKey:true,bubbles:true,cancelable:true}))");
  await wait("document.querySelector('.model-list li:last-child span')?.textContent === 'E'");
  await click('.globe-mode-switch button');
  await click('.globe-mode-switch button:nth-child(2)');
  await wait("document.querySelector('.model-list li:last-child span')?.textContent === 'E' && document.querySelector('.model-list li:last-child button:last-child')?.textContent === '测试'");
  const editLast = () => run("document.querySelector('.model-list li:last-child span').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");
  await editLast();
  await type('.model-list li:last-child input','discarded');
  await run("document.querySelector('.model-list li:last-child input').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");
  await wait("document.querySelector('.model-list li:last-child span')?.textContent === 'E'");
  await editLast();
  await wait("document.querySelector('.model-rename button[type=button]')?.textContent === '删除'");
  await click('.model-rename button[type=button]');
  await wait("document.querySelectorAll('.model-list li').length === 2 && document.querySelector('.employee-assignment select').options.length === 2");
  await run(`{
    const field = document.querySelector('.employee-assignment select');
    field.selectedIndex = 1;
    field.dispatchEvent(new Event('change',{bubbles:true}));
  }`);
  await click('.globe-mode-switch button');
  await click('.globe-mode-switch button:nth-child(2)');
  await wait("document.querySelector('.employee-assignment select')?.selectedIndex === 1");
  await click('.globe-mode-switch button');
  await click('.ai-roster section:nth-child(2) input');
  for (const name of ['快照总结','检索转换','图片裁切','书房向导','用量统计']) {
    await run(`[...document.querySelectorAll('.employee-entry')].find(b=>b.querySelector('strong').textContent===${JSON.stringify(name)}).click()`);
    await wait("[...document.querySelectorAll('.employee-detail dt')].map(n=>n.textContent).join(',')==='功能,适用场景,使用方法,示例指令,处理结果' && document.querySelectorAll('.employee-detail ol li').length>=2 && !document.querySelector('.ai-roster,.crystal-workspace textarea')");
    await click('.employee-detail-back');
    await wait("!!document.querySelector('.ai-roster')");
  }
  await click('.feature-overlay .display-close');
  await shortcut();
  await wait("document.querySelector('.expression-assistant:not([hidden]) .ai-modes')?.children.length === 4");
  await run("localStorage.removeItem('cyber-study.ai-employee.snapshot');window.dispatchEvent(new Event('ai-roster-changed'))");
  await wait("document.querySelectorAll('.ai-modes button').length===5");
  await run("[...document.querySelectorAll('.ai-modes button')].find(b=>b.textContent==='用量统计').click()");
  await wait("document.querySelector('textarea[placeholder*=token]')");
  await run(`{
    window.cyberStudy.ai.usageReport=async()=>({answer:'测试汇总',plan:{group:'employee'},
      table:{from:null,until:'2026-12-04T12:00:00Z',rowCount:1,fields:['groupValue','calls'],
      rows:[{groupValue:'guide',calls:2}],totals:{complete:1,calls:2}}});
    const field=document.querySelector('textarea[placeholder*=token]');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,'这周呢？');
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }`);
  await click('.expression-assistant .crystal-expression footer button');
  await wait("document.querySelector('.usage-report tbody')?.textContent.includes('书房向导2')");
  await run("[...document.querySelectorAll('.ai-modes button')].find(b=>b.textContent==='书房向导').click()");
  await wait("document.querySelector('.study-guide textarea')");
  await run(`{
    window.guideCalls=0;
    window.cyberStudy.ai.chatCurrent=async input=>{
      const ctx=JSON.parse(input.messages[0].content);
      if(input.employee!=='guide'||!ctx.question) throw Error('Invalid guide request');
      window.guideCalls++;
      if(window.guideCalls===1) {
        if(!ctx.catalog.includes('library.views') || ctx.evidence) throw Error('Invalid routing request');
        return {content:JSON.stringify({read:['library.views'],clarify:null})};
      }
      if(!ctx.evidence.some(e=>e.path.endsWith('shelfViews.js')) || !ctx.live.libraryViews.length || ctx.catalog) throw Error('Invalid evidence');
      return {content:'向导测试回答'};
    };
    const field=document.querySelector('.study-guide textarea');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,'书架首页有哪些页面？');
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }`);
  await click('.study-guide footer button');
  await wait("window.guideCalls===2 && document.querySelector('.study-guide [role=log]').textContent.includes('向导测试回答')");
  await click('.ai-modes button:first-child');
  await wait("!!document.querySelector('.snapshot-actions')");
  await run(`{
    window.snapshotRequests=[];
    window.cyberStudy.snapshots={read:async ()=>'模拟摘录'};
    window.cyberStudy.ai.chatCurrent=async input=>{
      window.snapshotRequests.push(input);
      return {content:'快照测试回答'};
    };
    window.dispatchEvent(new CustomEvent('cyber-snapshot-attachment',{detail:{saved:Promise.resolve('sample.md')}}));
  }`);
  await wait("!!document.querySelector('.snapshot-attachments') && !document.querySelector('.snapshot-actions button').disabled");
  if (await run("window.snapshotRequests.length")) throw Error('Attachment sent without user action');
  await click('.snapshot-actions button');
  await wait("document.querySelector('.expression-assistant [role=log]').textContent.includes('快照测试回答')");
  const request = await run("window.snapshotRequests[0]");
  const summary = JSON.parse(request.messages[0].content);
  if (request.employee !== 'snapshot' || !summary.question.includes('总结') ||
      summary.snapshots[0].text !== '模拟摘录' || summary.snapshots[0].name !== 'sample.md') throw Error('Missing default summary');
  const bounds = "JSON.stringify(document.querySelector('.expression-assistant textarea').getBoundingClientRect().toJSON())";
  const originalBounds = await run(bounds);
  const sendBounds = "JSON.stringify(document.querySelector('.expression-assistant footer button').getBoundingClientRect().toJSON())";
  const snapshotSend = await run(sendBounds);
  for (const employee of ['用量统计','书房向导','检索转换']) {
    await run(`[...document.querySelectorAll('.ai-modes button')].find(b=>b.textContent===${JSON.stringify(employee)}).click()`);
    await wait("!!document.querySelector('.expression-assistant textarea')");
    if (await run(bounds)!==originalBounds || await run(sendBounds)!==snapshotSend) throw Error(employee+' composer alignment');
  }
  // Drive the quick employee against a frozen mixed result set and a fake vision model.
  await run(`(async()=>{
    const {registerResultSource}=await import('/src/results/activeResults.js');
    const canvas=document.createElement('canvas');canvas.width=120;canvas.height=180;
    const photo=canvas.toDataURL();
    const diary={id:'frame-diary',photos:[photo,photo]};
    localStorage.setItem('cyber-study.space.v1.diary',JSON.stringify([diary]));
    registerResultSource('framing-test',()=>({priority:99999,matches:[{type:'diary',id:diary.id,record:diary},{type:'todo',id:'empty'}]}));
    window.framingCalls=0;
    window.cyberStudy.ai.chatCurrent=async input=>{
      const message=JSON.parse(input.messages[0].content);
      if(input.employee!=='framing'||!input.image.startsWith('data:image/jpeg;')||message.currentCrop.zoom!==1)throw Error('wrong vision request');
      window.framingCalls++;
      if(window.framingCalls===1)await new Promise(resolve=>window.releaseFraming=resolve);
      return {content:'\x60\x60\x60json\\n'+JSON.stringify({centerX:.5,centerY:.7,zoom:1})+'\\n\x60\x60\x60'};
    };
    [...document.querySelectorAll('.ai-modes button')].find(b=>b.textContent==='图片裁切').click();
  })()`);
  await wait("document.querySelector('.framing-panel')?.textContent.includes('图片数 2')");
  if (await run(sendBounds)!==snapshotSend) throw Error('Send buttons are not aligned');
  if (await run(bounds)!==originalBounds) throw Error('Crop textarea differs from snapshot textarea');
  await run(`{
    const input=document.querySelector('.framing-panel textarea');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,'主体居中');
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }`);
  await click('.framing-panel footer button[type=submit]');
  await wait('window.framingCalls===1');
  await shortcut();
  await run('window.releaseFraming()');
  const crops="JSON.parse(localStorage.getItem('cyber-study.space.v1.diary'))[0].photoCrops";
  await wait(`window.framingCalls===2 && ${crops}?.filter(Boolean).length===2`);
  await shortcut();
  await wait("!!document.querySelector('.framing-panel footer button:nth-child(2):enabled')");
  await click('.framing-panel footer button:nth-child(2)');
  await wait(`${crops}.every(x=>x===null)`);
  await wait("!!document.querySelector('.framing-panel footer button:nth-child(3):enabled')");
  await click('.framing-panel footer button:nth-child(3)');
  await wait(`window.framingCalls===2 && ${crops}.filter(Boolean).length===2`);
  await wait("document.querySelector('.framing-panel footer button:nth-child(3)').textContent==='应用'");
  await run(`{
    const input=document.querySelector('.framing-panel textarea');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,'裁切第二次');
    input.dispatchEvent(new Event('input',{bubbles:true}));
  }`);
  await click('.framing-panel footer button[type=submit]');
  await wait("document.querySelector('.framing-panel [role=log]').textContent.includes('裁切第二次') && !document.querySelector('.framing-panel [role=log]').textContent.includes('主体居中') && !document.querySelector('.framing-panel select')");
  await wait('window.framingCalls===4');
  await run("localStorage.setItem('cyber-study.ai-employee.snapshot','off')");
  await win.loadURL(win.webContents.getURL());
  await enterTeam();
  await wait("!document.querySelector('.ai-roster section:nth-child(2) input').checked");
  console.log('AI employee directory, workspaces, shortcut and persistence passed.');
}).catch(error => { console.error(error); process.exitCode = 1; }).finally(() => app.exit(process.exitCode || 0));
