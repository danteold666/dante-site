// Оновлює ціни, наявність і фото з XML (YML) постачальника.
//   node shop/tools/import.mjs шлях-або-https-посилання   (або змінна DROPT_XML_URL)
// Закупівельні ціни у файли магазину не потрапляють.
import fs from 'node:fs';
import { root, readJson, retail } from './lib.mjs';

const decode = s => s
  .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
  .replace(/&(lt|gt|quot|apos|#39|#039);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"' }[e] ?? "'"))
  .replace(/&amp;/g, '&').trim();

export function parseFeed(xml) {
  const out = new Map();
  for (const [, attrs, body] of xml.matchAll(/<offer\b([^>]*)>([\s\S]*?)<\/offer>/g)) {
    const all = t => [...body.matchAll(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'g'))].map(m => decode(m[1]));
    const sku = all('vendorCode')[0] || all('article')[0] || attrs.match(/\bid="([^"]*)"/)?.[1];
    const price = Number(all('price')[0]?.replace(',', '.'));
    if (!sku || !(price > 0)) continue;
    const qty = all('quantity_in_stock')[0] ?? all('stock_quantity')[0];
    const available = !/\bavailable="(false|0|)"/.test(attrs) && (qty === undefined || Number(qty) > 0);
    out.set(sku, { price, available, images: all('picture').filter(u => /^https:\/\/[^\s"'<>]+$/.test(u)) });
  }
  return out;
}

export function merge(stock, feed, curated, pricing) {
  const skus = Object.keys(curated);
  const old = new Map(stock.items.map(i => [i.sku, i]));
  const found = skus.filter(s => feed.has(s)).length;
  if (found < skus.length / 2) throw new Error(`У файлі знайдено лише ${found} з ${skus.length} товарів. Нічого не змінено.`);
  return skus.flatMap(sku => {
    const f = feed.get(sku), o = old.get(sku);
    if (!f) return o ? [{ ...o, available: false }] : [];
    const drop = f.price / (1 + pricing.feedMarkupPercent / 100);
    return [{ sku, price: curated[sku].price ?? retail(drop, pricing), available: f.available, images: (f.images.length ? f.images : o?.images ?? []).slice(0, 5) }];
  });
}

if (process.argv[1]?.endsWith('import.mjs')) {
  const src = process.argv[2] || process.env.DROPT_XML_URL;
  if (!src) { console.error('Вкажіть XML-файл або DROPT_XML_URL.'); process.exit(1); }
  let xml;
  if (/^https:/.test(src)) {
    const r = await fetch(src).catch(() => { throw new Error('Не вдалося завантажити XML.'); });
    if (!r.ok) throw new Error(`XML не завантажено: HTTP ${r.status}`);
    xml = await r.text();
  } else xml = fs.readFileSync(src, 'utf8');
  const items = merge(readJson('data/stock.json'), parseFeed(xml), readJson('data/curated.json'), readJson('config.json').pricing);
  fs.writeFileSync(root + 'data/stock.json', JSON.stringify({ updated: new Date().toISOString().slice(0, 10), items }, null, 1) + '\n');
  console.log(`Оновлено товарів: ${items.length}, у наявності: ${items.filter(i => i.available).length}`);
}
