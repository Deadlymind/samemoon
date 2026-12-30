const name = 'samemoon-v4';
const files = ['./','./index.html','./404.html','./icon.svg','./style.css','./cities.tsv',
  './app.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png',
  ...['app','astro','calendar','cities','drawing','en','horizon','icons','planner','postcard','time','weather','words','worker'].map(file=>'./src/'+file+'.mjs')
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
