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
  for (const page of ['index.html', 'umovy/index.html']) {
    const links = [...fs.readFileSync(root + page, 'utf8').matchAll(/"(?:\.\.\/)*(assets\/(?!fonts\/)[^"?]+)(?:\?v=(\w+))?"/g)];
    assert.ok(links.length > 4);
    for (const [, file, v] of links) assert.equal(v, createHash('sha256').update(fs.readFileSync(root + file)).digest('hex').slice(0, 10), file);
  }
});
