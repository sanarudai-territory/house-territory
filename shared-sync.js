(async function(){
 const endpoint='https://script.google.com/macros/s/AKfycbyF1rbRBcwtFZHNnZwHEUrBGGPGoXvDwDuTG9AxqzK6RP7o70Gkdz2JbBtY3wr2yM_B/exec';
 const rawGet=Storage.prototype.getItem,rawSet=Storage.prototype.setItem;
 const allowed=k=>/^(territory-usage-v1|hirosawa-osm-visits-v1|territory-visits-[\w-]+|(?:hirosawa|territory-[\w-]+)-(?:service|people|area-note|custom|removed)-v1)$/.test(k);
 let password=sessionStorage.getItem('respect-session')||'', versions={}, queue=Promise.resolve(), pending=0, failed=false;
 const box=document.createElement('div');box.style.cssText='position:fixed;top:0;left:0;right:0;z-index:99999;background:#28523e;color:white;padding:8px;text-align:center;font:14px system-ui';box.textContent='共有データを読み込み中…';document.body.append(box);document.body.inert=true;
 async function api(action,extra={}){const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,password,...extra})});const d=await r.json();if(!d.ok)throw Error(d.error||'共有通信失敗');return d;}
 try{
 let login,areas,data;
 const cacheKey='territory-offline-auth'; const cached=JSON.parse(rawGet.call(localStorage,cacheKey)||'null'); let offline=false; const outbox=JSON.parse(rawGet.call(localStorage,'territory-outbox')||'{}'); const saveOutbox=()=>rawSet.call(localStorage,'territory-outbox',JSON.stringify(outbox));
 if(!navigator.onLine && cached){login=cached.login;areas=cached.areas;data={records:{}};versions=cached.versions||{};offline=true;}
 if(!login&&password){try{[login,areas,data]=await Promise.all([api('login'),api('getSharedAreas'),api('getSharedRecords')]);}catch{login=null;}}
 if(!login){password=prompt('区域管理のパスワード')||'';if(!password)throw Error('認証中止');login=await api('login');[areas,data]=await Promise.all([api('getSharedAreas'),api('getSharedRecords')]);}if(password)sessionStorage.setItem('respect-session',password);
 if(!offline&&areas.initialized)rawSet.call(localStorage,'territory-admin-v1',JSON.stringify(areas.areas));
 const local={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(allowed(k))local[k]=rawGet.call(localStorage,k);}
 for(const [k,v] of Object.entries(data.records)){versions[k]=v.version;if(outbox[k])continue;if(local[k]!=null&&local[k]!==v.value)rawSet.call(localStorage,'shared-backup:'+k,local[k]);rawSet.call(localStorage,k,v.value);}
 for(const [k,value] of Object.entries(local)){if(!offline&&!outbox[k]&&!versions[k]){const d=await api('saveSharedRecords',{key:k,value,version:''});versions[k]=d.version;}}
 const area=new URLSearchParams(location.search).get('area')||'1';if(location.pathname.endsWith('/index.html')&&login.role!=='admin'&&areas.initialized&&!areas.areas.some(a=>a.id===area&&a.published!==false)){location.replace('territories.html');return;}
 if(!offline)rawSet.call(localStorage,cacheKey,JSON.stringify({login,areas:{initialized:areas.initialized,areas:areas.areas.map(a=>({id:a.id,published:a.published}))},versions}));
 const visit=k=>/^(hirosawa-osm-visits-v1|territory-visits-[\w-]+)$/.test(k);
 function flush(){queue=queue.then(async()=>{if(!navigator.onLine)return false;if(!password){password=prompt('同期するためパスワードを入力してください')||'';if(!password)return false;try{await api('login');sessionStorage.setItem('respect-session',password);}catch(e){password='';box.textContent='認証失敗：記録は端末に保持されています';return false;}}for(const k of Object.keys(outbox)){const item=outbox[k];try{const d=await api('saveSharedRecords',{key:k,value:item.value,version:item.version});versions[k]=d.version;if(outbox[k]===item)delete outbox[k];else outbox[k].version=d.version;saveOutbox();const current=JSON.parse(rawGet.call(localStorage,cacheKey)||'null');if(current){current.versions=versions;rawSet.call(localStorage,cacheKey,JSON.stringify(current));}}catch(e){box.hidden=false;box.textContent='未同期記録あり：'+e.message;return false;}}box.hidden=true;return true;});return queue;}
 Storage.prototype.setItem=function(k,v){if(this!==localStorage||!allowed(k))return rawSet.call(this,k,v);v=String(v);if(rawGet.call(this,k)===v)return;if(!navigator.onLine&&!visit(k)){alert('この操作はオンライン時のみ可能です');throw Error('オンラインで操作してください');}outbox[k]={value:v,version:outbox[k]?.version??versions[k]??''};saveOutbox();rawSet.call(this,k,v);box.hidden=false;box.textContent=navigator.onLine?'共有保存中…':'オフライン：端末に保存済み';if(navigator.onLine)flush();};
 window.territorySaveDone=()=>flush();window.addEventListener('online',flush);window.addEventListener('offline',()=>{box.hidden=false;box.textContent='オフライン：訪問記録は端末に保存されます';});window.addEventListener('focus',()=>{if(navigator.onLine&&Object.keys(outbox).length)flush();});if(Object.keys(outbox).length&&navigator.onLine)flush();
 document.body.inert=false;box.hidden=!offline&&!Object.keys(outbox).length;if(offline)box.textContent='オフライン：訪問記録のみ保存可能';
 for(const s of document.querySelectorAll('script[type="application/x-territory-script"]')){const el=document.createElement('script');el.textContent=s.textContent;s.replaceWith(el);}
 }catch(e){document.body.inert=false;box.textContent='共有データを開けません：'+e.message;box.style.background='#982f36';const b=document.createElement('button');b.textContent='再読み込み';b.onclick=()=>location.reload();box.append(b);}
})();
