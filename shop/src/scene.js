// 3D-сцена головної сторінки: предмети в скляних кулях. Збірка: npx esbuild shop/src/scene.js --bundle --minify --format=esm --outfile=shop/assets/scene.js
// Місце й розмір куль задає CSS (.ball), сцена лише малює їх там, де стоять справжні посилання.
import {
  AdditiveBlending, Box3, BufferAttribute, BufferGeometry, Timer, DirectionalLight, Group, Mesh, NeutralToneMapping,
  PerspectiveCamera, PMREMGenerator, Points, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const root = document.documentElement;
const stage = document.querySelector('.stage'), wordEl = stage.querySelector('.word');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const done = () => root.classList.remove('intro');
const PX = 100; // пікселів в одиниці сцени
const TURN = { instrumenty: -.3, avto: .6, turyzm: .5, elektronika: .42, svitlo: 0 };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const outBack = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const outCubic = t => 1 - (1 - t) ** 3;

const glass = () => new ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, on: { value: 0 } },
  vertexShader: `varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
  fragmentShader: `varying vec3 n,v;uniform float t,on;
  void main(){vec3 N=normalize(n);float d=clamp(dot(N,normalize(v)),0.,1.),f=pow(1.-d,2.4);
  vec3 film=.5+.5*cos(6.283*(N.y*.38+N.x*.22+f*.55+t*.04)+vec3(0.,2.1,4.2));
  vec3 c=mix(vec3(.28,.52,1.),film,.42)*1.15;
  float a=.10+f*(.78+on*.2);
  float big=smoothstep(.86,.97,dot(N,normalize(vec3(-.55,.70,.46))))*smoothstep(.02,.2,d);
  float dot2=smoothstep(.988,.996,dot(N,normalize(vec3(.60,.60,.52))));
  float low=smoothstep(.55,.95,dot(N,normalize(vec3(.35,-.88,.3))))*.35;
  c=mix(c,vec3(1.),clamp(big+dot2,0.,1.));a=clamp(a+big*.38+dot2*.5+low*f*2.,0.,1.);
  gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
  }`,
});

async function start() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1;
  const scene = new Scene(), camera = new PerspectiveCamera(30, 1, .1, 120);
  const pm = new PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .75; pm.dispose();
  const key = new DirectionalLight(0xfff1dc, 1.5), rim = new DirectionalLight(0x5b8cff, 3);
  key.position.set(-4, 6, 9); rim.position.set(6, 3, -5); scene.add(key, rim);

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(stage.dataset.model);
  const shell = new SphereGeometry(1, 48, 32);
  const balls = [...stage.querySelectorAll('.ball')].flatMap((el, i) => {
    const model = gltf.scene.getObjectByName(el.dataset.pick); if (!model) return [];
    model.position.set(0, 0, 0);
    const box = new Box3().setFromObject(model), mid = box.getCenter(new Vector3()), s = box.getSize(new Vector3());
    model.position.sub(mid); // обертається навколо власного центру
    const toy = new Group(); toy.add(model);
    const g = new Group(), skin = new Mesh(shell, glass()); skin.renderOrder = 2; g.add(toy, skin); scene.add(g);
    const b = { el, g, toy, skin, i, fit: 1 / Math.hypot(Math.max(s.x, s.z * .8), s.y) * 2, turn: TURN[el.dataset.pick] ?? .4, over: false, hover: 0, spin: 0, x: 0, y: 0, r: 1, ox: 0, oy: 0, vx: 0, vy: 0 };
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { b.over = true; b.spin = 1.2; } });
    el.addEventListener('pointerleave', () => { b.over = false; });
    el.addEventListener('focus', () => { b.over = el.matches(':focus-visible'); }); el.addEventListener('blur', () => { b.over = false; });
    el.addEventListener('click', e => { b.spin = 6.28; if (!calm && shown && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); plunge(b); } });
    return [b];
  });

  const word = new Group(), wo = gltf.scene.getObjectByName('word'); wo.position.set(0, 0, 0); word.add(wo); scene.add(word);
  wo.traverse(o => { if (o.material) Object.assign(o.material, { roughness: .5, clearcoat: .25, envMapIntensity: .7 }); });
  const wide = new Box3().setFromObject(wo).getSize(new Vector3()).x;
  const letters = [...wo.children].sort((a, b) => a.name.localeCompare(b.name)).map(l => ({ l, home: l.position.clone(), rot: l.rotation.clone() }));

  // Зірки: під час відкриття летять назустріч, потім ледь пливуть
  const N = 420, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos.set([(Math.random() - .5) * 34, (Math.random() - .5) * 26, -Math.random() * 40], i * 3); seed[i] = Math.random(); }
  const sg = new BufferGeometry(); sg.setAttribute('position', new BufferAttribute(pos, 3)); sg.setAttribute('seed', new BufferAttribute(seed, 1));
  const sm = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { t: { value: 0 }, go: { value: 0 }, px: { value: 1 } },
    vertexShader: `attribute float seed;uniform float t,go,px;varying float a;void main(){vec3 p=position;p.z=mod(p.z+go,40.)-40.;vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=px*(1.2+seed*seed*3.4)*24./-q.z;a=(.35+.65*abs(sin(t*(.3+seed)+seed*40.)))*smoothstep(-40.,-28.,p.z)*smoothstep(0.,-3.,p.z);}`,
    fragmentShader: `varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.8,.89,1.,a*smoothstep(.5,.05,d));}`,
  });
  const stars = new Points(sg, sm); stars.frustumCulled = false; stars.renderOrder = -1; scene.add(stars);

  let W = 0, H = 0, wx = 0, wy = 0, ws = 1, shown = false;
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight; if (!W || !H) return;
    const s = stage.getBoundingClientRect(), at = el => { const old = el.style.transform; el.style.transform = 'none'; const r = el.getBoundingClientRect(); el.style.transform = old; return { x: (r.left + r.width / 2 - s.left - W / 2) / PX, y: (H / 2 - (r.top + r.height / 2 - s.top)) / PX, w: r.width / PX }; };
    renderer.setPixelRatio(Math.min(devicePixelRatio, W < 700 ? 1.75 : 2)); renderer.setSize(W, H, false); sm.uniforms.px.value = renderer.getPixelRatio();
    const far = Math.max(W, H) / PX * 1.9;
    camera.aspect = W / H; camera.fov = Math.atan(H / PX / 2 / far) * 360 / Math.PI; camera.position.z = far; camera.updateProjectionMatrix();
    for (const b of balls) { const r = at(b.el); b.x = r.x; b.y = r.y; b.r = r.w / 2; }
    const w = at(wordEl); wx = w.x; wy = w.y; ws = w.w / wide;
    if (calm || shown) frame(); // зміна розміру очищує полотно, тому малюємо одразу
  }

  const intro = root.classList.contains('intro') && !calm, at = intro ? { word: .35, balls: .95, ui: 2.1 } : { word: -9, balls: -9, ui: 0 };
  const clock = new Timer(); let t = calm ? 99 : 0, mx = 0, my = 0, ex = 0, ey = 0;

  // Поштовх: рух миші чи пальця відносить кулю, пружина повертає її на місце, а сусідні кулі відштовхуються.
  // Нерухомий палець не штовхає, тому в кулю легко влучити
  function push(cx, cy, mvx, mvy) {
    const s = stage.getBoundingClientRect(), x = (cx - s.left - W / 2) / PX, y = (H / 2 - (cy - s.top)) / PX;
    for (const b of balls) {
      const rx = b.x + b.ox - x, ry = b.y + b.oy - y, d = Math.hypot(rx, ry), near = clamp(1 - d / (b.r * 1.45)); if (!near) continue;
      const v = Math.min(.6, Math.hypot(mvx, mvy) / PX), k = near * 9;
      b.vx += (mvx / PX * .8 + rx / (d || 1) * v * .7) * k; b.vy += (-mvy / PX * .8 + ry / (d || 1) * v * .7) * k; b.spin = clamp(b.spin + mvx * .02 * near, -5, 5);
    }
  }
  function physics(dt) {
    for (let step = 0; step < 2; step++) {
      const h = dt / 2;
      for (const b of balls) {
        b.vx += (-b.ox * 34 - b.vx * 4.2) * h; b.vy += (-b.oy * 34 - b.vy * 4.2) * h;
        b.ox += b.vx * h; b.oy += b.vy * h;
        const m = b.r * .55, d = Math.hypot(b.ox, b.oy); if (d > m) { b.ox *= m / d; b.oy *= m / d; b.vx *= .6; b.vy *= .6; }
      }
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j], home = Math.hypot(b.x - a.x, b.y - a.y), min = Math.min(a.r + b.r, home), x = b.x + b.ox - a.x - a.ox, y = b.y + b.oy - a.y - a.oy, d = Math.hypot(x, y);
        if (d >= min || !d) continue;
        const f = (min - d) * 60 * h; a.vx -= x / d * f; a.vy -= y / d * f; b.vx += x / d * f; b.vy += y / d * f;
      }
    }
  }

  // Занурення: обрана куля летить на глядача, решта розлітається, а каталог розкривається колом із її місця
  let dive = null;
  const away = (b, a, k) => { if (!k || dive.b === b) return 0; const x = b.x - dive.b.x, y = b.y - dive.b.y; return (a === 'x' ? x : y) / (Math.hypot(x, y) || 1) * k * 7; };
  function plunge(b) {
    if (dive) return;
    dive = { b, t }; b.spin = -.7;
    setTimeout(() => {
      const r = b.el.getBoundingClientRect(), pc = (v, all) => Math.round(clamp(v / all) * 100);
      try { sessionStorage.dive = JSON.stringify([pc(r.left + r.width / 2, innerWidth), pc(r.top + r.height / 2, innerHeight)]); } catch {}
      location.href = b.el.href;
    }, 430);
    setTimeout(surface, 4000); // сторінка не відкрилася: повертаємо кулі
  }
  function surface() { dive = null; }
  addEventListener('pageshow', e => { if (e.persisted) { surface(); try { sessionStorage.removeItem('dive'); } catch {} wake(); } });

  function frame() {
    clock.update(); const dt = Math.min(clock.getDelta(), .05); if (!calm) t += dt;
    ex += (mx - ex) * Math.min(1, dt * 4); ey += (my - ey) * Math.min(1, dt * 4);
    sm.uniforms.t.value = t; sm.uniforms.go.value = t * .25 + (intro ? 46 * outCubic(clamp(t / 2.2)) : 0);
    // Назва прилітає з глибини, літера за літерою
    word.position.set(wx, wy + Math.sin(t * .9) * .03, 0); word.scale.setScalar(ws); word.rotation.set(ey * .12, ex * .22, 0);
    letters.forEach(({ l, home, rot }, i) => {
      const e = outCubic(clamp((t - at.word - i * .08) / .95));
      l.position.set(home.x * (1 + (1 - e) * 1.6), home.y + (1 - e) * 1.5, home.z - (1 - e) * 46);
      l.rotation.set(rot.x, rot.y + (1 - e) * 2.4 + Math.sin(t * .9 + i * .55) * .05, rot.z);
    });
    // Кулі спливають знизу й трохи пружинять
    if (dt) physics(dt);
    const sink = dive ? clamp((t - dive.t) / .55) ** 2 : 0, scroll = calm ? 0 : clamp(scrollY / (H || 1));
    for (const b of balls) {
      const q = clamp((t - at.balls - (b.i % 5) * .07 - Math.floor(b.i / 5) * .12) / 1.1), e = outCubic(q), k = b.i * 1.7;
      b.hover += ((b.over ? 1 : 0) - b.hover) * Math.min(1, dt * 9); b.spin *= Math.exp(-dt * 2.4);
      const dx = Math.sin(t * .6 + k) * .035 + (1 - e) * Math.sin(k) * .8 + b.ox + away(b, 'x', sink), dy = scroll * (.25 + b.i % 3 * .45) + away(b, 'y', sink) + Math.sin(t * .85 + k) * .055 - (1 - e) * (intro ? 7 : .6) + b.oy;
      const wob = Math.sin(t * 2.1 + k) * .008 + Math.sin(q * 14) * (1 - q) * .09 + clamp((Math.abs(b.vx) - Math.abs(b.vy)) * .035, -.09, .09), s = b.r * (calm ? 1 : Math.max(.001, outBack(clamp(q * 1.15)))) * (1 + b.hover * .055) * (dive?.b === b ? 1 + sink * 2.4 : 1);
      b.g.position.set(b.x + dx, b.y + dy, b.hover * .3 + (dive?.b === b ? sink * 4 : 0)); b.g.scale.set(s * (1 + wob), s * (1 - wob), s);
      b.toy.position.y = .16; b.toy.scale.setScalar(b.fit * (W < 700 ? .77 : .82) * (1 + b.hover * .06));
      b.toy.rotation.set(.16 + ey * .18 + Math.sin(t * .7 + k) * .04, b.turn + ex * .4 + Math.sin(t * .5 + k) * .16 + b.spin, 0);
      b.skin.material.uniforms.t.value = t + k; b.skin.material.uniforms.on.value = b.hover;
      b.el.style.transform = `translate(${(dx * PX).toFixed(1)}px,${(-dy * PX).toFixed(1)}px)`;
    }
    renderer.render(scene, camera);
    if (!shown) { shown = true; stage.append(renderer.domElement); stage.classList.add('live'); }
    if (t >= at.ui) done();
  }

  if (!calm) {
    let last = null;
    addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1;
      if (last) push(e.clientX, e.clientY, clamp(e.clientX - last.x, -60, 60), clamp(e.clientY - last.y, -60, 60)); last = { x: e.clientX, y: e.clientY };
    }, { passive: true });
    // На телефоні слухаємо саме touchmove: він приходить і тоді, коли палець водночас гортає сторінку
    let finger = null;
    stage.addEventListener('touchstart', e => { const p = e.touches[0]; finger = { x: p.clientX, y: p.clientY }; }, { passive: true });
    stage.addEventListener('touchmove', e => { const p = e.touches[0]; if (finger) push(p.clientX, p.clientY, clamp(p.clientX - finger.x, -60, 60), clamp(p.clientY - finger.y, -60, 60)); finger = { x: p.clientX, y: p.clientY }; }, { passive: true });
  }
  let on = true, id = 0;
  const loop = () => { frame(); id = on && !document.hidden && !calm ? requestAnimationFrame(loop) : 0; };
  const wake = () => { if (!id && on && !document.hidden && !calm) { clock.update(); id = requestAnimationFrame(loop); } };
  resize();
  await renderer.compileAsync(scene, camera);
  document.querySelector('[data-skip]')?.addEventListener('click', () => { t = Math.max(t, 6); });
  new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  // Телефон може забрати відеопам'ять: тоді лишаються кулі, намальовані в CSS
  renderer.domElement.addEventListener('webglcontextlost', () => { on = false; stage.classList.remove('live'); renderer.domElement.remove(); for (const b of balls) b.el.style.transform = ''; done(); });
  // Завантажилося запізно або відкриття пропустили: одразу показуємо готову сцену
  if (intro && !root.classList.contains('intro')) t = 6;
  await document.fonts?.ready;
  clock.update(); if (calm) frame(); else wake();
  new ResizeObserver(resize).observe(stage);
}

start().catch(() => done());
