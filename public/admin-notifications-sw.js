// Retire the copied notification worker. Brasil Burguer uses its own local panel.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.registration.unregister()));
