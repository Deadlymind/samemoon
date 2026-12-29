const name = 'samemoon-v1';
const files = ['./','./index.html','./404.html','./icon.svg','./style.css','./cities.tsv',
  ...['app','astro','calendar','cities','drawing','en','icons','planner','time','weather','worker'].map(file=>'./src/'+file+'.mjs')
];
self.addEventListener('install', event=>{
  event.waitUntil(caches.open(name).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('samemoon-') && key!==name)
    .map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET' || url.origin!==self.location.origin) return;
  event.respondWith(caches.open(name).then(async cache=>{
    const hit=await cache.match(event.request,{ignoreSearch:true});
    if (hit) return hit;
    try { return await fetch(event.request); }
    catch { return await cache.match('./404.html'); }
  }));
});
