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
// Бетке бөтен код кірсе де, дерек тек өз серверіне ғана кете алады
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.trello.com; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'";
const csp = (): Plugin => ({ name: 'csp', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }] });
export default defineConfig({ base: './', plugins: [react(), sw(), csp()], build: { chunkSizeWarningLimit: 1500 } });
