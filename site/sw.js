// Keeps the app working offline. The app's own files: network first, saved copy if offline.
// Versioned data packages and icons never change at an address, so the saved copy is used first.
const APP='app-v1',LIB='lib-v1',IMG='img-v1',SHELL=['./','pokemon.json','meta.json','calc.js','replay.js','board.js','seen.json','review.js','plays.js','plan.js','leads.js','sync.js','live.js','manifest.webmanifest','icon-180.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(APP).then(c=>c.addAll(SHELL)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>![APP,LIB,IMG].includes(x)).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const saved=(name,req)=>caches.open(name).then(async c=>{const hit=await c.match(req);if(hit)return hit;const r=await fetch(req);if(r.ok||r.type==='opaque'&&name===LIB)c.put(req,r.clone());return r});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  if(u.origin===location.origin)e.respondWith(caches.open(APP).then(async c=>{try{const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}catch(x){return await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?await c.match('./'):Response.error())}}));
  else if(/(^|\.)(jsdelivr\.net|gstatic\.com|googleapis\.com)$/.test(u.hostname))e.respondWith(saved(LIB,e.request));
});
