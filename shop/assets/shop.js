(() => {
  const { up, items, live, telegram } = window.SHOP;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = n => n.toLocaleString('uk-UA') + '\u00a0грн';
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

  // Звідки прийшов покупець (?utm_source=tiktok): додається до замовлення
  const q = new URLSearchParams(location.search);
  const memo = { get(s, k) { try { return s.getItem(k); } catch { return null; } }, set(s, k, v) { try { s.setItem(k, v); } catch {} } };
  if (q.get('utm_source')) memo.set(sessionStorage, 'from', [q.get('utm_source'), q.get('utm_campaign')].filter(Boolean).join(' / ').replace(/[^\p{L}\p{N} _./-]+/gu, ' ').slice(0, 60));

  // Кошик перечитуємо перед кожною зміною: сайт може бути відкритий у двох вкладках
  let cart = {};
  function load() {
    cart = {};
    try { for (const [k, n] of Object.entries(JSON.parse(memo.get(localStorage, 'dstore-cart')) || {})) if (Object.hasOwn(items, k) && n > 0) cart[k] = Math.min(20, Math.floor(n) || 1); } catch {}
  }
  load();

  const dlg = $('dialog.cart'), body = $('[data-cart-body]'), badge = $('[data-count]'), toast = $('.toast');
  let timer;
  const say = t => { toast.textContent = t; toast.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => toast.classList.remove('on'), 2500); };
  const all = () => Object.entries(cart).map(([k, n]) => ({ k, n, ...items[k] }));
  const lines = () => all().filter(l => l.a); // товар, якого зараз немає, лишається в кошику, але в замовлення не йде
  const total = () => lines().reduce((s, l) => s + l.p * l.n, 0);
  const save = () => {
    memo.set(localStorage, 'dstore-cart', JSON.stringify(cart));
    const n = lines().reduce((s, l) => s + l.n, 0);
    badge.textContent = n; badge.hidden = !n;
  };

  const list = el('div'), form = el('form', { className: 'order', noValidate: true });
  form.innerHTML = `
    <h2>Куди доставити</h2>
    <label>Ім’я та прізвище<input name="name" autocomplete="name" maxlength="80" required></label>
    <label>Телефон<input name="phone" type="tel" autocomplete="tel" placeholder="067 123 45 67" maxlength="24" required></label>
    <label>Пошта<select name="post"><option>Нова пошта, відділення</option><option>Нова пошта, поштомат</option><option>Укрпошта</option></select></label>
    <label>Місто або село<input name="city" autocomplete="address-level2" maxlength="80" required></label>
    <label><span data-branch>Номер відділення</span><input name="branch" maxlength="60" required></label>
    <label>Коментар, якщо потрібно<textarea name="note" rows="2" maxlength="300"></textarea></label>
    <button class="btn">${live ? 'Перейти до Telegram' : 'Показати замовлення'}</button>
    <p class="small">${live ? 'Відкриється Telegram із готовим повідомленням. Оплата при отриманні.' : 'Магазин ще не відкрито: ви побачите приклад замовлення, він нікуди не надсилається.'}</p>`;
  form.post.onchange = () => { $('[data-branch]', form).textContent = { 1: 'Номер поштомата', 2: 'Індекс' }[form.post.selectedIndex] ?? 'Номер відділення'; };

  function draw() {
    save();
    const ls = all(), ready = lines().length > 0;
    if (!ls.length) { body.replaceChildren(el('div', { className: 'empty' }, el('img', { src: body.dataset.empty, alt: '', width: 260, height: 214 }), el('p', { textContent: 'Кошик порожній. Оберіть щось із каталогу.' }), el('button', { type: 'button', className: 'btn', textContent: 'До товарів', onclick: () => dlg.close() }))); return; }
    list.replaceChildren(...ls.map(l => {
      const change = d => () => { load(); cart[l.k] = Math.min(20, (cart[l.k] || 0) + d); if (cart[l.k] < 1) delete cart[l.k]; draw(); ($(`[data-q="${l.k}${d}"]`, body) ?? $('.close', dlg)).focus(); };
      const step = (d, props) => { const b = el('button', { type: 'button', onclick: change(d), ...props }); b.dataset.q = l.k + d; return b; };
      return el('div', { className: 'row' },
        el('img', { src: l.i, alt: '', width: 72, height: 72 }), el('span', { textContent: l.t }), el('b', { textContent: l.a ? money(l.p * l.n) : '' }),
        l.a ? el('div', { className: 'qty' },
          step(-1, { textContent: '−', ariaLabel: `Менше: ${l.t}` }), el('span', { textContent: l.n }),
          step(1, { textContent: '+', ariaLabel: `Більше: ${l.t}` })) : el('p', { className: 'small' }, 'Зараз немає в наявності. ', el('button', { type: 'button', className: 'link', textContent: 'Прибрати', ariaLabel: `Прибрати: ${l.t}`, onclick: () => { load(); delete cart[l.k]; draw(); $('.close', dlg).focus(); } })));
    }), el('p', { className: 'sum' }, 'Разом без доставки', el('span', { className: 'price', textContent: money(total()) })));
    form.hidden = !ready;
    if (form.parentNode !== body) body.replaceChildren(list, form);
  }

  const phone = v => { const d = v.replace(/\D/g, '').replace(/^(?:00)?38(?=0)|^8(?=0)/, ''); return /^0[3-9]\d{8}$/.test(d) ? '+38' + d : ''; };
  function fail(input, text) {
    const id = 'err-' + input.name;
    input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', id);
    input.after(el('span', { className: 'err', id, textContent: text }));
  }
  form.onsubmit = e => {
    e.preventDefault();
    load(); if (!lines().length) return draw(); // кошик могли спорожнити в іншій вкладці
    $$('.err', form).forEach(x => x.remove()); $$('[aria-invalid]', form).forEach(x => { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
    const v = n => form[n].value.trim();
    if (v('name').length < 3) fail(form.elements.name, 'Напишіть ім’я та прізвище, як у документі: їх перевірять на пошті.');
    if (!phone(v('phone'))) fail(form.phone, 'Потрібен номер із 10 цифр, наприклад 067 123 45 67.');
    if (!v('city')) fail(form.city, 'Вкажіть місто або село.');
    if (form.post.selectedIndex === 2) { if (!/^\d{5}$/.test(v('branch'))) fail(form.branch, 'Індекс складається з 5 цифр.'); }
    else if (!/\d/.test(v('branch'))) fail(form.branch, 'Вкажіть номер.');
    const bad = $('[aria-invalid]', form); if (bad) return bad.focus();
    const from = memo.get(sessionStorage, 'from');
    const text = ['Нове замовлення', '', ...lines().map(l => `${l.t} (арт. ${l.k}): ${l.n} шт. × ${money(l.p)}`), `Разом: ${money(total())}, оплата при отриманні`, '',
      v('name'), phone(v('phone')), `${v('post')}: ${v('city')}, ${v('branch')}`, v('note') && `Коментар: ${v('note')}`, from && `Звідки: ${from}`].filter((x, i, a) => x || (x === '' && a[i - 1])).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    const area = el('textarea', { readOnly: true, value: text, ariaLabel: 'Текст замовлення' });
    const kids = [el('h2', { tabIndex: -1, textContent: live ? 'Залишилось надіслати' : 'Так виглядатиме замовлення' }),
      el('p', { textContent: live ? 'У Telegram натисніть «Надіслати». Якщо чат порожній, скопіюйте текст і вставте його там.' : 'Магазин ще не відкрито, тому нічого не надіслано.' }), area];
    if (live) {
      // Задовге посилання Telegram може не прийняти: тоді відкриваємо порожній чат, а текст покупець вставляє сам
      const query = `?text=${encodeURIComponent(text)}`, href = `https://t.me/${telegram}${query.length < 4000 ? query : ''}`;
      kids.push(el('a', { className: 'btn', href, target: '_blank', rel: 'noopener', textContent: 'Відкрити Telegram' }));
      window.open(href, '_blank', 'noopener');
    }
    kids.push(el('p', {}, el('button', { type: 'button', className: 'link', textContent: 'Скопіювати текст', onclick: async e => { try { const b = e.currentTarget; await navigator.clipboard.writeText(text); b.textContent = 'Текст скопійовано'; } catch { area.select(); } } })),
      el('p', {}, el('button', { type: 'button', className: 'link', textContent: 'Змінити замовлення', onclick: () => { draw(); form.elements.name.focus(); } })),
      el('p', {}, el('button', { type: 'button', className: 'link', textContent: 'Очистити кошик', onclick: () => { cart = {}; draw(); $('.close', dlg).focus(); } })));
    const done = el('div', { className: 'done' }, ...kids);
    body.replaceChildren(done); dlg.scrollTop = 0; done.firstChild.focus({ preventScroll: true }); area.style.height = area.scrollHeight + 4 + 'px';
  };

  addEventListener('storage', e => { if (e.key && e.key !== 'dstore-cart') return; load(); dlg.open && !$('.done', body) ? draw() : save(); });
  addEventListener('pageshow', e => { if (e.persisted) { load(); save(); $$('.photo').forEach(p => p.style.viewTransitionName = ''); } });

  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) { const k = add.dataset.add; load(); cart[k] = Math.min(20, (cart[k] || 0) + 1); save(); if ('go' in add.dataset) { draw(); dlg.showModal(); } else { say(`У кошику: ${items[k].t}`); fly(add); } }
    if (e.target.closest('[data-open-cart]')) { draw(); dlg.showModal(); }
    if (e.target.closest('[data-close-cart]') || (e.target === dlg && e.clientX < dlg.getBoundingClientRect().left)) dlg.close();
    const th = e.target.closest('[data-full]');
    if (th) { const m = $('[data-main]'); m.removeAttribute('srcset'); m.src = th.dataset.full; $$('[data-full]').forEach(b => b.setAttribute('aria-pressed', b === th)); }
    const cb = e.target.closest('[data-cat-btn]'); if (cb) choose(cb.dataset.catBtn);
    // Куля на першому екрані відкриває свою категорію без перезавантаження
    const ball = e.target.closest('[data-pick]'); if (ball && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); choose(ball.dataset.pick); $('#katalog').scrollIntoView(); $('#kt').focus({ preventScroll: true }); }
    // Фото обраного товару перелітає на його сторінку
    const link = e.target.closest('.cell a'); if (link && !e.ctrlKey && !e.metaKey && !e.shiftKey) link.closest('.cell').querySelector('.photo').style.viewTransitionName = $('.big') ? '' : 'photo';
    if (e.target.closest('[data-reset]')) { find.reset(); choose(''); }
  });

  function fly(btn) {
    const cartBtn = $('.cart-btn'), img = btn.closest('.cell')?.querySelector('.photo img');
    if (calm || !img) return;
    const a = img.getBoundingClientRect(), b = cartBtn.getBoundingClientRect(), c = img.cloneNode();
    c.className = 'fly'; c.alt = ''; Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.append(c);
    const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
    c.animate([{ transform: 'none' }, { transform: `translate(${x * .35}px,${y * .5 - 60}px) rotate(-14deg) scale(.6)`, offset: .45 }, { transform: `translate(${x}px,${y}px) rotate(20deg) scale(.08)`, opacity: .6 }], { duration: 650, easing: 'cubic-bezier(.4,0,.4,1)' })
      .finished.finally(() => { c.remove(); cartBtn.classList.remove('bump'); void cartBtn.offsetWidth; cartBtn.classList.add('bump'); });
  }

  // Картки й фото нахиляються за курсором
  if (!calm && matchMedia('(hover: hover)').matches) for (const c of $$('.cell, .big')) {
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--ry', (x - .5) * 9 + 'deg'); c.style.setProperty('--rx', (.5 - y) * 7 + 'deg');
    });
    c.addEventListener('pointerleave', () => { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); });
  }
  // Лінія кроків заповнюється під час прокрутки
  const steps = $('.steps');
  if (steps && !calm) {
    const upd = () => { const r = steps.getBoundingClientRect(); steps.style.setProperty('--p', Math.min(1, Math.max(0, (innerHeight * .9 - r.top) / (r.height + innerHeight * .3)))); };
    addEventListener('scroll', upd, { passive: true }); upd();
  }

  const find = $('.find'), cells = $$('#katalog .cell');
  let cat = '';
  function choose(c) { cat = c; $$('[data-cat-btn]').forEach(b => b.setAttribute('aria-pressed', b.dataset.catBtn === c));
    const b = $('[data-cat-btn][aria-pressed=true]'), row = b.parentNode;
    row.scrollLeft = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
    $('#kt').textContent = c ? b.textContent.trim() : 'Усі товари';
    const u = new URL(location.href); c ? u.searchParams.set('cat', c) : u.searchParams.delete('cat'); history.replaceState(history.state, '', u);
    filter();
  }
  function filter() {
    const words = find.q.value.toLowerCase().replace(/['ʼ`]/g, '’').split(/\s+/).filter(Boolean);
    let n = 0;
    for (const c of cells) { c.hidden = !((!cat || c.dataset.cat === cat) && words.every(w => c.dataset.text.includes(w))); n += !c.hidden; }
    const dir = { up: 1, down: -1 }[find.sort.value];
    $('.goods').append(...(dir ? [...cells].sort((a, b) => dir * (a.dataset.price - b.dataset.price)) : cells));
    $('[data-found]').textContent = n ? `Показано товарів: ${n}` : 'Нічого не знайшлося'; memo.set(sessionStorage, 'find', JSON.stringify([find.q.value, find.sort.value]));
    $('.none').hidden = n > 0; $('.goods').hidden = !n;
  }
  if (find) {
    // Після «Назад» пошук і порядок лишаються такими, як були
    if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') try { [find.q.value, find.sort.value] = JSON.parse(memo.get(sessionStorage, 'find')) ?? ['', '']; } catch {}
    addEventListener('pageshow', () => setTimeout(filter));
    find.oninput = filter; find.onsubmit = e => e.preventDefault(); if ($$('[data-cat-btn]').some(b => b.dataset.catBtn === q.get('cat'))) choose(q.get('cat')); }
  save();
})();
