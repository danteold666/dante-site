// Оновлює ціни, наявність і фото з XML (YML) постачальника.
//   node shop/tools/import.mjs [файл.xml]   без файлу бере feedUrl із config.json
// Закупівельні ціни у файли магазину не потрапляють.
import fs from 'node:fs';
import { root, readJson, retail } from './lib.mjs';

const decode = s => s
  .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
  .replace(/&(lt|gt|quot|apos|#39|#039);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"' }[e] ?? "'"))
  .replace(/&amp;/g, '&').trim();

export function parseFeed(xml) {
  if (!/<\/yml_catalog>\s*$/.test(xml)) throw new Error('Файл XML обірваний. Нічого не змінено.');
  const out = new Map();
  for (const [, attrs, body] of xml.matchAll(/<offer\b([^>]*)>([\s\S]*?)<\/offer>/g)) {
    const all = t => [...body.matchAll(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'g'))].map(m => decode(m[1]));
    const sku = all('vendorCode')[0] || all('article')[0] || attrs.match(/\bid="([^"]*)"/)?.[1];
    const price = Number(all('price')[0]?.replace(',', '.'));
    if (!sku || !(price > 0)) continue;
    const qty = all('quantity_in_stock')[0] ?? all('stock_quantity')[0];
    const available = /\bavailable=["'](true|1)["']/.test(attrs) && (qty === undefined || Number(qty) > 0);
    out.set(sku, { price, available, images: all('picture').filter(u => /^https:\/\/dropt\.in\.ua\/image\/[^\s"'<>\\]+$/.test(u)) });
  }
  return out;
}

// У XML ті самі фото лежать за іншою адресою (.jpg у cache/prom). Старі адреси мають готові зменшені копії, тому лишаємо їх, поки фото не змінилося
const stem = u => u.replace('/image/cache/prom/', '/image/').replace(/\.\w+$/, '');
export function photos(fresh, old = []) {
  const known = new Map(old.map(u => [stem(u), u]));
  return (fresh.length ? fresh.map(u => known.get(stem(u)) ?? u) : old).slice(0, 5);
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
    const own = curated[sku].price, auto = retail(drop, pricing);
    const price = own >= drop + 100 ? own : auto; // ручна ціна діє, лише поки лишає хоч якийсь прибуток
    // Ціна раптом змінилася більш ніж удвічі: схоже на помилку у файлі, тому товар ховаємо від продажу. Щоб повернути, задайте price у curated.json
    // peak пам'ятає найвищу прийняту ціну: так помітне й поступове сповзання, кожен крок якого менший за двократний
    const peak = o ? o.peak ?? o.price : price;
    const odd = o && price !== own && (price < peak / 2 || price > o.price * 2);
    if (odd) console.log(`::warning::Перевірте ${sku}: було ${o.price} грн (найвища ${peak} грн), у файлі виходить ${price} грн.`);
    const shown = odd ? o.price : price, top = price === own ? price : odd ? peak : Math.max(peak, price);
    return [{ sku, price: shown, ...(top > shown ? { peak: top } : {}), available: f.available && !odd, images: photos(f.images, o?.images) }];
  });
}

if (process.argv[1]?.endsWith('import.mjs')) {
  const src = process.argv[2] || readJson('config.json').feedUrl;
  let xml;
  if (/^https:/.test(src)) {
    const r = await fetch(src, { signal: AbortSignal.timeout(180000) }).catch(() => { throw new Error('Не вдалося завантажити XML.'); });
    if (!r.ok) throw new Error(`XML не завантажено: HTTP ${r.status}`);
    xml = await r.text();
  } else xml = fs.readFileSync(src, 'utf8');
  const items = merge(readJson('data/stock.json'), parseFeed(xml), readJson('data/curated.json'), readJson('config.json').pricing);
  fs.writeFileSync(root + 'data/stock.json', JSON.stringify({ updated: new Date().toISOString().slice(0, 10), items }, null, 1) + '\n');
  console.log(`Оновлено товарів: ${items.length}, у наявності: ${items.filter(i => i.available).length}`);
}
