(() => {
  const { up, items, live, telegram, orders } = window.SHOP;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = n => n.toLocaleString('uk-UA') + '\u00a0грн';
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

  // Звідки прийшов покупець (?utm_source=tiktok): додається до замовлення
  const q = new URLSearchParams(location.search);
  const memo = { get(s, k) { try { return s.getItem(k); } catch { return null; } }, set(s, k, v) { try { s.setItem(k, v); } catch {} } };
  const plain = s => (s ?? '').replace(/[^\p{L}\p{N} _./-]+/gu, ' ').slice(0, 60); // сховище спільне з іншими сторінками домену, тому чистимо й під час читання
  if (q.get('utm_source')) memo.set(sessionStorage, 'from', plain([q.get('utm_source'), q.get('utm_campaign')].filter(Boolean).join(' / ')));

  // Кошик перечитуємо перед кожною зміною: сайт може бути відкритий у двох вкладках
  let cart = {};
  function load() {
    cart = {};
    try { for (const [k, n] of Object.entries(JSON.parse(memo.get(localStorage, 'dstore-cart')) || {})) if (Object.hasOwn(items, k) && n > 0) cart[k] = Math.min(20, Math.floor(n) || 1); } catch {}
  }
  load();

  const form = $('[data-checkout]'), dlg = $('dialog.cart'), body = $('[data-cart-body]'), badge = $('[data-count]'), toast = $('.toast');
  let timer, sync = null; // sync оновлює вже показаний текст замовлення
  const say = t => { toast.textContent = t; toast.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => toast.classList.remove('on'), 2500); };
  const all = () => Object.entries(cart).map(([k, n]) => ({ k, n, ...items[k] }));
  const lines = () => all().filter(l => l.a); // товар, якого зараз немає, лишається в кошику, але в замовлення не йде
  const total = () => lines().reduce((s, l) => s + l.p * l.n, 0);
  const save = () => {
    memo.set(localStorage, 'dstore-cart', JSON.stringify(cart));
    const n = lines().reduce((s, l) => s + l.n, 0);
    badge.textContent = n; badge.hidden = !n;
    if (form) { summary(); sync?.(); }
  };

  const list = el('div');

  function draw() {
    save();
    const ls = all(), ready = lines().length > 0;
    if (!ls.length) { body.replaceChildren(el('div', { className: 'empty' }, el('img', { src: body.dataset.empty, alt: '', width: 260, height: 214 }), el('p', { textContent: 'Кошик порожній. Оберіть щось із каталогу.' }), el('a', { className: 'btn', href: up + 'katalog/index.html', textContent: 'До каталогу' }))); return; }
    list.replaceChildren(...ls.map(l => {
      const change = d => () => { load(); if (d > 0 && (cart[l.k] || 0) >= 20) return say('Більше 20 шт. одного товару не додати'); cart[l.k] = Math.min(20, (cart[l.k] || 0) + d); if (cart[l.k] < 1) delete cart[l.k]; draw(); ($(`[data-q="${l.k}${d}"]`, body) ?? $('.close', dlg)).focus(); };
      const step = (d, props) => { const b = el('button', { type: 'button', onclick: change(d), ...props }); b.dataset.q = l.k + d; return b; };
      return el('div', { className: 'row' },
        el('img', { src: l.i, alt: '', width: 72, height: 72 }), el('span', { textContent: l.t }), el('b', { textContent: l.a ? money(l.p * l.n) : '' }),
        l.a ? el('div', { className: 'qty' },
          step(-1, { textContent: '−', ariaLabel: `Менше: ${l.t}` }), el('span', { textContent: l.n }),
          step(1, { textContent: '+', ariaLabel: `Більше: ${l.t}` })) : el('p', { className: 'small' }, 'Зараз немає в наявності. ', el('button', { type: 'button', className: 'link', textContent: 'Прибрати', ariaLabel: `Прибрати: ${l.t}`, onclick: () => { load(); delete cart[l.k]; draw(); $('.close', dlg).focus(); } })));
    }), el('p', { className: 'sum' }, 'Разом без доставки', el('span', { className: 'price', textContent: money(total()) })));
    const go = el('a', { className: 'btn', href: up + 'zamovlennia/index.html', textContent: 'Оформити замовлення' });
    if (form) { go.href = '#main'; go.textContent = 'Повернутися до оформлення'; go.onclick = e => { e.preventDefault(); dlg.close(); }; }
    body.replaceChildren(list, ...(ready ? [go, el('p', { className: 'small', textContent: 'Далі оберете доставку. Оплата при отриманні.' })] : []));
  }

  // Сторінка оформлення: контакти, доставка, оплата й готове повідомлення для Telegram
  const phone = v => { const d = v.replace(/\D/g, '').replace(/^(?:00)?38(?=0)|^8(?=0)/, ''); return /^0[3-9]\d{8}$/.test(d) ? '+38' + d : ''; };
  const POST = {
    np: { title: 'Нова пошта, відділення', label: 'Номер відділення', hint: 'Наприклад, 12', bad: v => !/\d/.test(v) && 'Вкажіть номер відділення.' },
    box: { title: 'Нова пошта, поштомат', label: 'Номер поштомата', hint: 'Наприклад, 5432', bad: v => !/\d/.test(v) && 'Вкажіть номер поштомата.' },
    ukr: { title: 'Укрпошта', label: 'Поштовий індекс', hint: 'Наприклад, 79000', bad: v => !/^\d{5}$/.test(v) && 'Індекс складається з 5 цифр.' },
  };
  const CHECK = {
    last: v => v.length < 2 && 'Напишіть прізвище: його перевірять на пошті.',
    first: v => v.length < 2 && 'Напишіть ім’я.',
    phone: v => !phone(v) && 'Потрібен номер із 10 цифр, наприклад 067 123 45 67.',
    city: v => v.length < 2 && 'Вкажіть місто або село.',
    branch: v => POST[form.elements.post.value].bad(v),
    agree: () => !form.elements.agree.checked && 'Без цієї згоди ми не зможемо прийняти замовлення.',
  };
  const val = n => form.elements[n].value.trim();
  function check(n) {
    const input = form.elements[n], text = CHECK[n](val(n)) || '', id = 'err-' + n;
    $('#' + id)?.remove(); input.removeAttribute('aria-describedby'); input.toggleAttribute('aria-invalid', false);
    if (text) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', id); (n === 'agree' ? input.parentNode : input).after(el('span', { className: 'err', id, textContent: text })); }
    return !text;
  }
  function summary() {
    const ls = lines(), box = $('[data-summary]');
    $('.checkout').classList.toggle('nothing', !ls.length);
    $('.checkout-empty p').textContent = all().length ? 'Товарів із вашого кошика зараз немає в наявності. Оберіть щось інше, і тут з’явиться форма замовлення.' : 'Кошик порожній. Додайте товар, і тут з’явиться форма замовлення.';
    box.replaceChildren(...ls.map(l => el('div', { className: 'row' }, el('img', { src: l.i, alt: '', width: 72, height: 72 }), el('span', { textContent: l.t }), el('b', { textContent: money(l.p * l.n) }), el('span', { className: 'small', textContent: `${l.n} шт.` }))),
      el('p', { className: 'sum' }, 'Разом', el('span', { className: 'price', textContent: money(total()) })));
  }
  if (form) {
    const swap = () => { const p = POST[form.elements.post.value]; $('[data-branch]').textContent = p.label; form.elements.branch.placeholder = p.hint; form.elements.branch.inputMode = form.elements.post.value === 'ukr' ? 'numeric' : 'text'; if (form.elements.branch.hasAttribute('aria-invalid')) check('branch'); };
    form.addEventListener('change', e => { if (e.target.name === 'post') swap(); }); swap();
    for (const n of Object.keys(CHECK)) {
      if (n !== 'agree') form.elements[n].addEventListener('blur', () => { if (val(n)) check(n); });
      form.elements[n].addEventListener('input', () => { if (form.elements[n].hasAttribute('aria-invalid')) check(n); });
    }
    form.elements.phone.addEventListener('blur', e => { const p = phone(e.target.value); if (p) e.target.value = p.replace(/^\+38(\d{3})(\d{3})(\d\d)(\d\d)$/, '$1 $2 $3 $4'); });
    form.onsubmit = e => {
      e.preventDefault();
      load(); save(); if (!lines().length) return; // кошик могли спорожнити в іншій вкладці
      if (lines().length > 30) { const f = $('[data-fail]'); f.textContent = 'В одному замовленні може бути до 30 різних товарів. Приберіть кілька з кошика або напишіть нам у Telegram.'; f.hidden = false; return; }
      const bad = Object.keys(CHECK).filter(n => !check(n)); if (bad.length) return form.elements[bad[0]].focus();
      live ? send() : finish();
    };
  }
  let sending = false, order = '';
  const newId = () => { const d = new Date(), two = n => String(n).padStart(2, '0'); return `D-${two(d.getDate())}${two(d.getMonth() + 1)}-${[...crypto.getRandomValues(new Uint8Array(8))].map(x => 'ABCDEFGHKLMNPRSTUVWXYZ23456789'[x % 30]).join('')}`; };
  const WHY = { price: 'Ціна щойно змінилася. Оновіть сторінку, перевірте суму й замовте ще раз.', stock: 'Один із товарів щойно закінчився. Оновіть сторінку й перевірте кошик.', bad: 'Перевірте, чи правильно заповнена форма.', closed: 'Магазин зараз не приймає замовлення. Напишіть нам у Telegram.', busy: 'Забагато спроб за короткий час. Зачекайте кілька хвилин або напишіть нам у Telegram.', changed: 'Замовлення з цим номером уже прийнято з іншими даними. Щоб виправити його, напишіть нам у Telegram. Повторне натискання «Замовити» створить нове замовлення.' };
  // Замовлення йде в таблицю магазину, а бот одразу повідомляє продавця. Номер не змінюється між спробами, тому двічі воно не запишеться
  async function send() {
    if (sending) return;
    const btn = $('.big-btn', form), old = btn.textContent, fail = $('[data-fail]'), sum = total(), sent = lines();
    sending = true; btn.disabled = true; btn.textContent = 'Надсилаємо…'; fail.hidden = true; order ||= newId();
    let r;
    try {
      r = await (await fetch(orders, { method: 'POST', signal: AbortSignal.timeout(30000), body: JSON.stringify({
        id: order, last: val('last'), first: val('first'), phone: phone(val('phone')), post: form.elements.post.value, city: val('city'), branch: val('branch'), note: val('note'),
        from: plain(memo.get(sessionStorage, 'from')), consent: form.elements.agree.checked, site: val('site'), ms: Math.round(performance.now()), items: sent.map(l => ({ k: l.k, n: l.n })), total: sum }) })).json();
    } catch { r = {}; }
    sending = false; btn.disabled = false; btn.textContent = old;
    if (r.ok) return thanks(order, sent, sum);
    if (r.error === 'changed') order = ''; // старий номер уже зайнятий замовленням з іншими даними
    if (WHY[r.error]) { fail.textContent = WHY[r.error]; fail.hidden = false; return; }
    finish(); // зв'язку немає: покупець може надіслати те саме замовлення повідомленням
  }
  function thanks(id, sent, sum) {
    cart = {}; order = ''; form.elements.note.value = ''; save();
    const box = $('.checkout'), done = el('section', { className: 'done panel' }, el('h1', { tabIndex: -1, textContent: 'Дякуємо, замовлення прийнято' }),
      el('p', {}, 'Номер замовлення: ', el('b', { textContent: id }), '. Ми зв’яжемося з вами, щоб підтвердити його.'),
      ...sent.map(l => el('div', { className: 'row' }, el('img', { src: l.i, alt: '', width: 72, height: 72 }), el('span', { textContent: l.t }), el('b', { textContent: money(l.p * l.n) }), el('span', { className: 'small', textContent: `${l.n} шт.` }))),
      el('p', { className: 'sum' }, 'До сплати при отриманні', el('span', { className: 'price', textContent: money(sum) })),
      el('p', { className: 'acts' }, el('a', { className: 'btn', href: up + 'katalog/index.html', textContent: 'До каталогу' }), el('a', { className: 'btn', href: `https://t.me/${telegram}`, target: '_blank', rel: 'noopener', textContent: 'Написати нам' })));
    box.hidden = true; box.after(done); scrollTo(0, 0); done.firstChild.focus({ preventScroll: true }); burst(done.firstChild, 18);
  }
  function finish() {
    const id = order || newId();
    const note = val('note'), from = plain(memo.get(sessionStorage, 'from')), post = POST[form.elements.post.value];
    const compose = () => [`Замовлення ${id}`, '', ...lines().map(l => `${l.t} (арт. ${l.k}): ${l.n} шт. × ${money(l.p)}`), `Разом: ${money(total())}`, 'Оплата при отриманні', '',
      `${val('last')} ${val('first')}`, phone(val('phone')), `${post.title}: ${val('city')}, ${val('branch')}`, ...(note ? [`Коментар: ${note}`] : []), ...(from ? [`Звідки: ${from}`] : [])].join('\n');
    let text = compose();
    const area = el('textarea', { readOnly: true, value: text, ariaLabel: 'Текст замовлення' }), link = (textContent, onclick) => el('button', { type: 'button', className: 'link', textContent, onclick });
    const kids = [el('h1', { tabIndex: -1, textContent: live ? 'Немає зв’язку з магазином' : 'Так виглядатиме замовлення' }),
      el('p', { textContent: live ? 'Замовлення не вдалося надіслати автоматично. Відкрийте Telegram і надішліть його повідомленням або поверніться до форми та спробуйте ще раз.' : 'Магазин ще не відкрито, тому нічого не надіслано. Після відкриття замовлення одразу надходитиме нам, і ми зв’яжемося з вами.' }), area];
    const chat = () => { const query = `?text=${encodeURIComponent(text)}`; return `https://t.me/${telegram}${query.length < 4000 ? query : ''}`; };
    const tg = el('a', { className: 'btn big-btn', target: '_blank', rel: 'noopener', textContent: 'Відкрити Telegram' });
    if (live) {
      // Задовге посилання Telegram може не прийняти: тоді відкриваємо порожній чат, а текст покупець вставляє сам
      tg.href = chat();
      kids.push(tg);
    }
    const box = $('.checkout'), done = el('section', { className: 'done panel' }, ...kids, el('p', { className: 'acts' },
      link('Скопіювати текст', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(text); b.textContent = 'Текст скопійовано'; } catch { area.select(); } }),
      link('Змінити замовлення', () => { shut(); form.elements.last.focus(); }),
      link('Очистити кошик', () => { cart = {}; save(); $('.checkout-empty a').focus(); })));
    const shut = () => { sync = null; done.remove(); box.hidden = false; };
    // Кошик змінили, коли текст уже показано: оновлюємо текст і посилання, а порожнє замовлення закриваємо
    sync = () => { if (!lines().length) return shut(); text = area.value = compose(); if (live) tg.href = chat(); };
    box.hidden = true; box.after(done); area.style.height = area.scrollHeight + 4 + 'px'; scrollTo(0, 0); done.firstChild.focus({ preventScroll: true }); burst(done.firstChild, 18);
  }

  addEventListener('storage', e => { if (e.key && e.key !== 'dstore-cart') return; load(); dlg.open ? draw() : save(); });
  addEventListener('pageshow', e => { if (e.persisted) { load(); save(); $$('.photo').forEach(p => p.style.viewTransitionName = ''); } });

  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) { const k = add.dataset.add; load(); if ((cart[k] || 0) >= 20) return say('Більше 20 шт. одного товару не додати'); cart[k] = Math.min(20, (cart[k] || 0) + 1); save(); if ('go' in add.dataset) { draw(); dlg.showModal(); } else { say(`У кошику: ${items[k].t}`); fly(add); } }
    if (e.target.closest('[data-open-cart]')) { draw(); dlg.showModal(); }
    if (e.target.closest('dialog.cart [data-open-bot]')) dlg.close();
    if (e.target.closest('[data-close-cart]') || (e.target === dlg && e.clientX < dlg.getBoundingClientRect().left)) dlg.close();
    const th = e.target.closest('[data-full]');
    if (th) { const m = $('[data-main]'); m.removeAttribute('srcset'); m.src = th.dataset.full; $$('[data-full]').forEach(b => b.setAttribute('aria-pressed', b === th)); }
    const cb = e.target.closest('[data-cat-btn]'); if (cb) morph(() => choose(cb.dataset.catBtn));
    // Фото обраного товару перелітає на його сторінку
    const link = e.target.closest('.cell a'); if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey) link.closest('.cell').querySelector('.photo').style.viewTransitionName = $('.big') ? '' : 'photo';
    if (e.target.closest('[data-reset]')) morph(() => { find.reset(); choose(''); });
  });

  // Бульбашки, що розлітаються від кнопки
  function burst(from, n = 9) {
    if (calm || !from.animate) return;
    const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    for (let i = 0; i < n; i++) {
      const s = 8 + Math.random() * 16, a = i / n * 6.283 + Math.random() * .5, d = 46 + Math.random() * 60, dot = el('i', { className: 'dot' });
      Object.assign(dot.style, { left: x - s / 2 + 'px', top: y - s / 2 + 'px', width: s + 'px', height: s + 'px' }); document.body.append(dot);
      dot.animate([{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(1)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * d * 1.15}px,${Math.sin(a) * d - 26}px) scale(1.25)`, opacity: 0 }], { duration: 650 + Math.random() * 350, easing: 'cubic-bezier(.15,.8,.4,1)' }).finished.finally(() => dot.remove());
    }
  }
  // Зміна розділу чи порядку: картки, що лишилися на екрані, самі переїжджають на нові місця
  function morph(change) {
    if (calm || !document.startViewTransition) return change();
    const root = document.documentElement, used = new Set();
    const mark = () => { for (const c of $$('.cell:not([hidden])')) { const r = c.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight) { c.style.viewTransitionName = 'c' + c.dataset.sku; used.add(c); } } };
    const clear = () => used.forEach(c => { c.style.viewTransitionName = ''; });
    root.classList.add('sift'); mark();
    document.startViewTransition(() => { clear(); change(); mark(); }).finished.finally(() => { clear(); root.classList.remove('sift'); });
  }
  // Сторінку починаємо завантажувати, щойно палець торкнувся посилання: перехід відбувається без паузи
  const warm = new Set();
  const heat = e => { if (document.documentElement.classList.contains('lite')) return; const a = e.target.closest?.('a[href]'), h = a && a.origin === location.origin && !a.hash ? a.href : ''; if (h && h !== location.href && !warm.has(h)) { warm.add(h); fetch(h).catch(() => {});
    const pic = a.closest('.cell')?.querySelector('.photo img'); if (pic) Object.assign(new Image(), { sizes: '(max-width:860px) 100vw, 600px', srcset: pic.srcset }); } };
  let hover; // мишею лише після короткої паузи над посиланням, щоб не вантажити все, над чим пробіг курсор
  addEventListener('pointerdown', heat, { passive: true }); addEventListener('mouseover', e => { clearTimeout(hover); hover = setTimeout(() => heat(e), 120); }, { passive: true });

  function fly(btn) {
    const cartBtn = $('.cart-btn'), img = btn.closest('.cell')?.querySelector('.photo img') ?? btn.closest('.bot li')?.querySelector('img');
    if (calm || !img) return;
    const a = img.getBoundingClientRect(), b = cartBtn.getBoundingClientRect(), c = img.cloneNode();
    c.className = 'fly'; c.alt = ''; Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.append(c);
    const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
    c.animate([{ transform: 'none' }, { transform: `translate(${x * .35}px,${y * .5 - 60}px) rotate(-14deg) scale(.6)`, offset: .45 }, { transform: `translate(${x}px,${y}px) rotate(20deg) scale(.08)`, opacity: .6 }], { duration: 650, easing: 'cubic-bezier(.4,0,.4,1)' })
      .finished.finally(() => { c.remove(); cartBtn.classList.remove('bump'); void cartBtn.offsetWidth; cartBtn.classList.add('bump'); burst(cartBtn); });
  }

  // Картки й фото нахиляються за курсором
  if (!calm && matchMedia('(hover: hover)').matches) for (const c of $$('.cell, .big')) {
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--ry', (x - .5) * 9 + 'deg'); c.style.setProperty('--rx', (.5 - y) * 7 + 'deg');
    });
    c.addEventListener('pointerleave', () => { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); });
  }
  // 3D важить сотні кілобайтів: на слабкому телефоні, повільному зв'язку чи з економією трафіку лишаються кулі з картинками
  const stage = $('[data-scene]');
  if (stage && matchMedia('(max-width:640px)').matches) stage.dataset.model = stage.dataset.small; // на телефоні кулі малі, вистачає простішої моделі
  if (stage && !document.documentElement.classList.contains('lite')) import(new URL(stage.dataset.scene, location.href).href).catch(() => document.documentElement.classList.remove('intro'));

  // Лінія кроків заповнюється під час прокрутки
  const steps = $('.steps');
  if (steps && !calm) {
    const upd = () => { const r = steps.getBoundingClientRect(); steps.style.setProperty('--p', Math.min(1, Math.max(0, (innerHeight * .9 - r.top) / (r.height + innerHeight * .3)))); };
    addEventListener('scroll', upd, { passive: true }); upd();
  }

  // Каталог: товари лежать у групах, пошук і порядок діють у кожній з них
  const find = $('.find'), groups = $$('[data-group]').map(g => ({ g, ul: $('.goods', g), cells: $$('.cell', g) }));
  // «Усі» з порядком за ціною: товари всіх розділів в одному списку
  const flat = el('ul', { className: 'goods flat', hidden: true }); groups[0]?.g.before(flat);
  let cat = '';
  function choose(c) { cat = c; $$('[data-cat-btn]').forEach(b => b.setAttribute('aria-pressed', b.dataset.catBtn === c));
    const b = $('[data-cat-btn][aria-pressed=true]'), row = b.parentNode;
    row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
    $('#kt').textContent = c ? b.textContent.trim() : 'Каталог'; $('#katalog').classList.toggle('one', !!c); $('.orb').hidden = !c; if (c) $('.orb img').src = $('img', b).src;
    const u = new URL(location.href); c ? u.searchParams.set('cat', c) : u.searchParams.delete('cat'); history.replaceState(history.state, '', u);
    filter();
  }
  // «ліхтарі» має знаходити те саме, що «ліхтар», а «повербанк» те, що «павербанк»: зводимо написання й відкидаємо закінчення
  const spell = s => s.toLowerCase().replace(/['ʼ`]/g, '’').replace(/(?:по|па)вер[ -]?банк|power[ -]?bank/g, 'павербанк');
  const root = w => (w.length > 4 ? w.replace(/(?<=.{4})(?:ами|ями|ах|ях|ів|їв|ом|ем|ою|ею|[аеєиіїоуюяьй])$/, '') : w);
  function filter() {
    const words = spell(find.q.value).split(/\s+/).filter(Boolean).map(root), dir = { up: 1, down: -1 }[find.sort.value];
    const mix = dir && !cat;
    let n = 0;
    for (const { g, ul, cells } of groups) {
      let m = 0;
      for (const c of cells) { c.hidden = !((!cat || g.dataset.group === cat) && words.every(w => spell(c.dataset.text).includes(w))); m += !c.hidden; }
      if (!mix) ul.append(...(dir ? [...cells].sort((a, b) => dir * (a.dataset.price - b.dataset.price)) : cells));
      g.hidden = mix || !m; n += m;
    }
    if (mix) flat.append(...groups.flatMap(x => x.cells).sort((a, b) => dir * (a.dataset.price - b.dataset.price)));
    flat.hidden = !mix || !n;
    $('[data-found]').textContent = n ? `Показано товарів: ${n}` : 'Нічого не знайшлося'; memo.set(sessionStorage, 'find', JSON.stringify([find.q.value, find.sort.value]));
    $('.none').hidden = n > 0;
  }
  if (find) {
    // Після «Назад» пошук і порядок лишаються такими, як були
    if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') try { [find.q.value, find.sort.value] = JSON.parse(memo.get(sessionStorage, 'find')) ?? ['', '']; } catch {}
    addEventListener('pageshow', () => setTimeout(filter));
    find.q.oninput = filter; find.sort.onchange = () => morph(filter); find.onsubmit = e => e.preventDefault(); if ($$('[data-cat-btn]').some(b => b.dataset.catBtn === q.get('cat'))) choose(q.get('cat')); }
  save();
})();
