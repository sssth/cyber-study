import template from './team.example.json';
import {useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import SnapshotWorkspace from '../SnapshotWorkspace.jsx';
import CrystalExpression from '../CrystalExpression.jsx';
import AssistantConversation from '../../search/ExpressionAssistant.jsx';

export const categories = [
  ['operation', '#82c4dc'], ['summary', '#92cfb4'],
  ['suggestion', '#e5bc76'], ['management', '#bbace6']
];

function SnapshotQuick(props) {
  return <AssistantConversation {...props} general/>;
}

function ExpressionQuick(props) {
  if (props.scopeId) return <AssistantConversation {...props}/>;
  return props.open ? <CrystalExpression shortcuts={props.shortcuts}/> : null;
}

import Framing from './framing/Framing.jsx';

const implementations = {
  framing:{Workspace:Framing, Quick:Framing},
  snapshot:{keepSession:true, Workspace:SnapshotWorkspace, Quick:SnapshotQuick},
  expression:{Workspace:CrystalExpression, Quick:ExpressionQuick}
};
const initialRoster = Object.entries(template).map(([id,{category}])=>({id,category}));
export function useEmployees() {
  const [roster,setRoster] = useState(initialRoster);
  useEffect(()=>{
    let active = true;
    window.cyberStudy?.ai?.getSettings?.().then(settings=>{
      if (active && settings.roster) setRoster(settings.roster);
    }).catch(()=>{});
    return ()=>{active=false;};
  },[]);
  return useMemo(()=>roster.filter(({id})=>Object.hasOwn(implementations,id))
    .map(entry=>({...entry,...implementations[entry.id]})),[roster]);
}

const preference = id => 'cyber-study.ai-employee.' + id;
const enabled = id => localStorage.getItem(preference(id)) !== 'off';
function subscribe(listener) {
  window.addEventListener('storage', listener);
  window.addEventListener('ai-roster-changed', listener);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener('ai-roster-changed', listener);
  };
}
export function useEnabledEmployees(employees) {
  const flags = useSyncExternalStore(subscribe, () => employees.map(({id}) => enabled(id) ? '1' : '0').join(''));
  return employees.filter((_, index) => flags[index] === '1');
}
export function setEmployeeEnabled(id, value) {
  localStorage.setItem(preference(id), value ? 'on' : 'off');
  window.dispatchEvent(new Event('ai-roster-changed'));
}
