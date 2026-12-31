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
  assert.equal(first('болгарка'), '59995');
  assert.ok(ask('щось для кота').items.every(g => g.c === 'tvaryny'));
  assert.ok(ask('подарунок татові до 700').items.every(g => g.p <= 700));
  assert.deepEqual([limits('від 1 000 до 2000'), limits('до 1 тис'), limits('щось за 500 грн')], [{ min: 1000, max: 2000 }, { min: 0, max: 1000 }, { min: 0, max: 500 }]);
  assert.ok(ask('телевізор').human && !ask('телевізор').items);
  assert.equal(answer('болгарка', { goods: goods.map(g => ({ ...g, a: false })) }).items, undefined);
});
test('на сторінках ціни лише зі stock.json, а без продавця магазин не відкрити', async () => {
  const { readJson } = await import('./lib.mjs'), fs = await import('node:fs'), { root } = await import('./lib.mjs');
  const html = fs.readFileSync(root + 'index.html', 'utf8'), shop = JSON.parse(html.match(/window\.SHOP=(\{.*?\})<\/script>/)[1]);
  for (const i of readJson('data/stock.json').items) if (shop.items[i.sku]) assert.equal(shop.items[i.sku].p, i.price, i.sku);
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
