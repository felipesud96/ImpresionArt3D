const CACHE='pive-shell-optional-photo-material-v28';
const STATIC=['/','/index.html','/styles.css','/app.js','/navigation.js','/storage-ui.js','/catalog.js','/boards.js','/search.js','/wizard.js','/order-lines.js','/order-group-ui.js','/order-group-cards.js','/size-group-wizard.js','/color-options.js','/creality-cloud.js','/favicon.svg','/manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const x=r.clone();caches.open(CACHE).then(c=>c.put(e.request,x));}return r}).catch(()=>caches.match(e.request)));});
