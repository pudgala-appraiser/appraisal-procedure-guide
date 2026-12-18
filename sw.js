/* 검색대 적발 시 절차 — 오프라인 저장 (sw.js)
   한 번 통신이 되는 곳에서 열어 두면, 그 뒤에는 통신이 끊겨도 앱이 다시 열린다.
   · 화면(index.html): 통신이 되면 늘 새로 받아 와 저장해 둔다. 받지 못하면(끊김·4초 넘게 응답 없음) 저장해 둔 것을 연다.
   · 글꼴: 저장해 둔 것을 먼저 쓴다.
   이 파일을 고쳤을 때만 CACHE의 번호를 올린다. 앱의 판을 올릴 때는 index.html만 바꾸면 된다. */
const PREFIX = 'appraisal-procedure-guide-';   // 같은 주소(github.io)의 다른 앱 저장분과 섞이지 않게
const CACHE = PREFIX + '1';
const SCOPE = new URL(self.registration.scope);
const PAGE = new URL('index.html', SCOPE).href;
const FONTS = ['fonts/dasot-serif-300.woff2', 'fonts/dasot-serif-500.woff2'].map(f => new URL(f, SCOPE).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([PAGE].concat(FONTS))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 화면: 새로 받아 오되, 4초 안에 오지 않으면 저장해 둔 것을 연다. 늦게라도 온 것은 저장해 둔다
function freshPage(e) {
  const saved = () => caches.open(CACHE).then(c => c.match(PAGE));
  const net = fetch(PAGE, { cache: 'no-store' }).then(res => {
    if (!res.ok) throw new Error('status ' + res.status);
    const copy = res.clone();
    return caches.open(CACHE).then(c => c.put(PAGE, copy)).then(() => res);
  });
  e.waitUntil(net.catch(() => {}));
  const late = new Promise(resolve => setTimeout(resolve, 4000));
  return Promise.race([net, late.then(() => saved())])
    .then(res => res || net)
    .catch(() => saved().then(res => res || Response.error()));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  const path = url.pathname.slice(SCOPE.pathname.length);
  if (req.mode === 'navigate' || path === '' || path === 'index.html') { e.respondWith(freshPage(e)); return; }
  if (FONTS.includes(url.origin + url.pathname)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(url.origin + url.pathname).then(hit => hit || fetch(req).then(res => {
      if (res.ok) c.put(url.origin + url.pathname, res.clone());
      return res;
    }))));
  }
});
