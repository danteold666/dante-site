/**
 * Замовлення D-Store: Google Таблиця з покупцями + сповіщення від бота Telegram.
 * Код живе в Google Apps Script власника магазину, як підключити: shop/server/README.md
 * Токен бота лежить лише у «Властивостях скрипта» (TELEGRAM_TOKEN), у цьому файлі його бути не повинно.
 */
var SHOP = 'https://danteold666.github.io/dante-site/shop/';
var ORDERS = 'Замовлення', BUYERS = 'Покупці';
var HEAD = {};
HEAD[ORDERS] = ['Номер', 'Дата', 'Прізвище', 'Ім’я', 'Телефон', 'Що замовили', 'Сума, грн', 'Доставка', 'Місто', 'Відділення або індекс', 'Коментар', 'Звідки', 'Згода на обробку даних', 'Статус', 'Telegram'];
HEAD[BUYERS] = ['Телефон', 'Прізвище', 'Ім’я', 'Замовлень', 'Сума, грн', 'Перше замовлення', 'Останнє замовлення', 'Що замовляли', 'Знижка, %', 'Нотатки'];
var POST = { np: 'Нова пошта, відділення', box: 'Нова пошта, поштомат', ukr: 'Укрпошта' };

/** Крок 1. Створює аркуші та знаходить ваш чат. Перед запуском напишіть своєму боту будь-що. */
function setup() {
  sheet_(ORDERS); sheet_(BUYERS);
  var updates = telegram_('getUpdates', {}).result || [], chat = null;
  updates.forEach(function (u) { if (u.message && u.message.chat.type === 'private') chat = u.message.chat; });
  if (!chat) throw new Error('Бот ще не отримав вашого повідомлення. Відкрийте його в Telegram, натисніть «Почати», напишіть «привіт» і запустіть setup знову.');
  PropertiesService.getScriptProperties().setProperty('CHAT_ID', String(chat.id));
  telegram_('sendMessage', { chat_id: chat.id, text: 'D-Store підключено. Сюди приходитимуть нові замовлення.' });
  console.log('Готово. Замовлення отримуватиме: ' + [chat.first_name, chat.last_name, chat.username && '@' + chat.username].filter(Boolean).join(' '));
}

/** Крок 2. Пробне замовлення: рядок у таблиці та повідомлення в Telegram. Рядки потім можна видалити. */
function testOrder() {
  var stock = stock_(), sku = Object.keys(stock).filter(function (k) { return stock[k].a; })[0];
  console.log(JSON.stringify(accept_({ id: 'D-TEST-' + Date.now().toString(36).toUpperCase(), last: 'Тест', first: 'Пробний', phone: '+380670000000', post: 'np', city: 'Київ', branch: '1', note: 'Це перевірка, не справжнє замовлення', consent: true, ms: 5000, items: [{ k: sku, n: 1 }], total: stock[sku].p })));
}

function doPost(e) {
  var out;
  try {
    var raw = e && e.postData && e.postData.contents || '';
    if (raw.length > 8000) throw 'bad';
    out = accept_(JSON.parse(raw));
  } catch (err) {
    out = { ok: false, error: typeof err === 'string' ? err : 'server' };
    if (typeof err !== 'string') console.error(err);
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function accept_(o) {
  if (!o || typeof o !== 'object' || o.site) throw 'bad'; // поле site людина не бачить, його заповнюють лише боти
  if (!(Number(o.ms) > 4000)) throw 'bad'; // форму не заповнити швидше, ніж за кілька секунд після відкриття сторінки
  var t = function (v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); };
  var d = { id: t(o.id, 24), last: t(o.last, 40), first: t(o.first, 40), phone: t(o.phone, 13), post: t(o.post, 3), city: t(o.city, 80), branch: t(o.branch, 60), note: t(o.note, 300), from: t(o.from, 60) };
  if (!/^D-[A-Z0-9-]{6,22}$/.test(d.id) || !d.last || !d.first || !/^\+380[3-9]\d{8}$/.test(d.phone) || !Object.prototype.hasOwnProperty.call(POST, d.post) || !d.city || !d.branch || o.consent !== true) throw 'bad';
  if (!Array.isArray(o.items) || !o.items.length || o.items.length > 30) throw 'bad';

  // Ціни беремо із самого магазину, а не з браузера покупця: підмінити їх не вийде
  var stock = stock_(), total = 0, seen = {};
  var lines = o.items.map(function (i) {
    var k = t(i && i.k, 20), n = Number(i && i.n);
    if (!Object.prototype.hasOwnProperty.call(stock, k) || seen[k] || n % 1 !== 0 || n < 1 || n > 20) throw 'bad';
    if (!stock[k].a) throw 'stock';
    seen[k] = true; total += stock[k].p * n;
    return stock[k].t + ' (арт. ' + k + '): ' + n + ' шт. × ' + stock[k].p + ' грн';
  });
  if (total !== Number(o.total)) throw 'price';

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw 'busy';
  var row, count, orders = sheet_(ORDERS), now = Utilities.formatDate(new Date(), 'Europe/Kyiv', 'dd.MM.yyyy HH:mm');
  try {
    // Повторне надсилання того самого замовлення (наприклад, зник зв'язок) не створює другого рядка
    var had = find_(orders, d.id);
    if (had) { if (orders.getRange(had, 6).getDisplayValues()[0][0] !== lines.join('\n')) throw 'changed'; return { ok: true, id: d.id, total: total }; }
    limit_('p' + d.phone, 3, 600); limit_('all', 200, 3600);
    orders.appendRow([d.id, now, d.last, d.first, d.phone, lines.join('\n'), total, POST[d.post], d.city, d.branch, d.note, d.from, 'Так, ' + now, 'Нове', ''].map(cell_));
    row = orders.getLastRow();
    count = buyer_(d, lines, total, now);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }

  // Замовлення вже в таблиці: якщо Telegram не відповість, воно не загубиться
  try {
    telegram_('sendMessage', { chat_id: PropertiesService.getScriptProperties().getProperty('CHAT_ID'), text: ['Нове замовлення ' + d.id, ''].concat(lines, ['Разом: ' + total + ' грн, оплата при отриманні', '', d.last + ' ' + d.first, d.phone, POST[d.post] + ': ' + d.city + ', ' + d.branch], d.note ? ['Коментар: ' + d.note] : [], d.from ? ['Звідки: ' + d.from] : [], ['', count > 1 ? 'Постійний покупець, замовлення №' + count : 'Новий покупець']).join('\n').slice(0, 4000) });
    orders.getRange(row, HEAD[ORDERS].length).setValue('Надіслано');
  } catch (err) {
    console.error(err);
    orders.getRange(row, HEAD[ORDERS].length).setValue('НЕ надіслано');
  }
  return { ok: true, id: d.id, total: total };
}

/** Один рядок на номер телефону: скільки разів, на яку суму й що замовляли */
function buyer_(d, lines, total, now) {
  var s = sheet_(BUYERS), row = find_(s, d.phone);
  if (!row) { s.appendRow([d.phone, d.last, d.first, 1, total, now, now, lines.join('\n'), '', ''].map(cell_)); return 1; }
  var old = s.getRange(row, 1, 1, 8).getValues()[0], count = Number(old[3]) + 1;
  s.getRange(row, 2, 1, 7).setValues([[d.last, d.first, count, Number(old[4]) + total, old[5], now, (lines.join('\n') + '\n' + old[7]).slice(0, 5000)].map(cell_)]);
  return count;
}

// Текст, що починається з =, +, - або @, Таблиця сприйняла б як формулу
function cell_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function find_(s, key) {
  var last = s.getLastRow(); if (last < 2) return 0;
  var i = s.getRange(2, 1, last - 1, 1).getDisplayValues().map(function (r) { return r[0].replace(/^'/, ''); }).indexOf(key);
  return i < 0 ? 0 : i + 2;
}
function sheet_(name) {
  var book = SpreadsheetApp.getActiveSpreadsheet(), s = book.getSheetByName(name);
  if (!s) { s = book.insertSheet(name); s.appendRow(HEAD[name]); s.setFrozenRows(1); s.getRange(1, 1, 1, HEAD[name].length).setFontWeight('bold'); s.getRange(1, 1, s.getMaxRows(), HEAD[name].length).setNumberFormat('@'); (name === ORDERS ? [7] : [4, 5, 9]).forEach(function (c) { s.getRange(1, c, s.getMaxRows(), 1).setNumberFormat('0'); }); }
  return s;
}
function limit_(key, max, seconds) {
  var c = CacheService.getScriptCache(), n = Number(c.get(key) || 0);
  if (n >= max) throw 'busy';
  c.put(key, String(n + 1), seconds);
}
function stock_() {
  var c = CacheService.getScriptCache(), saved = c.get('stock'); if (saved) return JSON.parse(saved);
  var get = function (f) { return JSON.parse(UrlFetchApp.fetch(SHOP + 'data/' + f + '?t=' + Date.now()).getContentText()); };
  var names = get('curated.json'), out = {};
  get('stock.json').items.forEach(function (i) { if (names[i.sku] && i.images && i.images.length) out[i.sku] = { p: i.price, a: i.available, t: names[i.sku].title }; });
  c.put('stock', JSON.stringify(out), 120);
  return out;
}
function telegram_(method, body) {
  var token = PropertiesService.getScriptProperties().getProperty('TELEGRAM_TOKEN');
  if (!token) throw new Error('Додайте TELEGRAM_TOKEN у «Властивості скрипта».');
  var r = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true }).getContentText());
  if (!r.ok) throw new Error('Telegram: ' + r.description);
  return r;
}
