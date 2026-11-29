(function(root){
function repository(name){
 async function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{r.result.createObjectStore('assets',{keyPath:'id'});r.result.createObjectStore('items',{keyPath:'id'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
 async function run(stores,mode,fn){const d=await db();try{return await new Promise((resolve,reject)=>{const t=d.transaction(stores,mode);let value;fn(t,v=>value=v);t.oncomplete=()=>resolve(value);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('保存失败'));});}finally{d.close();}}
 return {async setCrop(id,asset,expected,crop){
   return run(['items'],'readwrite',(t)=>{
     const store=t.objectStore('items');
     store.get(id).onsuccess=e=>{
       const record=e.target.result || {id,imageAssetIds:[],coverAssetId:null};
       if(record.imageAssetIds.at(-1)!==asset || ['left','top','width','height'].some(k=>record.photoCrop?.[k]!==expected?.[k])) {t.abort();return;}
       store.put({...record,photoCrop:crop});
     };
   });
 },async listItems(){return run(['items'],'readonly',(t,set)=>{t.objectStore('items').getAll().onsuccess=e=>set(e.target.result);});},async get(id){return run(['items'],'readonly',(t,set)=>{t.objectStore('items').get(id).onsuccess=e=>set(e.target.result||{id,imageAssetIds:[],coverAssetId:null});});},async asset(id){return run(['assets'],'readonly',(t,set)=>{t.objectStore('assets').get(id).onsuccess=e=>set(e.target.result);});},async add(id,files,options={}){for(const f of files)if(!f.type.startsWith('image/')||f.size>20*1024*1024)throw Error('请选择 20 MB 以内的图片。');const assets=files.map(f=>({id:crypto.randomUUID(),blob:f,name:f.name,mimeType:f.type,size:f.size,createdAt:new Date().toISOString()}));return run(['items','assets'],'readwrite',(t,set)=>{const store=t.objectStore('items');store.get(id).onsuccess=e=>{const record=e.target.result||{id,imageAssetIds:[],coverAssetId:null};for(const a of assets){t.objectStore('assets').put(a);record.imageAssetIds.push(a.id);}if(Object.hasOwn(options,'photoCrop'))record.photoCrop=options.photoCrop;record.coverAssetId??=record.imageAssetIds[0]||null;store.put(record);set(record);};});}};
}
root.ContentAssets={repository};
})(globalThis);
