import {EmployeeDescription} from '../features/ai/EmployeeDescription.js';
import {EmployeeAvatar} from '../features/ai/EmployeeAvatar.jsx';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {matchesShortcut,defaultChatKeys} from '../data/shortcuts.js';
import {translate as t} from '../i18n/index.js';
import {currentScope} from '../search/searchStore.js';
import {useEmployees,useEnabledEmployees} from '../features/ai/employees.jsx';
import {frontModal} from './frontModal.js';

function currentPage(){
 const modal=frontModal(),host=modal||document.fullscreenElement||document.body;
 const scope=currentScope(candidate=>!modal||candidate.searchHost?.()?.closest('dialog:modal')===modal);
 const surface=[...host.querySelectorAll('[data-tip-page]')].findLast(el=>!el.closest('[inert],[hidden]')&&el.checkVisibility());
 const guidePage=surface?.querySelector('.employee-settings') ? 'ai-settings' : (modal?.dataset.tipPage || surface?.dataset.tipPage || (modal ? 'dialog' : 'room'));
 const page=[guidePage,scope?.id,scope?.entityView,scope?.textOnly,surface?.dataset.tipPage,surface?.querySelector('.feature-body')?.dataset.scrollMemory];
 return {host,guidePage,scopeId:scope?.id,key:JSON.stringify(page)};
}

export default function AIWindow({shortcuts,viewKey,showLauncher,bookCount}){
 const [page,setPage]=useState(currentPage),[open,setOpen]=useState(false),[mode,setMode]=useState('snapshot');
 const [tip,setTip]=useState(null);
 const panel=useRef(),drag=useRef(),origin=useRef();
 useLayoutEffect(()=>{
   const sync=()=>{const next=currentPage();setPage(old=>old.key===next.key&&old.host===next.host?old:next);};
   const observer=new MutationObserver(records=>{
     if(records.some(r=>r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches('dialog,[data-tip-page],.employee-settings')||n.querySelector('dialog,[data-tip-page],.employee-settings')))))sync();
   });
   observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-tip-page','data-scroll-memory','open','inert','hidden']});
   window.addEventListener('cyber-search-scope-changed',sync);document.addEventListener('fullscreenchange',sync);sync();
   return ()=>{observer.disconnect();window.removeEventListener('cyber-search-scope-changed',sync);document.removeEventListener('fullscreenchange',sync);};
 },[viewKey]);
 function close(){setTip(null);setOpen(false);if(origin.current?.isConnected)origin.current.focus({preventScroll:true});}
 function toggle(){if(open)close();else{origin.current=document.activeElement;setOpen(true);}}
 useEffect(()=>{
   const key=e=>{if(!matchesShortcut(e,shortcuts?.openAI))return;e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)toggle();};
   window.addEventListener('keydown',key,true);return ()=>window.removeEventListener('keydown',key,true);
 },[open,shortcuts]);
 function start(e){
   if(e.button!==0||e.target.closest('button,.ai-modes'))return;
   const rect=panel.current.getBoundingClientRect();
   drag.current={x:e.clientX-rect.left,y:e.clientY-rect.top};
   e.currentTarget.setPointerCapture(e.pointerId);
 }
 function move(e){
   if(!drag.current)return;
   const el=panel.current;
   const x=Math.max(0,Math.min(innerWidth-el.offsetWidth,e.clientX-drag.current.x));
   const y=Math.max(0,Math.min(innerHeight-el.offsetHeight,e.clientY-drag.current.y));
   el.style.left=x+'px';el.style.top=y+'px';el.style.right='auto';
   el.style.maxWidth='calc(100vw - '+x+'px)';el.style.maxHeight='calc(100dvh - '+y+'px)';
 }
 useEffect(()=>{
   const fit=()=>{const el=panel.current;if(!el?.style.left)return;el.style.left='';el.style.right='';el.style.top='';el.style.maxWidth='';el.style.maxHeight='';};
   window.addEventListener('resize',fit);return ()=>window.removeEventListener('resize',fit);
 },[]);
 const employees=useEmployees();
 const enabled=useEnabledEmployees(employees);
 useEffect(()=>{
   if (!enabled.some(employee=>employee.id==='guide')) return;
   const ask=event=>{
     origin.current=document.activeElement;
     setTip({pageKey:page.key,text:event.detail.text,topics:event.detail.topics,progress:event.detail.progress});
     setMode('guide');setOpen(true);
   };
   window.addEventListener('cyber-ask-guide',ask);
   return ()=>window.removeEventListener('cyber-ask-guide',ask);
 },[enabled,page.key]);
 const selected=enabled.find(employee=>employee.id===mode)??enabled[0];
 useEffect(()=>{if(open&&!selected)panel.current?.focus();},[open,selected]);
 useLayoutEffect(()=>{
   if(open) panel.current?.querySelector('.ai-modes [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
 },[open,selected?.id,page.host]);
 return createPortal(<>
   {showLauncher&&<button className="ai-rail-button" type="button" title={[t('i18n.openAIWindow'),shortcuts?.openAI?.join(' / ')].filter(Boolean).join(' · ')} aria-expanded={open} onClick={toggle}>AI</button>}
   <section hidden={!open} tabIndex={-1} ref={panel} className="expression-assistant" role="dialog" aria-label="AI"
     onKeyDown={e=>{
       if(e.target.tagName==='TEXTAREA' && !e.defaultPrevented && !e.nativeEvent.isComposing && e.keyCode!==229 &&
          matchesShortcut(e,shortcuts?.sendMessage??defaultChatKeys.sendMessage)){
         e.preventDefault();e.stopPropagation();e.target.form?.requestSubmit();return;
       }
       if(e.key==='Escape'&&!e.nativeEvent.isComposing){e.stopPropagation();close();}}}>
     <header onPointerDown={start} onPointerMove={move} onLostPointerCapture={()=>{drag.current=null;}}>
       <span className="ai-drag-handle" aria-hidden="true" />
       <div className="ai-modes">{enabled.map(employee=><button type="button" key={employee.id} aria-pressed={selected===employee} onClick={()=>setMode(employee.id)}><EmployeeAvatar employee={employee}/>{t('i18n.employee.'+employee.id)}</button>)}</div>
       <button aria-label={t('i18n.close')} onClick={close}>×</button>
     </header>
     {!selected&&<p>{t('i18n.enableInCrystal')}</p>}
     <EmployeeDescription.Provider value={selected ? t('i18n.employee.'+selected.id+'.description') : null}>
     {enabled.map(({id,Quick})=><Quick key={JSON.stringify([viewKey,page.key,id])} bookCount={bookCount} guidePage={page.guidePage} guideTip={id==='guide' && tip?.pageKey===page.key ? tip : undefined} scopeId={page.scopeId} shortcuts={shortcuts} open={open&&selected?.id===id} onClose={close}/>)}
     </EmployeeDescription.Provider>
   </section>
 </>,page.host);
}
