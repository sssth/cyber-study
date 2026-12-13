import {useEffect, useRef, useState} from 'react';
import {translate as t} from '../../i18n/index.js';
import {FeaturePanel} from '../ui.jsx';
import {categories, useEmployees, setEmployeeEnabled, useEnabledEmployees} from './employees.jsx';
import {AvatarPicker,EmployeeAvatar} from './EmployeeAvatar.jsx';
import AISettings from './AISettings.jsx';
import './crystalChat.css';

export default function CrystalChat({open, onClose}) {
  const [selected, select] = useState(null);
  const [config, setConfig] = useState(false);
  const employees = useEmployees();
  const enabled = useEnabledEmployees(employees);
  useEffect(() => { if (!open) {select(null); setConfig(false); } }, [open]);
  const heading = useRef(null);
  const origin = useRef(null);
  const employee = employees.find(item=>item.id===selected);
  useEffect(()=>{
    if (selected) heading.current?.focus();
    else if (open && origin.current) document.getElementById('employee-entry-'+origin.current)?.focus();
    if (!selected) origin.current=null;
  },[selected,open]);
  const back = selected ? () => select(null) : config ? () => setConfig(false) : onClose;
  return <>
    {open && <FeaturePanel hasMenu scopeId="crystal" tipPage={config ? 'ai-settings' : 'crystal'} title="i18n.aiTeam" onBack={back} onClose={onClose}>
    <nav className="globe-mode-switch" aria-label={t('i18n.aiTeam')}>
      <button aria-pressed={!config} onClick={()=>{select(null);setConfig(false);}}>{t('i18n.aiOverview')}</button>
      <button aria-pressed={config} onClick={()=>{select(null);setConfig(true);}}>{t('i18n.aiConfig')}</button>
    </nav>
    <div className="crystal-workspace">
      {config && <AISettings employees={employees}/>}
      {employee && <article className="employee-detail" aria-labelledby="employee-title" style={{'--category-color':categories.find(([id])=>id===employee.category)?.[1]}}>
        <button className="employee-detail-back" onClick={back}>‹ {t('i18n.aiOverview')}</button>
        <header><EmployeeAvatar employee={employee}/><div><small>{t('i18n.employee.'+employee.category)}</small>
          <h2 id="employee-title" tabIndex={-1} ref={heading}>{t('i18n.employee.'+selected)}</h2></div></header>
        <dl>{['purpose','where','steps','example','result'].map(field=><div key={field}>
          <dt>{t('employeeDetail.'+field)}</dt>
          <dd>
            {field === 'steps'
              ? <ol>{t('employeeDetail.'+selected+'.steps').split('\n').map(step => <li key={step}>{step}</li>)}</ol>
              : t('employeeDetail.'+selected+'.'+field)}
            {selected === 'expression' && field === 'result' &&
              <code>personalScore:FROM 8 TO 10 AND watchedOn:FROM 2025-01-01 TO 2025-12-31</code>}
          </dd>
        </div>)}</dl>
      </article>}
      {!config && !employee && <div className="ai-roster">{categories.map(([category, color]) => {
        const members = employees.filter(employee => employee.category === category);
        return <section key={category} style={{'--category-color':color}}>
          <h3>{t('i18n.employee.' + category)}</h3>
          <div className="employee-list">
          {members.map(employee => <article key={employee.id}>
            <AvatarPicker employee={employee}/>
            <button className="employee-entry" id={'employee-entry-'+employee.id}
              onClick={() => {origin.current=employee.id;select(employee.id);}}>
              <strong>{t('i18n.employee.' + employee.id)}</strong>
              <span>{t('employeeDetail.' + employee.id + '.summary')}</span>
            </button>
            <label className="employee-switch"><input type="checkbox" checked={enabled.includes(employee)}
              aria-label={t('i18n.employee.' + employee.id) + ' · ' + t('i18n.quickEnabled')}
              onChange={event => setEmployeeEnabled(employee.id, event.target.checked)}/>
            </label>
          </article>)}
          {!members.length && <p>{t('i18n.noEmployees')}</p>}
          </div>
        </section>;
      })}</div>}
    </div>
    </FeaturePanel>}
  </>;
}
