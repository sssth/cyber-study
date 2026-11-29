import {useEffect, useRef, useState} from 'react';
import {translate as t, translateError} from '../../i18n/index.js';

function ModelRow({id, models, disabled, changeModel, testModel}) {
  const [editing,setEditing] = useState(false);
  const [name,setName] = useState(id);
  function startEditing() {
    if (disabled) return;
    setName(id);
    setEditing(true);
  }
  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    const model = name.trim();
    if (model === id || await changeModel(id,model)) setEditing(false);
  }
  return <li>
    {editing ? <form className="model-rename" onSubmit={submit}
      onDoubleClick={event=>{if (!disabled && !event.target.closest('button')) setEditing(false);}} onKeyDown={event=>{
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (!event.repeat && !event.nativeEvent.isComposing) event.currentTarget.requestSubmit();
      }
    }}>
      <input autoFocus required aria-label={t('i18n.modelId')} value={name} onChange={event=>{
        const value = event.target.value;
        const model = value.trim();
        event.target.setCustomValidity(!model || (model !== id && models.includes(model)) ? t('i18n.uniqueModelId') : '');
        setName(value);
      }}/>
      <button type="submit" disabled={disabled}>{t('i18n.save')}</button>
      <button type="button" disabled={disabled} onClick={()=>changeModel(id,null)}>{t('i18n.delete')}</button>
    </form> : <>
      <span role="button" tabIndex={disabled ? -1 : 0} aria-disabled={disabled}
        aria-label={t('i18n.edit') + ' ' + id} title={id}
        onDoubleClick={startEditing} onKeyDown={event=>{
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            startEditing();
          }
        }}>{id}</span>
      <button disabled={!testModel || disabled} onClick={()=>testModel(id)}>{t('i18n.aiTest')}</button>
    </>}
  </li>;
}

function Provider({provider, save, saving}) {
  const [key, setKey] = useState('');
  const [storedKey,setStoredKey] = useState('');
  const [reading,setReading] = useState(true);
  const [modelName,setModelName] = useState('');
  const [visible, setVisible] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState('');
  const keyChanged = key.trim() !== storedKey;
  useEffect(()=>{
    let active = true;
    async function loadKey() {
      try {
        const value = await window.cyberStudy.ai.providerKey(provider.id);
        if (active) { setKey(value); setStoredKey(value); }
      } catch (error) {
        if (active) setResult(translateError(error.message));
      } finally {
        if (active) setReading(false);
      }
    }
    loadKey();
    return ()=>{active=false;};
  }, [provider.id]);
  async function changeModel(previous, name) {
    if (await save({action:'model',provider:provider.id,previous,model:name})) {
      if (previous === null) setModelName('');
      setResult('');
      return true;
    }
    return false;
  }
  const keyRevision = useRef(0);
  async function editKey(value) {
    const revision = ++keyRevision.current;
    setKey(value);
    setResult('');
    if (await save({action:'key', provider:provider.id, apiKey:value}) && revision === keyRevision.current) {
      setStoredKey(value.trim());
    }
  }
  async function test(model) {
    setTesting(true);
    setResult('');
    try {
      const reply = await window.cyberStudy.ai.testModel({provider:provider.id, model});
      setResult(model + ' · ' + t('i18n.aiTestPassed', reply.elapsedMs));
    } catch (error) { setResult(translateError(error.message)); }
    finally { setTesting(false); }
  }
  return <article>
    <h4>{provider.name}</h4>
    <div className="provider-key">
      <label>API Key<input type={visible ? 'text' : 'password'} autoComplete="off" spellCheck={false}
        value={key} disabled={saving || testing || reading} onChange={e=>editKey(e.target.value)}/></label>
      <button type="button" aria-pressed={visible} disabled={reading || saving} onClick={()=>setVisible(value=>!value)}>{t(visible ? 'i18n.aiMask' : 'i18n.aiReveal')}</button>
    </div>
    <h5>{t('i18n.availableModels')}</h5>
    <ul className="model-list">{provider.models.map(id=><ModelRow key={id} id={id} models={provider.models}
      disabled={saving || testing} changeModel={changeModel} testModel={provider.hasApiKey && !keyChanged ? test : null}/>)}</ul>
    {!provider.models.length && <p>{t('i18n.aiNoModels')}</p>}
    <form className="model-edit" onSubmit={e=>{e.preventDefault();changeModel(null,modelName);}}>
      <label>{t('i18n.modelId')}<input value={modelName} onChange={e=>setModelName(e.target.value)} disabled={saving || testing}/></label>
      <button disabled={saving || testing || !modelName.trim() || provider.models.includes(modelName.trim())}>{t('i18n.add')}</button>
    </form>
    {testing && <p role="status">{t('i18n.aiTesting')}</p>}
    {result && <p role="status">{result}</p>}
  </article>;
}

export default function AISettings({employees}) {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(()=>{
    let active = true;
    const ai = window.cyberStudy?.ai;
    if (!ai) { setError(t('i18n.expressionDesktop')); return; }
    ai.getSettings().then(value=>{if (active) setSettings(value);},
      failure=>{if (active) setError(translateError(failure.message));});
    return ()=>{active=false;};
  }, []);
  const writes = useRef(Promise.resolve());
  async function save(change) {
    const lockControls = change.action !== 'key';
    if (lockControls) setSaving(true);
    setError('');
    try {
      const write = writes.current.then(()=>window.cyberStudy.ai.update(change));
      writes.current = write.catch(()=>{});
      setSettings(await write);
      setError('');
      return true;
    } catch (failure) { setError(translateError(failure.message)); return false; }
    finally { if (lockControls) setSaving(false); }
  }
  return <div className="employee-settings">
    {error && <p role="alert">{error}</p>}
    {!settings && !error && <p role="status">{t('i18n.loading')}</p>}
    {settings && <>
      <section><h3>{t('i18n.aiProviders')}</h3>
        <div className="provider-grid">{settings.providers.map(provider=>
          <Provider key={provider.id} provider={provider} saving={saving} save={save}/>)}</div>
      </section>
      <section><h3>{t('i18n.aiAssignments')}</h3>
        {employees.map(({id})=>{
          const target = settings.assignments[id];
          return <label className="employee-assignment" key={id}>{t('i18n.employee.' + id)}
            <select disabled={saving} value={target ? JSON.stringify([target.provider,target.model]) : ''}
              onChange={event=>{
                const [provider,model] = JSON.parse(event.target.value);
                save({action:'assignment', employee:id, target:{provider,model}});
              }}>
              {!target && <option value="" disabled hidden>{t('i18n.chooseEmployeeModel')}</option>}
              {settings.providers.map(p=><optgroup label={p.name} key={p.id}>
                {p.models.map(model=><option key={model} value={JSON.stringify([p.id,model])}>{p.name} / {model}</option>)}
              </optgroup>)}
            </select>
          </label>;
        })}
      </section>
    </>}
  </div>;
}
