// Retire the experimental PWA worker after the requested rollback.
// No fetch handler, registration, navigation or page reload is introduced.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(name.startsWith('brasil-burguer-opening-'))await caches.delete(name);
  }
  await self.clients.claim();
  await self.registration.unregister();
})()));
