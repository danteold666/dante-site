// Помічник магазину: готові відповіді й пошук товарів. Без ШІ та сервера: усе рахується в браузері, повідомлення нікуди не надсилаються.
// answer() не торкається сторінки, тому її перевіряють тести: node --test shop/tools/test.mjs

const norm = s => s.toLowerCase().replace(/['ʼ`´]/g, '’').replace(/ё/g, 'е').replace(/(?:по|па)вер[ -]?банк|power[ -]?bank/g, 'павербанк');
const words = s => norm(s).match(/[\p{L}\p{N}’]+/gu) ?? [];
const stem = w => (w.length > 6 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w);
const has = (ws, stems) => ws.some(w => stems.some(s => (s.endsWith('$') ? w === s.slice(0, -1) : w.startsWith(s))));

const SKIP = 'хочу хоті треба потріб нужн шука ищу покаж показ знайд найд дайт дай$ порад підка підбер посовет купит придба замов заказ щось что$ шо$ який яка$ яке$ які$ какой скільк сколь кошт стоит ціна$ ціни$ цена$ товар є$ есть для$ мені мне$ мій$ моєї моєм мого можна можно можу як$ как$ до$ від$ от$ із$ зі$ на$ не$ та$ чи$ ли$ ви$ вас$ вам$ ваш у$ в$ і$ й$ а$ по$ про$ це$ цей ця$ цього грн гривен будь будет буде добр якісн наявн залиш недорог дорого немає набір дешев найдеш бюджет подар треб ще$ також просто дуже'.split(' ');

export const FAQ = [
  { id: 'hi', stems: ['привіт', 'вітаю', 'добри', 'доброго', 'здраст', 'здравст', 'хай$', 'привет', 'hello', 'hi$'], text: 'Вітаю! Напишіть, що шукаєте, наприклад «ліхтар до 1000 грн», або оберіть питання нижче.', chips: ['Подарунок татові', 'Що до 500 грн?', 'Доставка', 'Оплата'] },
  { id: 'track', stems: ['ттн', 'відстеж', 'отслед', 'трек$', 'трекномер'], also: [['де$', 'где$', 'статус', 'коли'], ['замовлен', 'посилк', 'заказ', 'посылк']], text: 'Номер посилки надсилаємо в Telegram, коли замовлення відправлено. За цим номером її видно в застосунку пошти. Якщо номера ще немає, напишіть нам.', human: true },
  { id: 'delivery', stems: ['достав', 'пошт', 'почт', 'відправ', 'отправ', 'поштомат', 'почтомат', 'кур’єр', 'курєр', 'курьер', 'укрпошт'], text: 'Відправляємо Новою поштою (відділення або поштомат) та Укрпоштою по всій Україні. Вартість рахує пошта за своїм тарифом. Точний термін підтверджуємо, коли приймаємо замовлення.', chips: ['Оплата', 'Повернення', 'Як замовити?'] },
  { id: 'pay', stems: ['оплат', 'плат', 'карт', 'наклад', 'налож', 'готівк', 'приват', 'моно$', 'розстроч', 'рассроч'], text: 'Платите, коли забираєте посилку. Щоб спершу оглянути річ, оберіть відділення, а не поштомат. Пошта може взяти комісію за переказ грошей. Онлайн-оплати немає.', chips: ['Доставка', 'Повернення'] },
  { id: 'back', stems: ['поверн', 'возврат', 'вернут', 'обмін', 'обмен', 'брак', 'зламан', 'сломал', 'не працю'], text: 'Справний товар можна повернути протягом 14 днів, якщо ним не користувалися та збереглися упаковка й чек. Доставку назад оплачує покупець. Деякі товари за законом не повертаються. Якщо річ із браком або не та, напишіть нам і додайте фото.', links: [['Умови повернення', 'umovy/index.html']], human: true },
  { id: 'warranty', stems: ['гарант'], text: 'Гарантія залежить від товару. Напишіть нам назву, і ми уточнимо умови до того, як ви замовите.', human: true },
  { id: 'how', stems: ['оформ'], also: [['як$', 'как$', 'хочу'], ['замов', 'заказ', 'купит', 'придбат']], text: 'Це три кроки. Додайте товари в кошик, натисніть «Оформити замовлення» й заповніть форму. Ми одразу отримаємо замовлення і зв’яжемося з вами.', cart: true, chips: ['Доставка', 'Оплата'] },
  { id: 'sale', stems: ['знижк', 'скидк', 'акці', 'промокод', 'дешевше'], text: 'Знижок і промокодів зараз немає. Можу показати найдешевші товари.', chips: ['Що до 300 грн?', 'Що до 500 грн?'] },
  { id: 'open', stems: ['відкрит', 'відкриєт', 'откроет', 'працюєт', 'работает', 'графік'], text: null },
  { id: 'human', stems: ['людин', 'менедж', 'оператор', 'консульт', 'контакт', 'телеграм', 'telegram', 'зв’яз', 'связат', 'подзвон', 'телефон$', 'человек'], text: 'Напишіть нам у Telegram, відповість людина.', human: true },
  { id: 'thanks', stems: ['дяку', 'спасиб', 'супер', 'клас$', 'thanks'], text: 'Радо допоможу ще. Гарних покупок!' },
  { id: 'who', stems: ['бот$', 'робот$', 'ші$', 'інтелект'], text: 'Я простий бот цього магазину: знаю товари, ціни та умови. Якщо не зможу відповісти, підкажу, як написати людині.', human: true },
];

const TOPICS = [
  { stems: ['інтернет', 'интернет', 'wifi', 'wi', 'роутер'], skus: ['59939', '59946'], text: 'Щоб мати інтернет і зв’язок там, де немає дроту:' },
  { stems: ['тато', 'тату', 'тата$', 'татов', 'батьк', 'чоловік', 'дідус', 'дід', 'мужчин', 'мужчи', 'папе', 'папа$', 'мужу', 'муж$', 'хлопц', 'брат'], skus: ['59995', '59915', '59808', '59880', '59059', '59980'], text: 'Ось що може сподобатися чоловікові, який любить майструвати, їздити й відпочивати:' },
  { stems: ['мама', 'мамі', 'маме', 'маму', 'мами', 'жінк', 'дружин', 'бабус', 'подруз', 'подруг', 'дівчин', 'сестр', 'жене', 'девушк', 'женщин'], skus: ['59987', '59729', '59614', '59202', '60049', '59960'], text: 'Ось ідеї подарунка для неї:' },
  { stems: ['дитин', 'діте', 'діти', 'дітя', 'син$', 'сину', 'сина', 'синов', 'доньк', 'доньц', 'донечц', 'малюк', 'школяр', 'ребен', 'детям', 'детей', 'онук'], cat: 'dity', text: 'Ось що є для дітей:' },
  { stems: ['вимкн', 'вимика', 'блекаут', 'відключен', 'отключен', 'свічк'], skus: ['59880', '59939', '59739', '59510'], text: 'Під час вимкнень стануть у пригоді:' },
  { stems: ['дач', 'сад$', 'саду', 'город', 'двір', 'подвір'], skus: ['59978', '59880', '59946', '59878', '59543'], text: 'Для дачі й подвір’я:' },
  { stems: ['похід', 'походу', 'поход', 'природ', 'рибал', 'рыбал', 'кемпінг', 'намет', 'палатк', 'туризм', 'відпочин'], cat: 'turyzm', text: 'Для походу й відпочинку надворі:' },
  { stems: ['ремонт', 'дриль', 'дрель', 'шурупов', 'шурупо', 'перфорат', 'болгар', 'паяльн', 'зварюв', 'сварк', 'фарбопульт', 'драбин'], cat: 'remont', text: 'Ось що є для ремонту:' },
  { stems: ['інструмент', 'инструмент', 'майстер', 'гараж'], cat: 'instrumenty', text: 'Ось інструменти:' },
  { stems: ['авто', 'машин', 'водій', 'водіє', 'шин$', 'шини', 'шины', 'колес', 'дорог$'], cat: 'avto', text: 'Ось що є для авто:' },
  { stems: ['кава', 'каву', 'кави', 'кавов', 'кофе', 'кавомол'], skus: ['59202', '59510'], text: 'Для любителів кави:' },
  { stems: ['кухн', 'готув', 'готов', 'спеці', 'посуд'], cat: 'kukhnya', text: 'Ось що є для кухні:' },
  { stems: ['кіт', 'кот', 'кішк', 'кошк', 'собак', 'песик', 'пес$', 'пса$', 'тварин', 'цуцен'], cat: 'tvaryny', text: 'Для котів і собак:' },
  { stems: ['масаж', 'массаж', 'спин', 'шия', 'шиї', 'шею', 'плеч', 'болит'], cat: 'krasa', text: 'Для масажу й відпочинку після роботи. Це не медичні вироби: якщо болить, порадьтеся з лікарем.' },
  { stems: ['колонк', 'музик', 'блютуз', 'bluetooth', 'електронік', 'электрон', 'камер', 'клавіатур'], cat: 'elektronika', text: 'Ось що є з електроніки:' },
  { stems: ['лампа', 'лампу', 'світил', 'світло', 'нічник', 'ночник', 'ліхтар', 'фонар', 'светил', 'освітл'], cat: 'svitlo', extra: ['59880'], text: 'Ось що світить:' },
  { stems: ['взутт', 'обув', 'білизн', 'полиц', 'порядок', 'ванн', 'шаф'], cat: 'poryadok', text: 'Для порядку вдома:' },
];

// «до 500», «від 300 до 800», «дешевше 1000», «за 500 грн», «понад 1000»
export function limits(q) {
  const s = norm(q).replace(/(\d)[\s\u00a0](?=\d{3}(?!\d))/g, '$1'), n = re => { const m = s.match(re); return m && Math.round(parseFloat(m[1].replace(',', '.')) * (m[2] ? 1000 : 1)); };
  const T = '(\\d+(?:[.,]\\d+)?)\\s*(тис|тыс)?';
  const min = n(RegExp(`(?:^|[^\\p{L}])(?:від|от|понад|дорожче|більше)\\s+${T}`, 'u')) ?? 0;
  const max = n(RegExp(`(?:^|[^\\p{L}])(?:до|дешевше|менше|дешевле)\\s+(?:за\\s+|ніж\\s+)?${T}`, 'u')) ?? n(/(\d+)()\s*(?:грн|гривень|гривен|₴)/) ?? Infinity;
  return { min, max: max > min ? max : Infinity };
}

export function answer(q, { goods, live = false, sku = null }) {
  const ws = words(q), ok = goods.filter(g => g.a), by = k => ok.find(g => g.k === k);
  if (!ws.length) return { text: 'Напишіть кілька слів: що шукаєте або про що хочете дізнатися.' };
  const { min, max } = limits(q), priced = min > 0 || max < Infinity, fits = g => g.p >= min && g.p <= max;
  const range = priced ? ` ${min ? `від ${min} ` : ''}${max < Infinity ? `до ${max} ` : ''}грн` : '';

  const code = ws.find(w => /^\d{5}$/.test(w) && goods.some(g => g.k === w));
  if (code) return one(goods.find(g => g.k === code));
  // Питання про товар, на сторінці якого зараз покупець
  const here = sku && goods.find(g => g.k === sku);
  if (here && has(ws, ['цей', 'ця$', 'це$', 'цього', 'він$', 'вона$', 'этот', 'наявн', 'налич']) && !priced && !FAQ.some(f => f.id !== 'hi' && match(f))) return one(here);

  function one(g) { return { text: `${g.d} ${g.s.map(([a, b]) => `${a}: ${b.replace(/\.$/, '')}`).join('. ')}. ${g.a ? 'Є в наявності.' : 'Зараз немає в наявності.'}`, items: [g] }; }
  function match(f) { return has(ws, f.stems) || (f.also?.every(group => has(ws, group)) ?? false); }

  const faq = FAQ.filter(match), dark = /(^|\s)(нема|немає|без|нет)\s+(світл|свет|електр|элект)/.test(norm(q)), topic = dark ? TOPICS.find(t => t.stems.includes('блекаут')) : TOPICS.find(t => has(ws, t.stems));
  const terms = ws.filter(w => w.length > 2 && !/^\d+$/.test(w) && !has([w], SKIP) && !FAQ.some(f => has([w], f.stems)));
  // Збіг у назві важить більше, ніж в описі. Частини слова з кількох букв лише за початком
  const found = terms.length ? ok.map(g => {
    const t = words(g.t), d = words(`${g.d} ${g.s.flat().join(' ')}`);
    return { g, n: terms.reduce((s, w) => s + (t.some(x => x.startsWith(stem(w))) ? 3 : d.some(x => x.startsWith(stem(w)) && w.length > 4) ? 1 : 0), 0) };
  }).filter(x => x.n && fits(x.g)).sort((a, b) => b.n - a.n) : [];
  const best = found.filter(x => x.n >= Math.max(1, found[0].n * .5)).map(x => x.g);
  const strong = found[0]?.n >= 3;

  const main = faq.find(f => f.id !== 'hi' && f.id !== 'thanks') ?? (topic || strong || priced ? null : faq[0]);
  if (main) {
    const text = main.id === 'open' ? (live ? 'Замовлення приймаємо щодня на сайті. Відповідаємо в Telegram.' : 'Магазин готується до відкриття. Кошик і форму вже можна спробувати, але замовлення ще не приймаємо.')
      : main.id === 'how' && !live ? `${main.text} Зараз магазин ще готується до відкриття, тож форма покаже лише приклад.` : main.text;
    return { ...main, text, items: strong && ['how', 'delivery', 'pay', 'warranty'].includes(main.id) ? best.slice(0, 2) : [] };
  }
  const cheap = has(ws, ['дешев', 'найдеш', 'недорог', 'бюджет']);
  const order = l => (cheap ? [...l].sort((a, b) => a.p - b.p) : l);
  if (strong && !dark && !has(ws, ['болит']) && (!topic || found[0].n > 3 || !topic.skus)) {
    const rest = topic?.cat ? ok.filter(g => g.c === topic.cat && fits(g) && !best.includes(g)) : [];
    return { text: best.length === 1 ? (rest.length ? 'Ось що знайшлося, а нижче схоже з цього розділу:' : 'Ось що знайшлося:') : `Знайшлося кілька варіантів${range}:`, items: order([...best, ...rest]).slice(0, 4), cat: topic?.cat };
  }
  if (topic) {
    const list = (topic.skus ? topic.skus.map(by).filter(Boolean) : [...(topic.extra ?? []).map(by).filter(Boolean), ...ok.filter(g => g.c === topic.cat)]).filter(fits);
    if (list.length) return { text: topic.text, items: order(list).slice(0, 4), cat: topic.cat };
    return { text: `У цьому розділі немає нічого${range}. Спробуйте іншу суму.`, cat: topic.cat, chips: ['Що до 1000 грн?'] };
  }
  if (best.length) return { text: 'Можливо, підійде щось із цього:', items: order(best).slice(0, 4) };
  if (has(ws, ['подар']) && !priced) return { text: 'Для кого подарунок?', chips: ['Подарунок татові', 'Подарунок мамі', 'Подарунок дитині'] };
  if ((cheap || priced) && !ok.length) return { text: 'Зараз жодного товару немає в наявності. Напишіть нам, і ми підкажемо, коли з’явиться.', human: true };
  if (cheap || priced) {
    const list = ok.filter(fits).sort((a, b) => (cheap || max === Infinity ? a.p - b.p : b.p - a.p));
    // По одному товару з розділу, щоб вибір був різним
    const mix = [...list.filter((g, i) => list.findIndex(x => x.c === g.c) === i), ...list].filter((g, i, a) => a.indexOf(g) === i);
    return list.length ? { text: priced ? `Ось варіанти${range}:` : 'Найдоступніші товари:', items: mix.slice(0, 4) } : { text: `Немає нічого${range}. Найдешевший товар коштує ${Math.min(...ok.map(g => g.p))} грн.`, chips: ['Що до 500 грн?'] };
  }
  if (has(ws, ['порад', 'підкаж', 'посовет', 'обрат', 'вибрат', 'цікав'])) return { text: 'Для кого або для чого шукаєте?', chips: ['Подарунок татові', 'Для кухні', 'В авто', 'Для кота'] };
  return { text: 'На це готової відповіді в мене немає. Спробуйте назвати річ простіше, наприклад «колонка», або напишіть нам.', human: true, chips: ['Доставка', 'Оплата', 'Що до 500 грн?'] };
}

// Сховище браузера спільне з іншими сторінками домену: з історії беремо лише те, що міг записати сам помічник
export function past(list) {
  const str = (s, n = 1000) => (typeof s === 'string' && s.length <= n ? s : undefined), arr = (l, ok) => (Array.isArray(l) ? l.filter(ok).slice(0, 8) : undefined);
  return (Array.isArray(list) ? list : []).filter(m => m && str(m.text)).slice(-20).map(m => ({
    text: m.text, me: m.me === true, human: m.human === true, cart: m.cart === true, cat: /^[a-z]+$/.test(str(m.cat, 30) ?? '') ? m.cat : undefined,
    skus: arr(m.skus, k => /^\w{1,20}$/.test(str(k) ?? '')), chips: arr(m.chips, c => str(c, 120)),
    links: arr(m.links, l => Array.isArray(l) && str(l[0], 60) && /^[a-z]+\/index\.html$/.test(str(l[1], 60) ?? '')),
  }));
}

if (typeof document !== 'undefined') start();

function start() {
  const { up, live, telegram, items, sku } = window.SHOP;
  const box = document.querySelector('.bot'), panel = box.querySelector('.bot-panel'), open = box.querySelector('.bot-open');
  const log = box.querySelector('.bot-log'), form = box.querySelector('form'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const money = n => n.toLocaleString('uk-UA') + '\u00a0грн';
  let goods, talk = [];
  try { talk = past(JSON.parse(sessionStorage.getItem('dstore-bot'))); } catch {}
  const keep = () => { try { sessionStorage.setItem('dstore-bot', JSON.stringify(talk.slice(-20))); } catch {} };
  const load = () => goods ??= fetch(box.dataset.goods).then(r => r.json()).then(l => l.filter(g => Object.hasOwn(items, g.k)).map(g => ({ ...g, ...{ t: items[g.k].t, p: items[g.k].p, a: items[g.k].a } })));

  function bubble(m) {
    if (m.me) return el('p', { className: 'me', textContent: m.text });
    const kids = [el('p', { textContent: m.text })];
    const list = (m.skus ?? []).filter(k => Object.hasOwn(items, k));
    if (list.length) kids.push(el('ul', {}, ...list.map(k => {
      const g = items[k], add = el('button', { type: 'button', className: 'btn', textContent: 'У кошик', ariaLabel: `Додати в кошик: ${g.t}` }); add.dataset.add = k;
      return el('li', {}, el('a', { href: `${up}p/${k}/index.html` }, el('img', { src: g.i, alt: '', width: 64, height: 64, loading: 'lazy' }), el('span', {}, g.t, el('b', { textContent: money(g.p) }))), g.a ? add : '');
    })));
    const more = [];
    if (m.cat) more.push(el('a', { href: `${up}katalog/index.html?cat=${m.cat}`, textContent: 'Увесь розділ' }));
    for (const [t, h] of m.links ?? []) more.push(el('a', { href: up + h, textContent: t }));
    if (m.cart) { const b = el('button', { type: 'button', textContent: 'Відкрити кошик' }); b.dataset.openCart = ''; more.push(b); }
    if (m.human) more.push(el('a', { href: `https://t.me/${telegram}`, target: '_blank', rel: 'noopener', textContent: 'Написати в Telegram' }));
    if (more.length) kids.push(el('div', { className: 'bot-more' }, ...more));
    return el('div', { className: 'it' }, ...kids);
  }
  const chips = l => { const old = log.querySelector('.bot-chips'); old?.remove(); if (l?.length) log.append(el('div', { className: 'bot-chips' }, ...l.map(t => el('button', { type: 'button', textContent: t, onclick: () => ask(t) })))); };
  const down = node => { const top = node.offsetTop - 12; log.scrollTo({ top, behavior: calm ? 'auto' : 'smooth' }); };
  function put(m) { talk.push(m); keep(); chips(); const n = bubble(m); log.append(n); chips(m.chips); down(n); }

  async function ask(q) {
    put({ me: true, text: q });
    const wait = el('div', { className: 'it wait', ariaLabel: 'Помічник пише' }, el('i'), el('i'), el('i')); log.append(wait); down(wait);
    let r;
    try { const [l] = await Promise.all([load(), new Promise(ok => setTimeout(ok, calm ? 0 : 450))]); r = answer(q, { goods: l, live, sku }); }
    catch { goods = null; r = { text: 'Не вдалося завантажити товари. Перевірте інтернет і запитайте ще раз.', human: true }; }
    wait.remove();
    put({ text: r.text, skus: r.items?.map(g => g.k), chips: r.chips, cat: r.cat, links: r.links, cart: r.cart, human: r.human });
  }

  // На телефоні помічник займає майже весь екран: решта сторінки не приймає ні фокус, ні дотики
  const phone = matchMedia('(max-width:640px)');
  function lock() {
    const on = phone.matches && !panel.hidden;
    for (const n of document.body.children) if (n !== box && !n.matches('dialog,.toast,script')) n.inert = on;
    panel.toggleAttribute('aria-modal', on); if (on) panel.setAttribute('aria-modal', 'true');
  }
  phone.addEventListener('change', lock);
  let from = open;
  function show(on) {
    if (on && !log.childElementCount) {
      if (talk.length) { for (const m of talk) log.append(bubble(m)); chips(sku ? talk.at(-1).chips : talk.at(-1).chips?.filter(c => c !== 'Розкажи про цей товар')); requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; }); }
      else put({ text: sku && items[sku] ? `Вітаю! Розповісти про «${items[sku].t}» чи допомогти з іншим?` : 'Вітаю! Допоможу знайти річ або розповім про доставку й оплату. Що шукаєте?', chips: sku ? ['Розкажи про цей товар', 'Доставка', 'Оплата', 'Повернення'] : ['Подарунок татові', 'Що до 500 грн?', 'Для дачі', 'Доставка', 'Оплата'] });
    }
    panel.hidden = !on; box.classList.toggle('on', on); open.setAttribute('aria-expanded', on); lock();
    if (on) { load().catch(() => { goods = null; }); if (matchMedia('(hover: hover)').matches) form.q.focus(); else panel.focus(); } else from.focus();
  }
  // На телефоні кулька помічника ховається, коли гортають униз, і повертається, коли гортають угору
  let was = scrollY;
  addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - was) < 8) return; box.classList.toggle('away', y > was && y > 160); was = y; }, { passive: true });
  open.onclick = () => { from = open; show(panel.hidden); };
  box.querySelector('.bot-close').onclick = () => show(false);
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); show(false); } });
  form.onsubmit = e => { e.preventDefault(); const q = form.q.value.trim(); if (!q) return; form.q.value = ''; ask(q); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-open-bot]'); if (b) { from = b; show(true); } else if (phone.matches && !panel.hidden && (e.target === document.body || e.target === document.documentElement)) show(false); });
  box.hidden = false;
}
