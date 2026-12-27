# TASBOLAT SuperApp
Offline-first жеке басқару жүйесі. Архитектура: docs/ARCHITECTURE.md

## Жариялау (GitHub Pages)
Settings → Pages → Source: GitHub Actions. main тармағына әр push автоматты жарияланады.
Мекенжайды өзгертпеңіз: құрылғыдағы дерек мекенжайға байланған.

## Синхрондау
Supabase → SQL Editor → supabase/schema.sql → Run. Қосымшада: Баптаулар → Project URL және publishable кілт.

## Әзірлеу
npm ci · npm run dev · npm run build · npm test (Playwright қажет)

Әр құрылғыда кілт термеу үшін: репозиторийде Settings → Secrets and variables → Actions → Variables:
SUPABASE_URL, SUPABASE_KEY (тек publishable/anon кілті), содан кейін workflow-ды қайта іске қосыңыз.
Supabase → Authentication: Site URL-ге сайт мекенжайын жазыңыз; аккаунт ашқан соң жаңа тіркелуді өшіріңіз.
