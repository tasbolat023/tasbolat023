// Статистика: бірінші орында жинау емес, қолдану
import React, { useState } from 'react';
import { periodLabel, periodOf, shiftPeriod, type Unit } from '../lib/period';
import { Bar, Card, Empty, Head, Stepper, Tabs, useToday } from '../components/ui';
import { hm, stats } from './model';
import { useLib } from './data';

const Rows = ({ title, rows, note }: { title: string; rows: [string, React.ReactNode][]; note?: string }) => <Card title={title}><dl className="flex flex-col" data-stats={title}>{rows.map(([l, v]) => <div key={l} className="flex items-baseline justify-between gap-3 border-t border-line py-2 first:border-0 first:pt-0"><dt className="text-sm">{l}</dt><dd className="shrink-0 font-semibold tabular-nums">{v}</dd></div>)}</dl>{note && <p className="muted">{note}</p>}</Card>;

export function Stats({ go }: { go: (p: string) => void }) {
  const today = useToday(), { books, reads, cards, thinks } = useLib(), [unit, setUnit] = useState<Unit>('m'), [shift, setShift] = useState(0), p = shiftPeriod(periodOf(unit, today), shift), s = stats(books, reads, cards, thinks, p.from, p.to, today), l = s.life;
  return (
    <>
      <Head title="Статистика" sub="Қанша жинағаным емес, қаншасын қолданғаным" />
      {!books.length ? <Card><Empty>Кітап қосылғаннан кейін көрсеткіштер осында шығады.</Empty></Card> : <>
        <Card title="Білім өмірде ме? Қазіргі күйі">
          {l.total ? <div className="flex flex-col gap-1" data-life={`${l.used}/${l.total}`}><div className="flex justify-between gap-2 text-sm"><span>Сақталған {l.total} ақуыздың өмірге енгені</span><b className="tabular-nums">{l.used}</b></div><Bar pct={(l.used / l.total) * 100} label="Өмірге енген ақуыздар" />{l.unproven > 0 && <p className="muted" data-unproven>Тағы {l.unproven} ақуыз қолданылып жатыр, бірақ әлі расталмаған. 7 күннен кейін басты бетте сұралады.</p>}{l.waiting > 0 && <button className="self-start text-sm font-semibold text-accent" onClick={() => go('library/p')}>{l.waiting} идея шешім күтіп тұр</button>}</div> : <Empty>Ақуыз әлі сақталмаған.</Empty>}
          {l.thoughts > 0 && <div className="flex flex-col gap-1"><div className="flex justify-between gap-2 text-sm"><span>Сақталған {l.thoughts} көмірсудың ойланылғаны</span><b className="tabular-nums">{l.thought}</b></div><Bar pct={(l.thought / l.thoughts) * 100} label="Ойланылған көмірсулар" /></div>}
        </Card>
        <div className="flex flex-wrap items-center gap-2"><Tabs value={unit} onChange={(v) => { setUnit(v); setShift(0); }} items={[['w', 'Апта'], ['m', 'Ай'], ['q', 'Тоқсан'], ['y', 'Жыл']]} /><Stepper name="кезең" label={periodLabel(p)} onPrev={() => setShift(shift - 1)} onNext={() => setShift(Math.min(0, shift + 1))} /></div>
        <div className="grid items-start gap-3 md:grid-cols-3">
          <Rows title="Ақуыздар" rows={[['Іске асырылды', s.protein.done], ['Қолданыла бастады', s.protein.using], ['Жоспарға енгізілді', s.protein.planned], ['Бас тартылды', s.protein.refused], ['Сақталған идеялар', s.protein.saved]]} />
          <Rows title="Көмірсулар" rows={[['Жасалған қорытындылар', s.carb.conclusions], ['Ойлану сессиялары', s.carb.sessions], ['Ойлануға кеткен уақыт', hm(s.carb.minutes)], ['Қайта қаралған ойлар', s.carb.recalled], ['Сақталған ойлар', s.carb.saved]]} />
          <Rows title="Кітаптар" rows={[['Оқылған кітаптар', s.books.active], ['Аяқталғаны', s.books.done], ['Оның ішінде қайта оқылғаны', s.books.again], ['Оқылып жатқаны', s.books.reading], ['Белгілеріне қайта оралғаны', s.books.back], ['Оқуға кеткен уақыт', hm(s.books.minutes)], ...(s.books.audio ? [['Оның ішінде тыңдау', hm(s.books.audio)] as [string, string]] : [])]} note="Күні белгісіз кітап кезеңге кірмейді." />
        </div>
      </>}
    </>
  );
}
