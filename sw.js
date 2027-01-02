// 主网址以前是波波岛日语（现在在 /old/，它有自己的离线程序），去过的手机里还留着管主网址的那一份，靠这一份换掉它。没去过的不会装。
// 只管一件事：打开主网址，就去波波岛，没网也一样。别的一概不拦。存下来的录音、内容是 /old/ 的，一样都不删。
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { if (/^\/(index\.html)?$/.test(u.pathname)) e.respondWith(Response.redirect('/kiku/' + u.search)); return; }
  // 换的那一刻正开着旧页面的：它晚一点才读的那几页，网上已经没有了，从存下来的里头拿
  if (u.pathname.startsWith('/assets/')) e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
