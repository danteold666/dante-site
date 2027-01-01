// Збирає сторінки магазину з data/*.json і config.json:  node shop/tools/build.mjs
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { root, readJson } from './lib.mjs';

const cfg = readJson('config.json');
const curated = readJson('data/curated.json');
const stock = readJson('data/stock.json');
// Без даних продавця приймати замовлення не можна
if (cfg.live && !cfg.seller) throw new Error('live: true, але seller порожній. Заповніть дані продавця у config.json.');
if (cfg.live && !cfg.ordersUrl) throw new Error('live: true, але ordersUrl порожній. Підключіть приймання замовлень: shop/server/README.md');
if (cfg.ordersUrl && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(cfg.ordersUrl)) throw new Error('ordersUrl має бути адресою веб-застосунку Google Apps Script, що закінчується на /exec.');
// Ціна лише зі stock.json: там імпорт уже перевірив, що ручна ціна не нижча за закупівлю
const all = stock.items.filter(i => curated[i.sku] && i.images.length).map(i => ({ ...curated[i.sku], ...i }));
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

function page({ title, description, path, image, up, body, home = false, sku = null, hide = false }) {
  const url = cfg.baseUrl + path, head = headScript(home);
  const data = `window.SHOP=${JSON.stringify({
    up, live: cfg.live, telegram: cfg.telegram, sku, ...(path === 'zamovlennia/' ? { orders: cfg.ordersUrl } : {}),
  }).replace(/</g, '\\u003c')}`;
  // Браузер виконає лише ці два вбудовані скрипти та файли магазину; чужий код, стилі й рамки заборонено
  const sha = s => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
  const csp = `default-src 'none'; script-src 'self'${home ? " 'wasm-unsafe-eval'" : ''} ${sha(head)} ${sha(data)}; style-src 'self'; img-src 'self' https://dropt.in.ua; font-src 'self'; connect-src 'self'${path === 'zamovlennia/' ? ' https://script.google.com https://script.googleusercontent.com' : ''}; base-uri 'none'; form-action 'none'`;
  return `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="referrer" content="same-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${hide ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">`}
<meta property="og:type" content="website">
<meta property="og:locale" content="uk_UA">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta name="theme-color" content="#0a1130">
<link rel="icon" type="image/svg+xml" href="${up}assets/icon.svg">
<link rel="apple-touch-icon" href="${up}assets/icon-180.png">
<link rel="preconnect" href="https://dropt.in.ua">
<link rel="preload" href="${up}assets/fonts/geologica-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${up}assets/fonts/geologica-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}assets/shop.css">
<script>${head}</script>
</head>
<body>
<div class="bg" aria-hidden="true"></div>
<a class="skip" href="#main">До вмісту</a>
${cfg.live ? '' : '<p class="notice">Скоро відкриття. Замовлення ще не приймаємо.</p>'}
<header class="top wrap">
  <a class="logo" href="${home ? '#main' : up + 'index.html'}"><img src="${up}assets/3d/word.webp" width="1000" height="220" alt="${esc(cfg.name)}"></a>
  <nav aria-label="Головне меню">${MENU.map(m => link(m, up, path)).join('')}</nav>
  <button class="btn cart-btn" type="button" data-open-cart>${bag}Кошик <b data-count hidden>0</b></button>
</header>
<main id="main">
${body}
</main>
<footer class="foot"><div class="wrap">
  <p><b>${esc(cfg.name)}</b><br>Ціни та наявність оновлено ${stock.updated.split('-').reverse().join('.')}.</p>
  <p><a href="${up}katalog/index.html">Каталог</a><br><a href="${up}umovy/index.html">Доставка й оплата</a><br><a href="https://t.me/${esc(cfg.telegram)}" target="_blank" rel="noopener">Написати в Telegram</a></p>
  <p>Сайт зробив <a href="${up}../index.html">Dante</a></p>
</div></footer>
<dialog class="cart" aria-labelledby="cart-title">
  <div class="cart-head"><h2 id="cart-title">Кошик</h2><button type="button" class="close" data-close-cart>Закрити</button></div>
  <div data-cart-body data-empty="${up}assets/3d/box.webp"></div>
</dialog>
<nav class="tabs" aria-label="Меню внизу екрана">${MENU.map(m => link(m, up, path, true)).join('')}</nav>
<p class="toast" role="status" aria-live="polite"></p>
<div class="bot" data-goods="${up}assets/catalog.json" hidden>
  <section class="bot-panel" id="bot-panel" role="dialog" aria-label="Помічник магазину" tabindex="-1" hidden>
    <header><img src="${up}assets/3d/bot.webp" alt="" width="320" height="320"><div><b>Помічник D-Store</b><span>Бот із готовими відповідями</span></div><button type="button" class="bot-close" aria-label="Закрити помічника"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
    <div class="bot-log" role="log" aria-label="Розмова"></div>
    <form><input name="q" autocomplete="off" maxlength="120" placeholder="Що шукаєте?" aria-label="Ваше питання"><button class="btn" aria-label="Надіслати"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form>
  </section>
  <button type="button" class="bot-open" aria-expanded="false" aria-controls="bot-panel" aria-label="Помічник"><img src="${up}assets/3d/bot.webp" alt="" width="320" height="320"></button>
</div>
<script>${data}</script>
<script src="${up}assets/items.js" defer></script>
<script src="${up}assets/shop.js" defer${path === 'katalog/' ? ' blocking="render"' : ''}></script>
<script type="module" src="${up}assets/bot.mjs"></script>
</body>
</html>
`;
}

const MENU = [['', 'Головна', 'Головна', 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z'], ['katalog/', 'Каталог', 'Каталог', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'], ['umovy/', 'Доставка й оплата', 'Доставка', 'M2 6h12v11H2zM14 10h4l4 4v3h-8M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z']];
const link = ([to, title, short, icon], up, path, tab = false) => `<a href="${up}${to}index.html"${path === to ? ' aria-current="page"' : ''}>${tab ? `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>${short}` : title}</a>`;
const bag = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1 12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3"/></svg>';

// Виконується до першого показу сторінки: відкриття один раз за візит і фото, що перелітає між сторінками
function headScript(home) {
  return `(()=>{const d=document.documentElement;d.classList.add('js');try{if(top!==self&&top.location.origin!==location.origin)throw 0}catch(e){d.style.display='none';try{top.location=location.href}catch(x){}}
const c=navigator.connection||{};if(c.saveData||/2g|3g/.test(c.effectiveType)||navigator.deviceMemory<=2)d.classList.add('lite');${home ? `if(/[?&]cat=/.test(location.search))location.replace('katalog/index.html'+location.search);` : ''}addEventListener('click',e=>{if(e.target.closest?.('[data-skip]'))d.classList.remove('intro')});${home ? `try{if(!sessionStorage.dstore&&!location.hash&&!d.classList.contains('lite')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){sessionStorage.dstore=1;d.classList.add('intro');setTimeout(()=>{if(!document.querySelector('.stage.live'))d.classList.remove('intro')},2500);setTimeout(()=>d.classList.remove('intro'),4000)}}catch(e){}` : ''}
addEventListener('pagereveal',e=>{let o;try{o=JSON.parse(sessionStorage.dive);sessionStorage.removeItem('dive')}catch(x){}
if(!e.viewTransition)return;d.classList.remove('intro');let k='';
const rank=u=>/\\/p\\//.test(u)?2:/\\/katalog\\//.test(u)?1:/\\/umovy\\//.test(u)?3:/\\/zamovlennia\\//.test(u)?4:0;
try{const f=navigation.activation.from.url;if(o&&Date.now()-o[3]<8000&&rank(location.href)===1){k='dive';const m=document.body.appendChild(document.createElement('i'));m.className='lens';
const off=/Android/.test(navigator.userAgent)?Math.max(0,m.offsetHeight-innerHeight):0,R=Math.hypot(Math.max(o[0],innerWidth-o[0]),Math.max(o[1],innerHeight-o[1]))+off+20;m.classList.add('on');
for(const [n,v] of [['x',o[0]],['y',o[1]],['cy',o[1]+off],['r',o[2]],['big',R]])d.style.setProperty('--'+n,v+'px');d.style.setProperty('--k',R/o[2]);e.viewTransition.finished.finally(()=>m.remove())}else if(rank(location.href)<rank(f))k='rev'}catch(x){}
if(k){d.classList.add(k);e.viewTransition.finished.finally(()=>d.classList.remove(k))}let s;try{s=navigation.activation.from.url.match(/\\/p\\/(\\w+)\\//)}catch(x){}const c=s&&!document.querySelector('.big')&&document.querySelector('.cell[data-sku="'+s[1]+'"] .photo');if(c){c.style.viewTransitionName='photo';e.viewTransition.finished.then(()=>c.style.viewTransitionName='')}})})()`;
}

const card = (i, up, first = false) => `<li class="cell" data-sku="${esc(i.sku)}" data-cat="${esc(i.cat)}" data-price="${i.price}" data-text="${esc([i.title, i.text, cfg.categories.find(c => c.id === i.cat)?.title ?? '', i.sku].join(' ').toLowerCase())}">
  <a class="photo" href="${up}p/${esc(i.sku)}/index.html">${img(i.images[0], i.title, '(max-width:640px) 50vw, (max-width:1000px) 33vw, 290px', first ? 'decoding="async"' : 'loading="lazy" decoding="async"')}</a>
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
const fresh = s => s.replace(/((?:href|src|data-model|data-small|data-scene|data-empty|data-goods)="(?:\.\.\/)*)(assets\/(?!fonts\/)[^"?]+)"/g, (_, a, f) => `${a}${f}?v=${mark(f)}"`);

const write = (p, s) => { fs.mkdirSync((root + p).replace(/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(root + p, fresh(s)); };
const cats = cfg.categories.filter(c => items.some(i => i.cat === c.id));

// Гарячі пропозиції з config.json; якщо чогось немає в наявності, місце займає інший доступний товар
const hot = [...cfg.hot.map(k => items.find(i => i.sku === k)), ...items].filter((i, n, l) => i?.available && l.indexOf(i) === n).slice(0, 8);

fs.rmSync(root + 'p', { recursive: true, force: true });

// Описи для помічника: ціни та наявність він бере зі сторінки
write('assets/items.js', `window.SHOP.items=${JSON.stringify(Object.fromEntries(items.map(i => [i.sku, { t: i.title, p: i.price, a: i.available, i: sized(i.images[0], 300) }]))).replace(/</g, '\\u003c')}\n`);
write('assets/catalog.json', JSON.stringify(items.map(i => ({ k: i.sku, c: i.cat, d: i.text, s: i.specs }))) + '\n');

write('index.html', page({
  title: `${cfg.name}: корисні речі для дому, авто й відпочинку`,
  description: 'Інструменти, речі для авто й туризму, електроніка, світло, товари для кухні, дому, тварин і дітей. Оплата при отриманні, доставка по Україні.',
  path: '', image: new URL('../media/og-shop.jpg', cfg.baseUrl).href, up: '', home: true,
  body: `<section class="hero">
  <div class="stage" data-scene="assets/scene.js" data-model="assets/3d/d-store.glb" data-small="assets/3d/d-store-s.glb"><div class="word"><img src="assets/3d/word.webp" width="1000" height="220" alt=""></div>
  <h1>Корисні речі для дому, авто й відпочинку</h1>
  <ul class="balls">${cats.map(c => `<li><a class="ball${c.model === false ? ' flat' : ''}" href="katalog/index.html?cat=${esc(c.id)}" data-pick="${esc(c.id)}"><img src="assets/3d/${esc(c.id)}.webp" alt="" width="420" height="420"><span>${esc(c.title)}</span></a></li>`).join('')}</ul></div>
  <button type="button" class="skip-intro" data-skip>Пропустити</button>
</section>
<section class="wrap hot" aria-labelledby="hot"><div class="kt"><h2 id="hot">Гарячі пропозиції</h2><a class="more" href="katalog/index.html">Увесь каталог</a></div>
  <ul class="goods" tabindex="0" aria-labelledby="hot">
${hot.map(i => card(i, '')).join('\n')}
  </ul>
</section>
<div class="tape" aria-hidden="true"><div>${('<span>Оплата при отриманні</span><i></i><span>Нова пошта й Укрпошта</span><i></i><span>14 днів на повернення</span><i></i>').repeat(6)}</div></div>
<section class="wrap how" aria-labelledby="how"><h2 id="how">Як замовити</h2>
  <ol class="steps"><li><b>Оформіть замовлення</b>Зберіть кошик, залиште ім’я, телефон і відділення пошти.</li><li><b>Дочекайтеся підтвердження</b>Ми одразу отримаємо замовлення і зв’яжемося з вами.</li><li><b>Заберіть і заплатіть</b>Огляньте посилку у відділенні, а потім оплатіть.</li></ol>
  <p class="end"><a class="btn big-btn" href="katalog/index.html">Обрати товар</a></p>
</section>`,
}));

const group = (c, n) => { const l = items.filter(i => i.cat === c.id); return `<section class="group" id="${esc(c.id)}" data-group="${esc(c.id)}" aria-labelledby="g-${esc(c.id)}">
  <h2 id="g-${esc(c.id)}"><img src="../assets/3d/${esc(c.id)}.webp" alt="" width="420" height="420">${esc(c.title)}</h2>
  <ul class="goods">
${l.map((i, k) => card(i, '../', n === 0 && k < 4)).join('\n')}
  </ul></section>`; };
write('katalog/index.html', page({
  title: `Каталог | ${cfg.name}`, description: `${cats.map(c => c.title).join(', ')}. Оплата при отриманні, доставка по Україні.`,
  path: 'katalog/', image: new URL('../media/og-shop.jpg', cfg.baseUrl).href, up: '../',
  body: `<div class="wrap" id="katalog">
  <div class="kt"><div class="title"><span class="orb" hidden><img src="../assets/3d/box.webp" alt="" width="420" height="420"></span><h1 id="kt">Каталог</h1></div>
  <form class="find" role="search"><label>Пошук<input type="search" name="q" autocomplete="off"></label>
  <label>Порядок<select name="sort"><option value="">Наш вибір</option><option value="up">Спочатку дешевші</option><option value="down">Спочатку дорожчі</option></select></label></form></div>
  <div class="cats" role="group" aria-label="Категорії"><button type="button" data-cat-btn="" aria-pressed="true">Усі</button>${cats.map(c => `<button type="button" data-cat-btn="${esc(c.id)}" aria-pressed="false"><img src="../assets/3d/${esc(c.id)}.webp" alt="" width="420" height="420">${esc(c.title)}</button>`).join('')}</div>
  <p class="sr" role="status" data-found></p>
  <p class="none" hidden>Нічого не знайшлося. Спробуйте коротше слово або <button type="button" data-reset>покажіть усі товари</button>.</p>
${cats.map(group).join('\n')}
</div>`,
}));

for (const i of items) {
  if (!/^\w{1,20}$/.test(i.sku)) throw new Error(`Артикул ${i.sku} не підходить для адреси сторінки.`);
  const cat = cats.find(c => c.id === i.cat);
  const near = items.filter(x => x.cat === i.cat && x !== i).slice(0, 4);
  write(`p/${i.sku}/index.html`, page({
    title: `${i.title} | ${cfg.name}`, description: `${i.text} ${money(i.price)}, оплата при отриманні.`,
    path: `p/${i.sku}/`, image: sized(i.images[0], 1000), up: '../../', sku: i.sku,
    body: `<article class="wrap item">
  <div class="show"><div class="big">${img(i.images[0], i.title, '(max-width:860px) 100vw, 600px', 'fetchpriority="high" data-main')}</div>
  ${i.images.length > 1 ? `<div class="thumbs">${i.images.map((u, n) => `<button type="button" data-full="${esc(sized(u, 1000))}" aria-pressed="${n === 0}" aria-label="Фото ${n + 1}"><img src="${esc(sized(u, 300))}" width="90" height="90" alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div>
  <div class="info"><p class="back"><a href="../../katalog/index.html?cat=${esc(i.cat)}">${esc(cat?.title ?? 'Усі товари')}</a></p>
  <h1>${esc(i.title)}</h1><p class="text">${esc(i.text)}</p>
  <p class="price">${money(i.price)}</p>
  ${i.available ? `<button type="button" class="btn big-btn" data-add="${esc(i.sku)}" data-go>${bag}Додати в кошик</button>` : '<p class="out">Зараз немає в наявності</p>'}
  <dl>${i.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}<div><dt>Артикул</dt><dd>${esc(i.sku)}</dd></div></dl>
  <p class="small">Нова пошта або Укрпошта, оплата при отриманні. <a href="../../umovy/index.html">Доставка й оплата</a></p></div>
</article>
${near.length ? `<section class="wrap"><h2>Схожі товари</h2><ul class="goods">${near.map(x => card(x, '../../')).join('\n')}</ul></section>` : ''}`,
  }));
}

write('umovy/index.html', page({
  title: `Доставка й оплата | ${cfg.name}`, description: 'Як доставляємо, як оплатити й повернути товар, що робимо з вашими даними.',
  path: 'umovy/', image: new URL('../media/og-shop.jpg', cfg.baseUrl).href, up: '../',
  body: `<article class="wrap terms"><div class="lead"><h1>Доставка й оплата</h1><img src="../assets/3d/box.webp" alt="" width="520" height="428"></div>
<section class="panel"><h2>Доставка</h2><p>Відправляємо Новою поштою (відділення або поштомат) та Укрпоштою по Україні.</p><p>Вартість рахує пошта за своїм тарифом. Точний термін підтвердимо, коли приймемо замовлення.</p></section>
<section class="panel"><h2>Оплата</h2><p>Без передоплати: платите, коли забираєте посилку. Щоб спершу оглянути річ, оберіть відділення, а не поштомат.</p><p>Пошта може взяти комісію за переказ грошей, її суму покаже перевізник.</p></section>
<section class="panel"><h2>Повернення</h2><p>Товар належної якості можна повернути протягом 14 днів, не рахуючи дня покупки, якщо ним не користувалися та збереглися упаковка, ярлики й чек. Доставку назад у такому разі оплачує покупець. Деякі товари за законом не повертаються, якщо вони справні.</p><p>Якщо річ прийшла з браком або не та, напишіть нам і додайте фото.</p></section>
<section class="panel" id="dani"><h2>Ваші дані</h2><p>Коли ви оформлюєте замовлення, ми отримуємо прізвище, ім’я, телефон, спосіб і місце доставки, перелік товарів, суму, ваш коментар, дату замовлення та вашої згоди, а також позначку, звідки ви перейшли на сайт, якщо вона була в посиланні. Вони зберігаються в нашій закритій Google Таблиці та приходять нам у Telegram. Для постійних покупців у таблиці видно історію підтверджених замовлень: їх кількість, суму й товари.</p><p>Дані потрібні, щоб виконати замовлення й вести їх облік. Доставляючи посилку, ми передаємо їх постачальнику та пошті.</p><p>Щоб дізнатися, які дані про вас є, виправити чи видалити їх, <a href="https://t.me/${esc(cfg.telegram)}" target="_blank" rel="noopener">напишіть нам</a>.</p><p>Кошик і розмова з помічником лишаються у вашому браузері. Сайт розміщено на GitHub Pages, а фото товарів завантажуються із сайту постачальника, тож вони бачать технічні дані з’єднання, наприклад IP-адресу.</p></section>
<section class="seller"><h2>Продавець</h2><p>${cfg.seller ? esc(cfg.seller) : 'Дані продавця з’являться тут до відкриття магазину.'}</p></section>
<p class="end"><a class="btn big-btn" href="../katalog/index.html">Обрати товар</a></p></article>`,
}));
const pick = (name, value, title, text, attrs = '') => `<label class="pick"><input type="radio" name="${name}" value="${value}" ${attrs}><span><b>${title}</b>${text}</span></label>`;
write('zamovlennia/index.html', page({
  title: `Оформлення замовлення | ${cfg.name}`, description: 'Контакти, доставка й оплата.', path: 'zamovlennia/', hide: true,
  image: new URL('../media/og-shop.jpg', cfg.baseUrl).href, up: '../',
  body: `<div class="wrap checkout"><h1>Оформлення замовлення</h1>
<form class="panel" data-checkout novalidate>
  <fieldset><legend><i>1</i>Хто отримає</legend>
    <div class="pair"><label>Прізвище<input name="last" autocomplete="family-name" maxlength="40" required></label>
    <label>Ім’я<input name="first" autocomplete="given-name" maxlength="40" required></label></div>
    <input name="site" autocomplete="off" tabindex="-1" aria-hidden="true" hidden>
    <label>Телефон<input name="phone" type="tel" autocomplete="tel" placeholder="067 123 45 67" maxlength="24" required></label>
  </fieldset>
  <fieldset><legend><i>2</i>Доставка</legend>
    <div class="picks">${pick('post', 'np', 'Нова пошта', 'Відділення', 'checked')}${pick('post', 'box', 'Нова пошта', 'Поштомат')}${pick('post', 'ukr', 'Укрпошта', 'Відділення')}</div>
    <label>Місто або село<input name="city" autocomplete="address-level2" maxlength="80" required></label>
    <label><span data-branch>Номер відділення</span><input name="branch" maxlength="60" required></label>
    <p class="small">Вартість доставки рахує пошта за своїм тарифом. Щоб оглянути річ до оплати, оберіть відділення, а не поштомат.</p>
  </fieldset>
  <fieldset><legend><i>3</i>Оплата</legend>
    <div class="picks">${pick('pay', 'cod', 'При отриманні', 'Платите, коли забираєте посилку', 'checked')}</div>
    <label>Коментар, якщо потрібно<textarea name="note" rows="2" maxlength="300"></textarea></label>
  </fieldset>
  <label class="agree"><input type="checkbox" name="agree" required><span>Погоджуюся, щоб магазин обробляв мої дані для замовлення, як описано в розділі <a href="../umovy/index.html#dani" target="_blank" rel="noopener">«Ваші дані»</a>.</span></label>
  <button class="btn big-btn">${cfg.live ? 'Замовити' : 'Показати приклад замовлення'}</button>
  <p class="err" role="alert" data-fail hidden></p>
  <p class="small">${cfg.live ? 'Без передоплати. Ми зв’яжемося з вами й підтвердимо замовлення.' : 'Магазин ще не відкрито: ви побачите приклад, він нікуди не надсилається.'} <a href="../umovy/index.html">Умови</a></p>
</form>
<aside class="panel" aria-labelledby="your"><h2 id="your">Ваше замовлення</h2><div data-summary></div><button type="button" class="link" data-open-cart>Змінити кошик</button></aside>
<div class="panel checkout-empty"><p>Кошик порожній. Додайте товар, і тут з’явиться форма замовлення.</p><a class="btn" href="../katalog/index.html">До каталогу</a></div></div>`,
}));
console.log(`Зібрано: ${items.length} товарів, ${items.length + 4} сторінок.`);
