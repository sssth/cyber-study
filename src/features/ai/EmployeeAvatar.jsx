import {useState,useSyncExternalStore} from 'react';
import {translate as t} from '../../i18n/index.js';
import {categories} from './employees.jsx';

const silhouettes = {
  owl: 'M5 8 12 12Q20 8 28 12L35 8 33 26Q30 35 20 36 10 35 7 26Z',
  cat: 'M5 22 7 5 17 12Q20 11 23 12L33 5 35 22Q36 34 20 35 4 34 5 22Z',
  robot: 'M5 18Q5 12 11 12H29Q35 12 35 18V29Q35 34 29 34H11Q5 34 5 29Z',
  fox: 'M3 8 16 13Q20 12 24 13L37 8 33 25 20 36 7 25Z',
  rabbit: 'M9 20Q3 0 9 2 14 3 16 15Q20 14 23 15 26 0 31 2 36 5 30 20 38 33 20 35 2 34 9 20Z',
  bear: 'M7 17C0 11 6 3 13 8L16 12Q20 11 24 12L27 8C34 3 40 11 33 17Q39 35 20 35 1 35 7 17Z'
};
const defaults = {snapshot:'owl',expression:'robot',framing:'cat',guide:'fox'};
const key = id=>'cyber-study.employee-avatar.'+id;
function subscribe(fn) {
  window.addEventListener('storage',fn);
  window.addEventListener('employee-avatar-changed',fn);
  return ()=>{window.removeEventListener('storage',fn);window.removeEventListener('employee-avatar-changed',fn);};
}
function usePortrait(id) {
  return useSyncExternalStore(subscribe,()=>{
    const value=localStorage.getItem(key(id));
    return Object.hasOwn(silhouettes,value)?value:defaults[id]??'bear';
  });
}
function Icon({shape,category}) {
  const ink=categories.find(([type])=>type===category)?.[1];
  return <svg className="employee-avatar" viewBox="0 0 40 40" aria-hidden="true" style={{color:ink}}>
    {shape==='robot' && <path d="M20 13V6m-2 0h4" fill="none" stroke="currentColor" strokeWidth="2"/>}
    <path d={silhouettes[shape]} fill="currentColor"/>
    {shape==='owl' && <path d="M8 18q5-4 11 1l1 2 1-2q6-5 11-1l-2 7-8 1-2-3-2 3-8-1Z" fill="#fff" opacity=".55"/>}
    <g fill="#142430"><circle cx="14" cy="22" r="2"/><circle cx="26" cy="22" r="2"/>
    <path d={shape==='robot'?'M16 28h8v2h-8z':'M17.5 26h5L20 29z'}/></g>
  </svg>;
}
export function EmployeeAvatar({employee}) {
  return <Icon shape={usePortrait(employee.id)} category={employee.category}/>;
}
export function AvatarPicker({employee}) {
  const [open,setOpen]=useState(false);
  const current=usePortrait(employee.id);
  const label=t('avatar.choose')+' · '+t('i18n.employee.'+employee.id);
  return <>
    <button className="avatar-trigger" aria-label={label} title={label} aria-expanded={open} onClick={()=>setOpen(!open)}>
      <Icon shape={current} category={employee.category}/>
    </button>
    {open && <div className="avatar-options" role="group" aria-label={label}>
      {Object.keys(silhouettes).map(shape=><button key={shape} title={t('avatar.'+shape)} aria-label={t('avatar.'+shape)}
        aria-pressed={shape===current} onClick={()=>{
          localStorage.setItem(key(employee.id),shape);
          window.dispatchEvent(new Event('employee-avatar-changed'));setOpen(false);
        }}><Icon shape={shape} category={employee.category}/></button>)}
    </div>}
  </>;
}
