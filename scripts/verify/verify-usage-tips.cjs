const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'study-usage-tips-')));

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1200, height: 840, webPreferences: { backgroundThrottling: false } });
  win.webContents.on('console-message', event => { if (event.level === 'error') console.error(event.message); });
  const run = source => win.webContents.executeJavaScript(source);
  async function wait(source) {
    for (let attempt = 0; attempt < 900; attempt++) {
      if (await run(source)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw Error('Not observed: ' + source + '\n' + await run('document.body.innerText.slice(0, 500)'));
  }
  const click = selector => run('document.querySelector(' + JSON.stringify(selector) + ').click()');
  const buttons = "[...document.querySelectorAll('#room-interactions button')]";
  async function openFilm() {
    await click('.interaction-menu > button');
    await run(buttons + ".find(b => b.textContent === '影碟机').click()");
  }
  const tipText = "document.querySelector('.usage-tip p')?.textContent";
  const url = new URL('/tests/ui/usage-tips.html', process.env.STUDY_TEST_URL || 'http://127.0.0.1:5173').href;
  await win.loadURL(url);
  await wait("document.querySelector('.usage-tip') && document.querySelector('.interaction-menu > button')");
  const homeTools = "!!document.querySelector('.command-toolbar-toggle') && !!document.querySelector('.ai-rail-button')";
  await wait(homeTools);
  await click('.interaction-menu > button');
  await run(buttons + ".find(b => b.textContent === '画质与流畅度').click()");
  await wait("!!document.querySelector('#graphics-title')");
  await run("document.body.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}))");
  await wait(homeTools + " && !document.querySelector('#room-interactions')");
  const toggleSearch = () => click('#page-command-buttons button:first-child');
  await toggleSearch();
  await wait("!!document.querySelector('.unified-search')");
  await toggleSearch();
  await wait(homeTools + " && !document.querySelector('.unified-search')");
  await openFilm();
  await wait(tipText + " === '首条示例'");
  await run(`window.packets=[];window.cyberStudy.ai={chatCurrent:async input=>{
    window.packets.push(JSON.parse(input.messages[0].content));
    return {content:input.phase==='route'?'{"read":[],"clarify":"哪一条？"}':'模拟完成'};
  }};true`);
  await click('.usage-tip-guide');
  await wait("document.querySelector('.study-guide textarea')");
  if(await run('window.packets.length')) throw Error('Opening a tip sent a model request');
  // Change both search and selection after opening the guide.
  await run(`(async()=>{
    const {registerResultSource,resultEntities}=await import('/src/results/activeResults.js');
    const {selectResults,clearSelection}=await import('/src/entities/entitySelection.js');
    const {setSearch}=await import('/src/search/searchStore.js');
    setSearch('movie',{query:'title:PRIVATE_QUERY',filters:{}});
    const matches=resultEntities('movie',[1,2].map(id=>({id:'PRIVATE_ID'+id,title:'PRIVATE_TITLE'})));
    const unregister=registerResultSource({},()=>({scopeId:'movie',priority:999,matches,guideState:()=>({secret:'PRIVATE_VALUE'})}));
    selectResults(false);
    window.cleanupGuide=()=>{clearSelection();unregister();setSearch('movie',{query:'',filters:{}})};
    const field=document.querySelector('.study-guide textarea');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,'这个怎么操作？');
    field.dispatchEvent(new Event('input',{bubbles:true}));
  })()`);
  await click('.study-guide footer button');
  await wait("window.packets.length===2 || document.querySelector('.study-guide [role=alert]') || document.querySelector('.study-guide [role=log]').textContent");
  const packets=await run('window.packets');
  if(packets.length!==2 || packets.some(p=>p.page.view!=='movie' || p.tip!=='首条示例' || p.tipProgress?.visit!==1 ||
    p.tipTopics?.[0]!=='common.bulk'||p.state.selectedCount!==2||!p.state.allSelected||p.state.resultCount!==2||
    !p.state.hasFilter||!p.state.sharedFields?.includes('title')||JSON.stringify(p).includes('PRIVATE_')))
    throw Error('Unexpected guide context '+JSON.stringify(packets.map(p=>[p.page,p.state,p.tipTopics])));
  await run('window.cleanupGuide()');
  await click('.expression-assistant header > button');
  const coords = "['.usage-tip', '.command-toolbar-toggle'].map(s => document.querySelector(s).getBoundingClientRect().top).join(',')";
  const initial = JSON.stringify(await run(coords));
  await click('.command-toolbar-toggle');
  await wait(coords + ' === ' + initial);
  await click('.command-toolbar-toggle');
  await click('.usage-tip-toggle');
  await wait("!document.querySelector('.usage-tip p') && document.querySelector('.command-toolbar-toggle').getAttribute('aria-expanded') === 'true'");
  await click('.usage-tip-toggle');
  await wait(tipText + " === '首条示例'");
  await click('.usage-tip-next');
  await wait(coords + ' === ' + initial);
  await wait(tipText + "?.startsWith('第二条示例')");
  await run("[...document.querySelectorAll('.command-toolbar button')].find(b => b.textContent === '新建').click()");
  await wait("document.querySelector('.edit-sidebar[open]') && !document.querySelector('.usage-tip')");
  await click('.edit-sidebar[open] header button');
  await wait(tipText + "?.startsWith('第二条示例')");
  await click('.feature-overlay .display-close');
  await wait("!!document.querySelector('.interaction-menu > button')");
  await openFilm();
  await wait(tipText + " === '第三条示例'");
  await wait("document.querySelector('.usage-tip').getBoundingClientRect().top > document.querySelector('.command-toolbar').getBoundingClientRect().bottom");
  win.setContentSize(800, 450);
  await wait("document.querySelector('.usage-tip').getBoundingClientRect().top > document.querySelector('.command-toolbar').getBoundingClientRect().bottom && innerHeight === 450");
  for (const [lang, label] of [['en', 'Ask guide'], ['zh-CN', '问向导']]) {
    await run(`import('/src/i18n/index.js').then(m => m.setLanguage('${lang}'))`);
    await wait(`document.querySelector('.usage-tip header .usage-tip-next + .usage-tip-guide')?.textContent === '${label}'`);
    if (!await run(`(() => {
      const header = document.querySelector('.usage-tip header');
      const items = [...header.children];
      const toggle = header.querySelector('.usage-tip-toggle');
      const toolbarWidth = parseFloat(getComputedStyle(toggle).getPropertyValue('--command-toolbar-width'));
      return toggle.offsetWidth === toolbarWidth - 10 && header.scrollWidth <= header.clientWidth &&
        items.every(item => {
          const range = document.createRange();
          range.selectNodeContents(item);
          return range.getClientRects().length === 1 && item.scrollWidth <= item.clientWidth;
        });
    })()`)) throw Error('Usage tip header overflow: ' + lang);
  }
  win.setContentSize(1200, 840);
  await click('.feature-overlay .display-close');
  await click('.interaction-menu > button');
  await click('#room-interactions [aria-label="使用建议"]');
  await win.loadURL(url);
  await wait("!!document.querySelector('.interaction-menu > button')");
  await openFilm();
  await wait("document.querySelector('[data-tip-page=movie]') && !document.querySelector('.usage-tip')");
  await click('.feature-overlay .display-close');
  await click('.interaction-menu > button');
  await click('#room-interactions [aria-label="使用建议"]');
  await run(buttons + ".find(b => b.textContent === '影碟机').click()");
  await wait(tipText + " === '全局示例'");
  await click('.feature-overlay .display-close');
  await click('.interaction-menu > button');
  await click('#room-interactions [aria-label="功能按键"]');
  await win.loadURL(url);
  await wait("!!document.querySelector('.interaction-menu > button')");
  await openFilm();
  await wait("!!document.querySelector('.usage-tip') && !document.querySelector('.command-toolbar')");
  await click('.feature-overlay .display-close');
  await click('.interaction-menu > button');
  await click('#room-interactions [aria-label="功能按键"]');
  await run(buttons + ".find(b => b.textContent === '影碟机').click()");
  await wait("!!document.querySelector('.command-toolbar-toggle')");
  async function verifyEdge() {
    const hidden = "getComputedStyle(document.querySelector('.command-toolbar')).visibility === 'hidden' && !document.querySelector('.usage-tip')";
    await wait("!!document.querySelector('[data-immersive-tools=hidden]') && " + hidden);
    await run("document.dispatchEvent(new PointerEvent('pointermove', {clientX: innerWidth - 1, clientY: innerHeight / 2}))");
    await wait("getComputedStyle(document.querySelector('.command-toolbar')).visibility === 'visible' && !!document.querySelector('.usage-tip')");
    await run("document.dispatchEvent(new PointerEvent('pointermove', {clientX: 40, clientY: 40}))");
    await wait(hidden);
  }
  const fixtures = new URL('.', url).href;
  await win.loadURL(fixtures + 'content-interactions.html?feature=typewriter');
  await wait("!!document.querySelector('.copying-work-card')");
  await click('.copying-work-card');
  await verifyEdge();
  await win.loadURL(fixtures + 'navigation-transitions.html');
  await wait("typeof window.openPreviewBook === 'function'");
  await run('window.openPreviewBook()');
  await wait("!!document.querySelector('.reading-mode')");
  await win.webContents.executeJavaScript("[...document.querySelectorAll('button')].find(b => b.textContent === '全屏阅读').click()", true);
  await verifyEdge();
  console.log('USAGE_TIPS_PASS');
  app.quit();
}).catch(error => { console.error(error); app.exit(1); });
