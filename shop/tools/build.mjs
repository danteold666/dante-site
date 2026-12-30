// Збирає сторінки магазину з data/*.json і config.json:  node shop/tools/build.mjs
import fs from 'node:fs';
import { root, readJson } from './lib.mjs';

const cfg = readJson('config.json');
const curated = readJson('data/curated.json');
const stock = readJson('data/stock.json');
const items = stock.items.filter(i => curated[i.sku] && i.images.length).map(i => ({ ...i, ...curated[i.sku] }));
const bySku = new Map(items.map(i => [i.sku, i]));

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => n.toLocaleString('uk-UA').replace(/\s/g, '\u00a0') + '\u00a0грн';
// На сайті постачальника вже є зменшені копії фото 300 і 1000 px
const sized = (u, px) => /\/image\/catalog\/.+\.webp$/.test(u)
  ? u.replace('/image/catalog/', '/image/cache/catalog/').replace(/\.webp$/, `-${px}x${px}.webp`) : u;
const img = (u, alt, sizes, attrs = 'loading="lazy"') =>
  `<img src="${esc(sized(u, 300))}" srcset="${esc(sized(u, 300))} 300w, ${esc(sized(u, 1000))} 1000w" sizes="${sizes}" width="600" height="600" alt="${esc(alt)}" ${attrs}>`;

function page({ title, description, path, image, up, body, home = false }) {
  const url = cfg.baseUrl + path;
  return `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="uk_UA">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta name="theme-color" content="#2348c9">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='4' fill='%232348c9'/%3E%3Cpath d='M5 5h10v9H5zM17 5h10v9H17zM5 18h22v6H5z' fill='%23fff'/%3E%3Cpath d='M9 22h9v6H9z' fill='%23ffd43a'/%3E%3C/svg%3E">
<link rel="preload" href="${up}assets/fonts/dela-gothic-one-cyrillic-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}assets/shop.css">
</head>
<body data-up="${up}">
<a class="skip" href="#main">До товарів</a>
${cfg.live ? '' : '<p class="notice">Магазин готується до відкриття. Кошик можна спробувати, але замовлення ще не приймаємо.</p>'}
<header class="top wrap">
  <a class="logo" href="${home ? '#main' : up + 'index.html'}">${esc(cfg.name)}</a>
  <nav aria-label="Головне меню"><a href="${home ? '' : up + 'index.html'}#katalog">Товари</a><a href="${up}umovy/index.html">Доставка й повернення</a></nav>
  <button class="cart-btn" type="button" data-open-cart>Кошик <b data-count hidden>0</b></button>
</header>
<main id="main">
${body}
</main>
<footer class="wrap foot">
  <p><b>${esc(cfg.name)}</b><br>Ціни та наявність оновлено ${stock.updated.split('-').reverse().join('.')}.</p>
  <p><a href="${up}umovy/index.html">Доставка й повернення</a><br><a href="https://t.me/${esc(cfg.telegram)}" target="_blank" rel="noopener">Написати в Telegram</a></p>
  <p>Сайт зробив <a href="${up}../index.html">Dante</a></p>
</footer>
<dialog class="cart" aria-labelledby="cart-title">
  <div class="cart-head"><h2 id="cart-title">Кошик</h2><button type="button" class="close" data-close-cart>Закрити</button></div>
  <div data-cart-body></div>
</dialog>
<p class="toast" role="status" aria-live="polite"></p>
<script>window.SHOP=${JSON.stringify({
    live: cfg.live, telegram: cfg.telegram,
    items: Object.fromEntries(items.map(i => [i.sku, { t: i.title, p: i.price, a: i.available, i: sized(i.images[0], 300) }])),
  }).replace(/</g, '\\u003c')}</script>
<script src="${up}assets/shop.js" defer></script>
</body>
</html>
`;
}

const card = (i, up) => `<li class="cell" data-cat="${esc(i.cat)}" data-price="${i.price}" data-text="${esc((i.title + ' ' + i.text).toLowerCase())}">
  <a class="photo" href="${up}p/${esc(i.sku)}/index.html">${img(i.images[0], i.title, '(max-width:640px) 50vw, (max-width:1000px) 33vw, 290px')}</a>
  <div class="edge">
    <span class="tag">${money(i.price)}</span>
    <h3><a href="${up}p/${esc(i.sku)}/index.html">${esc(i.title)}</a></h3>
    ${i.available ? `<button type="button" class="add" data-add="${esc(i.sku)}" aria-label="Додати в кошик: ${esc(i.title)}">У кошик</button>` : '<span class="out">Немає в наявності</span>'}
  </div>
</li>`;

const write = (p, s) => { fs.mkdirSync((root + p).replace(/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(root + p, s); };
const cats = cfg.categories.filter(c => items.some(i => i.cat === c.id));
const cover = c => (bySku.get(c.cover) ?? items.find(i => i.cat === c.id)).images[0];

fs.rmSync(root + 'p', { recursive: true, force: true });

write('index.html', page({
  title: `${cfg.name}: корисні речі для дому, дітей, тварин і авто`,
  description: 'Світильники, речі для кухні, іграшки, товари для котів і собак. Оплата при отриманні, доставка по Україні.',
  path: '', image: sized(cover(cats[0]), 1000), up: '', home: true,
  body: `<section class="hero wrap">
  <div class="say"><h1>Корисне стоїть на видноті</h1>
  <p>Речі для дому, дітей, тварин і авто. Платите, коли забираєте посилку.</p></div>
  <ul class="unit rack">
${cats.map((c, n) => `    <li><a href="#katalog" data-pick="${esc(c.id)}">${img(cover(c), '', '(max-width:640px) 50vw, 400px', n < 4 ? 'fetchpriority="high"' : 'loading="lazy"')}<span class="tag">${esc(c.title)}</span></a></li>`).join('\n')}
  </ul>
</section>
<section class="wrap" id="katalog" aria-labelledby="kt">
  <div class="kt"><h2 id="kt">Усі товари</h2>
  <form class="find" role="search"><label>Пошук<input type="search" name="q" autocomplete="off"></label>
  <label>Порядок<select name="sort"><option value="">Як на полиці</option><option value="up">Спочатку дешевші</option><option value="down">Спочатку дорожчі</option></select></label></form></div>
  <div class="cats" role="group" aria-label="Категорії"><button type="button" data-cat-btn="" aria-pressed="true">Усі</button>${cats.map(c => `<button type="button" data-cat-btn="${esc(c.id)}" aria-pressed="false">${esc(c.title)}</button>`).join('')}</div>
  <p class="none" hidden>Нічого не знайшлося. Спробуйте коротше слово або <button type="button" data-reset>покажіть усі товари</button>.</p>
  <ul class="unit goods">
${items.map(i => card(i, '')).join('\n')}
  </ul>
</section>
<section class="wrap how" aria-labelledby="how"><h2 id="how">Як замовити</h2>
  <ol><li><b>Зберіть кошик</b>Залиште ім’я, телефон і відділення пошти.</li><li><b>Надішліть у Telegram</b>Замовлення відкриється готовим повідомленням, лишиться натиснути «Надіслати».</li><li><b>Заберіть і заплатіть</b>Огляньте посилку на пошті, а потім оплатіть.</li></ol>
</section>`,
}));

for (const i of items) {
  const cat = cats.find(c => c.id === i.cat);
  const near = items.filter(x => x.cat === i.cat && x !== i).slice(0, 4);
  write(`p/${i.sku}/index.html`, page({
    title: `${i.title} | ${cfg.name}`, description: `${i.text} ${money(i.price)}, оплата при отриманні.`,
    path: `p/${i.sku}/`, image: sized(i.images[0], 1000), up: '../../',
    body: `<article class="wrap item">
  <div class="show"><div class="big">${img(i.images[0], i.title, '(max-width:860px) 100vw, 600px', 'fetchpriority="high" data-main')}</div>
  ${i.images.length > 1 ? `<div class="thumbs">${i.images.map((u, n) => `<button type="button" data-full="${esc(sized(u, 1000))}" aria-pressed="${n === 0}" aria-label="Фото ${n + 1}"><img src="${esc(sized(u, 1000))}" width="90" height="90" alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div>
  <div class="info"><p class="back"><a href="../../index.html?cat=${esc(i.cat)}#katalog">${esc(cat?.title ?? 'Усі товари')}</a></p>
  <h1>${esc(i.title)}</h1><p class="text">${esc(i.text)}</p>
  <p class="tag price">${money(i.price)}</p>
  ${i.available ? `<button type="button" class="btn" data-add="${esc(i.sku)}" data-go>Додати в кошик</button>` : '<p class="out">Зараз немає в наявності</p>'}
  <dl>${i.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}<div><dt>Артикул</dt><dd>${esc(i.sku)}</dd></div></dl>
  <p class="small">Нова пошта або Укрпошта, оплата при отриманні. <a href="../../umovy/index.html">Доставка й повернення</a></p></div>
</article>
${near.length ? `<section class="wrap"><h2>З тієї ж полиці</h2><ul class="unit goods">${near.map(x => card(x, '../../')).join('\n')}</ul></section>` : ''}`,
  }));
}

write('umovy/index.html', page({
  title: `Доставка й повернення | ${cfg.name}`, description: 'Як доставляємо, як оплатити й повернути товар, що робимо з вашими даними.',
  path: 'umovy/', image: sized(cover(cats[0]), 1000), up: '../',
  body: `<article class="wrap prose"><h1>Доставка й повернення</h1>
<h2>Доставка</h2><p>Відправляємо Новою поштою та Укрпоштою по Україні. Вартість доставки рахує пошта за своїм тарифом. Точний термін підтвердимо, коли приймемо замовлення.</p>
<h2>Оплата</h2><p>Платите при отриманні. Пошта може взяти комісію за переказ грошей, її суму покаже перевізник.</p>
<h2>Повернення</h2><p>Товар належної якості можна повернути протягом 14 днів, не рахуючи дня покупки, якщо ним не користувалися та збереглися упаковка, ярлики й чек. Доставку назад у такому разі оплачує покупець. Деякі товари за законом не повертаються, якщо вони справні.</p><p>Якщо річ прийшла з браком або не та, напишіть нам і додайте фото.</p>
<h2>Ваші дані</h2><p>Сайт не зберігає ім’я, телефон чи адресу. Вони потрапляють лише в повідомлення, яке ви самі надсилаєте нам у Telegram. Ми передаємо їх постачальнику та пошті, щоб доставити посилку.</p>
<h2>Продавець</h2><p>${cfg.seller ? esc(cfg.seller) : 'Дані продавця з’являться тут до відкриття магазину.'}</p></article>`,
}));
console.log(`Зібрано: ${items.length} товарів, ${items.length + 2} сторінок.`);
