import WorkspaceClear from '../WorkspaceClear.jsx';
import {useContext} from 'react';
import {EmployeeDescription} from '../EmployeeDescription.js';
import {useEffect,useRef,useState} from 'react';
import {useGuideManuscript} from './offline/useGuideManuscript.js';
import {translate as t,translateError,useLanguage} from '../../../i18n/index.js';
import {guideLive} from './structure.js';
import {readGuideState} from './pageState.js';
import {askGuide} from './workflow.js';

export default function Guide({open,guidePage,scopeId,guideTip,shortcuts}) {
  const introduction = useContext(EmployeeDescription);
  const language = useLanguage();
  const {library} = useGuideManuscript();
  const [target,setTarget] = useState('room');
  const [question,setQuestion] = useState('');
  const [turns,setTurns] = useState([]);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const pending = useRef(false);
  const mounted=useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const page = guidePage ?? target;
  async function send(event) {
    event.preventDefault();
    const request = question.trim();
    if (!request || pending.current) return;
    pending.current=true;setBusy(true);setError('');
    try {
      const ai=window.cyberStudy?.ai;
      if(!ai?.chatCurrent) throw Error(t('i18n.expressionDesktop'));
      const state=guidePage ? readGuideState(page,scopeId) : undefined;
      const {default:pack}=await import('virtual:guide-evidence');
      if(!mounted.current) return;
      const previous=turns.at(-1);
      const input={
        page:{view:page,surface:library.get(page)?.label ?? page,origin:guidePage?'foreground':'target',locale:language},
        question:request,state,tip:guideTip?.text?.slice(0,220),tipTopics:guideTip?.topics,
        tipProgress:guideTip?.progress,
        followUp:previous && previous.guideTip===guideTip ? {question:previous.question.slice(0,180),answer:previous.answer.slice(0,320)} : undefined
      };
      const answer=await askGuide({pack,input,translate:t,chat:ai.chatCurrent,active:()=>mounted.current,
        live:ids=>guideLive(ids,{foreground:Boolean(guidePage),scopeId,shortcuts})});
      if(mounted.current && answer) {
        setTurns(old=>[...old,{question:request,answer,guideTip}]);setQuestion('');
      }
    } catch (err) {setError(translateError(err.message));}
    finally {pending.current=false;setBusy(false);}
  }
  if (!open) return null;
  return <section className="crystal-expression study-guide">
    {guidePage ? <small>{t('i18n.currentView')} · {language==='en'?page:library.get(page)?.label ?? page}</small> :
      <label>{t('i18n.aiTargetPage')} <select value={target} disabled={busy} onChange={e=>{setTarget(e.target.value);setTurns([]);setQuestion('');setError('');}}>
        {[...library].filter(([id])=>id!=='global').map(([id,{label}])=><option key={id} value={id}>{language==='en'?id:label}</option>)}
      </select></label>}
    {guideTip && <small>{guideTip.text}</small>}
    <div className="expression-turns" role="log">{turns.map((turn,index)=><div key={index}><p>{turn.question}</p><div>{turn.answer}</div></div>)}</div>
    {error && <p role="alert">{error}</p>}
    <form onSubmit={send}><textarea aria-label={t('i18n.guideQuestion')} placeholder={introduction ?? t('i18n.guideQuestion')} value={question} maxLength={1200} readOnly={busy} onChange={e=>setQuestion(e.target.value)}/>
      <footer><button disabled={busy || !question.trim()}>{t(busy?'i18n.replying':'i18n.send')}</button><WorkspaceClear disabled={busy || !(turns.length || question || error)} onClick={()=>{setTurns([]);setQuestion('');setError('');}}/></footer>
    </form>
  </section>;
}
