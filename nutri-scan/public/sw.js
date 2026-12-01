/*
 * Service Worker básico de Nutrevo.
 * Guarda la cáscara de la aplicación y los recursos estáticos para que la PWA
 * pueda abrirse sin conexión. Las peticiones a servicios de IA nunca se cachean.
 */

const CACHE_ESTATICO = 'nutrevo-estatico-v1';
const CACHE_RUNTIME = 'nutrevo-runtime-v1';

const RECURSOS_BASE = [
  './',
  './index.html',
  './manifest.json',
  './favicon.ico',
  './logo-nutrevo.svg',
  './icon-192.png',
  './icon-512.png',
];

// Instalación: precarga de la cáscara de la aplicación.
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE_ESTATICO)
      .then((cache) => cache.addAll(RECURSOS_BASE))
      .then(() => self.skipWaiting())
  );
});

// Activación: limpieza de versiones anteriores del caché.
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(
          claves
            .filter(
              (clave) =>
                (clave.startsWith('nutriscan-') ||
                  clave.startsWith('nutrevo-')) &&
                clave !== CACHE_ESTATICO &&
                clave !== CACHE_RUNTIME
            )
            .map((clave) => caches.delete(clave))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Estrategia de red para las peticiones de la aplicación.
self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;

  if (peticion.method !== 'GET') return;

  const url = new URL(peticion.url);

  // Solo se gestionan recursos del mismo origen; las APIs de IA quedan fuera.
  if (url.origin !== self.location.origin) return;

  // Navegación: red primero y, si falla, la cáscara cacheada.
  if (peticion.mode === 'navigate') {
    evento.respondWith(
      fetch(peticion)
        .then((respuesta) => {
          const copia = respuesta.clone();
          caches.open(CACHE_RUNTIME).then((cache) => cache.put('./index.html', copia));
          return respuesta;
        })
        .catch(() =>
          caches
            .match('./index.html')
            .then((respuestaCache) => respuestaCache || caches.match('./'))
        )
    );
    return;
  }

  // Recursos estáticos: caché primero, actualización en segundo plano.
  evento.respondWith(
    caches.match(peticion).then((respuestaCache) => {
      const peticionRed = fetch(peticion)
        .then((respuesta) => {
          if (respuesta && respuesta.ok) {
            const copia = respuesta.clone();
            caches.open(CACHE_RUNTIME).then((cache) => cache.put(peticion, copia));
          }
          return respuesta;
        })
        .catch(() => respuestaCache);

      return respuestaCache || peticionRed;
    })
  );
});

// Al pulsar una notificación local de hidratación, enfoca o abre Nutrevo.
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();

  evento.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientes) => {
        for (const cliente of clientes) {
          if ('focus' in cliente) {
            return cliente.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow('./');
        }
        return undefined;
      })
  );
});
