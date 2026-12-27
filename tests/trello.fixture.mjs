// Ойдан алынған Trello экспорты (жеке дерек жоқ)
const h = (n) => '6400000000000000' + String(n).padStart(8, '0');
export const board = {
  id: h(1), name: 'Сынақ тақтасы', desc: 'Сипаттама', closed: false, prefs: { backgroundColor: '#0079bf' },
  labels: [{ id: h(2), name: 'Маңызды', color: 'red' }],
  members: [{ id: h(3), fullName: 'Test User' }],
  lists: [{ id: h(10), name: 'Жоспар', pos: 100 }, { id: h(11), name: 'Орындалуда', pos: 200 }, { id: h(12), name: 'Бос тізім', pos: 300 }, { id: h(13), name: 'Ескі', pos: 400, closed: true }],
  cards: [
    { id: h(20), name: 'Бірінші карточка', desc: 'Толық сипаттама\nекінші жол', idList: h(10), pos: 2, labels: [{ name: 'Маңызды', color: 'red' }], due: '2027-03-01T09:00:00.000Z', cover: { color: 'green' }, idMembers: [h(3)], badges: { comments: 1, checkItems: 3 },
      attachments: [{ id: h(30), name: 'сайт', url: 'https://example.com', isUpload: false }, { id: h(31), name: 'файл.docx', url: 'https://example.com/f', isUpload: true }] },
    { id: h(21), name: 'Нөлінші карточка', idList: h(10), pos: 1 },
    { id: h(22), name: 'Архивтегі', idList: h(11), pos: 1, closed: true },
    { id: h(23), name: 'Ескі тізімдегі', idList: h(13), pos: 1 },
  ],
  checklists: [
    { id: h(41), idCard: h(20), name: 'Екінші чек-лист', pos: 20, checkItems: [] },
    { id: h(40), idCard: h(20), name: 'Дайындық', pos: 10, checkItems: [{ id: h(52), name: 'үш', pos: 3, state: 'incomplete' }, { id: h(50), name: 'бір', pos: 1, state: 'complete' }, { id: h(51), name: 'екі', pos: 2, state: 'incomplete' }] },
  ],
  actions: [{ id: h(60), type: 'commentCard', date: '2026-12-01T10:00:00.000Z', data: { text: 'Пікір мәтіні', card: { id: h(20) } }, memberCreator: { fullName: 'Test User' } }],
};
