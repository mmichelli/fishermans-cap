// The sets: small models, lit and seen straight on, like the ones the film was shot with. Each .scene
// on the page is a box of its own, and one canvas behind the text draws those that are in sight.
// Everything moves twelve times a second, as if by hand.

import {
  BackSide, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, HemisphereLight, LatheGeometry, Line, LineBasicMaterial, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, Shape, ShapeGeometry, SphereGeometry, Vector2, WebGLRenderer,
} from './vendor/three-0.188.0.min.js';
import { ball, COLOUR, group, paint, picture, put, slab, submarineHull } from './models.js';
import { SHIP, ship } from './ship.js';
import { studio, unaided } from './studio.js';

const { sin, cos, abs, min, max, PI, floor, tan } = Math;
export { COLOUR };
const still = matchMedia('(prefers-reduced-motion:reduce)'), night = matchMedia('(prefers-color-scheme:dark)');

// a colour from the style sheet, as it is by day or by night
function tone(name) { canvas.style.color = `var(${name})`; return getComputedStyle(canvas).color; }

/* Waves cut out of card, one row behind the other, drawn back and forth */
const ROWS = [{ z: -7, y: 5, size: 3.1, high: .5 }, { z: -4, y: 4.5, size: 3.9, high: .6 }, { z: 2, y: 3.5, size: 5, high: .75 }, { z: 4, y: 2.6, size: 6.2, high: .85 }, { z: 6, y: 1.6, size: 7.6, high: .95 }];
function waves(home) {
  const rows = ROWS.map(({ z, y, size, high }, n) => {
    const points = [], edge = [];
    for (let x = -90; x <= 90; x += size / 24) {
      const swell = .7 + .3 * sin(x * .37 + n * 2), crest = high * swell * (1 - abs(sin(PI * x / size + n))) ** 1.4;
      points.push([x, crest]); edge.push(x, crest, .02);
    }
    const g = group(home, 0, y, z);
    const card = new Mesh(new ShapeGeometry(new Shape([...points, [90, -12], [-90, -12]].map(([a, b]) => new Vector2(a, b)))), new MeshBasicMaterial());
    const line = new BufferGeometry(); line.setAttribute('position', new BufferAttribute(new Float32Array(edge), 3));
    const pencil = new Line(line, new LineBasicMaterial({ transparent: true, opacity: .55 }));
    g.add(card, pencil);
    return { g, card, pencil };
  });
  return {
    colour() { rows.forEach(({ card, pencil }, n) => { card.material.color.setStyle(tone('--wave-' + (n + 1))); pencil.material.color.setStyle(tone('--pencil')); }); },
    move(t) { rows.forEach(({ g }, n) => { const way = n % 2 ? 1 : -1; g.position.x = way * 1.1 * sin(t * .55 + n); g.position.y = ROWS[n].y + .12 * sin(t * .9 + n * 1.3); }); },
  };
}

/* The sky is a painted cloth: long, soft clouds, evening pink */
function sky(home) {
  const map = picture(2048, 512, c => {
    for (let i = 0; i < 30; i++) {
      const x = 2048 * (i * .618 % 1), y = 40 + 380 * (i * .377 % 1), long = 90 + 150 * (i * .271 % 1);
      for (let k = 0; k < 9; k++) {
        const u = k / 8 - .5, r = long * (.55 - .7 * u * u); c.save(); c.translate(x + u * long * 2.6, y + 10 * sin(k * 2.1 + i) - 14 * u); c.scale(1, .16 + .05 * sin(k + i));
        const soft = c.createRadialGradient(0, 0, 0, 0, 0, r); soft.addColorStop(0, i % 3 ? '#dc7f6c2e' : '#fff0dc3a'); soft.addColorStop(1, i % 3 ? '#dc7f6c00' : '#fff0dc00'); c.fillStyle = soft; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
      }
    }
  });
  const cloth = put(home, new PlaneGeometry(120, 30), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }), 0, 15, -28); cloth.castShadow = cloth.receiveShadow = false;
  return cloth.material;
}

/* The animals and the submarine, all looking to the right */
// a white dolphin with a yellow strap, up out of the water and down again
function dolphin(home, x, start) {
  const g = group(home), body = [[0, -1.5], [.1, -1.3], [.24, -.7], [.34, 0], [.32, .5], [.22, .9], [.1, 1.05], [.07, 1.35], [0, 1.42]].map(p => new Vector2(...p));
  put(g, new LatheGeometry(body, 20), paint('#f4efe4', .12)).rotation.z = -PI / 2; put(g, new CylinderGeometry(.352, .35, .14, 20), paint(COLOUR.yellow, .1), .1, 0, 0).rotation.z = PI / 2;
  slab(g, [[.15, .28], [-.35, .68], [-.3, .26]], .06, '#f4efe4', 0, 0, -.03, .1); slab(g, [[.5, -.2], [.05, -.65], [.15, -.22]], .06, '#f4efe4', 0, 0, .2, .1); slab(g, [[.15, 0], [-.35, .32], [-.22, 0], [-.35, -.32]], .06, '#f4efe4', -1.45, 0, -.03, .1).rotation.x = .9; ball(g, .035, COLOUR.black, .82, .06, .24);
  return { move(t) { const u = ((t / 9 + start + .17) % 1) / .34; g.visible = u < 1; g.position.set(x - 3 + 6 * u, 2 + 2.9 * sin(PI * u), 1.3); g.rotation.z = .95 * cos(PI * u); } };
}
function fish(home, colour, band) {
  const g = group(home), map = picture(128, 8, c => { c.fillStyle = colour; c.fillRect(0, 0, 128, 8); c.fillStyle = band; for (const x of [8, 20, 72, 84]) c.fillRect(x, 0, 6, 8); });
  put(g, new SphereGeometry(1, 28, 18), new MeshStandardMaterial({ map, roughness: .8 })).scale.set(1, .5, .26);
  g.tail = group(g, -.85, 0, 0); slab(g.tail, [[.1, 0], [-.55, .42], [-.38, 0], [-.55, -.42]], .05, band, 0, 0, -.02);
  slab(g, [[-.4, .4], [-.2, .78], [.35, .42]], .05, band, 0, 0, -.02); slab(g, [[-.25, -.4], [-.3, -.68], [.15, -.44]], .05, band, 0, 0, -.02);
  ball(g, .055, COLOUR.black, .72, .1, .19);
  return g;
}
function jelly(home) {
  const g = group(home), bell = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * 1.75; return new Vector2(1.1 * sin(a), 1.2 * cos(a)); });
  const skin = new MeshStandardMaterial({ color: '#e9b9b0', emissive: '#d98f86', emissiveIntensity: .45, transparent: true, opacity: .82, roughness: .5, side: DoubleSide });
  const top = put(g, new LatheGeometry(bell, 40), skin); const heart = ball(g, .34, '#d98f86', 0, .5, 0, .35); heart.scale.y = .6;
  const threads = Array.from({ length: 9 }, (_, i) => {
    const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(new Float32Array(16 * 3), 3));
    const thread = new Line(shape, new LineBasicMaterial({ color: '#f0cfc4', transparent: true, opacity: .75 })); thread.frustumCulled = false; g.add(thread);
    return { spots: shape.attributes.position, a: i / 9 * PI * 2, long: 2 + i * 5 % 3 * .5 };
  });
  return { g, move(t) {
    const pulse = sin(t * 1.6); top.scale.set(1 - .07 * pulse, 1 + .08 * pulse, 1 - .07 * pulse);
    for (const { spots, a, long } of threads) { for (let k = 0; k < 16; k++) { const u = k / 15; spots.setXYZ(k, cos(a) * .85 * (1 - .3 * u) + .16 * u * sin(t * 1.3 - u * 4 + a), -.05 - long * u, sin(a) * .85); } spots.needsUpdate = true; }
  } };
}
function submarine(home) {
  const sub = submarineHull(home), { g } = sub;
  const beam = put(g, new ConeGeometry(1.5, 7, 32, 1, true), new MeshBasicMaterial({ map: picture(4, 64, c => { const fade = c.createLinearGradient(0, 0, 0, 64); fade.addColorStop(0, 'rgba(255,238,180,.42)'); fade.addColorStop(1, 'rgba(255,238,180,0)'); c.fillStyle = fade; c.fillRect(0, 0, 4, 64); }), transparent: true, depthWrite: false, side: BackSide }), 5.6, -.6, .2);
  beam.rotation.z = PI / 2 - .1; beam.castShadow = beam.receiveShadow = false;
  return sub;
}

// the big one: a body in rings from tail to nose, dark above and pale below, with spots that shine
const BODY = [[-9, .22, -.2], [-7, .5, -.5], [-4.5, 1.05, -1], [-1.5, 1.75, -1.55], [1.5, 2.05, -1.85], [4.2, 1.85, -1.8], [6.6, 1.3, -1.35], [8.2, .75, -.7], [9, .15, -.05]];
function along(x, part) {
  const i = max(0, BODY.findIndex(([at], n) => n < BODY.length - 1 && x <= BODY[n + 1][0])), a = BODY[i], b = BODY[i + 1], u = (x - a[0]) / (b[0] - a[0]), before = BODY[max(0, i - 1)][part], after = BODY[min(BODY.length - 1, i + 2)][part];
  return .5 * (2 * a[part] + (b[part] - before) * u + (2 * before - 5 * a[part] + 4 * b[part] - after) * u * u + (3 * a[part] - before - 3 * b[part] + after) * u ** 3);
}
function shark(home) {
  const g = group(home), LONG = 120, ROUND = 40, places = [], uvs = [], faces = [];
  for (let i = 0; i <= LONG; i++) for (let j = 0; j <= ROUND; j++) {
    const x = -9 + 18 * i / LONG, a = j / ROUND * PI * 2, high = along(x, 1), low = along(x, 2), y = cos(a);
    places.push(x, y > 0 ? y * high : -y * low, sin(a) * (high - low) * .42); uvs.push(i / LONG, a > PI ? 2 - a / PI : a / PI);
    if (i < LONG && j < ROUND) { const n = i * (ROUND + 1) + j, m = n + ROUND + 1; faces.push(n, m, n + 1, m, m + 1, n + 1); }
  }
  const body = new BufferGeometry(); body.setAttribute('position', new BufferAttribute(new Float32Array(places), 3)); body.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); body.setIndex(faces); body.computeVertexNormals();
  const spots = c => {
    c.strokeStyle = '#f4c65a'; c.fillStyle = '#e59a3c'; c.lineWidth = 5; c.lineCap = 'round';
    for (let row = 0; row < 4; row++) for (let i = 0; i < 17; i++) {
      const x = 90 + i * 96 + (row % 2) * 48 + 14 * sin(i * 5 + row), y = 40 + row * 58 + 9 * sin(i * 3 + row * 2), r = (15 + 5 * sin(i * 7 + row * 3)) * (x < 400 ? .55 + x / 900 : 1);
      if (x > 1600) continue;
      for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x, y, r, k * 2.1 + i, k * 2.1 + i + 1.45); c.stroke(); }
      c.beginPath(); c.arc(x, y, r * .28, 0, PI * 2); c.fill();
    }
  };
  const map = picture(2048, 512, c => {
    const down = c.createLinearGradient(0, 0, 0, 512); down.addColorStop(0, '#1d4f5c'); down.addColorStop(.5, '#2f7277'); down.addColorStop(.6, '#a9c4b4'); down.addColorStop(1, '#d9dcc4'); c.fillStyle = down; c.fillRect(0, 0, 2048, 512); spots(c);
    c.strokeStyle = '#123540'; c.lineWidth = 6; c.lineCap = 'round'; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(1540 + i * 26, 190); c.quadraticCurveTo(1524 + i * 26, 240, 1540 + i * 26, 296); c.stroke(); }
    c.lineWidth = 5; c.beginPath(); c.moveTo(1995, 330); c.quadraticCurveTo(1900, 350, 1810, 318); c.stroke();
  });
  const shine = picture(2048, 512, c => { c.fillStyle = '#04090c'; c.fillRect(0, 0, 2048, 512); spots(c); });
  map.flipY = shine.flipY = false;
  const skin = new MeshStandardMaterial({ map, emissiveMap: shine, emissive: '#ffffff', roughness: .75, side: DoubleSide });
  put(g, body, skin);
  const back = '#225662', fin = (points, x, y, z, home = g) => { const f = slab(home, points, .12, back, x, y, z); f.position.z -= .06; return f; };
  fin([[1.6, 0], [.5, 1.3], [-.5, 2.1], [-.45, .9], [-.9, 0]], .4, 1.75, 0); fin([[.5, 0], [-.2, .6], [-.3, 0]], -5.3, .75, 0); fin([[.4, 0], [-.4, -.6], [-.3, 0]], -4.8, -.85, 0);
  for (const side of [1, -1]) { const f = fin([[1, 0], [-.6, -1.6], [-1.6, -2.5], [-1.1, -1], [-.7, 0]], 3.7, -.95, side * 1.35); f.rotation.x = -side * .75; }
  g.tail = group(g, -8.8, 0, 0); fin([[.5, .2], [-.9, 1.7], [-2.2, 2.9], [-1.5, 1], [-1.25, .1], [-1.5, -.7], [-1.9, -1.7], [-.8, -1], [.5, -.2]], 0, 0, 0, g.tail);
  for (const side of [1, -1]) { ball(g, .15, '#e9d9a0', 7.35, .3, side * .72, .25); ball(g, .1, COLOUR.black, 7.38, .3, side * .82); }
  return { g, move(t) { g.rotation.y = .05 * sin(t * .8); g.tail.rotation.y = .5 * sin(t * .8 - 1); skin.emissiveIntensity = .75 + .25 * sin(t * 1.1); } };
}

/* The scenes. Each says how much must be in the picture (wide, tall), and how it moves. The floor of
   the picture is y 0 at the surface; below it, 0 is the middle. */
function light(scene, sky, ground, strength, sun) {
  const all = new HemisphereLight(sky, ground, strength), lamp = new DirectionalLight('#fff0d6', sun); lamp.position.set(-9, 16, 24); scene.add(all, lamp);
  return { all, lamp };
}
// across the water and out of the picture, then again from the other side
function across(t, speed, start, half) { return ((t * speed + start) % 1) * half * 2 - half; }

const SCENES = {
  ship(scene) {
    const extra = plain ? { day: 1.1, night: .3 } : { day: 0, night: 0 };  // in place of the studio light
    const { all, lamp } = light(scene, '#ffffff', '#c9b79c', .75, 2.3), sea = waves(scene), vessel = ship(scene), clouds = sky(scene), pair = [dolphin(scene, 18.5, 0), dolphin(scene, -18.5, .45)];
    if (!plain) scene.environment = studio(renderer);
    lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.radius = 3; lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .03;
    Object.assign(lamp.shadow.camera, { left: -24, right: 24, top: 18, bottom: -8, near: 4, far: 70 });
    return {
      wide: 24, tall: 18.6, floor: true,
      colour() { const dark = night.matches; sea.colour(); vessel.colour(dark); clouds.opacity = dark ? .16 : 1; all.intensity = dark ? .25 + extra.night : .75 + extra.day; lamp.intensity = dark ? .5 : 2.3; scene.environmentIntensity = dark ? .2 : .55; },
      move(t, half, camera) {
        sea.move(t); vessel.move(t); for (const one of pair) one.move(t); vessel.g.position.y = 2.2 + .1 * sin(t * .9); vessel.g.rotation.z = .006 * sin(t * .7);
        // where the whole ship does not fit, the camera rolls slowly along it
        camera.position.x = max(0, SHIP / 2 + .8 - half) * sin(t * .13);
      },
    };
  },
  // a shoal in good order, and one who has somewhere else to be
  shoal(scene) {
    light(scene, '#d8f0ea', '#2a6a6c', 1.8, 1.6);
    const shoal = Array.from({ length: 21 }, (_, i) => { const f = fish(scene, COLOUR.pale, '#6fa7ab'); f.scale.setScalar(.62); f.at = [i % 7 * 2.5 - 7.5 - (floor(i / 7) % 2) * 1.25, 2.1 - floor(i / 7) * 2.1, -floor(i / 7)]; return f; });
    const other = fish(scene, COLOUR.yellow, COLOUR.ochre); other.scale.set(-.72, .72, .72);
    return { wide: 21, tall: 6.4, move(t, half) {
      const x = across(t, .022, .5, half + 11);
      shoal.forEach((f, i) => { f.position.set(f.at[0] + x + .1 * sin(t + i), f.at[1] + .1 * sin(t * 1.4 + i * .9), f.at[2]); f.tail.rotation.y = .5 * sin(t * 6 + i); });
      other.position.set(-across(t, .03, .36, half + 2), -1.05 + .1 * sin(t * 1.6), 2); other.tail.rotation.y = .5 * sin(t * 7);
    } };
  },
  submarine(scene) {
    light(scene, '#bfe0e6', '#16414e', 1.5, 1.4); const sub = submarine(scene);
    return { wide: 14, tall: 6, move(t, half) { sub.move(t); sub.g.position.set(across(t, .018, .47, half + 9), .2 + .18 * sin(t * .8), 0); sub.g.rotation.z = .03 * sin(t * .6); } };
  },
  // seven in a bow, the tallest in the middle
  jellyfish(scene) {
    light(scene, '#cfe0ea', '#1a3346', 1.1, .9);
    const all = Array.from({ length: 7 }, (_, i) => { const j = jelly(scene); j.g.scale.setScalar(1.05 - abs(i - 3) * .15); return j; });
    return { wide: 19, tall: 6.4, move(t, half) { const gap = min(3.6, half / 3.5); all.forEach((j, i) => { j.move(t + abs(i - 3) * .5); j.g.position.set((i - 3) * gap, 1.5 - abs(i - 3) * .35 + .22 * sin(t * .8 + abs(i - 3) * .7), -abs(i - 3)); }); } };
  },
  shark(scene) {
    light(scene, '#7fb0b8', '#0a1c26', 1.1, 1.1); const big = shark(scene), sub = submarine(scene); sub.g.scale.setScalar(.42);
    return { wide: 23, tall: 8.6, move(t, half) { big.move(t); big.g.position.set(1.5 * sin(t * .12), -.5 + .2 * sin(t * .5), 0); sub.move(t); sub.g.position.set(-min(half - 2, 9.5) + .5 * sin(t * .2), 3 + .15 * sin(t * .9), 3); } };
  },
};

/* The stage */
const canvas = document.getElementById('life'), SPARE = 160;  // drawn above and below the window, so a quick scroll shows no edge
let renderer, plain, stages = [], width, height, painted = '';  // plain: no graphics card, so no shadows and no studio light
let last = 0, slow = 0, tired = false;  // a machine that cannot keep up gets still pictures instead

function build(element) {
  const scene = new Scene(), camera = new PerspectiveCamera(16, 1, 1, 400);
  return { element, scene, camera, ...SCENES[element.dataset.scene](scene) };
}
function measure() {
  width = document.documentElement.clientWidth; height = innerHeight + 2 * SPARE;
  renderer.setPixelRatio(plain ? 1 : min(2, devicePixelRatio || 1)); renderer.setSize(width, height);
  for (const s of stages) {
    const b = s.element.getBoundingClientRect(); s.h = b.height;
    if (!s.h) continue;  // belongs to another cap
    const shape = b.width / b.height, seen = max(s.tall, s.wide / shape);
    s.top = b.top + scrollY; s.half = seen * shape / 2;
    s.camera.aspect = shape; s.camera.position.set(0, s.floor ? seen / 2 : 0, seen / 2 / tan(s.camera.fov * PI / 360)); s.camera.updateProjectionMatrix();
    s.colour?.();
  }
  painted = '';
}
const resting = () => still.matches || tired;
function show(now) {
  const t = resting() ? 0 : floor(now / 1000 * 12) / 12, mark = `${t} ${scrollY}`;
  if (mark === painted) return;
  painted = mark;
  const top = max(0, min(scrollY - SPARE, document.body.scrollHeight - height)), seen = stages.filter(s => s.h && s.top < scrollY + innerHeight + SPARE && s.top + s.h > scrollY - SPARE);
  canvas.style.transform = `translateY(${top}px)`;
  renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
  for (const s of seen) {
    const y = height - (s.top - top) - s.h;
    renderer.setViewport(0, y, width, s.h); renderer.setScissor(0, y, width, s.h);
    s.move(t, s.half, s.camera); renderer.render(s.scene, s.camera);
  }
}
function loop(now) {
  if (resting()) { show(now); return; }
  const wait = now - last; last = now;
  // a long wait is a tab that was hidden, not a slow machine
  if (wait > 90 && wait < 1500) slow += 1; else slow = max(0, slow - .25);
  tired = slow > 10;
  show(now); requestAnimationFrame(loop);
}
function refresh() { measure(); show(performance.now()); }
function begin() { refresh(); requestAnimationFrame(loop); }

renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.autoClear = false; renderer.setClearColor(0, 0); plain = tired = unaided(renderer); renderer.shadowMap.enabled = !plain;
stages = [...document.querySelectorAll('.scene')].map(build);
new ResizeObserver(refresh).observe(document.body);
addEventListener('resize', refresh);
addEventListener('scroll', () => { if (resting()) show(0); }, { passive: true });
night.addEventListener('change', refresh);
still.addEventListener('change', begin);
begin();
