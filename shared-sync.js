(async function(){
 const home=/\/territories(?:-list)?(?:-v\d+)?\.html$/.test(location.pathname)&&!new URLSearchParams(location.search).has('view')&&!new URLSearchParams(location.search).has('mode');
 if(home){for(const s of document.querySelectorAll('script[type="application/x-territory-script"]')){const el=document.createElement('script');el.textContent=s.textContent;s.replaceWith(el);}return;}
 const mapOnly=location.pathname.endsWith('/index.html'); const areaId=new URLSearchParams(location.search).get('area')||'1'; const prefix=areaId==='1'?'hirosawa':'territory-'+areaId; const recordKeys=['territory-usage-v1',...(mapOnly?['territory-visits-'+areaId,...(areaId==='1'?['hirosawa-osm-visits-v1']:[]),...['service','people','area-note','custom','removed'].map(x=>prefix+'-'+x+'-v1')]:[])]; const listOnly=/\/territories(?:-list)?(?:-v\d+)?\.html$/.test(location.pathname)&&!new URLSearchParams(location.search).has('mode');
 const endpoint='https://script.google.com/macros/s/AKfycbx3KW68wYHb-XN35C5Gz16k_IpXgDi-7RBEoEip3lQSBav0bpHHFxnIBDtACZ0fJJpU/exec';
 const rawGet=Storage.prototype.getItem,rawSet=Storage.prototype.setItem;
 const allowed=k=>/^(territory-usage-v1|hirosawa-osm-visits-v1|territory-visits-[\w-]+|(?:hirosawa|territory-[\w-]+)-(?:service|people|area-note|custom|removed)-v1)$/.test(k);
 let password='', versions={}, queue=Promise.resolve(), pending=0, failed=false;
 const box=document.createElement('div');box.setAttribute('data-sync-indicator','');const syncStyle=document.createElement('style');syncStyle.textContent='[data-sync-indicator]{display:none!important}';document.head.appendChild(syncStyle);box.style.cssText='position:relative;z-index:1;background:#28523e;color:white;padding:3px 8px;text-align:center;font:12px system-ui';box.textContent='共有データを読み込み中…';box.id='syncStatus';box.style.setProperty('display','none','important');const host=document.querySelector('.map-footer');if(host){box.style.cssText='';host.insertBefore(box,host.querySelector('#adminReturn'));}else {const homeSync=document.getElementById("homeSync");const isHome=homeSync&&!new URLSearchParams(location.search).get("view");if(isHome){homeSync.append(box);box.style.cssText="";}else document.body.prepend(box);}box.style.setProperty('display','none','important');box.hidden=true;document.body.inert=true;
 const loading=document.createElement('div');loading.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#eae2d4;display:flex;align-items:center;justify-content:center;color:#432c23;font:16px system-ui;pointer-events:none';loading.innerHTML='<div style="width:min(78%,340px);text-align:center"><strong>区域データ読み込み中</strong><div id="loadPct" style="font-size:32px;margin:16px">0%</div><div style="height:10px;background:#d2c5b4;border-radius:10px;overflow:hidden"><div id="loadBar" style="height:100%;width:0%;background:#654733;transition:width .3s"></div></div><p id="loadMsg" style="font-size:13px">接続しています…</p><small>進捗は処理段階の目安です</small></div>';document.body.append(loading);let progress=0;function step(p,msg){progress=Math.max(progress,p);loading.querySelector('#loadPct').textContent=progress+'%';loading.querySelector('#loadBar').style.width=progress+'%';loading.querySelector('#loadMsg').textContent=msg;const n=document.getElementById('v23-refresh');if(n){n.querySelector('[data-pct]').textContent=progress+'%';n.querySelector('progress').value=progress;n.querySelector('[data-msg]').textContent=msg;}}const done=new Set();

 let login,areas,data,renewing;
 const authError=d=>!d?.ok&&/Googleログイン|Google認証|ログインが必要|認証の有効期限|認証期限|トークン.*(?:期限|無効)|(?:expired|invalid).*token/i.test(String(d?.error||''));
 async function request(action,extra={},token){
 const readOnly=['login','getSharedAreas','getSharedRecords','getFastAreas','getFastRecords','getRespectPoints','getMapPoints'].includes(action);
 const body=JSON.stringify({action,...extra,appRole:(new URLSearchParams(location.search).get('mode')==='admin'||['manage','publish','admin'].includes(new URLSearchParams(location.search).get('from'))?'admin':'member'),idToken:token});
 function validate(d){
 if(!d||typeof d!=='object')throw Error('サーバー応答が空です');
 if(!d.ok)return;
 const checkRecords=r=>{if(!r||typeof r!=='object'||Array.isArray(r)||Object.values(r).some(v=>!v||typeof v.version!=='string'||typeof v.value!=='string'))throw Error('共有記録の応答形式が不正です');};
 if(action==='getFastRecords'||action==='getSharedRecords')checkRecords(d.records);
 if(action==='getFastAreas'||action==='getSharedAreas'){if(!Array.isArray(d.areas))throw Error('区域の応答形式が不正です');if(extra.activeOnly)checkRecords(d.records);}
 }
 let d;
 for(let attempt=0;attempt<(readOnly?2:1);attempt++){
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),60000);
  try{const r=await fetch(endpoint,{signal:controller.signal,cache:'no-store',method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body});if(r.status===401)return {ok:false,error:'Googleログインが必要です'};if(!r.ok)throw Error('HTTP '+r.status);d=await r.json();validate(d);break;}
  catch(err){if(!readOnly||attempt===1)throw Error(err.name==='AbortError'?'通信タイムアウト（60秒）':action+'：'+err.message);step(progress,'通信を再試行しています…');await new Promise(resolve=>setTimeout(resolve,1000));}
  finally{clearTimeout(timer);}
 }
 if(!d.ok)return d;if(['login','getSharedAreas','getSharedRecords','getFastAreas','getFastRecords'].includes(action)){done.add(action);step(10+done.size*25,'共有データを取得しています…');}return d;
 }
 async function renewLogin(rejectedToken){
  if(renewing)return renewing;
  if(!navigator.onLine)throw Error('オンラインでGoogleログインしてください');
  const auth=window.TerritoryGoogleAuth;
  renewing=(async()=>{
   if(rejectedToken&&auth.token()===rejectedToken)auth.invalidate();
   // Keep the existing account and its outbox; verify the newly issued token before using it.
   const expected=login?.user?.id;
   const panel=document.createElement('div');
   panel.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(19,32,48,.85);display:flex;align-items:center;justify-content:center;padding:20px';
   const inner=document.createElement('div');inner.style.cssText='background:white;color:#142235;border-radius:14px;padding:24px;width:min(100%,340px);text-align:center;font:16px system-ui';
   const title=document.createElement('strong');title.textContent='Googleログインの更新';const hint=document.createElement('p');hint.textContent='同じGoogleアカウントでログインしてください。未送信記録は保持されます。';const sign=document.createElement('div');sign.style.cssText='display:flex;justify-content:center';inner.append(title,hint,sign);panel.append(inner);
   const wasInert=document.body.inert;document.body.inert=false;document.body.append(panel);
   try{
    const token=await auth.signIn(sign);
    const verified=await request('login',{},token);
    if(!verified?.ok||!verified.user?.id){auth.invalidate();throw Error(verified?.error||'Google認証を更新できませんでした');}
    if(expected&&verified.user.id!==expected){auth.invalidate();throw Error('元のGoogleアカウントでログインしてください。端末の記録は保持されています');}
    return token;
   }finally{panel.remove();document.body.inert=wasInert;}
  })().finally(()=>{renewing=undefined;});
  return renewing;
 }
 async function api(action,extra={}){
  let token=window.TerritoryGoogleAuth.token();
  if(renewing||!token)token=await renewLogin();
  let d=await request(action,extra,token);
  if(authError(d)){
   token=await renewLogin(token);
   d=await request(action,extra,token);
  }
  if(!d?.ok){const err=Error(action+'：'+(d?.error||'共有通信失敗'));err.code=d?.code;throw err;}
  return d;
 }

 try{
 const activeOnly=listOnly&&new URLSearchParams(location.search).get('view')==='active';
 const offline=!navigator.onLine, preview=false;
 if(!window.TerritoryGoogleAuth) await new Promise((resolve,reject)=>{const el=document.createElement('script');el.src='google-auth-v33.js?v=64';el.onload=resolve;el.onerror=reject;document.head.append(el);});
 const profileKey='territory-offline-profile-v1', verifiedKey='territory-verified-user-v1';
 const readJson=(key,fallback)=>{try{return JSON.parse(rawGet.call(localStorage,key)||'null')??fallback}catch{return fallback}};
 const validProfile=p=>!!(p?.login?.user?.id&&p.login.user.id===rawGet.call(localStorage,verifiedKey)&&!rawGet.call(localStorage,'territory-google-signed-out')&&p.expires>Date.now());
 let profile=readJson(profileKey,null);
 if(offline){
   const requestedView=new URLSearchParams(location.search).get('view');
   if((!mapOnly&&!(listOnly&&['personal','active'].includes(requestedView)))||!validProfile(profile))throw Error('オフライン未準備：オンラインで個人の区域から保存してください');
   login=profile.login;const usage=JSON.parse(profile.records['territory-usage-v1']?.value||'{}');
   const saved=Object.values(profile.areas||{}).filter(a=>usage[a.id]?.ownerId===login.user.id&&usage[a.id]?.phase==='started');
   if(mapOnly&&!saved.some(a=>String(a.id)===areaId))throw Error('この区域はオフライン保存されていません');
   areas={initialized:true,areas:saved};data={records:profile.records};
 }else{
   document.body.inert=false;loading.style.pointerEvents='auto';loading.querySelector('#loadMsg').textContent='Googleアカウントでログインしてください';
   const sign=document.createElement('div');loading.firstElementChild.append(sign);
   await window.TerritoryGoogleAuth.signIn(sign);document.body.inert=true;sign.remove();
   login=await api('login');if(!login.user?.id)throw Error('認証情報がありません');
   if(profile?.login?.user?.id!==login.user.id){profile=null;localStorage.removeItem(profileKey);}
   rawSet.call(localStorage,verifiedKey,login.user.id);
   [areas,data]=await Promise.all([api('getFastAreas',mapOnly?{areaId}:{}),api('getSharedRecords')]);
 }
 const cacheKey='territory-v33-production-cache:'+login.user.id;const cached=readJson(cacheKey,null);
 const outboxKey='territory-v33-production-outbox:'+login.user.id;
 const outbox=readJson(outboxKey,{});const saveOutbox=()=>rawSet.call(localStorage,outboxKey,JSON.stringify(outbox));
 function updatePrepared(k,v){if(validProfile(profile)&&profile.records[k]){profile.records[k]=v;try{rawSet.call(localStorage,profileKey,JSON.stringify(profile))}catch(e){console.warn('オフライン記録更新失敗',e)}}}
 if(!offline&&validProfile(profile)){for(const k of Object.keys(profile.records)){if(data.records[k]&&(!outbox[k]||k==='territory-usage-v1'))updatePrepared(k,data.records[k]);}}

 window.territoryAuthenticatedLogin=login;
 window.territoryAuthenticatedApi=api;
 if(!offline&&!mapOnly&&(!areas.initialized||!areas.areas.length)){const fallback=await api('getSharedAreas');if(fallback.initialized||fallback.areas.length)areas=fallback;}if(!offline&&(areas.initialized||areas.areas.length)){if(listOnly||!mapOnly){window.territoryListAreas=areas.areas.map(({buildings,...a})=>a); }else if(location.pathname.endsWith('/index.html')){const id=new URLSearchParams(location.search).get('area')||'1';window.territoryMapArea=areas.areas.find(a=>String(a.id)===id);}else rawSet.call(localStorage,'territory-admin-v1',JSON.stringify(areas.areas));}
 if(offline&&listOnly)window.territoryListAreas=areas.areas; if(offline&&mapOnly){const a=readJson('territory-offline-area:'+areaId,null);if(!a||!Array.isArray(a.buildings))throw Error('保存された地図データがありません');areas={...areas,areas:[a]};window.territoryMapArea=a;}
 if(!data.records['territory-usage-v1']&&!outbox['territory-usage-v1'])rawSet.call(localStorage,'territory-usage-v1','{}');step(90,'区域データを整理しています…');const local={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(allowed(k))local[k]=rawGet.call(localStorage,k);}
 if(!data?.records||typeof data.records!=='object'||Array.isArray(data.records))throw Error('共有記録を取得できませんでした');
 for(const [k,v] of Object.entries(data.records)){if(!recordKeys.includes(k))continue;if(outbox[k]){
 if(k==='territory-usage-v1'){
  versions[k]=v.version;
  const server=JSON.parse(v.value||'{}'),shown=JSON.parse(outbox[k].value||'{}');
  for(const id of Object.keys(shown))if(isStaleAssignment(shown[id],server[id]))shown[id]=server[id];
  rawSet.call(localStorage,k,JSON.stringify(shown));
 }else rawSet.call(localStorage,k,outbox[k].value);
 continue;
}versions[k]=v.version;if(local[k]===v.value)continue;if(local[k]!=null)rawSet.call(localStorage,'shared-backup:'+k,local[k]);rawSet.call(localStorage,k,v.value);}
 for(const [k,value] of Object.entries({})){if(!listOnly&&new URLSearchParams(location.search).get('readonly')!=='1'&&!offline&&!outbox[k]&&!versions[k]&&recordKeys.includes(k)){const d=await api('saveSharedRecords',{key:k,value,version:''});versions[k]=d.version;}}
 const area=new URLSearchParams(location.search).get('area')||'1';if(location.pathname.endsWith('/index.html')&&login.role!=='admin'&&areas.initialized&&!areas.areas.some(a=>a.id===area&&a.published!==false)){location.replace('territories-v32.html');return;}
 if(!offline)rawSet.call(localStorage,cacheKey,JSON.stringify({login,areas:mapOnly&&cached?.areas?cached.areas:{initialized:areas.initialized,areas:areas.areas.map(({buildings,...a})=>a)},versions}));
 const visit=k=>/^(hirosawa-osm-visits-v1|territory-visits-[\w-]+|(?:hirosawa|territory-[\w-]+)-(?:people|service)-v1)$/.test(k);
function eq(a,b){if(a===b)return true;if(a===null||b===null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&ak.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&eq(a[k],b[k]));}
 const sameValue=(a,b)=>{try{return eq(JSON.parse(a),JSON.parse(b))}catch{return a===b}};
 function usageChangesConfirmed(base,desired,actual){try{if(sameValue(desired,actual))return true;if(base==null)return false;const B=JSON.parse(base),L=JSON.parse(desired),R=JSON.parse(actual);return [...new Set([...Object.keys(B),...Object.keys(L)])].every(id=>eq(B[id],L[id])||eq(L[id],R[id]));}catch{return false}}
 function merge(k,b,l,r){const B=JSON.parse(b),L=JSON.parse(l),R=JSON.parse(r);if(eq(B,R))return l;if(eq(B,L))return r;if(k.endsWith('-service-v1')&&[B,L,R].every(Array.isArray)){return JSON.stringify([...R,...L.filter(x=>!B.some(y=>eq(x,y))&&!R.some(y=>eq(x,y)))].slice(-6));}if([B,L,R].every(x=>x&&typeof x==='object'&&!Array.isArray(x))){const result={...R};for(const id of new Set([...Object.keys(B),...Object.keys(L)])){if(eq(B[id],L[id]))continue;if(!eq(B[id],R[id])&&!eq(L[id],R[id])&&/^(hirosawa-osm-visits-v1|territory-visits-[\w-]+)$/.test(k)){result[id]=L[id];continue;}if(!eq(B[id],R[id])&&!eq(L[id],R[id]))throw Error('同じ区域・建物の記録が競合しました。端末の記録は保持しています');if(L[id]===undefined)delete result[id];else result[id]=L[id];}return JSON.stringify(result);}throw Error('同じ情報が他の端末で変更されました。端末の記録は保持しています');}

 // Work on the latest server value, never on an obsolete whole-list snapshot.
 const usageKey='territory-usage-v1';
 const ownStart=r=>r?.ownerId===login.user.id&&r.phase==='started'&&!r.closed;
 function isStaleAssignment(local,server){return !!(local?.phase&&server&&(server.closed||server.pendingReview||(server.phase&&server.ownerId!==local.ownerId)));}
 function archiveUsageConflicts(plan,server,item){
  const ids=plan.conflicts.filter(id=>isStaleAssignment(plan.L[id],server[id]));
  if(!ids.length)return ids;
  const key='territory-usage-conflicts:'+login.user.id;
  const saved=readJson(key,[]);
  const archived=ids.map(id=>({id,local:plan.L[id],base:plan.B[id],server:server[id],version:item.version,archivedAt:new Date().toISOString()}));
  rawSet.call(localStorage,key,JSON.stringify([...saved,...archived]));
  window.territoryResolvedAreas=[...(window.territoryResolvedAreas||[]),...archived.map(x=>({id:x.id,status:x.server.pendingReview||x.server.closed?'管理者の確認待ち・使用不可':'ほかの奉仕者が使用中'}))];
  return ids;
 }
 function sameReservation(a,b){return !!(a&&b&&a.ownerId&&a.ownerId===b.ownerId&&((a.reservedAt&&b.reservedAt)?a.reservedAt===b.reservedAt:!!(a.reserved&&a.reserved===b.reserved)));}
 function reconcileUsage(base,local,remote,forced){
  const B=JSON.parse(base||'{}'),L=JSON.parse(local),R=JSON.parse(remote||'{}'),next={...R},conflicts=[];
  const assign=(obj,id,v)=>{if(v===undefined)delete obj[id];else obj[id]=v;};
  for(const id of new Set([...Object.keys(B),...Object.keys(L)])){
   const b=B[id],l=L[id],r=R[id];
   if(eq(l,r))continue;
   const isForced=forced?.id===id&&eq(forced.remote,r)&&eq(forced.local,l);
   if(eq(b,l)&&!isForced)continue;
   if(ownStart(l)&&(r?.closed||r?.pendingReview||(r?.phase&&r.ownerId!==login.user.id))){conflicts.push(id);continue;}
   if(eq(b,r)&&!isForced){assign(next,id,l);continue;}
   // A start queued immediately after the same user's reservation is not a conflicting assignment.
   if(ownStart(l)&&r?.phase==='reserved'&&!r.closed&&sameReservation(l,r)){
    next[id]={...r,phase:'started',start:l.start,partialReturn:false};continue;
   }
   // A confirmed retry is restricted to precisely the displayed server snapshot and own local start.
   if(isForced&&ownStart(l)&&!r?.closed&&!r?.pendingReview&&(!r?.phase||(r.phase==='reserved'&&r.ownerId===login.user.id))){
    next[id]=r?.phase==='reserved'?{...r,phase:'started',start:l.start,partialReturn:false}:{...r,previous:{start:r?.start||'',end:r?.end||''},phase:'started',person:login.user.name,ownerId:login.user.id,reservedAt:l.reservedAt||new Date().toISOString(),reserved:l.reserved||l.start,start:l.start,end:'',partialReturn:false};continue;
   }
   // Independent fields of the same active reservation may be merged without overwriting either side.
   if(b&&l&&r&&sameReservation(b,l)&&sameReservation(b,r)&&b.phase===l.phase&&b.phase===r.phase&&b.closed===l.closed&&b.closed===r.closed){
    const merged={...r};let collision=false;
    for(const field of new Set([...Object.keys(b),...Object.keys(l)])){
     if(eq(b[field],l[field]))continue;
     if(!eq(b[field],r[field])&&!eq(l[field],r[field])){collision=true;break;}
     assign(merged,field,l[field]);
    }
    if(!collision){next[id]=merged;continue;}
   }
   conflicts.push(id);
  }
  return {next,conflicts,B,L,R};
 }
 async function syncUsage(item,forced){
  const latest=(await api('getSharedRecords')).records[usageKey]||{version:'',value:'{}'};
  if(item.base==null&&!sameValue(item.value,latest.value))throw Error('以前の未送信記録：確認が必要');
  const plan=reconcileUsage(item.base??item.value,item.value,latest.value,forced);
  let verified=latest;
  const desired=JSON.stringify(plan.next);
  if(!sameValue(desired,latest.value)){
   await api('saveSharedRecords',{key:usageKey,value:desired,version:latest.version});
   verified=(await api('getSharedRecords')).records[usageKey];
   if(!verified||!usageChangesConfirmed(latest.value,desired,verified.value))throw Error('区域の変更をサーバー上で確認できません。端末の記録を保持します');
  }
  versions[usageKey]=verified.version;updatePrepared(usageKey,verified);
  if(outbox[usageKey]===item){
   const server=JSON.parse(verified.value);
   const archived=archiveUsageConflicts(plan,server,item);
   plan.conflicts=plan.conflicts.filter(id=>!archived.includes(id));
   if(archived.length&&archived.some(id=>plan.L[id]?.phase==='reserved'))window.territoryReservationConflict=true;
   if(plan.conflicts.length){
    const base={...server},local={...server};
    for(const id of plan.conflicts){
     if(plan.B[id]===undefined)delete base[id];else base[id]=plan.B[id];
     if(plan.L[id]===undefined)delete local[id];else local[id]=plan.L[id];
    }
    outbox[usageKey]={base:JSON.stringify(base),value:JSON.stringify(local),version:verified.version};
    rawSet.call(localStorage,usageKey,outbox[usageKey].value);
   }else{rawSet.call(localStorage,usageKey,verified.value);delete outbox[usageKey];}
   saveOutbox();window.dispatchEvent(new Event('storage'));
  }
  if(plan.conflicts.length){
   const reservedConflict=plan.conflicts.some(id=>plan.L[id]?.phase==='reserved'&&plan.R[id]?.phase&&plan.R[id]?.ownerId!==login.user.id);
   if(reservedConflict)window.territoryReservationConflict=true;
   throw Error('区域 '+plan.conflicts.join('、')+' の使用状況がサーバーと異なります。端末の記録は保持されています');
  }
 }
 const lastSyncErrors={};
 function flush(forced){queue=queue.then(async()=>{if(!navigator.onLine)return false;if(rawGet.call(localStorage,verifiedKey)!==login.user.id||rawGet.call(localStorage,'territory-google-signed-out'))return false;if(!Object.keys(outbox).length)return true;if(!window.TerritoryGoogleAuth.token()){try{await renewLogin();}catch(e){box.hidden=true;console.warn('認証更新に失敗',e.message);return false;}}let blocked=0;const errors=[];for(const k of Object.keys(outbox)){const item=outbox[k];if(!item)continue;delete lastSyncErrors[k];try{if(k===usageKey){await syncUsage(item,forced);continue;}let d;try{d=await api('saveSharedRecords',{key:k,value:item.value,version:item.version});}catch(err){const latest=(await api('getSharedRecords')).records[k];if(!latest)throw err;if(sameValue(latest.value,item.value)||(k==='territory-usage-v1'&&usageChangesConfirmed(item.base,item.value,latest.value))){d=latest;}else{if(item.base==null)throw Error('以前の未送信記録：確認が必要');if(k==='territory-usage-v1'){const b=JSON.parse(item.base),l=JSON.parse(item.value),r=JSON.parse(latest.value);const conflict=Object.keys(l).some(id=>!b[id]?.phase&&l[id]?.phase==='reserved'&&(r[id]?.phase||r[id]?.closed));if(conflict){if(outbox[k]===item){delete outbox[k];rawSet.call(localStorage,k,latest.value);versions[k]=latest.version;saveOutbox();window.dispatchEvent(new Event('storage'));}window.territoryReservationConflict=true;throw Error('この区域は既に予約済みです');}}const merged=merge(k,item.base,item.value,latest.value);d=await api('saveSharedRecords',{key:k,value:merged,version:latest.version});if(outbox[k]===item)rawSet.call(localStorage,k,merged);}}if(k==='territory-usage-v1'){const verified=(await api('getSharedRecords')).records[k];if(!verified||!usageChangesConfirmed(item.base,item.value,verified.value))throw Error('区域の変更をサーバー上で確認できません。端末の記録を保持します');d=verified;}versions[k]=d.version;updatePrepared(k,{version:d.version,value:typeof d.value==='string'?d.value:item.value});if(outbox[k]===item){if(typeof d.value==='string')rawSet.call(localStorage,k,d.value);delete outbox[k];}else outbox[k].version=d.version;saveOutbox();const current=JSON.parse(rawGet.call(localStorage,cacheKey)||'null');if(current){current.versions=versions;rawSet.call(localStorage,cacheKey,JSON.stringify(current));}}catch(e){blocked++;lastSyncErrors[k]=e.message;errors.push(e.message);console.warn('同期保留',k,e.message);}}if(blocked){box.hidden=true;return false;}box.hidden=!Object.keys(outbox).length;box.textContent=box.hidden?'':'未送信データ '+Object.keys(outbox).length+'件';return true;});return queue;}
 Storage.prototype.setItem=function(k,v){if(this!==localStorage||!allowed(k))return rawSet.call(this,k,v);v=String(v);if(rawGet.call(this,k)===v)return;if(!navigator.onLine&&(!validProfile(profile)||!mapOnly||!recordKeys.includes(k)||!profile.areas[areaId])){alert('オフライン保存済みの区域でのみ記録できます');throw Error('オフライン保存済みの区域が必要です');}if(!navigator.onLine&&!visit(k)){alert('この操作はオンライン時のみ可能です');throw Error('オンラインで操作してください');}outbox[k]={value:v,base:outbox[k]?outbox[k].base:rawGet.call(localStorage,k),version:outbox[k]?.version??versions[k]??''};saveOutbox();rawSet.call(this,k,v);box.hidden=false;box.textContent='';if(navigator.onLine)flush().then(ok=>{});};
 window.territorySaveDone=()=>flush();let refreshingUsage=false;async function refreshUsage(){if(refreshingUsage||!navigator.onLine||outbox['territory-usage-v1'])return;refreshingUsage=true;try{const d=await api('getSharedRecords');const v=d.records['territory-usage-v1'];if(v&&!outbox['territory-usage-v1']){versions['territory-usage-v1']=v.version;updatePrepared('territory-usage-v1',v);if(rawGet.call(localStorage,'territory-usage-v1')!==v.value){rawSet.call(localStorage,'territory-usage-v1',v.value);window.dispatchEvent(new Event('storage'));}}}catch(e){console.warn('予約同期失敗',e)}finally{refreshingUsage=false}}if(listOnly){window.addEventListener('focus',refreshUsage);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshUsage()});setInterval(refreshUsage,15000);}window.addEventListener('online',flush);window.addEventListener('offline',()=>{box.hidden=false;box.textContent='';});window.addEventListener('focus',()=>{if(navigator.onLine&&Object.keys(outbox).length)flush();});if(Object.keys(outbox).length&&navigator.onLine)flush();setInterval(()=>{if(navigator.onLine&&Object.keys(outbox).length)flush();},60000);


 const shellName='territory-shell-v53';
 const shellResources=['index.html','territories-v32.html','territories-list-v32.html?view=personal','territories-list-v32.html?view=active','shared-sync.js?v=67','google-auth-v33.js?v=64','https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css','https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js','https://cdn.jsdelivr.net/npm/@turf/turf@7/turf.min.js','https://cdn.jsdelivr.net/npm/osmtogeojson@3.0.0-beta.5/osmtogeojson.js'];
 const absolute=u=>new URL(u,location.href).href;const areaShells=id=>[...shellResources,'index.html?area='+encodeURIComponent(id)+'&from=personal','index.html?area='+encodeURIComponent(id)+'&from=territories'];
 function tilesFor(boundary){
  const pts=[];const walk=v=>{if(!Array.isArray(v))return;if(typeof v[0]==='number'&&typeof v[1]==='number')pts.push(v);else v.forEach(walk)};walk((boundary?.geometry||boundary)?.coordinates);if(!pts.length)throw Error('区域の境界線がありません');
  const xy=(lon,lat,z)=>{const n=2**z,r=Math.max(-85,Math.min(85,lat))*Math.PI/180;return [Math.floor((lon+180)/360*n),Math.floor((1-Math.asinh(Math.tan(r))/Math.PI)/2*n)]};
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),urls=[];for(let z=14;z<=18;z++){const [x0,y0]=xy(Math.min(...xs),Math.max(...ys),z),[x1,y1]=xy(Math.max(...xs),Math.min(...ys),z);for(let x=x0-1;x<=x1+1;x++)for(let y=y0-1;y<=y1+1;y++){urls.push('https://cyberjapandata.gsi.go.jp/xyz/pale/'+z+'/'+x+'/'+y+'.png');if(urls.length>1500)throw Error('区域が広すぎます');}}return urls;
 }
 window.territoryOfflineStatus=async(id,boundary)=>{try{
  const p=readJson(profileKey,null),a=p?.areas?.[id],saved=readJson('territory-offline-area:'+id,null),pins=readJson('territory-offline-pins',null);
  if(!validProfile(p)||!a||!saved||!Array.isArray(saved.buildings)||JSON.stringify(saved.boundary)!==JSON.stringify(boundary)||!pins?.getRespectPoints?.ok||!pins?.getMapPoints?.ok||!navigator.serviceWorker?.controller)return false;
  const usage=JSON.parse(p.records['territory-usage-v1']?.value||'{}');if(usage[id]?.ownerId!==p.login.user.id||usage[id]?.phase!=='started')return false;
  const shell=await caches.open(shellName),tiles=await caches.open('territory-gsi-pale-v1');
  for(const u of areaShells(id))if(!await shell.match(absolute(u)))return false;
  const urls=tilesFor(boundary);for(let i=0;i<urls.length;i+=30){const hits=await Promise.all(urls.slice(i,i+30).map(u=>tiles.match(u)));if(hits.some(x=>!x))return false;}return true;
 }catch{return false}};
 let preparing=null;
 window.territoryPrepareArea=async(id)=>{
  if(preparing)throw Error('別の区域を保存中です');
  if(!navigator.onLine||!navigator.serviceWorker?.controller||!('caches' in window))throw Error('オンラインで画面を再読み込みしてから保存してください');
  preparing=id;try{
   id=String(id);
   const ownedStarted=r=>!!(r&&r.ownerId===login.user.id&&r.phase==='started'&&!r.closed);
   const serverUsage=d=>JSON.parse(d.records['territory-usage-v1']?.value||'{}')[id];
   const pendingUsage=()=>outbox['territory-usage-v1']?JSON.parse(outbox['territory-usage-v1'].value||'{}')[id]:null;
   let latest=await api('getSharedRecords');
   // An unrelated pending record must not block downloading a server-confirmed assignment.
   if(!ownedStarted(serverUsage(latest))&&outbox['territory-usage-v1']){
    await flush();
    latest=await api('getSharedRecords');
   }
   if(!ownedStarted(serverUsage(latest))){
    const remote=serverUsage(latest),local=pendingUsage();
    if(ownedStarted(local)&&!remote?.closed&&!remote?.pendingReview&&(!remote?.phase||(remote.phase==='reserved'&&remote.ownerId===login.user.id))){
     const status=remote?.phase==='reserved'?'あなたの予約済み区域':'奉仕可能（未割当）';
     if(confirm('区域 '+id+' のサーバー上の状態は「'+status+'」です。\n端末に残っている開始日 '+local.start+' で奉仕を開始し、オフライン保存しますか？')){
      await flush({id,remote,local});latest=await api('getSharedRecords');
     }else throw Error('開始記録は端末に保存しています');
    }
   }
   if(!ownedStarted(serverUsage(latest))){
    const r=serverUsage(latest);
    if(r?.closed||r?.pendingReview)throw Error('区域 '+id+' は管理者が確認中、または使用不可です。管理画面で再開・公開してから区域を受け取ってください。');
    if(r?.phase&&r.ownerId!==login.user.id)throw Error('区域 '+id+' はほかの奉仕者が使用中です。');
    throw Error('区域 '+id+' の奉仕開始を確認できません。区域を受け取り直してください。');
   }
   if(outbox['territory-usage-v1']&&!ownedStarted(pendingUsage()))throw Error('この区域の変更を確認中です。少し待ってから保存してください');
   const findArea=result=>result?.areas?.find(a=>String(a.id)===id&&a.published!==false);
   const [selected,respect,extra]=await Promise.all([api('getFastAreas',{areaId:id}).catch(()=>null),api('getRespectPoints'),api('getMapPoints')]);
   let a=findArea(selected);
   // Some areas have only metadata in the fast response. Fetch the full area before preparing offline.
   if(!a||!Array.isArray(a.buildings)){
    const full=await api('getSharedAreas',{areaId:id});
    a=findArea(full);
   }
   if(!a)throw Error('区域の地図データを取得できませんでした。再試行してください');
   if(!Array.isArray(a.buildings))throw Error('この区域の建物データが取得できませんでした。再試行してください');
   const shell=await caches.open(shellName);
   for(const u of areaShells(id)){const url=absolute(u);if(new URL(url).origin===location.origin||!await shell.match(url)){const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw Error('アプリの保存に失敗しました');await shell.put(url,res);}}
   const tiles=await caches.open('territory-gsi-pale-v1'),urls=tilesFor(a.boundary);
   for(let i=0;i<urls.length;i+=3){await Promise.all(urls.slice(i,i+3).map(async u=>{if(!await tiles.match(u)){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);try{const res=await fetch(u,{mode:'cors',signal:controller.signal});if(!res.ok)throw Error('地図の保存に失敗しました');await tiles.put(u,res);}finally{clearTimeout(timer)}}}));}
   const pref=String(id)==='1'?'hirosawa':'territory-'+id;
   const keys=['territory-usage-v1','territory-visits-'+id,...(String(id)==='1'?['hirosawa-osm-visits-v1']:[]),...['service','people','area-note','custom','removed'].map(k=>pref+'-'+k+'-v1')];
   const defaults=k=>k.endsWith('-area-note-v1')?'""':/-(service|people|custom|removed)-v1$/.test(k)?'[]':'{}';
   if(rawGet.call(localStorage,verifiedKey)!==login.user.id||rawGet.call(localStorage,'territory-google-signed-out'))throw Error('ログイン状態が変わりました');const p=validProfile(profile)?profile:{login:{ok:true,role:'member',user:login.user},areas:{},records:{},expires:0};
   latest=await api('getSharedRecords');
   const confirmed=JSON.parse(latest.records['territory-usage-v1']?.value||'{}')[id];
   if(!ownedStarted(confirmed)||(outbox['territory-usage-v1']&&!ownedStarted(pendingUsage())))throw Error('区域の使用状況が変わりました。画面を更新してください');
   if(rawGet.call(localStorage,verifiedKey)!==login.user.id||rawGet.call(localStorage,'territory-google-signed-out'))throw Error('ログイン状態が変わりました');
   for(const k of keys){const v=latest.records[k]||{version:'',value:defaults(k)};p.records[k]=v;if(!outbox[k])rawSet.call(localStorage,k,v.value);}
   const {buildings,...meta}=a;p.areas[id]=meta;p.expires=Date.now()+24*60*60*1000;
   rawSet.call(localStorage,'territory-offline-area:'+id,JSON.stringify(a));
   rawSet.call(localStorage,'territory-offline-pins',JSON.stringify({getRespectPoints:respect,getMapPoints:extra,login:{ok:true,role:'member'},savedAt:Date.now()}));
   rawSet.call(localStorage,profileKey,JSON.stringify(p));profile=p;
   const ok=await window.territoryOfflineStatus(id,a.boundary);if(!ok)throw Error('保存内容の確認に失敗しました');
   window.dispatchEvent(new Event('territory-offline-ready'));return true;
  }finally{preparing=null;}
 };
 if(preview){document.getElementById('v23-refresh')?.remove();document.getElementById('listMain').inert=false;window.dispatchEvent(new Event('storage'));}step(100,'読み込み完了');loading.remove();document.body.inert=false;box.hidden=!offline&&!Object.keys(outbox).length;if(offline||Object.keys(outbox).length)box.textContent=(offline?'オフライン　':'')+'未送信データ '+Object.keys(outbox).length+'件';
 for(const s of document.querySelectorAll('script[type="application/x-territory-script"]')){const el=document.createElement('script');el.textContent=s.textContent;s.replaceWith(el);}
 }catch(e){loading.remove();document.body.inert=false;syncStyle.remove();box.style.removeProperty('display');box.hidden=false;box.textContent='共有データを開けません：'+e.message;box.style.background='#982f36';const b=document.createElement('button');b.textContent=e.code==='APPROVAL_REQUIRED'?'承認状況を確認する':'再読み込み';b.onclick=()=>{b.disabled=true;location.reload()};box.append(b);if(e.code==='APPROVAL_REQUIRED'){box.style.cssText='position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;background:#eae2d4;color:#432c23;';box.textContent=e.message.replace(/^login：/,'');box.append(b);}const panel=document.getElementById('listMain');if(panel&&!panel.hidden){panel.inert=false;const table=panel.querySelector('.scroll');if(table)table.inert=true;const sort=panel.querySelector('#sort');if(sort)sort.inert=true;const search=panel.querySelector('#search');if(search)search.disabled=true;const note=document.getElementById('v23-refresh');if(note)note.textContent='保存済み一覧（通信失敗・操作不可）';}}
})();
