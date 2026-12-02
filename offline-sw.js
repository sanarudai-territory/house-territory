const CACHE='territory-shell-v6';
const shell=['manifest.webmanifest','icon-192.png','icon-512.png','territories.html','index.html','shared-sync.js?v=offline5','https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css','https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js','https://cdn.jsdelivr.net/npm/@turf/turf@7/turf.min.js','https://cdn.jsdelivr.net/npm/osmtogeojson@3.0.0-beta.5/osmtogeojson.js','https://unpkg.com/leaflet@1.9.4/dist/leaflet.css','https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(shell);await self.skipWaiting();})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||!(u.origin===location.origin||['unpkg.com','cdn.jsdelivr.net'].includes(u.hostname)))return;e.respondWith((async()=>{const c=await caches.open(CACHE);try{const res=await fetch(r);if(res.ok)await c.put(r,res.clone());return res;}catch(err){const hit=await c.match(r,{ignoreSearch:u.origin===location.origin});if(hit)return hit;throw err;}})());});

const TILE='territory-gsi-pale-v1';
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.hostname!=='cyberjapandata.gsi.go.jp')return;e.respondWith((async()=>{const c=await caches.open(TILE);const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok||r.type==='opaque')await c.put(e.request,r.clone());return r;})());});
