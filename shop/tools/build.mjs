// Збирає сторінки магазину з data/*.json і config.json:  node shop/tools/build.mjs
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { root, readJson } from './lib.mjs';

const cfg = readJson('config.json');
const curated = readJson('data/curated.json');
const stock = readJson('data/stock.json');
const all = stock.items.filter(i => curated[i.sku] && i.images.length).map(i => ({ ...i, ...curated[i.sku] }));
// Перемішуємо категорії по колу, щоб у каталозі поруч стояли різні речі
const shelf = cfg.categories.map(c => all.filter(i => i.cat === c.id));
const items = Array.from({ length: Math.max(...shelf.map(s => s.length)) }, (_, n) => shelf.flatMap(s => s[n] ?? [])).flat();

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => n.toLocaleString('uk-UA').replace(/\s/g, '\u00a0') + '\u00a0грн';
// На сайті постачальника вже є зменшені копії фото 300 і 1000 px
const sized = (u, px) => /\/image\/catalog\/.+\.webp$/.test(u)
  ? u.replace('/image/catalog/', '/image/cache/catalog/').replace(/\.webp$/, `-${px}x${px}.webp`) : u;
const img = (u, alt, sizes, attrs = 'loading="lazy"') =>
  `<img src="${esc(sized(u, 300))}" srcset="${esc(sized(u, 300))} 300w, ${esc(sized(u, 1000))} 1000w" sizes="${sizes}" width="600" height="600" alt="${esc(alt)}" ${attrs}>`;

function page({ title, description, path, image, up, body, home = false }) {
  const url = cfg.baseUrl + path, head = headScript(home);
  const data = `window.SHOP=${JSON.stringify({
    up, live: cfg.live, telegram: cfg.telegram,
    items: Object.fromEntries(items.map(i => [i.sku, { t: i.title, p: i.price, a: i.available, i: sized(i.images[0], 300) }])),
  }).replace(/</g, '\\u003c')}`;
  // Браузер виконає лише ці два вбудовані скрипти та файли магазину; чужий код, стилі й рамки заборонено
  const sha = s => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
  const csp = `default-src 'none'; script-src 'self' 'wasm-unsafe-eval' ${sha(head)} ${sha(data)}; style-src 'self'; img-src 'self' https://dropt.in.ua; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'`;
  return `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="strict-origin-when-cross-origin">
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
<meta name="theme-color" content="#0a1130">
<link rel="icon" type="image/webp" href="${up}assets/3d/box.webp">
<link rel="preload" href="${up}assets/fonts/geologica-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}assets/shop.css">
<script>${head}</script>
</head>
<body>
<div class="bg" aria-hidden="true"></div>
<a class="skip" href="#main">До товарів</a>
${cfg.live ? '' : '<p class="notice">Скоро відкриття. Замовлення ще не приймаємо.</p>'}
<header class="top wrap">
  <a class="logo" href="${home ? '#main' : up + 'index.html'}"><img src="${up}assets/3d/word.webp" width="1000" height="220" alt="${esc(cfg.name)}"></a>
  <nav aria-label="Головне меню"><a href="${home ? '' : up + 'index.html'}#katalog">Товари</a><a href="${up}umovy/index.html">Доставка й повернення</a></nav>
  <button class="btn cart-btn" type="button" data-open-cart>${bag}Кошик <b data-count hidden>0</b></button>
</header>
<main id="main">
${body}
</main>
<footer class="foot"><div class="wrap">
  <p><b>${esc(cfg.name)}</b><br>Ціни та наявність оновлено ${stock.updated.split('-').reverse().join('.')}.</p>
  <p><a href="${up}umovy/index.html">Доставка й повернення</a><br><a href="https://t.me/${esc(cfg.telegram)}" target="_blank" rel="noopener">Написати в Telegram</a></p>
  <p>Сайт зробив <a href="${up}../index.html">Dante</a></p>
</div></footer>
<dialog class="cart" aria-labelledby="cart-title">
  <div class="cart-head"><h2 id="cart-title">Кошик</h2><button type="button" class="close" data-close-cart>Закрити</button></div>
  <div data-cart-body data-empty="${up}assets/3d/box.webp"></div>
</dialog>
<p class="toast" role="status" aria-live="polite"></p>
<script>${data}</script>
<script src="${up}assets/shop.js" defer></script>${home ? '\n<script type="module" src="assets/scene.js"></script>' : ''}
</body>
</html>
`;
}

const bag = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3"/></svg>';

// Виконується до першого показу сторінки: відкриття один раз за візит і фото, що перелітає між сторінками
function headScript(home) {
  return `(()=>{const d=document.documentElement;d.classList.add('js');addEventListener('click',e=>{if(e.target.closest?.('[data-skip]'))d.classList.remove('intro')});${home ? `try{if(!sessionStorage.dstore&&!location.hash&&!location.search.includes('cat=')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){sessionStorage.dstore=1;d.classList.add('intro');setTimeout(()=>d.classList.remove('intro'),4000)}}catch(e){}` : ''}
addEventListener('pagereveal',e=>{if(!e.viewTransition)return;d.classList.remove('intro');let s;try{s=navigation.activation.from.url.match(/\\/p\\/(\\w+)\\//)}catch(x){}const c=s&&!document.querySelector('.big')&&document.querySelector('.cell[data-sku="'+s[1]+'"] .photo');if(c){c.style.viewTransitionName='photo';e.viewTransition.finished.then(()=>c.style.viewTransitionName='')}})})()`;
}

const card = (i, up) => `<li class="cell" data-sku="${esc(i.sku)}" data-cat="${esc(i.cat)}" data-price="${i.price}" data-text="${esc((i.title + ' ' + i.text).toLowerCase())}">
  <a class="photo" href="${up}p/${esc(i.sku)}/index.html">${img(i.images[0], i.title, '(max-width:640px) 50vw, (max-width:1000px) 33vw, 290px')}</a>
  <div class="edge">
    <h3><a href="${up}p/${esc(i.sku)}/index.html">${esc(i.title)}</a></h3>
    <span class="price">${money(i.price)}</span>
    ${i.available ? `<button type="button" class="btn add" data-add="${esc(i.sku)}" aria-label="Додати в кошик: ${esc(i.title)}">${bag}У кошик</button>` : '<span class="out">Немає в наявності</span>'}
  </div>
</li>`;

// Адреса кожного файлу містить відбиток його вмісту: після оновлення браузер не візьме стару копію до нової сторінки.
// Шрифти не чіпаємо: CSS просить їх без версії, і вони не змінюються
const tag = {};
const mark = f => tag[f] ??= createHash('sha256').update(fs.readFileSync(root + f)).digest('hex').slice(0, 10);
const fresh = s => s.replace(/((?:href|src|data-model|data-empty)="(?:\.\.\/)*)(assets\/(?!fonts\/)[^"?]+)"/g, (_, a, f) => `${a}${f}?v=${mark(f)}"`);

const write = (p, s) => { fs.mkdirSync((root + p).replace(/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(root + p, fresh(s)); };
const cats = cfg.categories.filter(c => items.some(i => i.cat === c.id));

fs.rmSync(root + 'p', { recursive: true, force: true });

write('index.html', page({
  title: `${cfg.name}: корисні речі для дому, авто й відпочинку`,
  description: 'Інструменти, речі для авто й туризму, електроніка, світло, товари для кухні, дому, тварин і дітей. Оплата при отриманні, доставка по Україні.',
  path: '', image: new URL('../media/og-shop.jpg', cfg.baseUrl).href, up: '', home: true,
  body: `<section class="hero">
  <div class="stage" data-model="assets/3d/d-store.glb"><div class="word"><img src="assets/3d/word.webp" width="1000" height="220" alt=""></div>
  <h1>Корисні речі для дому, авто й відпочинку</h1>
  <ul class="balls">${cats.map(c => `<li><a class="ball" href="?cat=${esc(c.id)}#katalog" data-pick="${esc(c.id)}"><img src="assets/3d/${esc(c.id)}.webp" alt="" width="420" height="420"><span>${esc(c.title)}</span></a></li>`).join('')}</ul></div>
  <button type="button" class="skip-intro" data-skip>Пропустити</button>
  <div class="wrap say"><p>Оберіть річ, замовте за хвилину й заплатіть, коли заберете посилку.</p>
  <a class="btn big-btn" href="#katalog">Обрати товар</a></div>
</section>
<div class="tape" aria-hidden="true"><div>${('<span>Оплата при отриманні</span><i></i><span>Нова пошта й Укрпошта</span><i></i><span>14 днів на повернення</span><i></i>').repeat(6)}</div></div>
<section class="wrap" id="katalog" aria-labelledby="kt">
  <div class="kt"><h2 id="kt" tabindex="-1">Усі товари</h2>
  <form class="find" role="search"><label>Пошук<input type="search" name="q" autocomplete="off"></label>
  <label>Порядок<select name="sort"><option value="">Наш вибір</option><option value="up">Спочатку дешевші</option><option value="down">Спочатку дорожчі</option></select></label></form></div>
  <div class="cats" role="group" aria-label="Категорії"><button type="button" data-cat-btn="" aria-pressed="true">Усі</button>${cats.map(c => `<button type="button" data-cat-btn="${esc(c.id)}" aria-pressed="false"><img src="assets/3d/${esc(c.id)}.webp" alt="" width="420" height="420" loading="lazy">${esc(c.title)}</button>`).join('')}</div>
  <p class="sr" role="status" data-found></p>
  <p class="none" hidden>Нічого не знайшлося. Спробуйте коротше слово або <button type="button" data-reset>покажіть усі товари</button>.</p>
  <ul class="goods">
${items.map(i => card(i, '')).join('\n')}
  </ul>
</section>
<section class="wrap how" aria-labelledby="how"><h2 id="how">Як замовити</h2>
  <ol class="steps"><li><b>Зберіть кошик</b>Залиште ім’я, телефон і відділення пошти.</li><li><b>Надішліть у Telegram</b>Замовлення відкриється готовим повідомленням, лишиться натиснути «Надіслати».</li><li><b>Заберіть і заплатіть</b>Огляньте посилку на пошті, а потім оплатіть.</li></ol>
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
  <p class="price">${money(i.price)}</p>
  ${i.available ? `<button type="button" class="btn big-btn" data-add="${esc(i.sku)}" data-go>${bag}Додати в кошик</button>` : '<p class="out">Зараз немає в наявності</p>'}
  <dl>${i.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}<div><dt>Артикул</dt><dd>${esc(i.sku)}</dd></div></dl>
  <p class="small">Нова пошта або Укрпошта, оплата при отриманні. <a href="../../umovy/index.html">Доставка й повернення</a></p></div>
</article>
${near.length ? `<section class="wrap"><h2>Схожі товари</h2><ul class="goods">${near.map(x => card(x, '../../')).join('\n')}</ul></section>` : ''}`,
  }));
}

write('umovy/index.html', page({
  title: `Доставка й повернення | ${cfg.name}`, description: 'Як доставляємо, як оплатити й повернути товар, що робимо з вашими даними.',
  path: 'umovy/', image: new URL('../media/og-shop.jpg', cfg.baseUrl).href, up: '../',
  body: `<article class="wrap prose panel"><h1>Доставка й повернення</h1>
<h2>Доставка</h2><p>Відправляємо Новою поштою та Укрпоштою по Україні. Вартість доставки рахує пошта за своїм тарифом. Точний термін підтвердимо, коли приймемо замовлення.</p>
<h2>Оплата</h2><p>Платите при отриманні. Пошта може взяти комісію за переказ грошей, її суму покаже перевізник.</p>
<h2>Повернення</h2><p>Товар належної якості можна повернути протягом 14 днів, не рахуючи дня покупки, якщо ним не користувалися та збереглися упаковка, ярлики й чек. Доставку назад у такому разі оплачує покупець. Деякі товари за законом не повертаються, якщо вони справні.</p><p>Якщо річ прийшла з браком або не та, напишіть нам і додайте фото.</p>
<h2>Ваші дані</h2><p>Сайт не зберігає ім’я, телефон чи адресу. Вони потрапляють лише в повідомлення, яке ви самі надсилаєте нам у Telegram. Ми передаємо їх постачальнику та пошті, щоб доставити посилку.</p>
<h2>Продавець</h2><p>${cfg.seller ? esc(cfg.seller) : 'Дані продавця з’являться тут до відкриття магазину.'}</p></article>`,
}));
console.log(`Зібрано: ${items.length} товарів, ${items.length + 2} сторінок.`);
