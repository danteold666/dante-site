// 3D-сцена головної сторінки. Збірка: npx esbuild shop/src/scene.js --bundle --minify --format=esm --outfile=shop/assets/scene.js
import {
  NeutralToneMapping, Box3, Clock, DirectionalLight, Group, PerspectiveCamera, PMREMGenerator,
  Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const root = document.documentElement;
const stage = document.querySelector('.stage');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const done = () => { root.classList.remove('intro'); root.classList.add('ready'); };

// Розташування: x, y, z, масштаб, поворот. wide = комп'ютер, tall = телефон
const LAYOUT = {
  wide: {
    view: 15.6, word: [0, 1.75, 0, 1.28], box: [0, -2.35, 0, .82, -.3], tvaryny: [0, -1.28, .1, .8, -.12],
    svitlo: [-6.3, 1.7, -.6, .95, .35], dity: [-4.0, -1.35, .7, .86, .4], kukhnya: [-6.7, -2.1, -.4, .86, .3],
    poryadok: [6.4, 1.55, -.6, .92, -.5], avto: [4.0, -1.5, .7, .9, -.5], krasa: [6.8, -2.15, -.4, .86, -.35],
  },
  tall: {
    view: 6.9, word: [0, 3.0, 0, .98], box: [0, -1.75, 0, .72, -.3], tvaryny: [0, -.8, .1, .72, -.12],
    svitlo: [-2.25, 1.0, -.4, .66, .35], dity: [-.05, 1.25, -1, .56, .2], kukhnya: [-2.35, -3.5, .3, .58, .3],
    poryadok: [2.25, .95, -.4, .64, -.5], avto: [2.15, -3.5, .3, .62, -.5], krasa: [0, -3.95, .5, .5, -.2],
  },
};
const TOYS = ['svitlo', 'dity', 'tvaryny', 'poryadok', 'avto', 'krasa', 'kukhnya'];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const outBack = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const outCubic = t => 1 - (1 - t) ** 3;
const bounce = t => { const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + .75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + .9375 : n * (t -= 2.625 / d) * t + .984375; };

async function start() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = .82;
  const scene = new Scene(), camera = new PerspectiveCamera(30, 1, .1, 80);
  const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture; pm.dispose();
  const sun = new DirectionalLight(0xffffff, 1.7); sun.position.set(-4, 7, 8); scene.add(sun);

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL('3d/d-store.glb', import.meta.url).href);
  const world = new Group(); scene.add(world);
  const part = {};
  for (const n of ['word', 'box', ...TOYS]) {
    const o = gltf.scene.getObjectByName(n), g = new Group();
    o.position.set(0, 0, 0); g.add(o); g.name = n; world.add(g); part[n] = { g, o, hover: 0, spin: 0 };
  }
  const word = part.word.o, size = new Box3().setFromObject(word).getSize(new Vector3()).x;
  const letters = [...word.children].sort((a, b) => a.name.localeCompare(b.name)).map(l => ({ l, home: l.position.clone(), rot: l.rotation.clone(), size: l.scale.x }));
  const flaps = ['Fny', 'Fpy', 'Fnx', 'Fpx'].map(n => part.box.o.getObjectByName(n));

  let L, tall, W = 0, H = 0;
  // Коли відкриття закінчується, сцена меншає: плавно ведемо її від старого розміру до нового
  const glide = { at: -9, k: 1, y: 0, px: 0, mid: 0 };
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return;
    tall = W / H < 1.15; L = tall ? LAYOUT.tall : LAYOUT.wide;
    renderer.setPixelRatio(Math.min(devicePixelRatio, tall ? 1.75 : 2)); renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const half = Math.tan(camera.fov * Math.PI / 360), needH = tall ? 9.6 : 7.7;
    camera.position.set(0, .35, Math.max(L.view / (2 * half * camera.aspect), needH / (2 * half)));
    camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    const box = stage.getBoundingClientRect(), px = H / (2 * half * camera.position.z), mid = box.top + scrollY + H / 2;
    if (glide.px && intro && t < 6 && glide.at < 0) Object.assign(glide, { at: t, k: glide.px / px, y: (mid - glide.mid) / px });
    Object.assign(glide, { px, mid });
    if (calm || shown) frame(); // зміна розміру очищує полотно, тому малюємо одразу
  }

  const intro = root.classList.contains('intro') && !calm;
  const at = intro ? { box: 0, open: .62, out: .95, ui: 2.15 } : { box: -9, open: -9, out: -.35, ui: 0 };
  const clock = new Clock(), mouse = new Vector2(), eye = new Vector2(), tip = document.querySelector('.tip');
  let t = calm ? 99 : 0, scroll = 0, over = null, shown = false;

  function frame() {
    const dt = Math.min(clock.getDelta(), .05); if (!calm) t += dt;
    const p = s => clamp(s);
    // Посилка: падає, пружинить, відкриває клапани
    const b = part.box, fall = bounce(p((t - at.box) / .6)), sq = Math.sin(p((t - at.box - .22) / .4) * Math.PI) * .16 * (t < 1 ? 1 : 0);
    const op = outBack(p((t - at.open) / .5));
    // Під час відкриття посилка стоїть по центру великою, потім стає на своє місце
    const settle = outCubic(p((t - at.out - .5) / .9)), k = 1 + (1 - settle) * .45;
    b.g.position.set(L.box[0], L.box[1] + (1 - fall) * 9 + (1 - settle) * 1.2, L.box[2]);
    b.g.scale.set(L.box[3] * k * (1 + sq), L.box[3] * k * (1 - sq), L.box[3] * k * (1 + sq)); b.g.rotation.y = L.box[4] + (1 - fall) * 2;
    flaps[0].rotation.x = 2.1 * op; flaps[1].rotation.x = -2.0 * op; flaps[2].rotation.z = 2.0 * op; flaps[3].rotation.z = -2.0 * op;
    // Літери вилітають дугою
    const w = part.word.g; w.position.set(L.word[0], L.word[1] + Math.sin(t * .9) * .06, L.word[2]);
    const ws = L.word[3] * 6.2 / size; w.scale.setScalar(ws);
    letters.forEach(({ l, home, rot, size: ls }, i) => {
      const q = p((t - at.out - i * .075) / .85), e = outCubic(q), arc = Math.sin(q * Math.PI) * 1.5;
      const ox = (L.box[0] - L.word[0]) / ws, oy = (L.box[1] + .9 - L.word[1]) / ws;
      l.position.set(ox + (home.x - ox) * e, home.y + oy * (1 - e) + arc, home.z + Math.sin(q * Math.PI) * 1.6);
      l.scale.setScalar(ls * Math.max(.001, outBack(clamp(q * 1.25))));
      l.rotation.set(rot.x + (1 - e) * 3, rot.y + (1 - e) * 5 + Math.sin(t * 1.1 + i * .55) * .07, rot.z);
    });
    // Товари
    TOYS.forEach((n, i) => {
      const o = part[n], c = L[n], q = p((t - at.out - .3 - i * .08) / 1), e = outCubic(q), side = n === 'tvaryny' ? e : outCubic(p((q - .3) / .7));
      o.hover += ((over === n ? 1 : 0) - o.hover) * Math.min(1, dt * 10); o.spin *= Math.exp(-dt * 2.4);
      const inBox = n === 'tvaryny', away = inBox ? 0 : scroll * 2.4;
      const bob = inBox ? Math.max(0, Math.sin(t * .8)) * .1 : Math.sin(t * 1.1 + i * 1.7) * .13;
      o.g.position.set((c[0] + Math.sign(c[0]) * away) * side, L.box[1] + .4 + (c[1] - L.box[1] - .4) * side + (inBox ? 0 : Math.sin(q * Math.PI) * 3) + bob * e, c[2] * side + o.hover * .5);
      o.g.scale.setScalar(Math.max(.001, c[3] * outBack(clamp(q * 1.1)) * (1 + o.hover * .14)));
      o.g.rotation.set(Math.sin(t * .7 + i) * .05, c[4] + (1 - e) * 4 + Math.sin(t * .6 + i * 2) * .16 + o.spin, Math.sin(t * .9 + i) * .05);
    });
    eye.lerp(mouse, Math.min(1, dt * 4));
    world.rotation.set(eye.y * .07 + scroll * .35, eye.x * .13, 0); const g = 1 - outCubic(p((t - glide.at) / .8)); world.scale.setScalar(1 + (glide.k - 1) * g); world.position.y = scroll * 1.2 + glide.y * g;
    renderer.render(scene, camera);
    if (!shown) { shown = true; stage.append(renderer.domElement); stage.classList.add('live'); }
    if (t >= at.ui) done();
    if (tip) {
      tip.hidden = !over;
      if (over) { const v = part[over].g.getWorldPosition(new Vector3()); v.y += tall ? .9 : 1.25; v.project(camera); tip.style.transform = `translate(${(v.x + 1) / 2 * W}px,${(1 - v.y) / 2 * H}px) translate(-50%,-100%)`; }
    }
  }

  // Предмети клікабельні: ведуть до своєї категорії
  const ray = new Raycaster(), hit = e => {
    const r = stage.getBoundingClientRect();
    ray.setFromCamera(new Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    let o = ray.intersectObjects(TOYS.map(n => part[n].g), true)[0]?.object;
    while (o && !TOYS.includes(o.name)) o = o.parent;
    return o?.name ?? null;
  };
  const names = Object.fromEntries([...document.querySelectorAll('[data-pick]')].map(a => [a.dataset.pick, a.textContent.trim()]));
  if (matchMedia('(hover: hover)').matches) {
    addEventListener('pointermove', e => { mouse.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
    stage.addEventListener('pointermove', e => {
      const n = hit(e); if (n === over) return;
      over = n; stage.style.cursor = n ? 'pointer' : ''; if (n) { part[n].spin = .9; if (tip) tip.textContent = names[n] ?? ''; }
      if (calm) frame();
    });
    stage.addEventListener('pointerleave', () => { over = null; if (calm) frame(); });
  }
  stage.addEventListener('click', e => { const n = hit(e); if (n) { part[n].spin = 6.28; document.querySelector(`[data-pick="${n}"]`)?.click(); } });

  let on = true, id = 0;
  const loop = () => { frame(); id = on && !document.hidden && !calm ? requestAnimationFrame(loop) : 0; };
  const wake = () => { if (!id && on && !document.hidden && !calm) { clock.getDelta(); id = requestAnimationFrame(loop); } };
  if (!calm) addEventListener('scroll', () => { scroll = clamp(scrollY / Math.max(1, H)); }, { passive: true });
  new ResizeObserver(resize).observe(stage); resize();
  await renderer.compileAsync(scene, camera);
  document.querySelector('[data-skip]')?.addEventListener('click', () => { t = Math.max(t, 6); done(); });
  new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  // Телефон може забрати відеопам'ять: тоді лишаємо готову картинку
  renderer.domElement.addEventListener('webglcontextlost', () => { on = false; stage.classList.remove('live'); renderer.domElement.remove(); done(); });
  // Завантажилося запізно або відкриття пропустили: одразу показуємо готову сцену
  if (intro && !root.classList.contains('intro')) t = 6;
  clock.getDelta(); resize(); if (calm) frame(); else wake();
}

start().catch(() => { stage.classList.add('flat'); done(); });
