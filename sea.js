// The sets: small models, lit and seen straight on, like the ones the film was shot with. Each .scene
// on the page is a box of its own, and one canvas behind the text draws those that are in sight.
// Everything moves twelve times a second, as if by hand.

import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide,
  ExtrudeGeometry, Group, HemisphereLight, LatheGeometry, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, PerspectiveCamera,
  Scene, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, WebGLRenderer,
} from './vendor/three-0.188.0.min.js';

const { sin, cos, abs, min, max, PI, floor, tan } = Math;
export const COLOUR = {
  white: '#f3eee0', cream: '#f0dfb8', yellow: '#f2c230', ochre: '#c99a3a', blue: '#a9cbd9', pale: '#cfe3e6', navy: '#1b3246', teal: '#2f7f79', mint: '#a9d3bf',
  pink: '#e5b3a8', wood: '#a8713f', dark: '#5e4030', brass: '#c08a3e', red: '#c5281c', black: '#15202a',
};
const still = matchMedia('(prefers-reduced-motion:reduce)'), night = matchMedia('(prefers-color-scheme:dark)');

/* Tools: a thing is made, painted, put in its place and handed back */
const paints = new Map();
function paint(colour, glow = 0, more = {}) {
  const key = colour + glow + JSON.stringify(more);
  if (!paints.has(key)) paints.set(key, new MeshStandardMaterial({ color: colour, roughness: .85, emissive: colour, emissiveIntensity: glow, ...more }));
  return paints.get(key);
}
function put(home, shape, material, x = 0, y = 0, z = 0) {
  const thing = new Mesh(shape, material);
  thing.position.set(x, y, z); thing.castShadow = thing.receiveShadow = true; home.add(thing);
  return thing;
}
function box(home, w, h, d, colour, x, y, z, glow) { return put(home, new BoxGeometry(w, h, d), paint(colour, glow), x, y, z); }
function rod(home, r, h, colour, x, y, z, glow, top = r) { return put(home, new CylinderGeometry(top, r, h, 20), paint(colour, glow), x, y, z); }
function ball(home, r, colour, x, y, z, glow) { return put(home, new SphereGeometry(r, 24, 18), paint(colour, glow), x, y, z); }
function slab(home, points, thick, colour, x = 0, y = 0, z = 0, glow = 0) {
  const shape = new Shape(points.map(([a, b]) => new Vector2(a, b)));
  return put(home, new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), paint(colour, glow), x, y, z);
}
function group(home, x = 0, y = 0, z = 0) { const g = new Group(); g.position.set(x, y, z); home.add(g); return g; }
function picture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  return map;
}
// a colour from the style sheet, as it is by day or by night
function tone(name) { canvas.style.color = `var(${name})`; return getComputedStyle(canvas).color; }

/* A member of the crew, one and a half units tall */
const LAMP = .3;
function sailor(home, x, y, z, skin = '#d9a27c', beard) {
  const g = group(home, x, y, z);
  for (const side of [-.13, .13]) { rod(g, .11, .5, COLOUR.blue, side, .3, 0, LAMP); box(g, .17, .1, .3, COLOUR.white, side, .05, .05, LAMP); }
  rod(g, .29, .62, COLOUR.blue, 0, .82, 0, LAMP, .21);
  g.arms = [-1, 1].map(side => { const arm = group(g, side * .25, 1.05, 0); rod(arm, .075, .5, COLOUR.blue, 0, -.22, 0, LAMP); ball(arm, .08, skin, 0, -.5, 0, LAMP); arm.rotation.z = side * .18; return arm; });
  ball(g, .22, skin, 0, 1.3, 0, LAMP);
  if (beard) ball(g, .17, COLOUR.white, 0, 1.2, .09, LAMP);
  put(g, new SphereGeometry(.235, 20, 12, 0, PI * 2, 0, PI / 2), paint(COLOUR.red, LAMP), 0, 1.36, 0).scale.y = 1.25;
  rod(g, .25, .12, COLOUR.red, 0, 1.38, 0, LAMP);
  return g;
}

/* The ship, cut in half */
const DECKS = [
  { y: 1.5, rooms: [[-11.9, 3.9, COLOUR.teal], [-7.7, 4.4, COLOUR.cream], [-3, 4.4, COLOUR.wood], [1.7, 4.4, COLOUR.mint], [6.4, 3.9, COLOUR.pink]] },
  { y: 4, rooms: [[-12.5, 4.5, COLOUR.pink], [-7.7, 4.4, COLOUR.mint], [-3, 6.1, COLOUR.yellow], [3.4, 4.4, COLOUR.blue], [8.1, 3.6, COLOUR.cream]] },
];
const ROOM = { high: 2.2, deep: 2.6 };

function ship(home) {
  const g = group(home), moving = [];
  const hull = new Shape();
  hull.moveTo(-12.6, 0); hull.lineTo(9.8, 0); hull.quadraticCurveTo(13.6, 1.4, 15.6, 7.5); hull.lineTo(13, 6.7); hull.lineTo(-14.6, 6.6); hull.quadraticCurveTo(-14.9, 2.4, -12.6, 0);
  for (const { y, rooms } of DECKS) for (const [x, w, wall] of rooms) {
    const hole = new Path(); hole.moveTo(x, y); hole.lineTo(x, y + ROOM.high); hole.lineTo(x + w, y + ROOM.high); hole.lineTo(x + w, y); hull.holes.push(hole);
    room(g, x, y, w, wall);
  }
  put(g, new ExtrudeGeometry(hull, { depth: .22, bevelEnabled: false }), paint(COLOUR.white, .06));
  box(g, 27, .16, 3, COLOUR.wood, -.9, 6.6, -1.4);

  // the wool store
  const shelf = group(g, -11.9, 1.5, -1.9);
  for (const y of [.75, 1.45]) box(shelf, 3.6, .07, .8, COLOUR.wood, 1.95, y, 0, LAMP);
  for (const y of [.25, 1.03, 1.73]) for (let i = 0; i < 7; i++) ball(shelf, .23, [COLOUR.red, COLOUR.red, COLOUR.cream][(i + floor(y * 2)) % 3], .5 + i * .49, y, .1, LAMP);
  // the bunks
  for (const x of [-7.4, -5.35]) for (const y of [1.75, 2.8]) { box(g, 1.8, .12, 1, COLOUR.wood, x + .9, y, -1.8, LAMP); box(g, 1.7, .2, .95, COLOUR.blue, x + .9, y + .15, -1.8, LAMP); box(g, .4, .17, .7, COLOUR.white, x + .3, y + .32, -1.7, LAMP); }
  // the engine
  const engine = group(g, -.8, 1.5, -1.5);
  box(engine, 3.2, .7, 1.1, COLOUR.navy, 0, .35, 0, LAMP);
  moving.push(...[-1.1, -.35, .4, 1.15].map((x, i) => { rod(engine, .24, .9, COLOUR.brass, x, 1.05, 0, LAMP); const top = rod(engine, .15, .3, COLOUR.white, x, 1.6, 0, LAMP); return t => { top.position.y = 1.6 + .13 * sin(t * 4 + i * PI / 2); }; }));
  // the galley
  box(g, 3.9, .85, .8, COLOUR.white, 3.9, 1.93, -2, LAMP); box(g, 4, .08, .9, COLOUR.navy, 3.9, 2.4, -2, LAMP);
  rod(g, .3, .35, COLOUR.brass, 3.1, 2.62, -1.9, LAMP); rod(g, .22, .3, COLOUR.teal, 4.8, 2.6, -1.9, LAMP);
  // the diving store: a copper helmet on a chest
  box(g, 1.3, .7, 1, COLOUR.wood, 8.9, 1.85, -1.7, LAMP); rod(g, .42, .22, COLOUR.brass, 8.9, 2.3, -1.6, LAMP); ball(g, .4, COLOUR.brass, 8.9, 2.7, -1.6, LAMP);
  put(g, new TorusGeometry(.18, .05, 10, 24), paint(COLOUR.cream, LAMP), 8.9, 2.72, -1.2); ball(g, .16, COLOUR.black, 8.9, 2.72, -1.32);
  // the cabin
  box(g, 2, .4, 1.1, COLOUR.wood, -11.2, 4.2, -1.8, LAMP); box(g, 1.9, .2, 1, COLOUR.yellow, -11.2, 4.5, -1.8, LAMP); frame(g, -11.2, 5.45, COLOUR.teal);
  // the laboratory: a tank with one fish
  box(g, 2.6, .8, .8, COLOUR.white, -5.9, 4.4, -1.9, LAMP); box(g, 1.7, .8, .5, COLOUR.teal, -5.9, 5.2, -1.9, .5);
  const guest = ball(g, .16, COLOUR.yellow, -5.9, 5.2, -1.6, .7); guest.scale.set(1.5, .8, .5); moving.push(t => { guest.position.x = -5.9 + .55 * sin(t * .8); });
  // the library, where somebody is always knitting
  const books = [COLOUR.navy, COLOUR.teal, COLOUR.cream, COLOUR.wood, COLOUR.blue];
  for (const y of [4.95, 5.6]) for (const from of [-2.7, 1.2]) { box(g, 1.6, .06, .5, COLOUR.dark, from + .8, y, -2.2, LAMP); for (let i = 0; i < 8; i++) box(g, .15, .36 + i * 3 % 4 * .04, .35, books[(i * 2 + y * 10) % 5 | 0], from + .16 + i * .185, y + .24, -2.2, LAMP); }
  box(g, 1.1, .3, .9, COLOUR.navy, .05, 4.35, -1.4, LAMP); box(g, 1.1, 1, .25, COLOUR.navy, .05, 4.8, -1.85, LAMP);
  const knitter = sailor(g, .05, 4.12, -1.1, '#b97a55'); knitter.scale.setScalar(.92);
  const piece = box(g, .34, .4, .1, COLOUR.red, .05, 4.72, -.72, LAMP);
  knitter.arms.forEach((arm, i) => { const side = i ? 1 : -1; moving.push(t => { arm.rotation.set(-1.1 + .1 * sin(t * 7 + i * PI), 0, -side * .35); }); });
  moving.push(t => { piece.rotation.z = .06 * sin(t * 7); });
  // the map room
  box(g, 2.2, .1, 1, COLOUR.wood, 5.6, 4.85, -1.6, LAMP); for (const x of [4.7, 6.5]) box(g, .1, .8, .8, COLOUR.wood, x, 4.42, -1.6, LAMP);
  box(g, 1.5, .03, .7, COLOUR.cream, 5.6, 4.92, -1.55, LAMP); frame(g, 5.6, 5.6, COLOUR.cream);
  rod(g, .22, 1, COLOUR.yellow, 9.9, 4.5, -1.8, LAMP); ball(g, .34, COLOUR.mint, 9.9, 5.3, -1.8, LAMP);

  // on deck: the bridge, a cabin, the funnel, the crane and the mast
  house(g, 1.6, 6.68, 6.6, COLOUR.blue); house(g, -5.2, 6.68, 4.2, COLOUR.cream);
  box(g, 7.4, .16, 3.2, COLOUR.white, 4.9, 9.1, -1.2); box(g, 4.8, .16, 3.2, COLOUR.white, -3.1, 9.1, -1.2);
  const wheel = put(g, new TorusGeometry(.36, .06, 8, 24), paint(COLOUR.wood, LAMP), 5.9, 7.6, -.9);
  moving.push(t => { wheel.rotation.z = .5 * sin(t * .5); });
  rod(g, .1, .7, COLOUR.brass, 5.9, 7, -1, LAMP);
  rod(g, .85, 2.3, COLOUR.yellow, -2.9, 10.3, -1.2, .05); rod(g, .87, .5, COLOUR.navy, -2.9, 10.9, -1.2);
  rod(g, .07, 4.6, COLOUR.white, 4.9, 11.4, -1.2); box(g, 2.2, .08, .08, COLOUR.white, 4.9, 12.2, -1.2);
  const flag = slab(g, [[0, 0], [0, .9], [-1.7, .45]], .04, COLOUR.yellow, 4.85, 12.7, -1.2, .1);
  moving.push(t => { flag.rotation.y = .35 * sin(t * 2.2); });
  rod(g, .12, 3.2, COLOUR.yellow, -11.6, 8.2, -1.2); rod(g, .08, 4.6, COLOUR.yellow, -13.1, 9.9, -1.2).rotation.z = 1.05;
  rail(g, -14.2, -5.6, 6.7); rail(g, 8.6, 14.2, 6.8);

  box(g, 1.6, .5, .9, COLOUR.wood, -3.1, 7, -1.7, LAMP); frame(g, -3.1, 8.2, COLOUR.navy);
  const captain = sailor(g, 5.2, 6.72, -1, '#e0b090', true), watch = sailor(g, 9.8, 6.72, -.7, '#8a563a'), deckhand = sailor(g, -8.6, 6.72, -.7, '#d9a27c');
  sailor(g, 2.9, 1.55, -1.1, '#8a563a'); sailor(g, -8.6, 4.05, -1, '#e0b090'); sailor(g, 7.3, 1.55, -1.1, '#c98e66');
  captain.arms[1].rotation.z = .9; watch.arms[1].rotation.set(-2.3, 0, -.3);
  // he goes to the crane and back, and stops to think at each end
  moving.push(t => { const way = max(-1, min(1, 1.6 * sin(t * .35))); deckhand.position.set(-8.6 + way * 1.8, 6.72 + (abs(way) < 1 ? .05 * abs(sin(t * 6)) : 0), -.7); });
  return { g, move(t) { moving.forEach(f => f(t)); } };
}
function room(home, x, y, w, wall) {
  const inside = put(home, new BoxGeometry(w + .1, ROOM.high + .1, ROOM.deep), paint(wall, .32, { side: BackSide }), x + w / 2, y + ROOM.high / 2, -ROOM.deep / 2);
  inside.castShadow = false;
  box(home, w, .08, ROOM.deep, COLOUR.dark, x + w / 2, y, -ROOM.deep / 2, LAMP);
  rod(home, .02, .35, COLOUR.dark, x + w / 2, y + ROOM.high - .17, -.9); put(home, new SphereGeometry(.13, 16, 12), paint('#ffe9b0', 1), x + w / 2, y + ROOM.high - .42, -.9).castShadow = false;
}
function house(home, x, y, w, wall) {
  room(home, x, y, w, wall);
  for (const post of [x, x + w]) box(home, .2, ROOM.high + .2, 2.8, COLOUR.white, post, y + 1.1, -1.2);
}
function frame(home, x, y, colour) { box(home, 1, .7, .06, COLOUR.wood, x, y, -2.5, LAMP); box(home, .82, .52, .06, colour, x, y, -2.46, LAMP); }
function rail(home, from, to, y) {
  for (const up of [.45, .85]) box(home, to - from, .05, .05, COLOUR.white, (from + to) / 2, y + up, .1);
  for (let x = from; x <= to + .01; x += (to - from) / 7) box(home, .05, .85, .05, COLOUR.white, x, y + .43, .1);
}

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

/* The animals and the submarine, all looking to the right */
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
  const g = group(home);
  put(g, new CapsuleGeometry(.8, 2.6, 12, 28), paint(COLOUR.yellow, .16)).rotation.z = PI / 2;
  box(g, 3.6, .09, 1.64, COLOUR.white, 0, -.1, 0, .2); box(g, 1.1, .7, .7, COLOUR.yellow, -.1, 1, 0, .16); box(g, 1.3, .1, .9, COLOUR.ochre, -.1, 1.38, 0, .16);
  rod(g, .05, .7, COLOUR.ochre, .1, 1.75, 0, .1); box(g, .3, .1, .1, COLOUR.ochre, .2, 2.08, 0, .1);
  for (const x of [-1, -.1, .8]) { rod(g, .27, .1, COLOUR.navy, x, .28, .72).rotation.x = PI / 2 - .3; rod(g, .19, .12, '#ffe2a0', x, .29, .74, 1).rotation.x = PI / 2 - .3; }
  for (const x of [-1, 1]) box(g, .1, .5, .9, COLOUR.navy, x, -.95, 0); for (const z of [-.45, .45]) rod(g, .07, 3.4, COLOUR.navy, 0, -1.2, z).rotation.z = PI / 2;
  slab(g, [[-1.7, 0], [-2.6, .75], [-2.35, 0], [-2.6, -.75]], .08, COLOUR.ochre, 0, 0, -.04, .1);
  const screw = group(g, -2.6, 0, 0); box(screw, .06, 1, .18, COLOUR.white, 0, 0, 0, .2); box(screw, .06, .18, 1, COLOUR.white, 0, 0, 0, .2);
  ball(g, .17, '#fff2c8', 2.05, -.25, .2, 1);
  const beam = put(g, new ConeGeometry(1.5, 7, 32, 1, true), new MeshBasicMaterial({ map: picture(4, 64, c => { const fade = c.createLinearGradient(0, 0, 0, 64); fade.addColorStop(0, 'rgba(255,238,180,.42)'); fade.addColorStop(1, 'rgba(255,238,180,0)'); c.fillStyle = fade; c.fillRect(0, 0, 4, 64); }), transparent: true, depthWrite: false, side: BackSide }), 5.6, -.6, .2);
  beam.rotation.z = PI / 2 - .1; beam.castShadow = beam.receiveShadow = false;
  return { g, move(t) { screw.rotation.x = t * 5; } };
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
    const { all, lamp } = light(scene, '#ffffff', '#c9b79c', 1.7, 1.9), sea = waves(scene), vessel = ship(scene);
    lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.radius = 3; lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .03;
    Object.assign(lamp.shadow.camera, { left: -19, right: 19, top: 15, bottom: -8, near: 4, far: 60 });
    return {
      wide: 33, tall: 17.4, floor: true,
      colour() { sea.colour(); all.intensity = night.matches ? .5 : 1.7; lamp.intensity = night.matches ? .35 : 1.9; },
      move(t) { sea.move(t); vessel.move(t); vessel.g.position.y = 2.5 + .1 * sin(t * .9); vessel.g.rotation.z = .006 * sin(t * .7); },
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
let renderer, stages = [], width, height, painted = '';
let last = 0, slow = 0, tired = false;  // a machine that cannot keep up gets still pictures instead

function build(element) {
  const scene = new Scene(), camera = new PerspectiveCamera(16, 1, 1, 400);
  return { element, scene, camera, ...SCENES[element.dataset.scene](scene) };
}
function measure() {
  width = document.documentElement.clientWidth; height = innerHeight + 2 * SPARE;
  renderer.setPixelRatio(min(2, devicePixelRatio || 1)); renderer.setSize(width, height);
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
    s.move(t, s.half); renderer.render(s.scene, s.camera);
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
renderer.autoClear = false; renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true;
stages = [...document.querySelectorAll('.scene')].map(build);
new ResizeObserver(refresh).observe(document.body);
addEventListener('resize', refresh);
addEventListener('scroll', () => { if (resting()) show(0); }, { passive: true });
night.addEventListener('change', refresh);
still.addEventListener('change', begin);
begin();
