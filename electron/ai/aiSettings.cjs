const fs = require('node:fs');
const path = require('node:path');
const { app, safeStorage, shell } = require('electron');
const { employeeSystem } = require('./employeePrompts.cjs');
const { listProviders, chat } = require('./aiChat.cjs');

function settingsPath() {
  return path.join(app.isPackaged ? app.getPath('userData') : path.resolve(__dirname, '../..'), 'ai-settings.json');
}

const templateFile = path.resolve(__dirname, '../../src/features/ai/team.example.json');
function teamFile() {
  return app.isPackaged ? path.join(app.getPath('userData'),'ai','team.json')
    : path.join(path.dirname(templateFile),'team.json');
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), {recursive:true});
  const temp = file + '.' + require('node:crypto').randomUUID();
  try {
    fs.writeFileSync(temp, JSON.stringify(value,null,2) + '\n', {mode:0o600, flag:'wx'});
    fs.renameSync(temp,file);
  } finally { fs.rmSync(temp,{force:true}); }
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file,'utf8')); }
  catch { throw Error('无法读取 ' + path.basename(file) + '，请检查文件格式。'); }
}

function initialize() {
  const file = settingsPath();
  if (!fs.existsSync(file)) {
    const legacy = path.join(app.getPath('userData'),'ai-settings.json');
    writeJson(file,readJson(!app.isPackaged && fs.existsSync(legacy) ? legacy : path.resolve(__dirname,'../../ai-settings.example.json')));
  }
}

function read() {
  const file = settingsPath();
  const root = readJson(file);
  const roster = teamFile();
  const pending = roster + '.pending';
  if (fs.existsSync(pending)) {
    const {availableModels, team} = readJson(pending);
    root.availableModels = availableModels;
    writeJson(file,root);
    writeJson(roster,team);
    fs.unlinkSync(pending);
  }
  let team;
  if (fs.existsSync(roster)) team = readJson(roster);
  else {
    team = readJson(templateFile);
    const catalog = availableModels(root);
    const first = listProviders().find(p=>catalog[p.id]?.length);
    for (const [id,entry] of Object.entries(team)) {
      if (id === 'framing') continue;
      const old = root.employees?.[id] ?? root.current;
      const target = old ?? entry;
      if (catalog[target.provider]?.includes(target.model)) Object.assign(entry,{provider:target.provider,model:target.model});
      else Object.assign(entry,{provider:first?.id ?? null, model:first ? catalog[first.id][0] : null});
    }
    writeJson(roster,team);
  }
  if (!Object.hasOwn(team,'framing')) {
    team.framing = readJson(templateFile).framing;
    writeJson(roster,team);
  }
  if (!Object.hasOwn(team,'guide')) {
    team.guide = {...readJson(templateFile).guide,provider:team.snapshot?.provider ?? null,model:team.snapshot?.model ?? null};
    writeJson(roster,team);
  }
  if (!Object.hasOwn(team,'usage')) {
    team.usage = {...readJson(templateFile).usage, provider:team.snapshot?.provider ?? null, model:team.snapshot?.model ?? null};
    writeJson(roster,team);
  }
  if ('current' in root || 'employees' in root || !('availableModels' in root)) {
    root.availableModels = availableModels(root);
    delete root.employees;
    delete root.current;
    delete root._模型参考;
    delete root._说明;
    writeJson(file,root);
  }
  return {root,team};
}

function availableModels(state) {
  if (Object.hasOwn(state, 'availableModels')) return state.availableModels ?? {};
  const catalog = {};
  for (const {id} of listProviders()) {
    const models = new Set();
    const add = value => { if (typeof value === 'string' && value.trim()) models.add(value.trim()); };
    for (const list of [state._模型参考?.[id], state.providers?.[id]?.models])
      if (Array.isArray(list)) list.forEach(add);
    for (const target of [state.current, ...Object.values(state.employees ?? {})])
      if (target?.provider === id) add(target.model);
    catalog[id] = [...models];
  }
  return catalog;
}

function describe(state = read()) {
  const catalog = state.root.availableModels;
  const providers = listProviders().map(({id,name}) => {
    const entry = state.root.providers?.[id];
    const models = Array.isArray(catalog[id]) ? [...new Set(catalog[id].filter(m => typeof m === 'string' && m.trim()).map(m=>m.trim()))] : [];
    return {id,name,models,hasApiKey:Boolean(entry?.apiKey?.trim() || entry?.key)};
  });
  function listed(target) {
    const model = typeof target?.model === 'string' && target.model.trim();
    return providers.some(p=>p.id===target?.provider && p.models.includes(model)) ? {provider:target.provider,model} : null;
  }
  const assignments = {};
  for (const [id,entry] of Object.entries(state.team)) {
    const target = listed(entry);
    if (target) assignments[id] = target;
  }
  return {providers, assignments, roster:Object.entries(state.team).map(([id,{category}])=>({id,category}))};
}

function editModels(state, {provider, previous, model}) {
  const entry = describe(state).providers.find(p=>p.id===provider);
  if (!entry || (previous !== null && !entry.models.includes(previous))) throw Error('请选择配置文件中的模型。');
  const name = typeof model === 'string' ? model.trim() : null;
  if (model !== null && (!name || (name !== previous && entry.models.includes(name)))) throw Error('请输入唯一的模型 ID。');
  if (previous === null && !name) throw Error('请输入唯一的模型 ID。');
  const before = describe(state).assignments;
  state.root.availableModels[provider] = previous === null ? [...entry.models, name]
    : entry.models.flatMap(id => id !== previous ? [id] : name ? [name] : []);
  const matches = target => target?.provider === provider && target.model?.trim() === previous;
  for (const [id,target] of Object.entries(before)) {
    if (!matches(target)) continue;
    Object.assign(state.team[id],name ? {provider,model:name} : {provider:null,model:null});
  }
}

function validateTarget(state, target) {
  const provider = describe(state).providers.find(p => p.id === target?.provider);
  if (!provider?.models.includes(target.model)) throw Error('请选择配置文件中的模型。');
  return {provider:provider.id, model:target.model};
}

function update(input) {
  const state = read();
  const originalTeam = JSON.stringify(state.team);
  if (input.action === 'model') editModels(state, input);
  else if (input.action === 'key') {
    if (!listProviders().some(p => p.id === input.provider) || typeof input.apiKey !== 'string')
      throw Error('请输入该厂商的 API Key。');
    state.root.providers ??= {};
    const entry = state.root.providers[input.provider] ??= {};
    entry.apiKey = input.apiKey.trim();
    delete entry.key;
  } else if (input.action === 'assignment' && Object.hasOwn(state.team,input.employee)) {
    Object.assign(state.team[input.employee],validateTarget(state,input.target));
  } else throw Error('无效的 AI 配置。');
  const result = describe(state);
  if (input.action === 'assignment') writeJson(teamFile(),state.team);
  else if (JSON.stringify(state.team) !== originalTeam) {
    const pending = teamFile() + '.pending';
    writeJson(pending,{availableModels:state.root.availableModels,team:state.team});
    writeJson(settingsPath(),state.root);
    writeJson(teamFile(),state.team);
    fs.unlinkSync(pending);
  } else writeJson(settingsPath(),state.root);
  return result;
}

function providerKey(provider, state = read()) {
  if (!listProviders().some(p=>p.id===provider)) throw Error('请选择支持的 AI 厂商。');
  const entry = state.root.providers?.[provider];
  return entry?.apiKey?.trim() || (entry?.key && safeStorage.decryptString(Buffer.from(entry.key, 'base64'))) || '';
}

function request(state, target, messages, system, onText, image, employee, phase) {
  const key = providerKey(target.provider, state);
  if (!key) throw new Error('请在 AI 参数配置中填写该厂商的 API Key。');
  const purpose = employee === 'guide' && ['route','answer'].includes(phase) ? 'guide-'+phase : employee ? 'chat' : 'model-test';
  return chat({ ...target, messages, system, image, employee, purpose, apiKey:key }, fetch, onText);
}

function chatCurrent({messages, system, employee, image, phase}, onText) {
  const state = read();
  const {assignments} = describe(state);
  const target = assignments[employee ?? 'snapshot'];
  if (!target) throw Error('请先为员工选择可用模型。');
  const id = employee ?? 'snapshot';
  return request(state, target, messages, employeeSystem(id, system), onText, id === 'framing' ? image : undefined, id, phase);
}

async function testModel(input) {
  const state = read();
  const target = validateTarget(state, input);
  const start = performance.now();
  await request(state, target, [{role:'user', content:'Reply only with OK.'}]);
  return {elapsedMs:Math.round(performance.now() - start)};
}

function revealSettingsFile() {
  initialize();
  shell.showItemInFolder(settingsPath());
}

module.exports = { initialize, describe, providerKey, update, testModel, chatCurrent, revealSettingsFile };
