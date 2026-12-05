const CACHE='territory-shell-v54';
const shell=['apartment-v32.html','manifest.webmanifest','admin.webmanifest','admin-icon-192.png','admin-icon-512.png','icon-192.png','icon-512.png','territories.html','territories-list-v32.html','territories-v32.html','territories-list-v32.html?view=personal','territories-list-v32.html?view=active','admin-v32.html','index.html','viewer.html','admin.html','admin.html?v=7','manage.html','publish.html','data.html','manage-map.html','create.html','shared-sync.js?v=67','google-auth-v33.js?v=64','password-dialog.js?v=1','https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css','https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js','https://cdn.jsdelivr.net/npm/@turf/turf@7/turf.min.js','https://cdn.jsdelivr.net/npm/osmtogeojson@3.0.0-beta.5/osmtogeojson.js','https://unpkg.com/leaflet@1.9.4/dist/leaflet.css','https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await Promise.allSettled(shell.map(u=>c.add(new Request(u,{cache:"no-store"}))));await self.skipWaiting();})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{const fresh=await caches.open(CACHE);const oldKeys=(await caches.keys()).filter(key=>key.startsWith('territory-shell-')&&key!==CACHE).sort((a,b)=>Number(b.split('v').pop())-Number(a.split('v').pop()));for(const key of oldKeys){const old=await caches.open(key);for(const req of await old.keys()){const url=new URL(req.url);if(url.origin===location.origin&&/\/(?:admin(?:-v\d+)?|manage|manage-map|publish|data|create)\.html$/.test(url.pathname))continue;if(!await fresh.match(req)){const hit=await old.match(req);if(hit)await fresh.put(req,hit);}}}for(const key of oldKeys)await caches.delete(key);await self.clients.claim();})()));
// Network first; cache only as fallback. Never impose a short timeout on map scripts.
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||!(u.origin===location.origin||['unpkg.com','cdn.jsdelivr.net'].includes(u.hostname)))return;
 // Admin pages require a live connection; never serve an obsolete authentication screen.
 if(u.origin===location.origin&&/\/(?:admin(?:-v\d+)?|manage|manage-map|publish|data|create)\.html$/.test(u.pathname)){e.respondWith(fetch(r,{cache:'no-store'}).catch(()=>new Response('管理画面を開くにはインターネット接続が必要です。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})));return;}
 e.respondWith((async()=>{
  try{
   const res=await fetch(r,u.origin===location.origin?{cache:'no-store'}:undefined);
   if(res.ok||res.type==='opaque'){
    const copy=res.clone();
    try{const c=await caches.open(CACHE);await c.put(r,copy);}catch(err){console.warn('cache write',err);}
   }
   return res;
  }catch(err){
   const c=await caches.open(CACHE);
   const hit=await c.match(r);
   if(hit)return hit;
   if(r.mode==='navigate'&&u.origin===location.origin&&u.pathname.endsWith('/index.html')){
    const shell=await c.match(new URL('index.html',self.registration.scope).href);
    if(shell)return shell;
   }
   return new Response('Offline',{status:503});
  }
 })());
});

const TILE='territory-gsi-pale-v1';
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.hostname!=='cyberjapandata.gsi.go.jp')return;e.respondWith((async()=>{const c=await caches.open(TILE);const hit=await c.match(e.request);if(hit)return hit;try{const r=await fetch(e.request);if(r.ok||r.type==='opaque')await c.put(e.request,r.clone());return r;}catch{return new Response('',{status:503});}})());});
