import {createPortal} from 'react-dom';
import {useEffect, useState} from 'react';
import {translate as t} from '../i18n/index.js';
import {FeaturePanel} from './ui.jsx';
import {categories, useEmployees, setEmployeeEnabled, useEnabledEmployees} from './ai/employees.jsx';
import AISettings from './ai/AISettings.jsx';
import './crystalChat.css';

export default function CrystalChat({open, onClose, shortcuts}) {
  const [selected, select] = useState(null);
  const [config, setConfig] = useState(false);
  const employees = useEmployees();
  const enabled = useEnabledEmployees(employees);
  useEffect(() => { if (!open) {select(null); setConfig(false); } }, [open]);
  const [host, setHost] = useState(null);
  const back = selected ? () => select(null) : config ? () => setConfig(false) : onClose;
  return <>
    {open && <FeaturePanel hasMenu scopeId="crystal" title="i18n.aiTeam" onBack={back} onClose={onClose}>
    <nav className="globe-mode-switch" aria-label={t('i18n.aiTeam')}>
      <button aria-pressed={!config} onClick={()=>{select(null);setConfig(false);}}>{t('i18n.aiOverview')}</button>
      <button aria-pressed={config} onClick={()=>{select(null);setConfig(true);}}>{t('i18n.aiConfig')}</button>
    </nav>
    <div className="crystal-workspace">
      {selected && <nav className="crystal-pages">
        <button onClick={back}>‹ {t('i18n.aiOverview')}</button>
        {employees.map(employee => <button key={employee.id} aria-pressed={employee === selected}
          onClick={() => select(employee)}>{t('i18n.employee.' + employee.id)}</button>)}
      </nav>}
      {config && <AISettings employees={employees}/>}
      {!selected && !config && <div className="ai-roster">{categories.map(([category, color]) => {
        const members = employees.filter(employee => employee.category === category);
        return <section key={category} style={{'--category-color':color}}>
          <h3>{t('i18n.employee.' + category)}</h3>
          {members.map(employee => <article key={employee.id}>
            <button className="employee-entry" onClick={() => select(employee)}>
              <strong>{t('i18n.employee.' + employee.id)}</strong>
              <span>{t('i18n.employee.' + employee.id + '.description')}</span>
            </button>
            <label><input type="checkbox" checked={enabled.includes(employee)}
              aria-label={t('i18n.employee.' + employee.id) + ' · ' + t('i18n.quickEnabled')}
              onChange={event => setEmployeeEnabled(employee.id, event.target.checked)}/>
              {t('i18n.quickEnabled')}</label>
          </article>)}
          {!members.length && <p>{t('i18n.noEmployees')}</p>}
        </section>;
      })}</div>}
      {selected && <div className="employee-workspace" ref={setHost}/>}
    </div>
    </FeaturePanel>}
    {employees.map(({id, Workspace, keepSession}) => {
      const active = open && selected?.id === id && !!host;
      if (keepSession) return <Workspace key={id} open={active} host={host} shortcuts={shortcuts}/>;
      return active && createPortal(<Workspace open shortcuts={shortcuts}/>, host, id);
    })}
  </>;
}
