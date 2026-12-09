import WorkspaceClear from '../WorkspaceClear.jsx';
import {useContext} from 'react';
import {EmployeeDescription} from '../EmployeeDescription.js';
import {useEffect,useState,useSyncExternalStore} from 'react';
import {translate as t} from '../../../i18n/index.js';
import {currentResultInput} from '../../../results/activeResults.js';
import {picturesFor} from './pictures.js';
import {history,isBusy,subscribe,restoreHistory,send,replay,clearHistory} from './session.js';

import {matchesShortcut,defaultChatKeys} from '../../../data/shortcuts.js';

export default function Framing({open,shortcuts}) {
  return open ? <Panel shortcuts={shortcuts}/> : null;
}
function Panel({shortcuts}) {
  const introduction = useContext(EmployeeDescription);
  const [entities] = useState(()=>{
    const input = currentResultInput('framing');
    if (!input || input.blocked || input.loading || input.plain) return [];
    return [...new Map(input.entities.filter(e=>e?.id && !e.deletedAt).map(e=>[e.type+':'+e.id,e])).values()];
  });
  const [pictures,setPictures] = useState(null), [error,setError] = useState('');
  const [request,setRequest] = useState('');
  const batch = useSyncExternalStore(subscribe,history);
  const busy = isBusy();
  useEffect(()=>{
    let active = true;
    async function refresh() {
      try {
        await restoreHistory();
        const next = await picturesFor(entities);
        if (active) {setPictures(next);setError('');}
      } catch (err) {if (active) setError(err.message);}
    }
    if (!busy) refresh();
    return ()=>{active=false;};
  },[entities,busy]);
  const items = batch?.items ?? [];
  const count = state=>items.filter(item=>item.state===state).length;
  const errors = [...new Set(items.map(item=>item.error).filter(Boolean))];
  const canSend = !busy && pictures?.length && request.trim();
  return <div className="framing-panel">
    <small>{t('frame.entities')} {entities.length}　{t('frame.pictures')} {pictures?.length ?? '…'}</small>
    <div className="expression-turns" role="log">
      {batch && <div>
        <p>{batch.request}</p>
        <p role="status">{t('frame.processed')} {items.length-count('pending')}/{items.length} · {t('frame.applied')} {count('applied')} · {t('frame.skipped')} {count('skipped')} · {t('frame.failed')} {count('failed')}</p>
        {errors.map(message=><p role="alert" key={message}>{message}</p>)}
      </div>}
      {error && <p role="alert">{error}</p>}
      <span/>
    </div>
    <form onSubmit={e=>{
      e.preventDefault();
      if (canSend) send(request.trim(),pictures);
    }}>
      <textarea rows={3} aria-label={t('frame.request')} placeholder={introduction ?? t('frame.request')} value={request}
        readOnly={busy} onChange={e=>setRequest(e.target.value)} onKeyDown={e=>{
          if (!e.nativeEvent.isComposing && e.keyCode!==229 && matchesShortcut(e,shortcuts?.sendMessage??defaultChatKeys.sendMessage)) {
            e.preventDefault();e.stopPropagation();e.currentTarget.form.requestSubmit();
          }
        }}/>
      <footer>
        <button type="submit" disabled={!canSend}>{t('i18n.expressionSend')}</button>
        <button type="button" disabled={busy || !count('applied')} onClick={()=>replay(batch,true)}>{t('frame.undo')}</button>
        <button type="button" disabled={busy || !count('undone')} onClick={()=>replay(batch,false)}>{t('i18n.expressionApply')}</button>
        <WorkspaceClear disabled={busy || !(batch || request || error)} onClick={async()=>{
          try {await clearHistory();setRequest('');setError('');} catch(err){setError(err.message);}
        }}/>
      </footer>
    </form>
  </div>;
}
