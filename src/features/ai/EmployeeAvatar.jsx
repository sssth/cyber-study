import {useState,useSyncExternalStore} from 'react';
import {translate as t} from '../../i18n/index.js';
import {categories} from './employees.jsx';

const portraits = {
  robot: {
    crest: <><path d="M20 12V6"/><circle cx="20" cy="5" r="2.5" fill="currentColor"/></>,
    face: <path d="m16 19-4 4 4 4m8-8 4 4-4 4"/>
  },
  cat: {
    crest: <path d="M6 18 6 5 17 12M34 18V5L23 12" fill="currentColor"/>,
    face: <><circle cx="15" cy="23" r="4.5"/><path d="M24 23h4"/></>
  },
  owl: {
    crest: <path d="M7 14 4 6Q14 6 20 12 26 6 36 6L33 14" fill="currentColor"/>,
    face: <><circle cx="14" cy="23" r="4"/><circle cx="26" cy="23" r="4"/><path d="M18 22h4"/></>
  },
  fox: {
    crest: <path d="M20 2 22.5 7 28 9 22.5 11 20 16 17.5 11 12 9 17.5 7Z" fill="currentColor"/>,
    face: <path d="M11 24q3-7 6 0m6 0q3-7 6 0"/>
  },
  monitor: {
    crest: <path d="M13 12V8m7 4V4m7 8V6" strokeWidth="4"/>,
    face: <path d="M11 21h6m6 0h6m-14 5h.1m10 0h.1" strokeWidth="3.4"/>
  },
  rabbit: {
    crest: <path d="M15 14 12 4m13 10 3-10" strokeWidth="5"/>,
    face: <path d="M14 20v5m9-4 5 2-5 2"/>
  },
  sprout: {
    crest: <path d="M20 13Q10 13 9 5q9-1 11 8 0-11 11-11-1 9-11 11" fill="currentColor"/>,
    face: <path d="M13 21v2m14-2v2m-10 2q3 4 6 0"/>
  },
  bear: {
    crest: <><circle cx="9" cy="12" r="5"/><circle cx="31" cy="12" r="5"/></>,
    face: <path d="M14 21v4m12-4v4" strokeWidth="4"/>
  }
};
const defaults = {snapshot:'owl',expression:'robot',framing:'cat',guide:'fox',usage:'monitor'};
const key = id=>'cyber-study.employee-avatar.'+id;
function subscribe(fn) {
  window.addEventListener('storage',fn);
  window.addEventListener('employee-avatar-changed',fn);
  return ()=>{window.removeEventListener('storage',fn);window.removeEventListener('employee-avatar-changed',fn);};
}
function usePortrait(id) {
  return useSyncExternalStore(subscribe,()=>{
    const value=localStorage.getItem(key(id));
    return Object.hasOwn(portraits,value)?value:defaults[id]??'bear';
  });
}
function Icon({shape,category}) {
  const ink=categories.find(([type])=>type===category)?.[1];
  const {crest,face}=portraits[shape];
  return <svg className="employee-avatar" viewBox="0 0 40 40" aria-hidden="true" style={{color:ink}}
    fill="#10212d" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
    {crest}
    <path d="M4 20v7m32-7v7" strokeWidth="5"/>
    <rect x="5" y="12" width="30" height="23" rx="9" fill="currentColor"/>
    <rect x="7" y="16" width="26" height="14" rx="7" stroke="none"/>
    <g fill="none">{face}</g>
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
      {Object.keys(portraits).map(shape=><button key={shape} title={t('avatar.'+shape)} aria-label={t('avatar.'+shape)}
        aria-pressed={shape===current} onClick={()=>{
          localStorage.setItem(key(employee.id),shape);
          window.dispatchEvent(new Event('employee-avatar-changed'));setOpen(false);
        }}><Icon shape={shape} category={employee.category}/></button>)}
    </div>}
  </>;
}
