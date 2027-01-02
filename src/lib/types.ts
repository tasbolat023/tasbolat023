import { isDate } from './dates';
import { W_DEFAULTS, isWork, normalizeWork, type WKind, type WMap } from '../work/types';
import { T_DEFAULTS, normalizeTrello, type TBoard, type TList, type TCard } from '../trello/model';

export const ENTRY_FIELDS = [
  ['events', 'Күннің негізгі оқиғалары'], ['did', 'Не істедім?'], ['learned', 'Не үйрендім?'], ['problem', 'Қандай мәселе болды?'], ['decision', 'Қандай шешім қабылдадым?'],
] as const;
// бұрынғы нұсқаның өрістері: толтырылған болса ғана көрсетіледі
export const OLD_ENTRY_FIELDS = [['happened', 'Бүгін не болды?'], ['insights', 'Ойлар мен инсайттар'], ['worked', 'Не жақсы шықты?'], ['failed', 'Не шықпады?'], ['extra', 'Қосымша жазбалар']] as const;
export const ENTRY_TYPES = ['Еркін заметка', 'Оқиға', 'Ой', 'Инсайт', 'Жеңіс', 'Сәтсіздік', 'Сабақ', 'Қорытынды'];

export const STAGES: { title: string; fields: [string, string, boolean?][] }[] = [
  { title: 'Өткен күнді талдау', fields: [
    ['yesterday', 'Кеше не болды?'], ['significant', 'Қандай маңызды оқиғалар болды?'], ['lostTime', 'Уақытымды неге жоғалттым?'],
    ['inefficient', 'Қандай әрекетім тиімсіз болды?'], ['annoyed', 'Қандай нәрсеге көңілім толмады?']] },
  { title: 'Мәселелерді анықтау', fields: [
    ['worries', 'Мені не мазалайды?'], ['cause', 'Оның себебі неде?'], ['control', 'Мен оған қалай әсер ете аламын?'], ['otherwise', 'Басқаша не істеуге болар еді?']] },
  { title: 'Шешімдер', fields: [
    ['solution', 'Мәселені қалай шешуге болады?', true], ['prevent', 'Қайталанбауы үшін не өзгерту керек?'], ['similar', 'Осындай жағдай тағы болса, не істеймін?'], ['advance', 'Қандай алдын алу шараларын қабылдаймын?']] },
  { title: 'Алгоритм құру', fields: [] },
  { title: 'Оптимизация', fields: [
    ['improve', 'Нені жақсарта аламын?'], ['efficiency', 'Қалай тиімдірек жұмыс істеймін?'], ['automate', 'Қандай әрекетті автоматтандыруға болады?'],
    ['optimize', 'Қандай артық әрекеттерді қысқартуға болады?'], ['study', 'Қандай білімді меңгеруім керек?']] },
  { title: 'Қорытынды', fields: [
    ['conclusion', 'Бүгінгі негізгі қорытынды', true], ['keyProblem', 'Ең маңызды мәселе', true], ['decision', 'Қабылданған шешім', true],
    ['different', 'Ертең нені басқаша жасаймын?', true], ['tomorrow', 'Ертеңгі басты жақсарту', true], ['lifeBetter', 'Что я сегодня сделал, чтобы улучшить свою жизнь?', true]] },
];

export const ALG_FIELDS = [
  ['problem', 'Қандай мәселені шешеді?'], ['do', 'Не істеу керек?'], ['dont', 'Не істемеу керек?'],
  ['steps', 'Әрекеттер реті (әр қадам жаңа жолдан)'], ['when', 'Қандай жағдайда қолдану керек?'], ['result', 'Қандай нәтиже күтіледі?'], ['note', 'Толық жазбалар'],
] as const;

export type Kind = WKind | 'path' | 'act' | 'proc' | 'effset' | 'book' | 'bookread' | 'bookcard' | 'bookthink' | 'bookphoto' | 'bookset' | 'person' | 'personphoto' | 'famevent' | 'bodykey' | 'body' | 'bodyphoto' | 'bodyset' | 'nprog' | 'nday' | 'npattern' | 'nlog' | 'nsess' | 'nmed' | 'ncheck' | 'npair' | 'meal' | 'mealphoto' | 'lifeprof' | 'lifeset' | 'lifeevent' | 'lifegoal' | 'lifeitem' | 'lifephoto' | 'lifecount' | 'sitem' | 'strat' | 'sreview' | 'entry' | 'session' | 'algorithm' | 'goal' | 'task' | 'cycle' | 'settings' | 'habit' | 'check' | 'strategy' | 'shist' | 'node' | 'edge' | 'summary' | 'quit' | 'qrelapse' | 'qcost' | 'qnote' | 'material' | 'mver' | 'zone' | 'tboard' | 'tlist' | 'tcard' | 'pin' | 'reflect' | 'problem' | 'resource' | 'qslip' | 'improve' | 'idea' | 'workout' | 'hstudy' | 'hobs' | 'hexp' | 'hmark' | 'money' | 'account' | 'category' | 'asset' | 'value' | 'capgoal' | 'scenario' | 'track' | 'mark' | 'daynote';
export type Status = 'todo' | 'progress' | 'done';
export const STATUS: Record<Status, string> = { todo: 'Басталмаған', progress: 'Орындалуда', done: 'Аяқталған' };

export interface Entry { date: string; type: string; text: string; fields: Record<string, string> }
export interface Habit { title: string; days: number[]; start: string }
export interface Check { habitId: string; date: string }
export interface Item { id: string; label: string; text: string }
export interface Strategy { title: string; items: Item[]; order?: number }
export interface StrategyVersion { section: string; date: string; title: string; items: Item[] }
export interface Node { text: string; x: number; y: number }
export interface Edge { from: string; to: string }
export interface Summary { period: string; text: string; fields?: Record<string, string> }
// main: «минимум күнде» қалатын негізгі әдет; sphere: аналитикадағы түрі (бос = атауынан танылады)
export interface Track { main?: boolean; sphere?: string; title: string; negative: boolean; order: number; archived: boolean; unit?: string; base?: number }
export interface Mark { habit: string; date: string; status: string; amount?: number; parts?: string }
export interface DayNote { habit: string; date: string; text: string }
export interface Category { name: string; type: string; icon: string; color: string }
export interface Asset { name: string; group: string }
export interface AssetValue { asset: string; date: string; value: number; at: number }
// debts: қарыз капиталдан азайтылсын ба (әдепкіде жоқ, пайдаланушы солай сұраған)
export interface CapGoal { target: number; debts?: boolean }
export interface Scenario { name: string; initial: number; rate: number; months: number; topup: number; topupDay: number; capitalize: boolean; every: number; start: string }
// Қаржы: бір операция бір жазба; аударым кіріс те, шығыс та емес
export interface Money { date: string; type: 'income' | 'expense' | 'transfer'; amount: number; category: string; account: string; toAccount: string; note: string; payee: string; source: string; created: number }
export interface Account { name: string; kind: string; balance: number; balanceDate: string; balanceAt: number }
// Жеке Конституция материалы және оның бұрынғы нұсқалары
export interface Material { title: string; type: string; category: string; spheres: string[]; description: string; text: string; when: string; actions: string; forbidden: string; problem: string; goal: string; steps: string[]; result: string; conclusion: string; tags: string[]; links: string[]; createdAt: string; status: string; favorite: boolean; order: number; zone: string }
// Пайдаланушы өзі ашқан тақта бөлімі
export interface Zone { title: string; order: number }
export interface MaterialVersion { materialId: string; at: string; json: string }
// Зиянды әдеттер: уақыт ISO сәтімен сақталады, таймер соған қарап есептеледі
export interface Quit { title: string; icon: string; color: string; description: string; start: string; currency: string; note: string; order: number; archived: boolean; secret: string; sweet: boolean }
export interface QuitRelapse { quitId: string; at: string; reason: string }
export interface QuitCost { quitId: string; from: string; amount: number }
export interface QuitNote { quitId: string; date: string; tag: string; text: string }
export interface Session { date: string; status: 'progress' | 'done'; minutes: number; step: number; fields: Record<string, string>; digest: Record<string, string> }
export interface Algorithm { title: string; category: string; fields: Record<string, string>; date: string; sessionDate: string | null }
// aim: осы жылдық мақсат қызмет ететін стратегия карточкасы
export interface Goal { aim?: string; auto?: number; priority?: string; top?: number; from?: number; plan?: string; tests?: { id: string; label: string; text: string }[]; start?: string; order?: number; level: 'year' | 'quarter' | 'month' | 'week' | 'day'; title: string; description: string; category: string; result: string; deadline: string; status: Status; progress: number; parentId: string | null; quarter: number; month: number; year: number; why: string; current: number; target: number; unit: string }
// «Тиімділік» бағасы: w маңызы, q сапасы, n мақсатқа жақындатуы, e кеткен күш (1–5); бағаланбаса өріс болмайды (0 емес). pay: Қаржыдағы шығындардың id-і, easy: оңайырақ жолы, quick: қарапайым беттен жазылған (жоспарда болған-болмағаны сұралмаған)
export interface Eff { cat?: string; w?: number; q?: number; n?: number; e?: number; easy?: string; result?: string; pay?: string[]; main?: boolean; quick?: boolean }
// «Тиімділік» тақырыбы: А нүктесі → Б нүктесі. marks: күн → қазіргі деңгей (from..to шкаласында); body: деңгей «Дене динамикасындағы» салмақтан алынады
// acts: id → әрекет; fit: yes тікелей, half жанама, no апармайды; log: күн → неше рет; track: әдеттен алынса, соның id-і
export interface PAct { title: string; n: number; per: string; mins: number; fit: string; track: string; from: string; order: number; log: Record<string, number> }
export interface Path { title: string; a: string; b: string; unit: string; from: number; to: number; start: string; due: string; body: boolean; marks: Record<string, number>; acts: Record<string, PAct>; archived: boolean; created: number }
// Жоспардан тыс болған әрекет (жоспардағысы — кәдімгі task, бөлек көшірмесі жоқ)
export interface Act { date: string; title: string; mins: number; goalId: string | null; eff: Eff; created: number }
// Процесс: changes — өзгеріс енгізілген күн → не өзгерді; mins, qual — күн → өлшеу. Ескі өлшеулер өшпейді
export interface Proc { title: string; now: string; hard: string; idea: string; expect: string; target: number; changes: Record<string, string>; mins: Record<string, number>; qual: Record<string, number>; archived: boolean; created: number }
// full: толық режим; w: басқа бөлімнен өзі келетін уақыттың маңызы
export interface EffSet { full: boolean; w: Record<string, number> }
export interface Task { eff?: Eff; auto?: string; minutes?: number; spent?: number; skill?: string; title: string; due: string; done: boolean; goalId: string | null; note?: string; doneAt?: string; priority?: string; top?: number; order?: number }
export interface Cycle { year: number; q: number; weeks: Record<string, { plan: string; result: string }>; problems: string; analysis: string; rest: Record<string, string> }
// таңдаулы карточка; карточканың өз мазмұнына тиіспейді
// Kaizen проблемасы және одан шыққан ресурс (алгоритм бөлек сақталады)
export interface Problem { date: string; title: string; what: string; why: string; root: string; effect: string; chance: string; category: string; status: string; solution: string; prevent: string; ifAgain: string; precaution: string; stop: string; parentId: string | null; algorithmId: string | null; priority: string; top?: number; log?: Record<string, string>; focus?: number; from?: string; days?: Record<string, string>; nexts?: Record<string, string>; outcome?: string }
export interface Resource { date: string; type: string; title: string; text: string; problemId: string | null }
export interface QuitSlip { quitId: string; at: string; litres: number; money: number; place: string; note: string; drink: string }
export interface Pin { cardId: string }
// күнделікті рефлексия: бір күнге бір жазба (id = reflect:күні); add/drop — қолмен түзетілген тақырыптар
export interface Reflect { date: string; fields: Record<string, string>; done: boolean; doneAt: string; add: string[]; drop: string[]; goal?: string }
export interface Settings { start: string; end: string }
export interface Improve { date: string; status: 'progress' | 'done'; answers: Record<string, string>; more: Record<string, string>; title: string; current: string; weak: string; options: string; chosen: string; expected: string; stage: string; evaluation: string; score: number; minutes: number; digest: Record<string, string> }
export interface Idea { date: string; title: string; category: string; current: string; better: string; change: string; how: string; tool: string; saving: string; result: string; firstStep: string; done: boolean }
// турник жаттығуы; sets — «3,2,2» түрінде, band — резинкамен
export interface Workout { date: string; band: boolean; help: string; sets: string; note: string; test: boolean }
// Әдетті зерттеу (сигнал → әрекет → сыйақы): зерттеу, бақылау, эксперимент, нәтиже белгісі
export interface HStudy { date: string; title: string; stage: number; status: string; obsDays: number; algorithmId: string | null; fields: Record<string, string> }
export interface HObs { studyId: string; at: string; fields: Record<string, string> }
export interface HExp { studyId: string; date: string; fields: Record<string, string> }
export interface HMark { studyId: string; date: string; fields: Record<string, string> }
// Стратегия: доска мен карта дәл осы бір жазбаны көрсетеді (бөлек көшірме жоқ).
// places: қай жерде тұрғаны (mission, a, b, y1..y5, road, base); бос болса «Жылсыз». Бір карточка бірнеше жерде тұра алады.
export interface SItem { title: string; desc: string; result: string; note: string; places: string[]; ask: string; areas: string[]; status: string; due: string; type: string; parentId: string | null; links: string[]; order: number; dx: number; dy: number; source: string }
export interface Strat { start: string; ends: string[]; areas: string[]; hide?: string[]; names?: Record<string, string> }
export interface SReview { date: string; answers: Record<string, string>; json: string }
// Тамақтану күнделігі: бағасы қойылмаған өріс '' болып қалады, 0 болып саналмайды
export interface Meal { date: string; time: string; kind: string; food: string; size: string; note: string; hunger: string; why: string[]; full: string; slow: string; phone: string; taste: string; more: string; feel: string; energy: string; again: string; own: string }
// «Дене динамикасы»: body — бір күннің өлшеуі (id = body:<күн>, weight 0 = тек фото), bodyphoto — сол күннің фотосы, bodyset — мақсат (id = body:set); fields: фотоның масштабы
export interface Body { date: string; weight: number; note: string }
export interface BodyPhoto { date: string; side: string; data: string; thumb: string; created: number }
export interface BodySet { target: number; start: number; goalId: string; fields: Record<string, string> }
export interface BodyKey { kid: string; salt: string; iv: string; wrapped: string; rounds: number }
export interface MealPhoto { meal: string; data: string }
// Өмір күнтізбесі
export interface LifeProf { name: string; birth: string; span: number }
export interface LifeSet { design: string; past: string; left: string; today: string; event: string; hide: string[] }
export interface LifeEvent { who: string; date: string; title: string; note: string }
export interface LifeGoal { age: number; answers: Record<string, string>; note: string }
export interface LifeItem { age: number; text: string; done: boolean; order: number }
export interface LifePhoto { age: number; data: string; caption: string; created: number }
// Шежіре. Байланыстың бір ғана түпнұсқасы бар: баланың father/mother өрісі және spouses. Балалар, бауырлар, туыстық атау содан есептеледі
export interface Person { name: string; sex: '' | 'm' | 'f'; born: string; died: string; dead: boolean; place: string; father: string; mother: string; spouses: string[]; call: string; than: { id: string; older: boolean } | null; bio: string; history: string; note: string; face: string; created: number }
// person: адамның не оқиғаның id-і; doc: құжаттың (PDF) файл аты
export interface PersonPhoto { person: string; data: string; caption: string; date: string; doc: string; created: number }
export interface FamEvent { date: string; title: string; text: string; people: string[]; created: number }
// «Әлі қанша рет?»: n рет, per — week | month | year
export interface LifeCount { title: string; n: number; per: string; order: number }
export const LIFE_KINDS: Kind[] = ['lifeprof', 'lifeset', 'lifeevent', 'lifegoal', 'lifeitem', 'lifephoto', 'lifecount'];
// «Жаңа мен 2.0»: nprog — бір айналым (end бос = жүріп жатыр; fields — диагностика, me — жаңа тұлға құжаты, links — қасиет → әдет), nday — 28 күннің бірі (id = nday:<айналым>:<n>),
// npattern — ескі үлгі, nlog — «Өзіңді бақыла» жазбасы, nsess — медитация сессиясы, nmed — өз медитациясы, ncheck — кешкі бір жауап (id = ncheck:күні)
export interface NProg { start: string; end: string; fields: Record<string, string>; me: Record<string, string>; links: Record<string, string> }
export interface NDay { run: string; n: number; date: string; doneAt: string; fields: Record<string, string> }
export interface NPattern { run: string; title: string; order: number; problemId: string; fields: Record<string, string> }
export interface NLog { run: string; date: string; time: string; emotion: string; power: number; took: string; fields: Record<string, string> }
export interface NSess { run: string; med: string; title: string; n: number; date: string; time: string; minutes: number; fields: Record<string, string> }
export interface NMed { title: string; aim: string; min: number; text: string }
// npair — өзім қойған қасиет: title, жаңа мен (fresh) мен ескі мен (old) не істейді; marks: күн → 'old' | 'new', notes: күн → қай жерде
export interface NPair { title: string; old: string; fresh: string; start: string; done: string; order: number; marks: Record<string, string>; notes: Record<string, string> }
export interface NCheck { run: string; date: string; was: string; evening: string }
// «Менің кітапханам». Кітаптың күйі мен күндері бөлек сақталмайды: оқу кезеңдерінен (bookread) есептеледі
// again: кітапқа қайта оралатын күн
export interface Book { title: string; author: string; topic: string; pages: number; format: string; note: string; classic: boolean; again: string; created: number }
// back: толық оқу емес, белгіленген жерлерге қайта оралу; mins: күн → минут
export interface BookRead { book: string; format: string; start: string; end: string; done: boolean; page: number; mins: Record<string, number>; summary: string; back: boolean; created: number }
// author: кітапсыз, тек авторы белгілі ойда ғана (book бос). type: p — ақуыз (қолдану), c — көмірсу (ойлану). log: күйге өткен күні; links: «қайда>жазбаның id-і»; seen, step: соңғы қайталау.
// Ақуызда seen — шынымен қолданғанын растаған күн, again — кейінге қалдырылған күн
export interface BookCard { book: string; author: string; type: string; text: string; page: string; date: string; status: string; star: boolean; action: string; area: string; solves: string; planned: string; expected: string; actual: string; why: string; question: string; thought: string; again: string; seen: string; step: number; log: Record<string, string>; links: string[]; created: number }
// kind: think — ойлану сессиясы, recall — қайталау, note — сессиясыз қосылған қорытынды; text: қорытынды
export interface BookThink { card: string; book: string; date: string; secs: number; kind: string; done: boolean; fields: Record<string, string>; text: string; created: number }
export interface BookPhoto { book: string; data: string }
// dash: басты беттегі күндік бір карточкаға жауап берілген күн
export interface BookSet { gaps: string; days: number[]; pick: string; pickDate: string; dash: string }
export interface DataMap extends WMap { path: Path; act: Act; proc: Proc; effset: EffSet; book: Book; bookread: BookRead; bookcard: BookCard; bookthink: BookThink; bookphoto: BookPhoto; bookset: BookSet; person: Person; personphoto: PersonPhoto; famevent: FamEvent; bodykey: BodyKey; body: Body; bodyphoto: BodyPhoto; bodyset: BodySet; nprog: NProg; nday: NDay; npattern: NPattern; nlog: NLog; nsess: NSess; nmed: NMed; ncheck: NCheck; npair: NPair; meal: Meal; mealphoto: MealPhoto; lifeprof: LifeProf; lifeset: LifeSet; lifeevent: LifeEvent; lifegoal: LifeGoal; lifeitem: LifeItem; lifephoto: LifePhoto; lifecount: LifeCount; sitem: SItem; strat: Strat; sreview: SReview; daynote: DayNote; track: Track; mark: Mark; money: Money; account: Account; category: Category; asset: Asset; value: AssetValue; capgoal: CapGoal; scenario: Scenario; hstudy: HStudy; hobs: HObs; hexp: HExp; hmark: HMark; workout: Workout; entry: Entry; session: Session; algorithm: Algorithm; goal: Goal; task: Task; cycle: Cycle; settings: Settings; habit: Habit; check: Check; strategy: Strategy; shist: StrategyVersion; node: Node; edge: Edge; summary: Summary; quit: Quit; qrelapse: QuitRelapse; qcost: QuitCost; qnote: QuitNote; material: Material; mver: MaterialVersion; zone: Zone; tboard: TBoard; tlist: TList; tcard: TCard; pin: Pin; reflect: Reflect; problem: Problem; resource: Resource; qslip: QuitSlip; improve: Improve; idea: Idea }

export interface Rec<K extends Kind = Kind> { id: string; kind: K; data: DataMap[K] | null; deleted: boolean; updatedAt: number; dirty: boolean; base?: unknown } // base: соңғы синхрондалған мазмұны, тек жіберілмеген жазбада тұрады

export const DEFAULTS: DataMap = {
  path: { title: '', a: '', b: '', unit: '', from: 0, to: 10, start: '', due: '', body: false, marks: {}, acts: {}, archived: false, created: 0 },
  act: { date: '', title: '', mins: 0, goalId: null, eff: {}, created: 0 },
  proc: { title: '', now: '', hard: '', idea: '', expect: '', target: 0, changes: {}, mins: {}, qual: {}, archived: false, created: 0 },
  effset: { full: false, w: {} },
  book: { title: '', author: '', topic: '', pages: 0, format: '', note: '', classic: false, again: '', created: 0 },
  bookread: { book: '', format: '', start: '', end: '', done: false, page: 0, mins: {}, summary: '', back: false, created: 0 },
  bookcard: { book: '', author: '', type: 'p', text: '', page: '', date: '', status: 'todo', star: false, action: '', area: '', solves: '', planned: '', expected: '', actual: '', why: '', question: '', thought: '', again: '', seen: '', step: 0, log: {}, links: [], created: 0 },
  bookthink: { card: '', book: '', date: '', secs: 0, kind: 'think', done: false, fields: {}, text: '', created: 0 },
  bookphoto: { book: '', data: '' },
  bookset: { gaps: '7,30,90,180,365', days: [0, 1, 2, 3, 4, 5, 6], pick: '', pickDate: '', dash: '' },
  person: { name: '', sex: '', born: '', died: '', dead: false, place: '', father: '', mother: '', spouses: [], call: '', than: null, bio: '', history: '', note: '', face: '', created: 0 },
  personphoto: { person: '', data: '', caption: '', date: '', doc: '', created: 0 },
  famevent: { date: '', title: '', text: '', people: [], created: 0 },
  nprog: { start: '', end: '', fields: {}, me: {}, links: {} },
  nday: { run: '', n: 0, date: '', doneAt: '', fields: {} },
  npattern: { run: '', title: '', order: 0, problemId: '', fields: {} },
  nlog: { run: '', date: '', time: '', emotion: '', power: 0, took: '', fields: {} },
  nsess: { run: '', med: '', title: '', n: 0, date: '', time: '', minutes: 0, fields: {} },
  nmed: { title: '', aim: '', min: 10, text: '' },
  npair: { title: '', old: '', fresh: '', start: '', done: '', order: 0, marks: {}, notes: {} },
  ncheck: { run: '', date: '', was: '', evening: '' },
  meal: { date: '', time: '', kind: 'snack', food: '', size: '', note: '', hunger: '', why: [], full: '', slow: '', phone: '', taste: '', more: '', feel: '', energy: '', again: '', own: '' },
  mealphoto: { meal: '', data: '' },
  body: { date: '', weight: 0, note: '' },
  bodyphoto: { date: '', side: 'front', data: '', thumb: '', created: 0 },
  bodykey: { kid: '', salt: '', iv: '', wrapped: '', rounds: 0 },
  bodyset: { target: 0, start: 0, goalId: '', fields: {} },
  lifeprof: { name: '', birth: '', span: 80 },
  lifeset: { design: 'weeks', past: '', left: '', today: '', event: '', hide: [] },
  lifeevent: { who: 'me', date: '', title: '', note: '' },
  lifegoal: { age: 0, answers: {}, note: '' },
  lifeitem: { age: 0, text: '', done: false, order: 0 },
  lifephoto: { age: 0, data: '', caption: '', created: 0 },
  lifecount: { title: '', n: 1, per: 'month', order: 0 },
  sitem: { title: '', desc: '', result: '', note: '', places: [], ask: '', areas: [], status: '', due: '', type: '', parentId: null, links: [], order: 0, dx: 0, dy: 0, source: '' },
  strat: { start: '', ends: [], areas: ['Қаржы', 'Денсаулық', 'Кәсіп', 'Жеке даму', 'Отбасы', 'Дағдылар', 'Жобалар', 'Руханият'], hide: [], names: {} },
  sreview: { date: '', answers: {}, json: '' },
  daynote: { habit: '', date: '', text: '' },
  track: { main: false, sphere: '', title: '', negative: false, order: 0, archived: false, unit: '', base: 0 },
  mark: { habit: '', date: '', status: 'done', amount: 0, parts: '' },
  category: { name: '', type: 'expense', icon: '', color: '' },
  asset: { name: '', group: 'other' },
  value: { asset: '', date: '', value: 0, at: 0 },
  capgoal: { target: 0, debts: false },
  scenario: { name: '', initial: 0, rate: 0, months: 12, topup: 0, topupDay: 1, capitalize: true, every: 1, start: '' },
  money: { date: '', type: 'expense', amount: 0, category: '', account: '', toAccount: '', note: '', payee: '', source: '', created: 0 },
  account: { name: '', kind: 'bank', balance: 0, balanceDate: '', balanceAt: 0 },
  entry: { date: '', type: 'Еркін заметка', text: '', fields: {} },
  session: { date: '', status: 'progress', minutes: 60, step: 0, fields: {}, digest: {} },
  algorithm: { title: '', category: '', fields: {}, date: '', sessionDate: null },
  goal: { aim: '', auto: 0, level: 'year', title: '', description: '', category: '', result: '', deadline: '', status: 'todo', progress: 0, parentId: null, quarter: 1, month: 1, year: 2027, why: '', current: 0, target: 0, unit: '', order: 0, start: '', plan: '', tests: [], priority: '', top: 0, from: 0 },
  task: { eff: {}, auto: '', minutes: 0, spent: 0, skill: '', note: '', title: '', due: '', done: false, goalId: null, doneAt: '', priority: '', top: 0, order: 0 },
  cycle: { year: 2027, q: 1, weeks: {}, problems: '', analysis: '', rest: {} },
  settings: { start: '2024-01-01', end: '2031-01-01' },
  habit: { title: '', days: [0, 1, 2, 3, 4, 5, 6], start: '2027-01-01' },
  check: { habitId: '', date: '' },
  strategy: { title: '', items: [], order: 0 },
  shist: { section: '', date: '', title: '', items: [] },
  node: { text: '', x: 0, y: 0 },
  edge: { from: '', to: '' },
  summary: { period: '', text: '', fields: {} },
  quit: { title: '', icon: '🚫', color: '#2563eb', description: '', start: '', currency: 'KZT', note: '', order: 0, archived: false, secret: '', sweet: false },
  qrelapse: { quitId: '', at: '', reason: '' },
  qslip: { quitId: '', at: '', litres: 0, money: 0, place: '', note: '', drink: '' },
  improve: { date: '', status: 'progress', answers: {}, more: {}, title: '', current: '', weak: '', options: '', chosen: '', expected: '', stage: 'plan', evaluation: '', score: 0, minutes: 60, digest: {} },
  idea: { date: '', title: '', category: '', current: '', better: '', change: '', how: '', tool: '', saving: '', result: '', firstStep: '', done: false },
  qcost: { quitId: '', from: '', amount: 0 },
  qnote: { quitId: '', date: '', tag: 'state', text: '' },
  material: { title: '', type: 'rule', category: '', spheres: [], description: '', text: '', when: '', actions: '', forbidden: '', problem: '', goal: '', steps: [], result: '', conclusion: '', tags: [], links: [], createdAt: '', status: 'active', favorite: false, order: 0, zone: '' },
  mver: { materialId: '', at: '', json: '' },
  zone: { title: '', order: 0 },
  workout: { date: '', band: false, help: '', sets: '', note: '', test: false },
  pin: { cardId: '' },
  hstudy: { date: '', title: '', stage: 1, status: 'active', obsDays: 7, algorithmId: null, fields: {} },
  hobs: { studyId: '', at: '', fields: {} },
  hexp: { studyId: '', date: '', fields: {} },
  hmark: { studyId: '', date: '', fields: {} },
  problem: { date: '', title: '', what: '', why: '', root: '', effect: '', chance: '', category: 'Басқа', status: 'new', solution: '', prevent: '', ifAgain: '', precaution: '', stop: '', parentId: null, algorithmId: null, priority: '', top: 0, log: {}, focus: 0, from: '', days: {}, nexts: {}, outcome: '' },
  resource: { date: '', type: 'rule', title: '', text: '', problemId: null },
  reflect: { date: '', fields: {}, done: false, doneAt: '', add: [], drop: [] },
  ...T_DEFAULTS,
  ...W_DEFAULTS,
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

// Сырттан келген (импорт, сервер) деректі үлгіге келтіреді; жарамсызы null
export function normalize(raw: any): Rec | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !(String(raw.kind) in DEFAULTS)) return null;
  const kind = raw.kind as Kind;
  const base = { id: raw.id, kind, updatedAt: Number(raw.updatedAt) || 0, dirty: !!raw.dirty, ...(raw.dirty && isObj(raw.base) ? { base: raw.base } : {}) };
  // өшірілген жазбаның мазмұны себетте сақталады
  if (raw.deleted && !isObj(raw.data)) return { ...base, deleted: true, data: null };
  if (!isObj(raw.data)) return null;
  if (kind === 'tboard' || kind === 'tlist' || kind === 'tcard') return { ...base, deleted: !!raw.deleted, data: normalizeTrello(kind, raw.data) };
  // бұл нұсқа білмейтін өрістер (жаңа нұсқа қосқан) өзгеріссіз сақталады, әйтпесе ескі құрылғы оларды өшіріп жібереді
  const out: any = Object.fromEntries(Object.entries(raw.data).filter(([k, v]) => !(k in DEFAULTS[kind]) && k !== '__proto__' && k !== 'id' && v !== undefined));
  for (const [k, def] of Object.entries(DEFAULTS[kind])) {
    const v = (raw.data as any)[k];
    if (def === null) out[k] = typeof v === 'string' ? v : null;
    else if (Array.isArray(def)) out[k] = !Array.isArray(v) ? def : ['spheres', 'steps', 'tags', 'links', 'add', 'drop', 'places', 'areas', 'ends', 'hide', 'why', 'spouses', 'people'].includes(k)
      ? v.filter((x) => typeof x === 'string')
      : k === 'days'
      ? v.filter((n) => Number.isInteger(n) && n >= 0 && n < 7)
      : v.filter(isObj).map((i: any) => ({ id: String(i.id ?? ''), label: String(i.label ?? ''), text: String(i.text ?? '') }));
    else if (isObj(def)) out[k] = isObj(v) ? v : {};
    else out[k] = typeof v === typeof def ? v : def;
  }
  if (kind === 'person') { const t = raw.data.than; out.than = isObj(t) && typeof (t as any).id === 'string' ? { id: (t as any).id, older: !!(t as any).older } : null; }
  // мәтін өрістерінің ішінде тек дұрыс түрлер қалады
  if (out.fields) out.fields = Object.fromEntries(Object.entries(out.fields).filter(([, v]) => typeof v === 'string'));
  if (out.rest) out.rest = Object.fromEntries(Object.entries(out.rest).filter(([, v]) => typeof v === 'string'));
  if (out.weeks) out.weeks = Object.fromEntries(Object.entries(out.weeks as Record<string, any>).filter(([, v]) => isObj(v)).map(([k, v]) => [k, { plan: String(v.plan ?? ''), result: String(v.result ?? '') }]));
  if ((kind === 'entry' || kind === 'session' || kind === 'check' || kind === 'reflect' || kind === 'problem' || kind === 'resource') && !isDate(out.date)) return null;
  if (kind === 'quit' && (Number.isNaN(Date.parse(out.start)) || !/^#[0-9a-f]{6}$/i.test(out.color))) return null;
  if ((kind === 'qrelapse' || kind === 'qslip') && Number.isNaN(Date.parse(out.at))) return null;
  if ((kind === 'qcost' && !(isDate(out.from) && out.amount >= 0)) || (kind === 'qnote' && !isDate(out.date))) return null;
  if (kind === 'nprog') { if (!isDate(out.start) || (out.end && !isDate(out.end))) return null; for (const k of ['me', 'links']) out[k] = Object.fromEntries(Object.entries(out[k]).filter(([, v]) => typeof v === 'string')); }
  if (kind === 'nday' && !(Number.isInteger(out.n) && out.n >= 1 && out.n <= 28)) return null;
  if ((kind === 'nlog' || kind === 'nsess') && !(isDate(out.date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(out.time))) return null;
  if (kind === 'npair') out.notes = Object.fromEntries(Object.entries(out.notes).filter(([d, v]) => isDate(d) && typeof v === 'string'));
  if (kind === 'npair') out.marks = Object.fromEntries(Object.entries(out.marks).filter(([d, v]) => isDate(d) && (v === 'old' || v === 'new' || v === '')));
  if (kind === 'ncheck' && !isDate(out.date)) return null;
  if ((kind === 'body' || kind === 'bodyphoto') && !isDate(out.date)) return null;
  if (kind === 'body' && out.weight !== 0 && !(out.weight >= 20 && out.weight <= 400)) return null;
  if (kind === 'meal' && !(isDate(out.date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(out.time))) return null;
  // кітапхана: қате күн бүкіл көшірмені жарамсыз етпейді, тек бос болып қалады
  if (kind.startsWith('book')) {
    for (const k of ['start', 'end', 'again', 'seen', 'planned', 'date', 'pickDate', 'dash']) if (k in DEFAULTS[kind] && out[k] && !isDate(out[k])) out[k] = '';
    if (out.mins) out.mins = Object.fromEntries(Object.entries(out.mins).filter(([d, n]) => isDate(d) && typeof n === 'number' && n > 0 && n <= 1440));
    if (out.log) out.log = Object.fromEntries(Object.entries(out.log).filter(([, d]) => isDate(d)));
  }
  if (kind === 'path') {
    const nums = (o: unknown, min: number) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([d, n]) => isDate(d) && typeof n === 'number' && Number.isFinite(n) && n >= min)), str = (v: unknown) => (typeof v === 'string' ? v : ''), num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
    for (const k of ['start', 'due']) if (out[k] && !isDate(out[k])) out[k] = '';
    out.marks = nums(out.marks, -1e9);
    out.acts = Object.fromEntries(Object.entries(out.acts).filter(([, x]) => isObj(x)).map(([id, x]: [string, any]) => [id, { ...x, title: str(x.title), n: num(x.n), per: x.per === 'total' ? 'total' : 'week', mins: num(x.mins), fit: ['yes', 'half', 'no'].includes(x.fit) ? x.fit : '', track: str(x.track), from: isDate(x.from) ? x.from : '', order: num(x.order), log: nums(x.log, 0) }]));
  }
  if (kind === 'act') { if (!isDate(out.date)) return null; if (!(out.mins > 0 && out.mins <= 1440)) out.mins = 0; }
  if (kind === 'proc') {
    for (const [k, max] of [['mins', 1440], ['qual', 5]] as const) out[k] = Object.fromEntries(Object.entries(out[k]).filter(([d, n]) => isDate(d) && typeof n === 'number' && n > 0 && n <= max));
    out.changes = Object.fromEntries(Object.entries(out.changes).filter(([d, v]) => isDate(d) && typeof v === 'string'));
  }
  if (isWork(kind) && !normalizeWork(kind as WKind, out, raw.data, isDate)) return null;
  if (kind === 'settings' && !(isDate(out.start) && isDate(out.end) && out.start < out.end)) return null;
  return { ...base, deleted: !!raw.deleted, data: out };
}
