# D-Store

Сторінки збираються скриптом, вручну `index.html`, `p/` та `umovy/` не змінюйте.

- `config.json`: назва, Telegram для замовлень, націнка, категорії. `live: true` вмикає приймання замовлень, `seller` показує дані продавця.
- `data/curated.json`: які товари продаємо, їхні назви й описи. `price` фіксує ціну вручну, без нього діє націнка.
- `data/stock.json`: ціни, наявність і фото (оновлює імпорт).

```
node shop/tools/import.mjs файл.xml   # оновити з XML постачальника
node shop/tools/build.mjs             # зібрати сторінки
node --test shop/tools/test.mjs       # перевірити розрахунки
```

GitHub Actions робить імпорт тричі на день, якщо в секретах репозиторію є `DROPT_XML_URL`. Закупівельні ціни та посилання на XML у репозиторій не додавайте: він публічний.

## 3D-сцена

- `src/toys.blender.py` створює моделі в Blender (`pip install bpy`, шрифт Montserrat Alternates ExtraBold у `/tmp/d-store/`), `src/icons.blender.py` рендерить значки категорій і логотип.
- Модель стиснуто: `npx @gltf-transform/cli optimize raw.glb shop/assets/3d/d-store.glb --compress meshopt --join false --flatten false --simplify false --palette false --instance false`
- `src/scene.js` це сама анімація. Після змін: `npm i three esbuild` і команда збірки з першого рядка файлу.
