/* Bataille navale : cache hors ligne, à part de celui des échecs (portée bataille/). Changer V à chaque version. */
const V="bataille-navale-v5";
const FICHIERS=["./","index.html","bataille.css","manifest.webmanifest","js/regles.js","js/sons.js","js/distance.js","js/jeu.js","js/vue3d.js","modeles/flotte.glb","icons/icon-192.png","icons/icon-512.png","images/fr_FR.webp","images/fr_PA.webp","images/fr_PH.webp","images/fr_PT.webp","images/fr_SM.webp","images/uk_FR.webp","images/uk_PA.webp","images/uk_PH.webp","images/uk_PT.webp","images/uk_SM.webp","../fonts/nunito-400.woff2","../fonts/nunito-700.woff2","../fonts/nunito-800.woff2","../vendor/three/three.module.min.js","../vendor/three/three.core.min.js","../vendor/three/addons/loaders/GLTFLoader.js","../vendor/three/addons/utils/BufferGeometryUtils.js","../vendor/three/addons/environments/RoomEnvironment.js"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FICHIERS.map(f=>new Request(f,{cache:"reload"})))));self.skipWaiting();});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("bataille-navale-")&&x!==V).map(x=>caches.delete(x)))));self.clients.claim();});
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;
  if(new URL(e.request.url).origin!==location.origin)return; // relais du jeu à distance (flux continu) : jamais mis en cache
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));}return r;} // une page d'erreur ne remplace jamais un fichier du jeu
    ).catch(()=>caches.match(e.request,{ignoreSearch:true})));});
