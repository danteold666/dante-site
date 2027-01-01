// node --test shop/tools/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { retail } from './lib.mjs';
import { parseFeed, merge, photos } from './import.mjs';

const pricing = { multiplier: 1.5, minMargin: 150, feedMarkupPercent: 0 };
const feed = parseFeed(`<offers>
<offer id="1" available="true"><price>330.15</price><vendorCode>A</vendorCode><picture>https://dropt.in.ua/image/a.webp</picture><picture>https://evil.ua/image/b.webp</picture><picture>javascript:1</picture></offer>
<offer id="B" available="false"><price>100</price></offer>
<offer id="3" available="true"><price>100</price><vendorCode><![CDATA[C]]></vendorCode><quantity_in_stock>0</quantity_in_stock></offer>
<offer id="4"><price>0.00</price><vendorCode>D</vendorCode></offer></offers></yml_catalog>`);

test('ціна: множник, мінімальна маржа, закінчення на 9', () => {
  assert.equal(retail(330.15, pricing), 499);
  assert.equal(retail(83.7, pricing), 239);
  assert.equal(retail(832.35, pricing), 1249);
  assert.equal(retail(349 * 1.1 / 1.1, pricing), 529);
  for (let d = 100; d < 3000; d++) for (const m of [5, 7, 10, 15]) assert.equal(retail(d * (1 + m / 100) / (1 + m / 100), pricing), retail(d, pricing));
});
test('читає ціну, наявність і лише фото з dropt.in.ua', () => {
  assert.deepEqual(feed.get('A'), { price: 330.15, available: true, images: ['https://dropt.in.ua/image/a.webp'] });
  assert.equal(feed.get('B').available, false);
  assert.equal(feed.get('C').available, false);
  assert.equal(feed.has('D'), false);
});
test('ручна ціна важливіша, зниклий товар стає недоступним', () => {
  const stock = { items: [{ sku: 'Z', price: 5, available: true, images: [] }] };
  const out = merge(stock, feed, { A: { price: 649 }, C: {}, Z: {} }, pricing);
  assert.equal(out[0].price, 649);
  assert.equal(out[2].available, false);
});
test('майже порожній файл нічого не змінює', () => {
  assert.throws(() => merge({ items: [] }, feed, { X: {}, Y: {}, A: {} }, pricing));
});
test('ручна ціна нижча за закупівлю не діє', () => {
  const [a] = merge({ items: [] }, feed, { A: { price: 349 } }, pricing);
  assert.equal(a.price, 499);
});
test('підозріло дешевий товар не продається', () => {
  const [a] = merge({ items: [{ sku: 'A', price: 2000, available: true, images: [] }] }, feed, { A: {} }, pricing);
  assert.deepEqual([a.price, a.available], [2000, false]);
});
test('обірваний файл не приймається', () => assert.throws(() => parseFeed('<offers><offer id="1" available="true"><price>1</price></offer>')));
test('стрибок ціни вгору теж зупиняє продаж, а ручна ціна його повертає', () => {
  const stock = { items: [{ sku: 'A', price: 100, available: true, images: [] }] };
  assert.equal(merge(stock, feed, { A: {} }, pricing)[0].available, false);
  assert.deepEqual(merge(stock, feed, { A: { price: 459 } }, pricing).map(i => [i.price, i.available]), [[459, true]]);
});
test('поступове сповзання ціни теж зупиняє продаж', () => {
  const run = (items, drop, cur = { A: {} }) => merge({ items }, new Map([['A', { price: drop, available: true, images: [] }]]), cur, pricing);
  let items = run([], 1000);
  for (const drop of [700, 520]) { items = run(items, drop); assert.equal(items[0].available, true); }
  assert.equal(items[0].peak, retail(1000, pricing));
  items = run(items, 360);
  assert.deepEqual([items[0].price, items[0].available], [retail(520, pricing), false]);
  assert.equal(run(items, 360)[0].available, false);
  const manual = run(items, 360, { A: { price: 549 } })[0];
  assert.deepEqual([manual.price, manual.available, manual.peak], [549, true, undefined]);
});
test('пошук у каталозі знаходить інші форми слова та «повербанк»', async () => {
  const fs = await import('node:fs'), { root } = await import('./lib.mjs');
  const src = fs.readFileSync(root + 'assets/shop.js', 'utf8');
  const { spell, stemOf } = new Function(src.match(/const spell = .*\n\s*const root = .*/)[0] + '; return { spell, stemOf: root };')();
  const find = (q, text) => spell(q).split(/\s+/).map(stemOf).every(w => spell(text).includes(w));
  for (const [q, text] of [['ліхтарі', 'ручний ліхтар'], ['ліхтарів', 'ліхтар'], ['повербанк', 'павербанк 20000'], ['повер банк', 'павербанк'], ['павербанки', 'ліхтар з power bank'], ['болгарки', 'болгарка']]) assert.ok(find(q, text), q);
  assert.ok(!find('ліхтарі', 'чайник'));
});
test('відомі фото лишаються зі старими адресами', () => {
  const b = 'https://dropt.in.ua/image/';
  assert.deepEqual(photos([b + 'cache/prom/catalog/x_2.jpg', b + 'cache/prom/catalog/new.jpg'], [b + 'catalog/x.webp', b + 'catalog/x_2.webp']),
    [b + 'catalog/x_2.webp', b + 'cache/prom/catalog/new.jpg']);
});
test('кожен файл магазину на сторінках має версію за вмістом', async () => {
  const fs = await import('node:fs'), { createHash } = await import('node:crypto'), { root } = await import('./lib.mjs');
  for (const page of ['index.html', 'katalog/index.html', 'umovy/index.html', 'zamovlennia/index.html']) {
    const links = [...fs.readFileSync(root + page, 'utf8').matchAll(/"(?:\.\.\/)*(assets\/(?!fonts\/)[^"?]+)(?:\?v=(\w+))?"/g)];
    assert.ok(links.length > 4);
    for (const [, file, v] of links) assert.equal(v, createHash('sha256').update(fs.readFileSync(root + file)).digest('hex').slice(0, 10), file);
  }
});

test('помічник: умови, пошук, межі ціни й чесна відмова', async () => {
  const { answer, limits } = await import('../assets/bot.mjs'), { readJson } = await import('./lib.mjs');
  const cur = readJson('data/curated.json');
  // Ціни вигадані: зміна справжніх цін не має зупиняти автооновлення
  const goods = Object.entries(cur).map(([k, c], n) => ({ k, p: 300 + n % 8 * 100, a: true, t: c.title, d: c.text, s: c.specs, c: c.cat }));
  const ask = q => answer(q, { goods }), first = q => ask(q).items?.[0]?.k;
  assert.equal(ask('скільки коштує доставка').id, 'delivery');
  assert.equal(ask('можна оплатити карткою?').id, 'pay');
  assert.equal(ask('де моє замовлення').id, 'track');
  assert.equal(first('скільки коштує пила'), '59978');
  // Болгарок у каталозі кілька: перший результат має бути саме болгаркою
  assert.match(cur[first('болгарка')].title, /болгарк/i);
  assert.ok(ask('потрібно для ремонту').items.every(g => g.c === 'remont'));
  assert.notEqual(ask('трекінгова палиця').id, 'track'); assert.ok(!ask('лежак зі штучного хутра').human);
  assert.deepEqual(limits('до 1,5 тис'), { min: 0, max: 1500 });
  assert.ok(ask('щось для кота').items.every(g => g.c === 'tvaryny'));
  assert.ok(ask('подарунок татові до 700').items.every(g => g.p <= 700));
  assert.deepEqual([limits('від 1 000 до 2000'), limits('до 1 тис'), limits('щось за 500 грн')], [{ min: 1000, max: 2000 }, { min: 0, max: 1000 }, { min: 0, max: 500 }]);
  assert.ok(ask('телевізор').human && !ask('телевізор').items);
  assert.equal(answer('болгарка', { goods: goods.map(g => ({ ...g, a: false })) }).items, undefined);
});
test('на сторінках ціни лише зі stock.json, а без продавця магазин не відкрити', async () => {
  const { readJson } = await import('./lib.mjs'), fs = await import('node:fs'), { root } = await import('./lib.mjs');
  const shop = { items: JSON.parse(fs.readFileSync(root + 'assets/items.js', 'utf8').match(/window\.SHOP\.items=(\{.*\})/)[1]) };
  assert.ok(!/"p":/.test(fs.readFileSync(root + 'index.html', 'utf8'))); // ціни лише в одному файлі, який браузер кешує
  for (const i of readJson('data/stock.json').items) assert.equal(shop.items[i.sku].p, i.price, i.sku);
  const cfg = readJson('config.json');
  assert.ok(!cfg.live || cfg.seller);
});
test('помічник: немає товарів у наявності й чужа історія', async () => {
  const { answer, past } = await import('../assets/bot.mjs');
  assert.doesNotMatch(answer('що до 500 грн', { goods: [] }).text, /Infinity/);
  assert.deepEqual(past({ a: 1 }), []);
  const [m] = past([{ text: 'x', links: [['a', 'javascript:1'], ['b', 'umovy/index.html']], skus: [5, '59978'], cat: '../x' }, { text: 7 }, null]);
  assert.deepEqual([m.links, m.skus, m.cat], [[['b', 'umovy/index.html']], ['59978'], undefined]);
});

// Скрипт замовлень виконується в Google, тут його служби замінено простими підробками
async function server() {
  const fs = await import('node:fs'), vm = await import('node:vm'), { root } = await import('./lib.mjs');
  const books = {}, cache = {}, sent = [], net = { telegram: true };
  const make = name => { const rows = []; const get = (r, c, h = 1, w = 1) => ({ getValues: () => rows.slice(r - 1, r - 1 + h).map(x => x.slice(c - 1, c - 1 + w)), getDisplayValues: () => rows.slice(r - 1, r - 1 + h).map(x => x.slice(c - 1, c - 1 + w).map(String)), setValue: v => { rows[r - 1][c - 1] = v; }, setValues: v => v.forEach((x, i) => x.forEach((y, j) => { rows[r - 1 + i][c - 1 + j] = shown(y); })), setFontWeight() {}, setNumberFormat() {} });
    const shown = v => (typeof v === 'string' && v[0] === "'" ? v.slice(1) : v);
    return { rows, raw: [], getName: () => name, appendRow(r) { this.raw.push(r); rows.push(r.map(shown)); }, getLastRow: () => rows.length, getMaxRows: () => 1000, setFrozenRows() {}, getRange: get }; };
  const props = { TELEGRAM_TOKEN: 't', CHAT_ID: '7', SHOP_OPEN: '1' };
  const clock = { now: Date.parse('2027-01-01T10:00:00Z') }, chats = [];
  const ctx = vm.createContext({ console: { log() {}, error() {} }, Date: class extends Date { static now() { return clock.now; } },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => books[n], insertSheet: n => (books[n] = make(n)) }), flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k], setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) }, Utilities: { formatDate: () => '01.01.2027 10:00' },
    ContentService: { MimeType: {}, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) },
    UrlFetchApp: { fetch: (u, o) => { let text; if (/getUpdates/.test(u)) text = JSON.stringify({ ok: true, result: chats.map(id => ({ message: { chat: { id, type: 'private' } } })) }); else if (/telegram/.test(u)) { if (net.telegram) sent.push(JSON.parse(o.payload)); text = JSON.stringify({ ok: net.telegram, description: 'x' }); } else text = fs.readFileSync(root + 'data/' + u.match(/data\/([\w.]+)/)[1], 'utf8'); return { getContentText: () => text }; } } });
  vm.runInContext(fs.readFileSync(root + 'server/Code.gs', 'utf8'), ctx);
  const { readJson } = await import('./lib.mjs'), item = readJson('data/stock.json').items.find(i => i.available);
  const base = { id: 'D-0101-ABCD', last: 'Шевченко', first: 'Олена', phone: '+380671234567', post: 'np', city: 'Київ', branch: '12', consent: true, ms: 60000, items: [{ k: item?.sku, n: 2 }], total: item?.price * 2 };
  const confirm = (row, status = 'Підтверджено') => { const s = books['Замовлення']; s.rows[row - 1][13] = status; ctx.onEdit({ range: { getSheet: () => s, getColumn: () => 14, getLastColumn: () => 14, getRow: () => row, getLastRow: () => row } }); };
  return { books, sent, net, item, base, props, clock, chats, confirm, ctx, post: o => ctx.doPost({ postData: { contents: JSON.stringify({ ...base, ...o }) } }) };
}
test('замовлення: таблиця, база покупців, Telegram і повторне надсилання', async t => {
  const s = await server(); if (!s.item) return t.skip('немає товарів у наявності');
  const first = s.post({}); assert.equal(first.ok, true, first.error); assert.equal(s.post({}).ok, true); // та сама спроба двічі
  assert.equal(s.post({ items: [{ k: s.item.sku, n: 3 }], total: s.item.price * 3 }).error, 'changed'); // той самий номер з іншим кошиком не підміняє записане
  for (const changed of [{ last: 'Інше' }, { phone: '+380671234568' }, { city: 'Львів' }, { branch: '13' }, { post: 'ukr' }, { note: 'інше' }]) assert.equal(s.post(changed).error, 'changed', JSON.stringify(changed));
  assert.equal(s.books['Замовлення'].rows.length, 2); assert.equal(s.sent.length, 1);
  assert.match(s.sent[0].text, /Шевченко Олена[^]*ще не було/);
  assert.equal(s.books['Покупці'], undefined); // непідтверджене замовлення в покупців не потрапляє
  s.confirm(2); s.confirm(2);
  const buyer = () => [...s.books['Покупці'].rows[1].slice(0, 5)];
  assert.deepEqual(buyer(), ['+380671234567', 'Шевченко', 'Олена', 1, s.base.total]);
  assert.equal(s.post({ id: 'D-0101-EFGH', last: 'Чужий' }).ok, true);
  assert.match(s.sent[1].text, /підтверджених замовлень раніше: 1/);
  assert.deepEqual(buyer(), ['+380671234567', 'Шевченко', 'Олена', 1, s.base.total]);
  s.confirm(3);
  assert.deepEqual(buyer(), ['+380671234567', 'Чужий', 'Олена', 2, s.base.total * 2]);
  s.confirm(3, 'Скасовано');
  assert.deepEqual(buyer(), ['+380671234567', 'Шевченко', 'Олена', 1, s.base.total]);
});
test('замовлення: закритий магазин, годинний ліміт і вибір чату', async t => {
  const s = await server(); if (!s.item) return t.skip('немає товарів у наявності');
  for (const flag of [undefined, '0']) { s.props.SHOP_OPEN = flag; assert.equal(s.post({}).error, 'closed'); }
  s.ctx.testOrder(); assert.equal(s.books['Замовлення'].rows.length, 2); // пробне замовлення працює й при закритому магазині
  s.props.SHOP_OPEN = '1';
  const send = n => s.post({ id: 'D-0101-' + String(n).padStart(4, '0'), phone: '+38067' + String(1000000 + n) });
  for (let n = 1; n < 200; n++) assert.equal(send(n).ok, true);
  assert.equal(send(500).error, 'busy');
  s.clock.now += 3600e3;
  assert.equal(send(501).ok, true);
  delete s.props.CHAT_ID; s.chats.push(11, 22);
  assert.throws(() => s.ctx.setup(), /кілька людей/); assert.equal(s.props.CHAT_ID, undefined);
  s.chats.pop(); s.ctx.setup(); assert.equal(s.props.CHAT_ID, '11');
  s.chats.push(33); s.ctx.setup(); assert.equal(s.props.CHAT_ID, '11');
});
test('замовлення: чужа ціна, відсутня згода, формули, спам і збій Telegram', async t => {
  const s = await server(); if (!s.item) return t.skip('немає товарів у наявності');
  assert.equal(s.post({ total: 1 }).error, 'price');
  for (const bad of [{ consent: false }, { phone: '123' }, { items: [] }, { items: [{ k: '__proto__', n: 1 }] }, { items: [{ k: s.item.sku, n: -1 }] }, { site: 'x' }, { post: 'constructor' }, { ms: 900 }, { ms: undefined }]) assert.equal(s.post(bad).error, 'bad');
  s.net.telegram = false;
  assert.equal(s.post({ last: '=IMPORTXML("x")' }).ok, true);
  assert.equal(s.books['Замовлення'].raw[1][2][0], "'"); assert.equal(s.books['Замовлення'].rows[1].at(-1), 'НЕ надіслано');
  s.post({ id: 'D-0101-AAAA' }); s.post({ id: 'D-0101-BBBB' });
  assert.equal(s.post({ id: 'D-0101-CCCC' }).error, 'busy');
});
