import {matchesItem} from '../../src/search/searchCore.js';
import AIWindow from '../../src/ui/AIWindow.jsx';
import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import UnifiedSearch from '../../src/search/UnifiedSearch.jsx';
import {useSearchScope} from '../../src/search/useSearchScope.jsx';
import {FeaturePanel} from '../../src/features/ui.jsx';
import '../../src/styles/global.css';import '../../src/styles/features.css';import '../../src/styles/immersive.css';
const filters=[{key:'type',label:'i18n.type',options:[['book','书籍'],['music','音乐']]}];
function Collection({id}){
 const search=useSearchScope({id,label:id,priority:10,filters});
 const titles=['甲书','乙书','甲音乐'].filter(title=>matchesItem(title.endsWith('书')?'book':'music',{title},search));
 return <ul data-results>{titles.map(title=><li key={title}>{title}</li>)}</ul>;
}
function Preview(){const[id,setId]=useState('library');return <main className="app-shell"><FeaturePanel title="搜索验证" onClose={()=>{window.pageReturns++}}><button onClick={()=>setId(id==='library'?'音乐':'library')}>切换范围</button><Collection key={id} id={id}/></FeaturePanel><AIWindow showLauncher viewKey={id}/><UnifiedSearch shortcuts={{search:['Shift+Cmd+Z','Ctrl+Shift+Z']}} viewKey={id}/></main>}
window.pageReturns=0;
createRoot(document.getElementById('root')).render(<React.StrictMode><Preview/></React.StrictMode>);
