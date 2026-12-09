import WorkspaceClear from './WorkspaceClear.jsx';
import {useContext} from 'react';
import {EmployeeDescription} from './EmployeeDescription.js';
import {useRef,useState} from 'react';
import {translate as t,translateError,useLanguage} from '../../i18n/index.js';

function ReportTable({table,plan,language}) {
  const label=key=>t('usage.'+key);
  function display(key,value) {
    if (value==null) return '—';
    if (key==='startedAt') return new Date(value).toLocaleString(language);
    if (key==='employee') {
      const name=t('i18n.employee.'+value);
      return name.startsWith('i18n.')?value:name;
    }
    if (typeof value==='number') return value.toLocaleString(language);
    return value==='all'?label('all'):value;
  }
  const field=k=>k==='groupValue'?plan.group:k;
  return <section className="usage-report">
    <p>{table.from?display('startedAt',table.from):label('allTime')} — {display('startedAt',table.until)}</p>
    <div className="usage-report-scroll"><table>
      <thead><tr>{table.fields.map(k=><th key={k}>{label(field(k))}</th>)}</tr></thead>
      <tbody>{table.rows.map((r,i)=><tr key={i}>{table.fields.map(k=><td key={k}>{display(field(k),r[k])}</td>)}</tr>)}</tbody>
      {plan.group!=='detail' && <tfoot><tr>{table.fields.map(k=><td key={k}>{k==='groupValue'?label('all'):display(k,table.totals[k])}</td>)}</tr></tfoot>}
    </table></div>
    <small>{label('coverage')} {table.totals.complete} / {table.totals.calls} · {label('rows')} {table.rows.length} / {table.rowCount}</small>
  </section>;
}
export default function UsageManager({open}) {
  const introduction = useContext(EmployeeDescription);
  const language=useLanguage();
  const [turns,setTurns]=useState([]),[question,setQuestion]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const pending=useRef(false);
  async function submit(event) {
    event.preventDefault();
    const text=question.trim();
    if (!text || pending.current) return;
    pending.current=true; setBusy(true); setError('');
    try {
      const ai=window.cyberStudy?.ai;
      if (!ai?.usageReport) throw Error(t('i18n.expressionDesktop'));
      const last=turns.at(-1);
      const previous=last && {question:last.question,plan:turns.findLast(turn=>turn.plan)?.plan,clarification:last.plan?undefined:last.answer};
      const result=await ai.usageReport({question:text,language,previous});
      setTurns(history=>[...history,{question:text,...result}]); setQuestion('');
    } catch (err) { setError(translateError(err.message)); }
    finally {pending.current=false;setBusy(false);}
  }
  if (!open) return null;
  return <section className="crystal-expression">
    <div className="expression-turns" role="log">{turns.map((turn,i)=><div key={i}>
      <p>{turn.question}</p><div>{turn.answer}</div>
      {turn.table && <ReportTable table={turn.table} plan={turn.plan} language={language}/>}
      {turn.summaryError && <p role="alert">{translateError(turn.summaryError)}</p>}
    </div>)}</div>
    {error && <p role="alert">{error}</p>}
    <form onSubmit={submit}><textarea aria-label={t('usage.question')} placeholder={introduction ?? t('usage.question')} value={question} onChange={e=>setQuestion(e.target.value)} maxLength={2000} readOnly={busy}/>
      <footer><button disabled={busy || !question.trim()}>{t(busy?'i18n.replying':'i18n.send')}</button><WorkspaceClear disabled={busy || !(turns.length || question || error)} onClick={()=>{setTurns([]);setQuestion('');setError('');}}/></footer></form>
  </section>;
}
