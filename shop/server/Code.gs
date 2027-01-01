/**
 * Замовлення D-Store: Google Таблиця з покупцями + сповіщення від бота Telegram.
 * Код живе в Google Apps Script власника магазину, як підключити: shop/server/README.md
 * Токен бота лежить лише у «Властивостях скрипта» (TELEGRAM_TOKEN), у цьому файлі його бути не повинно.
 */
var SHOP = 'https://danteold666.github.io/dante-site/shop/';
var ORDERS = 'Замовлення', BUYERS = 'Покупці';
// Статуси, з якими замовлення потрапляє в підсумки покупця (регістр не важливий)
var CONFIRMED = ['підтверджено', 'виконано'];
var HEAD = {};
HEAD[ORDERS] = ['Номер', 'Дата', 'Прізвище', 'Ім’я', 'Телефон', 'Що замовили', 'Сума, грн', 'Доставка', 'Місто', 'Відділення або індекс', 'Коментар', 'Звідки', 'Згода на обробку даних', 'Статус', 'Telegram'];
HEAD[BUYERS] = ['Телефон', 'Прізвище', 'Ім’я', 'Замовлень', 'Сума, грн', 'Перше замовлення', 'Останнє замовлення', 'Що замовляли', 'Знижка, %', 'Нотатки'];
var POST = { np: 'Нова пошта, відділення', box: 'Нова пошта, поштомат', ukr: 'Укрпошта' };

/** Крок 1. Створює аркуші та знаходить ваш чат. Перед запуском напишіть своєму боту будь-що. */
function setup() {
  sheet_(ORDERS); sheet_(BUYERS);
  var props = PropertiesService.getScriptProperties(), saved = props.getProperty('CHAT_ID'), chats = {};
  (saved ? [] : telegram_('getUpdates', {}).result || []).forEach(function (u) { if (u.message && u.message.chat.type === 'private') chats[u.message.chat.id] = u.message.chat; });
  var ids = Object.keys(chats), name = function (c) { return [c.first_name, c.last_name, c.username && '@' + c.username].filter(Boolean).join(' '); };
  if (!saved && !ids.length) throw new Error('Бот ще не отримав вашого повідомлення. Відкрийте його в Telegram, натисніть «Почати», напишіть «привіт» і запустіть setup знову.');
  // Боту міг написати будь-хто: коли чатів кілька, свій власник обирає сам, щоб замовлення не пішли чужій людині
  if (!saved && ids.length > 1) throw new Error('Боту писали кілька людей. Додайте у «Властивості скрипта» CHAT_ID зі своїм номером і запустіть setup знову: ' + ids.map(function (id) { return id + ' = ' + name(chats[id]); }).join('; '));
  var chat = saved ? { id: saved } : chats[ids[0]];
  props.setProperty('CHAT_ID', String(chat.id));
  telegram_('sendMessage', { chat_id: chat.id, text: 'D-Store підключено. Сюди приходитимуть нові замовлення.' });
  console.log('Готово. Замовлення отримуватиме чат ' + chat.id + (saved ? ' (з властивості CHAT_ID)' : ': ' + name(chat)));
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
    // Адреса веб-застосунку загальнодоступна: поки власник не відкрив магазин, замовлення з неї не приймаємо. testOrder працює й так
    if (PropertiesService.getScriptProperties().getProperty('SHOP_OPEN') !== '1') throw 'closed';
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
  var row, before, orders = sheet_(ORDERS), now = Utilities.formatDate(new Date(), 'Europe/Kyiv', 'dd.MM.yyyy HH:mm');
  try {
    // Повторне надсилання того самого замовлення (наприклад, зник зв'язок) не створює другого рядка
    var had = find_(orders, d.id);
    if (had) {
      var old = orders.getRange(had, 1, 1, 11).getDisplayValues()[0];
      // Прізвище, ім’я, телефон, товари, сума, доставка, місто, відділення, коментар
      var same = [d.last, d.first, d.phone, lines.join('\n'), total, POST[d.post], d.city, d.branch, d.note].every(function (v, i) { return plain_(old[i + 2]) === plain_(v); });
      if (!same) throw 'changed';
      return { ok: true, id: d.id, total: total };
    }
    limit_('p' + d.phone, 3, 600); limit_('all', 200, 3600);
    before = history_(orders, d.phone).length;
    orders.appendRow([d.id, now, d.last, d.first, d.phone, lines.join('\n'), total, POST[d.post], d.city, d.branch, d.note, d.from, 'Так, ' + now, 'Нове', ''].map(cell_));
    row = orders.getLastRow();
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }

  // Замовлення вже в таблиці: якщо Telegram не відповість, воно не загубиться
  try {
    telegram_('sendMessage', { chat_id: PropertiesService.getScriptProperties().getProperty('CHAT_ID'), text: ['Нове замовлення ' + d.id, ''].concat(lines, ['Разом: ' + total + ' грн, оплата при отриманні', '', d.last + ' ' + d.first, d.phone, POST[d.post] + ': ' + d.city + ', ' + d.branch], d.note ? ['Коментар: ' + d.note] : [], d.from ? ['Звідки: ' + d.from] : [], ['', before ? 'Постійний покупець, підтверджених замовлень раніше: ' + before : 'Підтверджених замовлень із цього номера ще не було']).join('\n').slice(0, 4000) });
    orders.getRange(row, HEAD[ORDERS].length).setValue('Надіслано');
  } catch (err) {
    console.error(err);
    orders.getRange(row, HEAD[ORDERS].length).setValue('НЕ надіслано');
  }
  return { ok: true, id: d.id, total: total };
}

/** Підсумки покупця рахуються лише з підтверджених замовлень: вигадане замовлення їх не накрутить і не перепише ім’я */
function onEdit(e) {
  var r = e && e.range;
  if (!r || r.getSheet().getName() !== ORDERS) return;
  var status = HEAD[ORDERS].indexOf('Статус') + 1;
  if (r.getColumn() > status || r.getLastColumn() < status) return;
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var orders = r.getSheet(), done = {};
    for (var row = Math.max(2, r.getRow()); row <= r.getLastRow(); row++) {
      var phone = plain_(orders.getRange(row, 5).getDisplayValues()[0][0]);
      if (phone && !done[phone]) { done[phone] = true; buyer_(orders, phone); }
    }
  } finally { lock.releaseLock(); }
}

/** Підтверджені замовлення з цього номера, від старіших до новіших */
function history_(orders, phone) {
  var last = orders.getLastRow(); if (last < 2) return [];
  return orders.getRange(2, 1, last - 1, HEAD[ORDERS].length).getDisplayValues().filter(function (r) {
    return plain_(r[4]) === phone && CONFIRMED.indexOf(r[13].trim().toLowerCase()) >= 0;
  });
}

/** Один рядок на номер телефону. Рахуємо заново з аркуша замовлень, тож повторна зміна статусу нічого не подвоює. «Знижка» й «Нотатки» не чіпаються */
function buyer_(orders, phone) {
  var list = history_(orders, phone), s = sheet_(BUYERS), row = find_(s, phone);
  if (!row && !list.length) return;
  var data = [phone, '', '', 0, 0, '', '', ''];
  if (list.length) {
    var first = list[0], last = list[list.length - 1];
    data = [phone, plain_(last[2]), plain_(last[3]), list.length, list.reduce(function (sum, r) { return sum + Number(String(r[6]).replace(/[^\d.]/g, '')); }, 0), first[1], last[1],
      list.map(function (r) { return plain_(r[5]); }).reverse().join('\n').slice(0, 5000)];
  }
  data = data.map(cell_);
  if (row) s.getRange(row, 1, 1, 8).setValues([data]);
  else s.appendRow(data.concat(['', '']));
}

// Текст, що починається з =, +, - або @, Таблиця сприйняла б як формулу
function cell_(v) { return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function plain_(v) { return String(v).replace(/^'/, ''); }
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
  // Номер часового проміжку в ключі: інакше кожне нове замовлення подовжувало б лічильник і він не скидався б
  key += ':' + Math.floor(Date.now() / (seconds * 1000));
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
