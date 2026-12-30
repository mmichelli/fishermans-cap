// The ship: a small minesweeper that somebody has done up, with a high bow, a low working deck at the
// back, and a piece of the side cut away so that you can see everybody at home.
import { BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Mesh, MeshStandardMaterial, Path, PlaneGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, CapsuleGeometry, Vector2, Vector3 } from './vendor/three-0.188.0.min.js';
import { ball, box, COLOUR as C, group, melt, paint, picture, put, rod, slab, submarineHull } from './models.js';

const { sin, cos, abs, min, max, PI } = Math;
export const SHIP = 40;  // from end to end
const GLOW = .28;  // how much the lamps light up what stands in a room
const FORE = 9.6, AFT = -14.2, LOW = 1.35, UPPER = 4.1, MAIN = 6.95, BRIDGE = 9.75, HIGH = 2.35, DEEP = 3;
const ROOMS = [
  { what: wool, x: -13.7, y: LOW, w: 4.3 }, { what: divers, x: -9.1, y: LOW, w: 4.3 }, { what: engine, x: -4.5, y: LOW, w: 5 }, { what: sauna, x: .8, y: LOW, w: 4 }, { what: galley, x: 5.1, y: LOW, w: 4 },
  { what: laboratory, x: -5.9, y: UPPER, w: 4.4 }, { what: library, x: -1.2, y: UPPER, w: 6 }, { what: editing, x: 5.1, y: UPPER, w: 4 },
];

/* The hull. The line of the deck, and how the side bends in towards both ends. */
const ease = (v, a, b) => { const u = min(1, max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
const sheer = x => 4.75 + .55 * max(0, (-x - 12) / 8) ** 2 + ease(x, -8.6, -6.6) * (2.45 + 3 * max(0, (x - 2) / 18) ** 2);
const stem = y => 14.6 + 5.4 * (max(0, y) / 10.2) ** .8, tail = y => -17.4 - 2 * ease(y, 0, 5);
function side(x, y) {
  if (x > FORE) return -4.2 * (min(1, (x - FORE) / (stem(y) - FORE))) ** 2.1;
  if (x < AFT) return -3.4 * (min(1, (AFT - x) / (AFT - tail(y)))) ** 2.4;
  return 0;
}
// painted in one piece, so that planks, bands and rust run on from stern to bow
const LONG = 42, TALL = 10.6;
const coat = picture(2048, 517, c => {
  const u = 2048 / LONG, X = x => (x + LONG / 2) * u, Y = y => 517 - y * u, band = (y1, y2, colour) => { c.fillStyle = colour; c.fillRect(0, Y(y2), 2048, (y2 - y1) * u); };
  band(0, TALL, C.white);
  // aquamarine up to a line that rises a little towards the bow
  c.fillStyle = C.aqua; c.beginPath(); c.moveTo(0, 517); for (let x = -21; x <= 21; x += .25) c.lineTo(X(x), Y(min(sheer(x) - .6, 4.2 + .0045 * max(0, x) ** 2))); c.lineTo(2048, 517); c.fill();
  // the plates follow the deck
  for (let n = 1; n < 9; n++) { c.strokeStyle = '#1b324618'; c.lineWidth = 1.6; c.beginPath(); for (let x = -21; x <= 21; x += .5) c.lineTo(X(x), Y(sheer(x) * n / 9)); c.stroke(); }
  // where the side is cut away you see how thick it is
  c.fillStyle = C.white; c.strokeStyle = '#7f979c'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(X(-14), Y(1.05)); c.lineTo(X(9.4), Y(1.05)); c.lineTo(X(9.4), Y(6.64)); c.lineTo(X(-6.2), Y(6.64)); c.lineTo(X(-6.2), Y(3.98)); c.lineTo(X(-14), Y(3.98)); c.closePath(); c.fill(); c.stroke();
  // rust where the water runs off
  for (const [x, y, long] of [[11, 5.55, 1], [12.7, 5.75, 1.2], [14.4, 6.05, .9], [15.6, 6.9, 1.6], [-15.4, 2.55, .9]]) { const g = c.createLinearGradient(0, Y(y), 0, Y(y - long)); g.addColorStop(0, '#b0703a55'); g.addColorStop(1, '#b0703a00'); c.fillStyle = g; c.beginPath(); c.moveTo(X(x) - 9, Y(y)); c.lineTo(X(x) + 9, Y(y)); c.lineTo(X(x) + 2, Y(y - long)); c.lineTo(X(x) - 2, Y(y - long)); c.fill(); }
  c.fillStyle = C.white; c.font = `700 ${1.35 * u}px Jost, Futura, sans-serif`; c.textAlign = 'center'; c.fillText('62', X(12.4), Y(2.75));
});
coat.repeat.set(1 / LONG, 1 / TALL); coat.offset.set(.5, 0);
const HULL = new MeshStandardMaterial({ map: coat, roughness: .55 });

// one end of the hull, from where the side is flat to the outermost edge
function end(home, from, edge) {
  const N = 40, M = 22, places = [], uvs = [], faces = [], right = from > 0;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    let y = j / M * sheer(from), x = from;
    for (let k = 0; k < 12; k++) { x = from + (edge(y) - from) * i / N; y = j / M * sheer(x); }
    places.push(x, y, side(x, y) + .3); uvs.push(x, y);
    if (i && j) { const n = i * (M + 1) + j, m = n - M - 1; if (right) faces.push(m - 1, n - 1, m, n - 1, n, m); else faces.push(m - 1, m, n - 1, n - 1, m, n); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(places), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); g.setIndex(faces); g.computeVertexNormals();
  put(home, g, HULL);
  // the rail on top
  const line = Array.from({ length: 25 }, (_, i) => { let x = from; for (let k = 0; k < 12; k++) x = from + (edge(sheer(x)) - from) * i / 24; return new Vector3(x, sheer(x), side(x, sheer(x)) + .3); });
  put(home, new TubeGeometry(new CatmullRomCurve3(line), 40, .11, 8), paint(C.wood));
}
function hull(home) {
  const shape = new Shape(); shape.moveTo(AFT, 0); shape.lineTo(FORE, 0); for (let x = FORE; x >= AFT; x -= .2) shape.lineTo(x, sheer(x)); shape.lineTo(AFT, 0);
  for (const { x, y, w } of ROOMS) shape.holes.push(hole(x, y, w, HIGH, .16));
  const plate = new Mesh(new ExtrudeGeometry(shape, { depth: .3, bevelEnabled: false }), [HULL, paint(C.white)]); plate.castShadow = plate.receiveShadow = true; home.add(plate);
  end(home, FORE, stem); end(home, AFT, tail);
  const rail = Array.from({ length: 60 }, (_, i) => { const x = AFT + (FORE - AFT) * i / 59; return new Vector3(x, sheer(x), .3); });
  put(home, new TubeGeometry(new CatmullRomCurve3(rail), 120, .11, 8), paint(C.wood));
  planks(home, -6.6, FORE, stem, MAIN); planks(home, -6.6, AFT, tail, UPPER + .09);
  // the step between the two decks
  box(home, .2, 2.9, 5, C.white, -6.5, 5.5, -2.8);
  for (const [x, y] of [[11, 5.9], [12.7, 6.1], [14.4, 6.4], [-15.4, 2.9]]) porthole(home, x, y, side(x, y) + .34, x > 0 ? .32 : -.25);
  anchor(home, 15.8, 7.9, side(15.8, 7.9) + .5);
}
// a deck between the two sides of the ship, out to where they meet
function planks(home, from, flat, edge, y) {
  const deck = new Shape(), far = -2 * abs(side(edge(y), y)); deck.moveTo(from, 0); deck.lineTo(flat, 0);
  for (let i = 1; i <= 16; i++) { const x = flat + (edge(y) - flat) * i / 16; deck.lineTo(x, side(x, y) - .05); }
  for (let i = 15; i >= 0; i--) { const x = flat + (edge(y) - flat) * i / 16; deck.lineTo(x, far - side(x, y) + .05); }
  deck.lineTo(from, far); put(home, new ExtrudeGeometry(deck, { depth: .14, bevelEnabled: false }), paint(C.wood), 0, y, 0).rotation.x = PI / 2;
}
function hole(x, y, w, h, r) {
  const p = new Path(); p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  return p;
}
const BRASS = paint(C.brass, .06, { metalness: .75, roughness: .32 }), COPPER = paint('#b8703f', .08, { metalness: .7, roughness: .35 });
function porthole(home, x, y, z, turn = 0, r = .3) {
  const g = group(home, x, y, z); g.rotation.y = turn;
  put(g, new TorusGeometry(r, .065, 10, 28), BRASS); put(g, new CylinderGeometry(r, r, .05, 28), paint('#ffe2a0', .9)).rotation.x = PI / 2;
}
function anchor(home, x, y, z) {
  const g = group(home, x, y, z); g.rotation.set(0, .5, .12); g.scale.setScalar(.8);
  rod(g, .07, 1.3, C.navy, 0, -.5, 0); put(g, new TorusGeometry(.14, .045, 8, 20), paint(C.navy), 0, .25, 0); box(g, .7, .1, .1, C.navy, 0, 0, 0);
  put(g, new TorusGeometry(.5, .07, 8, 24, PI), paint(C.navy), 0, -.65, 0).rotation.z = PI;
}

/* A room: papered at the back, a floor of boards, and one lamp */
const PAPER = {
  tiles: (c, a) => { c.strokeStyle = a; c.lineWidth = 2; for (let x = 0; x < 512; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); } for (let y = 0; y < 256; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke(); } },
  boards: (c, a) => { c.fillStyle = a; for (let x = 0; x < 512; x += 38) c.fillRect(x, 0, 2.5, 256); },
  plates: (c, a) => { c.fillStyle = a; for (let x = 0; x < 512; x += 128) { c.fillRect(x, 0, 3, 256); for (let y = 8; y < 256; y += 20) { c.beginPath(); c.arc(x + 10, y, 2.4, 0, 7); c.arc(x - 8, y, 2.4, 0, 7); c.fill(); } } },
};
function papered(wall, pattern, line, panel) {
  return picture(512, 256, c => {
    c.fillStyle = wall; c.fillRect(0, 0, 512, 256); PAPER[pattern](c, line);
    if (panel) { c.fillStyle = panel; c.fillRect(0, 176, 512, 80); c.fillStyle = '#0002'; for (let x = 0; x < 512; x += 64) c.fillRect(x, 184, 2, 66); c.fillStyle = '#fff5'; c.fillRect(0, 172, 512, 5); }
    // the light from the lamp, and dark corners
    const pool = c.createRadialGradient(256, 40, 10, 256, 80, 330); pool.addColorStop(0, '#fff3c866'); pool.addColorStop(.45, '#fff3c800'); pool.addColorStop(1, '#1b1a2a66'); c.fillStyle = pool; c.fillRect(0, 0, 512, 256);
  });
}
const FLOOR = picture(256, 128, c => { c.fillStyle = '#8a5a35'; c.fillRect(0, 0, 256, 128); for (let x = 0; x < 256; x += 16) { c.fillStyle = x % 48 ? '#7a4d2c' : '#94643d'; c.fillRect(x, 0, 14, 128); } });
const LOOKS = {
  wool: [C.teal, 'boards', '#256a64', null], divers: ['#dfe3d2', 'plates', '#b9c2b2', null], engine: ['#cfa468', 'plates', '#93683a', '#6d4a30'], sauna: ['#3f7fae', 'tiles', '#ffffff66', null], galley: [C.mint, 'tiles', '#ffffff88', null],
  laboratory: ['#bfe0d8', 'tiles', '#8fc4bb', null], library: ['#dcb765', 'boards', '#c39c4b', '#7a4a28'], editing: [C.cream, 'boards', '#d9c08c', C.wood], radio: ['#a9d2dc', 'boards', '#84b7c4', C.navy], mess: [C.cream, 'boards', '#dcc38e', C.teal], bridge: ['#efe6cf', 'boards', '#d3c6a4', C.wood],
};
function room(home, x, y, w, kind) {
  const [wall, pattern, line, panel] = LOOKS[kind], mid = x + w / 2, z = -DEEP, map = papered(wall, pattern, line, panel), lit = more => new MeshStandardMaterial({ roughness: .9, emissive: '#ffffff', ...more });
  const flat = (width, height, material, px, py, pz, rx = 0, ry = 0) => { const m = put(home, new PlaneGeometry(width, height), material, px, py, pz); m.rotation.set(rx, ry, 0); m.castShadow = false; return m; };
  flat(w, HIGH, lit({ map, emissiveMap: map, emissiveIntensity: .3 }), mid, y + HIGH / 2, z);
  const plain = paint(wall, .16, { roughness: .9 });
  flat(DEEP, HIGH, plain, x, y + HIGH / 2, z / 2, 0, PI / 2); flat(DEEP, HIGH, plain, x + w, y + HIGH / 2, z / 2, 0, -PI / 2); flat(w, DEEP, paint(C.white, .12), mid, y + HIGH, z / 2, PI / 2);
  flat(w, DEEP, lit({ map: FLOOR, emissiveMap: FLOOR, emissiveIntensity: .16 }), mid, y + .01, z / 2, -PI / 2);
  // bare bulbs along the ceiling
  const bulbs = Math.round(w / 1.4); for (let i = 0; i < bulbs; i++) { const at = x + w * (i + .5) / bulbs; rod(home, .035, .16, C.brass, at, y + HIGH - .08, -1.3).castShadow = false; ball(home, .085, '#ffe6ac', at, y + HIGH - .23, -1.3, 1.2).castShadow = false; }
}

/* The crew: pale blue overalls and a red cap. "pose" turns the arms, [left, right], [forward, out]. */
function sailor(home, x, y, z, { skin = '#d9a27c', beard, turn = 0, pose = [[0, .12], [0, .12]], sit, cloth: colour = '#8fc6e0', plain } = {}) {
  const g = group(home, x, y, z), cloth = paint(colour, .1), face = paint(skin, .12, { roughness: .7 }), limb = (r, long) => new CapsuleGeometry(r, long, 6, 14); g.rotation.y = turn;
  for (const s of [-1, 1]) {
    const leg = group(g, s * .115, .72, 0); put(leg, limb(.095, sit ? .3 : .46), cloth, 0, sit ? 0 : -.3, sit ? .2 : 0).rotation.x = sit ? PI / 2 : 0;
    if (sit) put(leg, limb(.085, .36), cloth, 0, -.28, .42);
    const shoe = put(leg, limb(.075, .14), paint(C.white, .1), 0, -.66, sit ? .5 : .06); shoe.rotation.x = PI / 2;
  }
  put(g, new LatheGeometry([[0, .62], [.2, .64], [.235, .8], [.215, 1], [.245, 1.16], [.2, 1.27], [.08, 1.33], [0, 1.34]].map(p => new Vector2(...p)), 22), cloth).scale.z = .78;
  if (!plain) box(g, .055, .6, .02, '#2a7fae', 0, .97, .18, .1).rotation.x = -.02;
  g.arms = [-1, 1].map((s, i) => {
    const arm = group(g, s * .255, 1.2, 0), [ahead, out] = pose[i]; put(arm, limb(.066, .2), cloth, 0, -.14, 0); if (!plain) box(arm, .02, .24, .05, '#2a7fae', s * .06, -.12, 0, .1);
    const fore = group(arm, 0, -.3, 0); put(fore, limb(.058, .18), cloth, 0, -.11, 0); put(fore, new SphereGeometry(.068, 14, 10), face, 0, -.27, 0); arm.fore = fore;
    arm.rotation.set(-ahead, 0, s * out); fore.rotation.x = -min(1.2, ahead * .8); return arm;
  });
  rod(g, .07, .12, skin, 0, 1.36, 0, .12);
  put(g, new SphereGeometry(.175, 24, 18), face, 0, 1.53, 0).scale.set(.95, 1.12, .98); put(g, new SphereGeometry(.034, 10, 8), face, 0, 1.51, .175);
  for (const s of [-1, 1]) { put(g, new SphereGeometry(.02, 8, 8), paint(C.black), s * .062, 1.56, .162); put(g, new SphereGeometry(.036, 8, 8), face, s * .17, 1.52, 0); }
  if (beard) { const b = put(g, new SphereGeometry(.15, 18, 12, 0, PI * 2, PI * .45, PI * .55), paint(C.white, .12), 0, 1.5, .035); b.scale.set(1.08, 1.25, 1.02); }
  // the cap, with its cuff
  put(g, new LatheGeometry([[0, .3], [.07, .295], [.135, .25], [.172, .15], [.18, .06], [.198, .11], [.205, .02], [.185, 0]].map(p => new Vector2(...p)), 24), paint(C.red, .14, { roughness: 1 }), 0, 1.585, -.01).rotation.x = -.1;
  return g;
}

/* What is in the rooms. x is the left wall and y the floor. */
const legs = (g, x, y, z, w, d, h, colour) => { for (const a of [-1, 1]) for (const b of [-1, 1]) box(g, .07, h, .07, colour, x + a * (w / 2 - .08), y + h / 2, z + b * (d / 2 - .08), GLOW); };
function table(g, x, y, z, w, d, h, colour) { box(g, w, .07, d, colour, x, y + h, z, GLOW); legs(g, x, y, z, w, d, h, C.dark); }
function frame(g, x, y, w, h, colour, z = -DEEP + .04) { box(g, w, h, .05, C.wood, x, y, z, GLOW); box(g, w - .14, h - .14, .05, colour, x, y, z + .02, GLOW); }
function wool(g, x, y, w) {
  const hues = [C.red, C.red, C.cream, C.red, C.white, C.red, C.red];
  for (let row = 0; row < 4; row++) { box(g, w - .3, .05, .62, C.wood, x + w / 2, y + .08 + row * .55, -2.6, GLOW); for (let i = 0; i < 9; i++) ball(g, .19, hues[(i * 3 + row * 2) % 7], x + .42 + i * .43, y + .3 + row * .55, -2.5, GLOW); }
  for (const a of [.12, w / 2, w - .12]) box(g, .06, 2.15, .64, C.dark, x + a, y + 1.08, -2.6, GLOW);
  rod(g, .42, .5, C.wood, x + 3.2, y + .25, -1.2, GLOW, .5); for (const [a, b, c] of [[-.2, .1, C.red], [.2, 0, C.red], [0, .25, C.cream]]) ball(g, .21, c, x + 3.2 + a, y + .58 + b * .6, -1.2 + b, GLOW);
}
const SUIT = ['#86b3c4', '#5f94ab'];
function divers(g, x, y, w) {
  for (let i = 0; i < 3; i++) {  // suits on their hooks
    const a = x + .7 + i * .8; rod(g, .03, .2, C.brass, a, y + 2.05, -2.8, GLOW); put(g, new LatheGeometry([[.12, 0], [.3, .1], [.26, .8], [.3, 1.1], [.1, 1.25]].map(p => new Vector2(...p)), 16), paint(SUIT[i % 2], .2), a, y + .7, -2.6).scale.z = .5;
    for (const s of [-1, 1]) { rod(g, .1, .7, SUIT[i % 2], a + s * .13, y + .45, -2.6, .2); rod(g, .07, .8, SUIT[i % 2], a + s * .34, y + 1.4, -2.6, .2).rotation.z = s * .12; }
  }
  box(g, 1.2, .55, .9, C.wood, x + 3.4, y + .28, -1.7, GLOW); helmet(g, x + 3.4, y + .56, -1.7);
}
function helmet(home, x, y, z) {
  const g = group(home, x, y, z); put(g, new LatheGeometry([[.5, 0], [.48, .1], [.3, .2], [.28, .3]].map(p => new Vector2(...p)), 28), COPPER); put(g, new SphereGeometry(.38, 28, 20), COPPER, 0, .6, 0);
  for (const [a, r] of [[0, .17], [-1.1, .13], [1.1, .13]]) { const w = group(g, 0, .6, 0); w.rotation.y = a; put(w, new TorusGeometry(r, .035, 8, 24), BRASS, 0, 0, .37); put(w, new CylinderGeometry(r, r, .04, 24), paint(C.black, 0, { roughness: .2 }), 0, 0, .34).rotation.x = PI / 2; }
}
function engine(g, x, y, w, moving) {
  const block = group(g, x + w / 2, y, -1.9); box(block, 3.9, .62, 1.2, C.navy, 0, .31, 0, .1); box(block, 4.1, .08, 1.3, C.yellow, 0, .64, 0, GLOW);
  for (let i = 0; i < 5; i++) {
    const a = -1.5 + i * .75; put(block, new CylinderGeometry(.27, .27, .72, 24), BRASS, a, 1.04, 0); for (const h of [.8, 1.04, 1.28]) rod(block, .3, .05, C.teal, a, h, 0, .1);
    const top = group(block, a, 1.5, 0); rod(top, .1, .34, C.white, 0, 0, 0, GLOW); ball(top, .12, C.white, 0, .2, 0, GLOW); moving.push({ thing: top, go: t => { top.position.y = 1.5 + .11 * sin(t * 4 + i * 1.26); } });
  }
  for (const [h, c] of [[2.18, C.cream], [2, C.mint]]) rod(g, .06, w, c, x + w / 2, y + h, -2.7, GLOW).rotation.z = PI / 2;
  const dial = group(g, x + .55, y + 1.45, -DEEP + .06); put(dial, new CylinderGeometry(.24, .24, .06, 24), paint(C.white, .4)).rotation.x = PI / 2; put(dial, new TorusGeometry(.24, .035, 8, 24), BRASS);
  const hand = box(dial, .02, .18, .02, C.black, 0, .05, .05); moving.push({ thing: hand, go: t => { hand.rotation.z = .5 * sin(t * 1.3); } });
}
function sauna(g, x, y, w) {
  for (const [h, z, d] of [[.3, -1.75, .7], [.62, -2.4, .8]]) { box(g, w - 1.2, .09, d, C.wood, x + w / 2 + .5, y + h, z, GLOW); box(g, w - 1.3, h, .06, '#8a5a35', x + w / 2 + .5, y + h / 2, z + d / 2 - .1, .16); }
  box(g, .62, .8, .6, C.navy, x + .55, y + .4, -2.4, .1); for (const [a, b] of [[-.18, 0], [.05, .08], [.2, -.02], [-.02, -.05]]) ball(g, .13, '#8b8f8c', x + .55 + a, y + .86 + b, -2.35, .15);
  rod(g, .16, .28, C.wood, x + 1.05, y + .14, -1.3, GLOW, .2);
  for (const [a, skin, turn] of [[1.85, '#e0b090', .25], [3.1, '#8a563a', -.25]]) sailor(g, x + a, y + .02, -2.15, { skin, turn, sit: true, cloth: C.mint, plain: true, pose: [[.6, 0], [.6, 0]] });
}
function galley(g, x, y, w) {
  box(g, w - .3, .8, .7, C.white, x + w / 2, y + .4, -2.6, GLOW); box(g, w - .2, .07, .8, C.navy, x + w / 2, y + .83, -2.6, .1); for (let i = 0; i < 4; i++) { box(g, .78, .56, .03, C.mint, x + .62 + i * .92, y + .42, -2.24, GLOW); ball(g, .035, C.brass, x + .9 + i * .92, y + .5, -2.2, GLOW); }
  put(g, new CylinderGeometry(.24, .24, .3, 24), COPPER, x + 1, y + 1.02, -2.55); put(g, new CylinderGeometry(.17, .17, .22, 24), COPPER, x + 1.6, y + .98, -2.5);
  rod(g, .02, w - 1, C.brass, x + w / 2, y + 1.75, -2.85, GLOW).rotation.z = PI / 2; for (let i = 0; i < 5; i++) { const a = x + .8 + i * .6; put(g, new CylinderGeometry(.17 - i * .015, .17 - i * .015, .05, 20), COPPER, a, y + 1.42, -2.82).rotation.x = PI / 2; rod(g, .015, .22, C.dark, a, y + 1.65, -2.82); }
  sailor(g, x + 2.75, y, -1.5, { skin: '#8a563a', turn: -.5, pose: [[1.1, .1], [.9, .1]] });
}
function laboratory(g, x, y, w, moving) {
  box(g, 2.6, .7, .8, C.white, x + 1.6, y + .35, -2.4, GLOW); box(g, 2.7, .07, .9, C.teal, x + 1.6, y + .73, -2.4, GLOW);
  box(g, 1.9, .85, .55, '#5fb3b0', x + 1.6, y + 1.2, -2.4, .55).castShadow = false; for (const h of [.78, 1.64]) box(g, 1.98, .06, .62, C.brass, x + 1.6, y + h, -2.4, GLOW);
  for (let i = 0; i < 3; i++) { const f = group(g, x + 1.6, y + 1.05 + i * .2, -2.08), c = [C.yellow, C.pink, C.white][i]; ball(f, .09, c, 0, 0, 0, .6).scale.set(1.5, .8, .5); slab(f, [[-.1, 0], [-.24, .09], [-.24, -.09]], .02, c, 0, 0, 0, .6); moving.push({ thing: f, go: t => { const way = t * (.5 + i * .13) + i * 2; f.position.x = x + 1.6 + .68 * sin(way); f.rotation.y = cos(way) > 0 ? 0 : PI; } }); }
  for (let i = 0; i < 4; i++) { const c = [C.teal, C.yellow, C.pink, C.cream][i]; rod(g, .08, .26, c, x + 3.35 + i * .24, y + 1.52, -2.8, .4); } box(g, 1.1, .05, .3, C.wood, x + 3.7, y + 1.36, -2.8, GLOW);
  sailor(g, x + 3.45, y, -1.5, { skin: '#e0b090', turn: -.7, pose: [[.7, .1], [1.2, .1]] });
}
function library(g, x, y, w, moving) {
  const hues = [C.navy, C.teal, C.cream, C.wood, C.blue, C.white, C.ochre];
  for (const from of [.15, w - 2.05]) { box(g, 1.9, 2.1, .1, C.dark, x + from + .95, y + 1.05, -2.92, .1); for (let row = 0; row < 4; row++) { box(g, 1.9, .05, .4, C.wood, x + from + .95, y + .06 + row * .52, -2.7, GLOW); for (let i = 0; i < 13; i++) box(g, .1 + i * 7 % 3 * .012, .3 + (i * 5 + row) % 4 * .035, .28, hues[(i * 3 + row * 2 + (from > 1)) % 7], x + from + .14 + i * .135, y + .25 + row * .52, -2.7, GLOW); } }
  frame(g, x + w / 2, y + 1.68, 1.15, .72, '#5b93a5'); slab(g, [[-.35, 0], [.35, 0], [.25, -.12], [-.25, -.12]], .02, C.white, x + w / 2, y + 1.6, -2.92, GLOW); slab(g, [[-.02, .02], [-.02, .3], [.22, .05]], .02, C.white, x + w / 2, y + 1.6, -2.92, GLOW);
  // the armchair, where somebody is always knitting
  const a = x + w / 2, green = C.teal; put(g, new CapsuleGeometry(.3, .5, 8, 18), paint(green, .16), a, y + 1.02, -2.05).scale.set(1.35, 1, .6); box(g, 1, .34, .8, green, a, y + .4, -1.75, .16); for (const s of [-1, 1]) put(g, new CapsuleGeometry(.13, .55, 6, 14), paint(green, .16), a + s * .53, y + .62, -1.7).rotation.x = PI / 2;
  const knitter = sailor(g, a, y - .1, -1.72, { skin: '#b97a55', sit: true, pose: [[.75, -.1], [.75, -.1]] }), piece = group(g, a, y + .92, -1.22); box(piece, .3, .34, .05, C.red, 0, -.12, 0, GLOW); for (const s of [-1, 1]) rod(piece, .014, .5, C.cream, s * .06, .07, .03, .4).rotation.z = s * 1.1;
  knitter.arms.forEach((arm, i) => moving.push({ thing: arm, go: t => { arm.fore.rotation.x = -1 + .16 * sin(t * 7 + i * PI); } })); moving.push({ thing: piece, go: t => { piece.rotation.z = .07 * sin(t * 7); } });
  ball(g, .16, C.red, a + .95, y + .17, -1.1, GLOW); rod(g, .02, 1.5, C.brass, a - 1, y + .75, -1.8, GLOW); rod(g, .2, .22, C.cream, a - 1, y + 1.55, -1.8, .7, .1);
}
function editing(g, x, y, w, moving) {
  for (const h of [1.35, 1.95]) { box(g, 1.5, .05, .4, C.wood, x + .95, y + h, -2.75, GLOW); for (let i = 0; i < 4; i++) { put(g, new CylinderGeometry(.19, .19, .07, 20), paint([C.navy, C.aqua, C.yellow, C.white][(i + (h > 1.5)) % 4], GLOW), x + .4 + i * .36, y + h + .22, -2.7).rotation.x = PI / 2; } }
  table(g, x + 2.3, y, -2.1, 3, .8, .74, C.wood);
  // the film runs from one reel to the other, past the picture
  box(g, 1.1, .72, .12, C.navy, x + 2.85, y + 1.5, -2.5, .1); box(g, .96, .58, .03, C.aqua, x + 2.85, y + 1.5, -2.42, .8); const whale = group(g, x + 2.85, y + 1.5, -2.39); ball(whale, .1, C.white, 0, 0, 0, .8).scale.set(1.7, .6, .2); slab(whale, [[-.12, 0], [-.26, .08], [-.26, -.08]], .02, C.white, 0, 0, 0, .8); moving.push({ thing: whale, go: t => { whale.position.x = x + 2.85 + .24 * sin(t * .7); } });
  for (const a of [2.2, 3.5]) { const reel = group(g, x + a, y + 1.02, -1.95); put(reel, new TorusGeometry(.2, .035, 8, 24), BRASS); for (let i = 0; i < 3; i++) rod(reel, .02, .38, C.brass, 0, 0, 0, GLOW).rotation.z = i * PI / 3; moving.push({ thing: reel, go: t => { reel.rotation.z = -t * 1.5; } }); }
  sailor(g, x + 1.15, y - .1, -1.7, { skin: '#c98e66', turn: .7, sit: true, pose: [[1, 0], [1.1, 0]] }); box(g, .5, .5, .5, C.navy, x + 1.1, y + .28, -1.85, .12);
}
function mess(g, x, y, w) {
  table(g, x + w / 2, y, -1.9, 2.2, .9, .78, C.white); for (let i = 0; i < 3; i++) { rod(g, .13, .03, C.blue, x + w / 2 - .7 + i * .7, y + .83, -1.8, GLOW); rod(g, .05, .13, C.yellow, x + w / 2 - .4 + i * .7, y + .88, -2, GLOW); }
  frame(g, x + .85, y + 1.6, .8, .6, C.navy); frame(g, x + w - .85, y + 1.6, .8, .6, C.pink); sailor(g, x + .6, y, -1.8, { skin: '#c98e66', turn: .9, pose: [[.9, .1], [.2, .1]] });
}
function radio(g, x, y, w) {
  box(g, 2.3, .75, .7, C.wood, x + 1.6, y + .38, -2.5, GLOW); for (let i = 0; i < 3; i++) { box(g, .68, .72, .45, [C.navy, C.teal, C.navy][i], x + .85 + i * .74, y + 1.13, -2.6, .1); for (const s of [-1, 1]) { rod(g, .07, .05, C.cream, x + .85 + i * .74 + s * .16, y + 1, -2.36, .6).rotation.x = PI / 2; } box(g, .44, .16, .02, '#ffd98a', x + .85 + i * .74, y + 1.3, -2.36, .9); }
  ball(g, .32, C.teal, x + w - .8, y + 1.05, -2.2, GLOW); put(g, new TorusGeometry(.38, .03, 8, 28), BRASS, x + w - .8, y + 1.05, -2.2).rotation.z = .4; rod(g, .05, .7, C.wood, x + w - .8, y + .4, -2.2, GLOW, .05); rod(g, .28, .06, C.wood, x + w - .8, y + .04, -2.2, GLOW);
}
function bridge(g, x, y, w, moving) {
  for (let i = 0; i < 4; i++) { box(g, .92, .92, .04, C.white, x + .72 + i * 1.02, y + 1.5, -2.95, .2); box(g, .8, .8, .04, '#a9d3df', x + .72 + i * 1.02, y + 1.5, -2.93, .35); }
  const wheel = group(g, x + w - 1.35, y + 1.05, -1.5); put(wheel, new TorusGeometry(.42, .05, 10, 30), paint(C.wood, GLOW)); for (let i = 0; i < 4; i++) { const spoke = rod(wheel, .022, 1.12, C.brass, 0, 0, 0, GLOW); spoke.rotation.z = i * PI / 4; } moving.push({ thing: wheel, go: t => { wheel.rotation.z = .6 * sin(t * .5); } });
  rod(g, .09, 1, C.brass, x + w - 1.35, y + .5, -1.62, GLOW, .06); rod(g, .13, 1, C.brass, x + .75, y + .5, -1.7, GLOW, .1); put(g, new CylinderGeometry(.22, .22, .2, 24), BRASS, x + .75, y + 1.1, -1.7).rotation.x = PI / 2;
  sailor(g, x + w - 2.05, y, -1.35, { skin: '#e0b090', beard: true, turn: .55, pose: [[.2, .15], [1.25, .05]] });
}

/* On deck */
function house(home, x, y, w, kinds, moving, lean = 0) {
  // the front is cut away: a white frame with round corners, one hole for each room
  const shape = new Shape(), r = .35, h = HIGH + .32, a = x - .22, b = x + w + .22; shape.moveTo(a, y); shape.lineTo(b + lean, y); shape.lineTo(b, y + h - r); shape.quadraticCurveTo(b, y + h, b - r, y + h); shape.lineTo(a + r, y + h); shape.quadraticCurveTo(a, y + h, a, y + h - r); shape.lineTo(a, y);
  let at = x; for (const [what, wide] of kinds) { shape.holes.push(hole(at, y + .08, wide, HIGH, .16)); room(home, at, y + .08, wide, what.name); what(home, at, y + .08, wide, moving); at += wide + .26; }
  put(home, new ExtrudeGeometry(shape, { depth: .25, bevelEnabled: false }), paint(C.white, .03, { roughness: .6 }), 0, 0, -.3);
  for (const s of [a + .05, b - .05]) box(home, .1, h - .1, DEEP, C.white, s, y + h / 2, -DEEP / 2 - .2);
  box(home, w + 1, .12, DEEP + .9, C.white, x + w / 2, y + h + .02, -DEEP / 2 - .1); box(home, w + 1.02, .07, DEEP + .92, C.aqua, x + w / 2, y + h - .06, -DEEP / 2 - .1);
}
function railing(home, from, to, y, z = -.1) {
  for (const up of [.4, .78]) rod(home, .025, to - from, C.white, (from + to) / 2, y + up, z).rotation.z = PI / 2;
  const n = Math.round((to - from) / .9); for (let i = 0; i <= n; i++) rod(home, .03, .78, C.white, from + (to - from) * i / n, y + .39, z);
}
function vent(home, x, y, z, turn = 0) {
  const g = group(home, x, y, z); g.rotation.y = turn; rod(g, .17, .8, C.white, 0, .4, 0); put(g, new TorusGeometry(.22, .17, 12, 16, PI / 2), paint(C.white), .22, .8, 0).rotation.z = PI / 2;
  put(g, new CylinderGeometry(.3, .17, .26, 20), paint(C.white), .34, 1.02, 0).rotation.z = -PI / 2; put(g, new CylinderGeometry(.25, .25, .02, 20), paint(C.aqua), .475, 1.02, 0).rotation.z = PI / 2;
}
const spar = (home, a, b, r, colour) => { const from = new Vector3(...a), to = new Vector3(...b), m = put(home, new CylinderGeometry(r, r, from.distanceTo(to), 12), paint(colour)); m.position.copy(from).add(to).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.sub(from).normalize()); return m; };
// a string of lights
function lights(home, from, to, n, sag) {
  const at = u => new Vector3(...from.map((v, i) => v + (to[i] - v) * u)).setY(from[1] + (to[1] - from[1]) * u - sag * 4 * u * (1 - u));
  put(home, new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => at(i / 15))), 40, .018, 5), paint(C.dark)).castShadow = false;
  for (let i = 1; i < n; i++) { const p = at(i / n); ball(home, .085, '#ffdc8f', p.x, p.y - .08, p.z, .6).castShadow = false; }
}
function helicopter(home, x, y, z, moving) {
  const g = group(home, x, y, z), glass = new MeshStandardMaterial({ color: C.pale, transparent: true, opacity: .38, roughness: .1 });
  for (const s of [-1, 1]) { put(g, new CapsuleGeometry(.2, 2.7, 8, 16), paint(C.yellow), .1, .22, s * .7).rotation.z = PI / 2; for (const a of [-.6, .8]) spar(g, [a, .3, s * .7], [a, .85, s * .3], .035, C.navy); }
  box(g, 1.5, .14, .9, C.yellow, .3, .85, 0); box(g, .7, .75, .7, C.yellow, -.35, 1.25, 0); rod(g, .22, .5, C.navy, -.4, 1.75, 0);
  const pilot = sailor(g, .5, .5, 0, { skin: '#b97a55', turn: .9, sit: true, pose: [[.9, 0], [.9, 0]] }); pilot.scale.setScalar(.72); put(g, new SphereGeometry(.68, 24, 18), glass, .72, 1.35, 0).castShadow = false;
  for (const [h, d] of [[1.55, 0], [1.05, .22], [1.05, -.22]]) spar(g, [-.6, h, d], [-3.1, 1.62, 0], .035, C.yellow); for (const a of [-1.3, -2, -2.6]) { const u = (-.6 - a) / 2.5; spar(g, [a, 1.55 + .07 * u, 0], [a - .1, 1.05 + .57 * u, .22 * (1 - u)], .025, C.yellow); }
  slab(g, [[0, 0], [-.4, .5], [-.55, .5], [-.4, 0]], .04, C.yellow, -2.8, 1.6, 0);
  const tail = group(g, -3.1, 1.65, .12), top = group(g, -.2, 2.1, 0); box(tail, .06, .8, .02, C.navy, 0, 0, 0); box(top, 5.2, .04, .16, C.navy, 0, 0, 0); rod(top, .09, .2, C.navy, 0, 0, 0);
  moving.push({ thing: tail, go: t => { tail.rotation.z = t * 2; } }, { thing: top, go: t => { top.rotation.y = .5 + t * .5; } });
}
function deck(home, moving) {
  house(home, -4.6, MAIN, 9.86, [[radio, 4.6], [mess, 5]], moving); house(home, .9, BRIDGE, 4.4, [[bridge, 4.4]], moving, .45);
  // the funnel leans back a little and has a dark top
  const funnel = group(home, -2.2, BRIDGE - .1, -1.9); funnel.rotation.z = .12; rod(funnel, 1.2, 2.7, C.aqua, 0, 1.35, 0, .03, .86); rod(funnel, .84, .75, C.navy, 0, 3, 0, 0, .8); put(funnel, new TorusGeometry(.8, .06, 8, 28), paint(C.navy), 0, 3.38, 0).rotation.x = PI / 2;
  vent(home, 6.6, MAIN, -1.6); vent(home, 7.8, MAIN, -2.6, .4); vent(home, -5.6, MAIN, -2.2, PI);
  railing(home, -4.7, .4, BRIDGE); railing(home, .8, 5.4, BRIDGE + HIGH + .4);
  // the mast, three legs and a radar that goes round
  const top = 15.6, roof = BRIDGE + HIGH + .4; spar(home, [2, roof, -1.6], [2.4, top, -1.8], .08, C.white); spar(home, [3.3, roof, -1], [2.35, top - 1.1, -1.75], .05, C.white); spar(home, [3.3, roof, -2.6], [2.35, top - 1.1, -1.85], .05, C.white); spar(home, [1.2, 14.4, -1.75], [3.5, 14.4, -1.75], .045, C.white);
  const radar = group(home, 2.95, 13.6, -1.7); box(radar, 1.2, .16, .12, C.white, 0, .12, 0, .05); rod(radar, .07, .2, C.navy, 0, 0, 0); moving.push({ thing: radar, go: t => { radar.rotation.y = t * 1.2; } });
  spar(home, [-.2, BRIDGE, -2.4], [-.2, 14.6, -2.4], .035, C.white);
  for (const [i, colour] of [C.white, C.aqua].entries()) { const flag = group(home, -.2, 14.25 - i * .75, -2.4); slab(flag, i ? [[0, .28], [0, -.28], [-1.1, 0]] : [[0, .28], [0, -.28], [-1, -.28], [-1, .28]], .03, colour, 0, 0, 0, .06); moving.push({ thing: flag, go: t => { flag.rotation.y = .4 * sin(t * 2.2 + i); } }); }
  spar(home, [19, 9.4, -4], [19.1, 11.1, -4], .06, C.white); spar(home, [-18.6, 4.8, -2.6], [-18.7, 9.4, -2.6], .05, C.white);
  lights(home, [2.4, top, -1.8], [19.1, 11, -4], 34, .9); lights(home, [2.4, top, -1.8], [-18.7, 9.3, -2.6], 42, 1);
  // the crane at the back, with the submarine on its hook
  rod(home, .5, .5, C.white, -17.1, UPPER + .3, -2.1); spar(home, [-17.1, UPPER + .3, -2.1], [-16.9, 8.1, -2.1], .22, C.white); spar(home, [-16.95, 8, -2.1], [-14.4, 9.35, -2.1], .16, C.white); spar(home, [-16.9, 6.2, -1.8], [-15.9, 8.4, -1.8], .07, C.navy); rod(home, .26, .5, C.navy, -16.9, 8.05, -2.1).rotation.x = PI / 2;
  const load = group(home, -14.4, 9.3, -2.1); for (const s of [-1, 1]) spar(load, [0, -.6, 0], [s * .8, -2, 0], .025, C.dark); spar(load, [0, 0, 0], [0, -.6, 0], .035, C.dark); put(load, new TorusGeometry(.12, .04, 8, 18), BRASS, 0, -.62, 0);
  const mini = submarineHull(load); mini.g.scale.setScalar(.66); mini.g.position.set(.1, -2.8, 0); moving.push({ thing: load, go: t => { load.rotation.z = .035 * sin(t * .9 + 1); mini.move(t * .1); } });
  // the helicopter on its platform
  box(home, 5.6, .12, 4.2, C.navy, -9.3, 8.05, -2.2); for (const h of [7.98, 7.62]) spar(home, [-12.1, h, -.12], [-6.5, h, -.12], .04, C.navy); for (let i = 0; i < 14; i++) spar(home, [-12.1 + i * .4, i % 2 ? 7.98 : 7.62, -.12], [-11.7 + i * .4, i % 2 ? 7.62 : 7.98, -.12], .03, C.navy);
  for (const z of [-.5, -3.9]) { for (const a of [-11.6, -8.7]) spar(home, [a, UPPER, z], [a, 8, z], .11, C.aqua); spar(home, [-11.6, 5, z], [-8.7, 7.4, z], .05, C.aqua); }
  helicopter(home, -9.2, 8.12, -2.2, moving);
  // buoys, a chest and a coil of rope
  for (const [x, c] of [[-9.6, C.yellow], [-10.4, C.white]]) ball(home, .34, c, x, UPPER + .42, -1.2, .04); box(home, 1.3, .6, .9, C.wood, -8, UPPER + .4, -1.6); for (let i = 0; i < 3; i++) put(home, new TorusGeometry(.38 - i * .04, .08, 8, 24), paint(C.cream), 9.3, MAIN + .1 + i * .15, -1.4).rotation.x = PI / 2;
  put(home, new CylinderGeometry(.32, .32, 1, 20), paint(C.teal), 15.2, MAIN + .75, -3.2).rotation.x = PI / 2; box(home, .9, .5, 1.4, C.navy, 15.2, MAIN + .3, -3.2);
  // the crew up here
  sailor(home, 16.4, sheer(16.4) - .7, -3.4, { skin: '#8a563a', turn: .9, pose: [[.1, .15], [2, .1]] }); sailor(home, 11.2, sheer(11.2) - .62, -1.6, { skin: '#d9a27c', turn: -.4, pose: [[.1, .1], [.1, .1]] });
  const hand = sailor(home, -9, UPPER + .1, -.9, { skin: '#d9a27c', turn: -.6, pose: [[.3, .1], [2.3, .1]] });
  // one walks to the crane and back, and stops to think at each end
  moving.push({ thing: hand, go: t => { const way = max(-1, min(1, 1.6 * sin(t * .3))), walks = abs(way) < 1; hand.position.set(-11.6 + way * 2.4, UPPER + .1 + (walks ? .04 * abs(sin(t * 6)) : 0), -.9); hand.rotation.y = walks ? (cos(t * .3) > 0 ? 1.1 : -1.1) : -.3; } });
}

export function ship(scene) {
  const g = group(scene), moving = [];
  hull(g);
  for (const { what, x, y, w } of ROOMS) { room(g, x, y, w, what.name); what(g, x, y, w, moving); }
  deck(g, moving); melt(g, moving.map(m => m.thing));
  // after dark the lamps do the work
  const glowing = new Map(); g.traverse(({ material }) => { for (const m of [material].flat()) if (m?.emissiveIntensity && m.emissive?.getHex()) glowing.set(m, m.emissiveIntensity); });
  return {
    g, move(t) { for (const m of moving) m.go(t); },
    colour(dark) { for (const [m, glow] of glowing) m.emissiveIntensity = dark && glow > .1 ? min(1, glow * 2.4) : glow; },
  };
}
