// O Finanças mudou para https://nossosom.github.io/financas/. Este service worker só leva para lá e se desliga.
const NOVO = 'https://nossosom.github.io/financas/';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim();
  const cs = await self.clients.matchAll({ type: 'window' });
  for (const c of cs) { try { await c.navigate(NOVO); } catch (_) {} }
  await self.registration.unregister();
})()));
self.addEventListener('fetch', e => { if (e.request.mode === 'navigate') e.respondWith(Response.redirect(NOVO, 302)); });
