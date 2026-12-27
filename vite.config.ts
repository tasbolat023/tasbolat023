import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';

// Service worker: барлық файл алдын ала кэштеледі, қосымша интернетсіз ашылады
const sw = (): Plugin => ({
  name: 'sw', apply: 'build',
  generateBundle(_o, bundle) {
    const files = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png', ...Object.keys(bundle).filter((f) => f !== 'index.html').map((f) => './' + f)];
    const v = createHash('md5').update(Object.values(bundle).map((b: any) => b.code ?? b.source).join('')).digest('hex').slice(0, 8);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const C='tos-${v}',F=${JSON.stringify([...new Set(files)])};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('tos-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).catch(()=>e.request.mode==='navigate'?caches.match('./index.html'):Response.error())))});` });
  },
});
export default defineConfig({ base: './', plugins: [react(), sw()], build: { chunkSizeWarningLimit: 1500 } });
