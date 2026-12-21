const CACHE='medtech-local-public-v411';
const SHELL=['./','./index.html','./style.css?v=411','./app.js?v=411','./core.js?v=411','./ocr-layout.js?v=411','./opencv-worker.js?v=43','./translation-worker.js?v=411','./catalog.json','./jszip.min.js','./manifest.json','./icon.png','./icon192.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(SHELL.map(path=>new Request(path,{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('medtech-local-public-')&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('fetch',event=>{const req=event.request;if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
const url=new URL(req.url);
if(req.mode==='navigate'){event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(req,{cache:'no-store'});if(response.ok){await cache.put('./index.html',response.clone());return response}}catch{}return await cache.match('./index.html')||Response.error()})());return}
if(/\.(?:js|css)$/.test(url.pathname)){event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(req,{cache:'no-store'});if(response.ok){await cache.put(req,response.clone());return response}}catch{}return await cache.match(req)||Response.error()})());return}
event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(req)||fetch(req)})())
});
