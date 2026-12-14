const {app, BrowserWindow} = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const {tmpdir} = require('node:os');
const assert = require('node:assert/strict');

app.setPath('userData', fs.mkdtempSync(path.join(tmpdir(), 'study-page-back-')));
app.whenReady().then(async () => {
  const win = new BrowserWindow({show:false, webPreferences:{backgroundThrottling:false}});
  const run = code => win.webContents.executeJavaScript(code);
  async function wait(condition) {
    for (let i=0; i<100; i++) {
      if (await run(condition)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw Error(condition+' '+await run('document.body.innerText.slice(0,300)'));
  }
  const load = suffix => win.loadURL(new URL('/tests/ui/content-interactions.html'+suffix, process.env.STUDY_TEST_URL).href);
  // Observe the event before any native dialog default or page unmount.
  const escape = "document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))";
  await load('?feature=memo');
  await wait("!!document.querySelector('.memo-board')");
  for (const mode of ['edit','relate']) {
    const toggle = "window.dispatchEvent(new Event('cyber-toggle-"+mode+"'))";
    await run(toggle);
    await wait("document.body.dataset.commandTarget==='"+mode+"'");
    await run(escape);
    assert.equal(await run('document.body.dataset.commandTarget'),mode);
    await run(toggle);
  }
  await load('');
  const shelf = "[...document.querySelectorAll('button')].find(b=>b.textContent==='展示书架一')";
  await wait('!!'+shelf);
  await run(shelf+'.click()');
  await wait("!!document.querySelector('.display-shelf-stage')");
  await run("document.querySelector('.display-shelf-stage').dispatchEvent(new MouseEvent('dblclick',{bubbles:true,button:0,detail:2}))");
  await wait("!!document.querySelector('dialog.edit-sidebar[open]')");
  assert.equal(await run(escape),true);
  await run("window.dispatchEvent(new Event('cyber-toggle-create'))");
  await wait("!!document.querySelector('[data-content-command-dialog][open], [data-selecting]')");
  await run(`(async()=>{
    const {translate}=await import('/src/i18n/index.js');
    const label=translate('i18n.chooseBooksFromTheLibrary');
    [...document.querySelectorAll('[data-content-command-dialog] button')].find(b=>b.textContent===label)?.click();
  })()`);
  await wait("!!document.querySelector('[data-selecting] .shelf-read')");
  await run("document.querySelector('.shelf-read').click()");
  await wait("!!document.querySelector('[data-local-selection]')");
  assert.equal(await run(escape),true);
  assert.ok(await run("!!document.querySelector('[data-local-selection]')"));
  console.log('PAGE_BACK_PASS');
  app.quit();
}).catch(error => {console.error(error);app.exit(1)});
