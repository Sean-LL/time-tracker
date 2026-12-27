'use strict';
// Service Worker（PWA）：把页面和它要用的几个文件缓存下来，装成应用后断网也能打开。
// 改了 index.html、manifest.json 或 icons/ 里的文件后，把 VERSION 加一：新版本安装时重新预缓存，激活时删掉旧版本的缓存。
const VERSION = 'v5';
// 缓存存储按域名共享：GitHub Pages 上 <用户名>.github.io 下的所有项目是同一个域名，所以缓存名带应用前缀，清理时也只认带这个前缀的，别的应用的缓存不动
const PREFIX = 'time-tracker-';
const CACHE = PREFIX + VERSION;
// 相对路径按 sw.js 自己的地址解析，所以部署在 GitHub Pages 的 /<仓库名>/ 子目录下也成立
const PRECACHE = [
  './index.html',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()) // 新版本不等旧标签页关掉，装好就接管
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => keys.filter(k => k !== CACHE && k.startsWith(PREFIX))) // 只删本应用旧版本的缓存
      .then(old => Promise.all(old.map(k => caches.delete(k))))
      .then(() => self.clients.claim()) // 接管已经打开的页面，不然要刷新一次才受它控制
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return; // 只管本站的 GET，其余照常走网络
  e.respondWith(req.mode === 'navigate' ? pageFirst(req) : cacheFirst(req));
});

// 页面本身：先拿网上的最新版本并更新缓存，断网时才回缓存的
async function pageFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put('./index.html', res.clone());
    return res;
  } catch (err) {
    return await cache.match('./index.html');
  }
}

// 其他文件（manifest、图标）：有缓存就先回缓存，同时后台拿一份新的换上，下次打开就是新的；没缓存才等网络
async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req);
  const fresh = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; });
  if (cached) { fresh.catch(() => {}); return cached; } // 后台更新失败（如断网）不影响这次响应
  return fresh;
}
