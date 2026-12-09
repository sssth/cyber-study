import {createContext,useContext} from 'react';
import {translate as t} from '../../i18n/index.js';

export const InEmployeeWorkspace=createContext(false);
export default function WorkspaceClear({onClick,disabled}) {
  if (!useContext(InEmployeeWorkspace)) return null;
  return <button className="workspace-clear" type="button" onClick={onClick} disabled={disabled}>{t('i18n.clearChat')}</button>;
}
