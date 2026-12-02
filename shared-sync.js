(async function(){
 const endpoint='https://script.google.com/macros/s/AKfycbyF1rbRBcwtFZHNnZwHEUrBGGPGoXvDwDuTG9AxqzK6RP7o70Gkdz2JbBtY3wr2yM_B/exec';
 const rawGet=Storage.prototype.getItem,rawSet=Storage.prototype.setItem;
 const allowed=k=>/^(territory-usage-v1|hirosawa-osm-visits-v1|territory-visits-[\w-]+|(?:hirosawa|territory-[\w-]+)-(?:service|people|area-note|custom|removed)-v1)$/.test(k);
 let password=sessionStorage.getItem('respect-session')||'', versions={}, queue=Promise.resolve(), pending=0, failed=false;
 const box=document.createElement('div');box.style.cssText='position:fixed;top:0;left:0;right:0;z-index:99999;background:#28523e;color:white;padding:8px;text-align:center;font:14px system-ui';box.textContent='共有データを読み込み中…';document.body.append(box);document.body.inert=true;
 async function api(action,extra={}){const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,password,...extra})});const d=await r.json();if(!d.ok)throw Error(d.error||'共有通信失敗');return d;}
 try{
 let login,areas,data;
 if(password){try{[login,areas,data]=await Promise.all([api('login'),api('getSharedAreas'),api('getSharedRecords')]);}catch{login=null;}}
 if(!login){password=prompt('区域管理のパスワード')||'';if(!password)throw Error('認証中止');login=await api('login');[areas,data]=await Promise.all([api('getSharedAreas'),api('getSharedRecords')]);}sessionStorage.setItem('respect-session',password);
 if(areas.initialized)rawSet.call(localStorage,'territory-admin-v1',JSON.stringify(areas.areas));
 const local={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(allowed(k))local[k]=rawGet.call(localStorage,k);}
 for(const [k,v] of Object.entries(data.records)){versions[k]=v.version;if(local[k]!=null&&local[k]!==v.value)rawSet.call(localStorage,'shared-backup:'+k,local[k]);rawSet.call(localStorage,k,v.value);}
 for(const [k,value] of Object.entries(local)){if(!versions[k]){const d=await api('saveSharedRecords',{key:k,value,version:''});versions[k]=d.version;}}
 const area=new URLSearchParams(location.search).get('area')||'1';if(location.pathname.endsWith('/index.html')&&login.role!=='admin'&&areas.initialized&&!areas.areas.some(a=>a.id===area&&a.published!==false)){location.replace('territories.html');return;}
 Storage.prototype.setItem=function(k,v){if(this!==localStorage||!allowed(k))return rawSet.call(this,k,v);v=String(v);if(rawGet.call(this,k)===v)return;if(failed)throw Error('共有保存停止');rawSet.call(this,k,v);pending++;box.hidden=false;box.textContent='共有保存中…';queue=queue.then(async()=>{if(failed)throw Error('共有保存停止');const d=await api('saveSharedRecords',{key:k,value:v,version:versions[k]||''});versions[k]=d.version;}).catch(e=>{failed=true;rawSet.call(localStorage,'shared-unsent:'+k,v);box.textContent='共有保存失敗：'+e.message+'。未送信記録は端末に保管しました。';box.style.background='#982f36';}).finally(()=>{pending--;if(!pending&&!failed)box.hidden=true;});};
 window.territorySaveDone=()=>queue.then(()=>!failed);
 window.addEventListener('beforeunload',e=>{if(pending||failed){e.preventDefault();e.returnValue='';}});
 document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(a&&pending){e.preventDefault();queue.then(()=>{if(!failed)location.href=a.href;});}},true);
 document.body.inert=false;box.hidden=true;
 for(const s of document.querySelectorAll('script[type="application/x-territory-script"]')){const el=document.createElement('script');el.textContent=s.textContent;s.replaceWith(el);}
 }catch(e){document.body.inert=false;box.textContent='共有データを開けません：'+e.message;box.style.background='#982f36';const b=document.createElement('button');b.textContent='再読み込み';b.onclick=()=>location.reload();box.append(b);}
})();
