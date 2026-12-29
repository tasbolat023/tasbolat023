// Ұзын мәтінді карточканың ішіне бөлу: қысқа атау, сипаттама, чек-лист. Ештеңе жоғалмайды.
const LIMIT = 100;
const short = (s: string) => (s.length <= LIMIT ? s : s.slice(0, s.lastIndexOf(' ', LIMIT) > 40 ? s.lastIndexOf(' ', LIMIT) : LIMIT).trim() + '…');

export function splitText(raw: string): { title: string; desc: string; items: { text: string; done: boolean }[] } {
  let text = raw.replace(/\r/g, '').trim();
  // бір жолға жабысып қалған мәтін: бөлім атаулары мен пункттерді жаңа жолға шығару
  text = text.replace(/[ \t]*(- \[[ xXхХ]?\])/g, '\n$1').replace(/[ \t]+(Түрі:|Атауы:|Пункттер:|Күтілетін \/ нақты нәтиже:|Нақты нәтиже:)/g, '\n$1');
  const items: { text: string; done: boolean }[] = [], rest: string[] = [];
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*- \[([ xXхХ]?)\]\s*(.+)$/);
    if (m) items.push({ text: m[2].trim(), done: !!m[1].trim() });
    else if (line.trim() !== 'Пункттер:') rest.push(line);
  }
  const named = rest.map((l) => l.match(/^\s*(?:Атауы|Тапсырма):\s*(.+)$/)).filter(Boolean) as RegExpMatchArray[];
  const pick = named.find((m) => m[0].trim().startsWith('Атауы')) ?? named[0];
  const first = rest.find((l) => l.trim())?.trim() ?? items[0]?.text ?? '';
  const title = short(pick ? pick[1].trim() : first);
  // атау бірінші жолдың өзі болса, сипаттамада қайталанбайды
  if (title === first) rest.splice(rest.findIndex((l) => l.trim() === first), 1);
  return { title, desc: rest.join('\n').trim(), items };
}
