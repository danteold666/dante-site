// node --test shop/tools/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { retail } from './lib.mjs';
import { parseFeed, merge } from './import.mjs';

const pricing = { multiplier: 1.5, minMargin: 150, feedMarkupPercent: 0 };
const feed = parseFeed(`<offers>
<offer id="1" available="true"><price>330.15</price><vendorCode>A</vendorCode><picture>https://x.ua/a.webp</picture><picture>javascript:1</picture></offer>
<offer id="B" available="false"><price>100</price></offer>
<offer id="3" available="true"><price>100</price><vendorCode><![CDATA[C]]></vendorCode><quantity_in_stock>0</quantity_in_stock></offer>
<offer id="4"><price>0.00</price><vendorCode>D</vendorCode></offer></offers>`);

test('ціна: множник, мінімальна маржа, закінчення на 9', () => {
  assert.equal(retail(330.15, pricing), 499);
  assert.equal(retail(83.7, pricing), 239);
  assert.equal(retail(832.35, pricing), 1249);
});
test('читає ціну, наявність і лише https-фото', () => {
  assert.deepEqual(feed.get('A'), { price: 330.15, available: true, images: ['https://x.ua/a.webp'] });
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
