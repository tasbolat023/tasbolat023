// Кайдзен сессиясының саны: ескі проблемамен бүгін істелген жұмыс (жасанды деректер)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = createServer(async (req, res) => { const p = req.url.split('?')[0].slice(1) || 'index.html'; try { res.writeHead(200, { 'content-type': types[p.split('.').pop()] }); res.end(await readFile('dist/' + p)); } catch { res.end(); } });
await new Promise((r) => server.listen(8813, r));
const URL_ = 'http://localhost:8813/', SHOTS = process.env.SHOTS || '/tmp', browser = await chromium.launch(), errs = [];
const open = async (o) => { const p = await (await browser.newContext({ serviceWorkers: 'block', ...o })).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2026-12-31T04:00:00Z')); await p.goto(URL_); return p; };
const rec = (kind, id, data) => ({ kind, id: `${kind}:${id}`, data, deleted: false, updatedAt: 1 });
const tx = (id, date, type, amount, category) => rec('money', id, { date, type, amount, category, account: 'account:k', created: 1 });

const L='Бұл сынақ үшін жазылған ұзын мәтін, ол толық көрінуі керек. '.repeat(4);
const records=[]; for (let k=0;k<25;k++){ const dt=new Date(Date.UTC(2026,11,31)-k*864e5).toISOString().slice(0,10); records.push(rec('session',dt,{date:dt,status:'done',minutes:60,fields:{k2:L,k4:L+dt},digest:{decision:'Шешім '+dt+'. '+L}})); }
writeFileSync('/tmp/t.json', JSON.stringify({ app:'TASBOLAT SuperApp', format:1, records }));
const p = await open({ ...devices['iPhone 13'], defaultBrowserType: undefined, colorScheme:'dark' });
await p.goto(URL_+'#/settings'); await p.setInputFiles('#import','/tmp/t.json'); await p.click('button:text-is("Біріктіру")'); await p.waitForTimeout(300);
await p.goto(URL_+'#/analytics'); for (const [l,n] of [['Бүгін',1],['Апталық',4],['Айлық',10],['Тоқсандық',10],['Жылдық',10]]) { await p.click('[data-life-period] button:text-is("'+l+'")'); await p.waitForTimeout(100);
 for (const m of ['Қандай тақырыптар','Қабылданған шешімдер']) { const w='[data-more="'+m+'"]'; if (!(await p.locator(w+' [data-group]').count())) await p.click(w+' button >> nth=0'); assert.equal(await p.locator(w+' [data-group]').count(), n, l+m); assert.ok(!(await p.locator(w).innerText()).includes('…')); }
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)); if (l==='Апталық') await p.locator('[data-section="Кайдзен"]').screenshot({path:SHOTS+'/topics.png'}); }
await p.click('[data-more="Қандай тақырыптар"] >> text=/^Тағы/'); assert.equal(await p.locator('[data-more="Қандай тақырыптар"] [data-group]').count(), 20);
assert.deepEqual(errs, []); console.log('✓ topics'); await browser.close(); server.close();
