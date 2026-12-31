# D-Store

Сторінки збираються скриптом, вручну `index.html`, `p/` та `umovy/` не змінюйте.

- `config.json`: назва, Telegram для замовлень, націнка, категорії. `live: true` вмикає приймання замовлень, `seller` показує дані продавця.
- `data/curated.json`: які товари продаємо, їхні назви й описи. `price` фіксує ціну вручну, без нього діє націнка.
- `data/stock.json`: ціни, наявність і фото (оновлює імпорт).

```
node shop/tools/import.mjs            # оновити з XML постачальника (можна вказати файл)
node shop/tools/build.mjs             # зібрати сторінки
node --test shop/tools/test.mjs       # перевірити розрахунки
```

GitHub Actions робить імпорт тричі на день за адресою `feedUrl` із `config.json`. Це загальнодоступний XML Dropt без націнки (`markup=0`), особистих ключів у ньому немає. Закупівельні ціни у файли магазину не потрапляють.

Захист від помилок у XML: якщо знайдено менше половини товарів, імпорт нічого не змінює; якщо ціна раптом змінилася більш ніж удвічі, товар стає недоступним (GitHub покаже попередження), щоб повернути його, задайте `price` у `curated.json`; обірваний файл не приймається; фото беруться лише з dropt.in.ua.

## 3D-сцена

- Кулі на першому екрані це звичайні посилання, їхнє місце й розмір задає CSS (`.ball`). `src/scene.js` малює там скло й предмети. Без WebGL лишаються кулі з картинками.
- `src/toys.blender.py` створює моделі в Blender (`pip install bpy`, шрифт Unbounded 750 у `/tmp/d-store/Unbounded-750.ttf`), `src/icons.blender.py` рендерить картинки категорій, логотип і коробку.
- Модель стиснуто: `npx @gltf-transform/cli optimize raw.glb shop/assets/3d/d-store.glb --compress meshopt --join false --flatten false --simplify true --simplify-error 0.0008 --palette false --instance false`
- Після змін у сцені: `npm i three esbuild` і команда збірки з першого рядка файлу.

Кожна сторінка має Content-Security-Policy. Нові зовнішні джерела чи вбудовані скрипти треба додати в `tools/build.mjs`, інакше браузер їх заблокує.
