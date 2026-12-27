// Trello REST API: тек оқу. Кілт пен токен еш жерде сақталмайды.
const BASE = 'https://api.trello.com/1';
async function call(path: string, params: Record<string, string>, key: string, token: string): Promise<any> {
  const url = `${BASE}${path}?${new URLSearchParams({ ...params, key, token })}`;
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url);
    if (r.status === 429 && attempt < 4) { await new Promise((ok) => setTimeout(ok, 2000 * (attempt + 1))); continue; }
    if (!r.ok) throw new Error(r.status === 401 ? 'Кілт немесе токен қате.' : `Trello жауабы: ${r.status}`);
    return r.json();
  }
}
export const listBoards = (key: string, token: string): Promise<{ id: string; name: string; closed: boolean }[]> =>
  call('/members/me/boards', { fields: 'name,closed', filter: 'all' }, key, token);

// limit-тен көп болса, ең ескісінің алдындағыларын қайта сұраймыз
async function pages(path: string, params: Record<string, string>, key: string, token: string) {
  const all: any[] = [];
  let before = '';
  for (;;) {
    const page: any[] = await call(path, { ...params, limit: '1000', ...(before && { before }) }, key, token);
    all.push(...page);
    if (page.length < 1000) return all;
    before = page.reduce((m, x) => (x.id < m ? x.id : m), page[0].id);
  }
}
// Файл экспортымен бірдей пішін қайтарады
export async function fetchBoard(id: string, key: string, token: string) {
  const board = await call(`/boards/${id}`, { fields: 'all', lists: 'all', labels: 'all', labels_limit: '1000', members: 'all', checklists: 'all', customFields: 'true' }, key, token);
  const cards = await pages(`/boards/${id}/cards/all`, { fields: 'all', attachments: 'true', customFieldItems: 'true' }, key, token);
  const actions = await pages(`/boards/${id}/actions`, { filter: 'commentCard,copyCommentCard' }, key, token);
  return { ...board, cards, actions };
}
