// The cap as a digital twin. Every stitch in the pattern is one loop of yarn, in the shape fabric.js
// works out. Drawn onto the page's own canvas.
//
// What keeps it quick: all loops go to the graphics card in one call, those on the far side or outside
// the picture are left out, and only what is seen close up is drawn in full detail.

import { Color, DirectionalLight, Group, HemisphereLight, Matrix4, NeutralToneMapping, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from './vendor/three-0.188.0.min.js';
import { after, before, crownOf, evenly, HEAD, ROUNDS, settle } from './fabric.js';
import { reach, surface } from './painted.js';
import { studio, unaided } from './studio.js';
import { block, board, lean, LOOKS, pool, span, WOOL, Work } from './yarn.js';

const { sin, cos, tan, atan, PI, abs, max, min, sqrt, round, hypot, floor } = Math;
const VIEW = 18 * PI / 180, GAP = 3;  // how far the edge is above the board, on the head
const FOLDS = 16;  // how many folds the crown bunches up into: a guess
export const START = { turn: PI / 4, tilt: .36, zoom: 1, x: 0, y: 0 }, NOTHING = -1;

const renderer = new WebGLRenderer({ alpha: true, antialias: true }), scene = new Scene(), camera = new PerspectiveCamera(18, 1, 10, 400);
export const PLAIN = unaided(renderer);

const sun = new DirectionalLight('#fff0d8', PLAIN ? 2.6 : 3.1); sun.position.set(-26, 44, 34);
scene.add(sun, new HemisphereLight('#ffffff', '#7d3a34', PLAIN ? 1.5 : .35));
if (!PLAIN) {
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true;
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.002; sun.shadow.normalBias = .12;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 26, bottom: -26, near: 5, far: 120 });
  scene.environment = studio(renderer); scene.environmentIntensity = .55;
}

/* The shape */
const shapes = new Map();  // the last few, so that switching back and forth is instant
function shapeOf(plan, worn) {
  const key = [plan.size, worn].join();
  if (!shapes.has(key)) { shapes.set(key, settle(plan, plan.width, worn)); if (shapes.size > 6) shapes.delete(shapes.keys().next().value); }
  return shapes.get(key);
}
const cuffRounds = plan => round(plan.cuff * ROUNDS);
// The divers' tube as it is knitted: all of it, before its ends are closed and one half goes into the other
function tubeRings(plan) {
  const r = plan.N / plan.width / 2 / PI;
  return Array.from({ length: round(plan.start * ROUNDS) }, (_, at) => ({ r, z: at / ROUNDS, n: plan.N, stretch: 0, extra: 0, at }));
}
// Every round from the cast-on, with the cuff hanging down (fold 0), folded up (1), or being rolled up:
// what hangs below the fold gets shorter while the edge climbs up on the outside.
const BEND = .5;
const foldAt = (plan, fold) => plan.cuff * (1 - fold);  // how far below the finished edge the fold is
function ringsOf(plan, worn, fold) {
  if (plan.tube && fold < 1) return tubeRings(plan);
  const shape = shapeOf(plan, worn), turned = cuffRounds(plan), thick = plan.tube ? 1.25 : .66, at0 = foldAt(plan, fold);
  const cuff = Array.from({ length: turned }, (_, at) => {
    const ring = shape[turned - at], s = (turned - at) / ROUNDS, past = s - at0, around = min(1, max(0, (past + BEND) / 2 / BEND)) * PI, curl = around / PI * .3 * max(0, 1 - at / 2) ** 2;
    if (fold === 1) return { ...ring, r: ring.r + thick * min(1, s / BEND) - curl, at };
    const z = around === 0 ? -s : around < PI ? BEND - at0 - BEND * .6 * sin(around) : past - at0;
    return { ...shape[0], r: shape[0].r + thick * (1 - cos(around)) / 2 - curl, z: shape[0].z + z, at };
  });
  return [...cuff.map(ring => ({ ...ring, extra: 0 })), ...shape.map((ring, i) => ({ ...ring, n: plan.tube ? plan.N : ring.n, at: turned + i }))];
}
// where the stitches stand in each round, which way the round faces, and how deep its folds are
const crowns = new WeakMap();
function face(rings, plan) {
  if (!plan.tube && !crowns.has(plan)) crowns.set(plan, crownOf(plan));
  const crown = crowns.get(plan) ?? [], last = firstOfCrown(plan) - 1, straight = { angle: evenly(plan.N) };
  rings.forEach((ring, i) => {
    Object.assign(ring, crown[ring.at - last] ?? straight);
    const a = rings[max(0, i - 1)], b = rings[min(rings.length - 1, i + 1)], long = hypot(b.r - a.r, b.z - a.z) || 1; ring.aside = (b.z - a.z) / long; ring.up = (a.r - b.r) / long;
    // a wave this deep makes the way around exactly as much longer as there is knitting too much
    ring.wave = min(2 * sqrt(ring.extra * (1 + .7 * ring.extra)) / FOLDS, .3) * ring.r;
  });
  return rings;
}

/* The stitches: where each one is, and how it is turned and pulled */
function stitches(rings, folded, moved = 0) {  // the rounds before "folded" show their other side
  const most = rings.reduce((n, ring) => n + ring.n, 0), all = { n: 0, matrix: new Float32Array(16 * most), when: new Float32Array(most), knit: new Uint8Array(most), fewer: new Uint8Array(most), at: new Uint16Array(most) };
  const spot = (ring, a, to) => { const push = moved - ring.wave * cos(FOLDS * a), R = ring.r + push * ring.aside; to[0] = R * sin(a); to[1] = ring.z + push * ring.up; to[2] = R * cos(a); };
  const west = [0, 0, 0], east = [0, 0, 0], south = [0, 0, 0], north = [0, 0, 0], here = [0, 0, 0];
  rings.forEach((ring, i) => {
    const { angle, from, to, at } = ring, below = rings[i - 1], above = rings[i + 1], steps = (above ?? ring).at - (below ?? ring).at || 1, back = at < folded, last = angle.length === 8;
    angle.forEach((a, k) => {
      // it leans from the stitch it was knitted into towards the one that is knitted into it
      spot(ring, a, here); spot(ring, (before(angle, k) + a) / 2, west); spot(ring, (a + after(angle, k)) / 2, east);
      spot(below ?? ring, below ? below.angle[from?.[k][0] ?? k] : a, south); spot(above ?? ring, above ? above.angle[to?.[k] ?? k] : a, north);
      const x = [0, 1, 2].map(d => east[d] - west[d]), y = [0, 1, 2].map(d => (north[d] - south[d]) / steps), z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      const knit = last || k % 2 === 0, turn = back ? -1 : 1, fat = min(1, .35 + ring.r / 3) * turn / (hypot(...z) || 1), n = all.n++;
      all.matrix.set([x[0] * turn, x[1] * turn, x[2] * turn, 0, ...y, 0, z[0] * fat, z[1] * fat, z[2] * fat, 0, ...here, 1], 16 * n);
      all.knit[n] = knit !== back ? 1 : 0; all.fewer[n] = from?.[k].length > 1 ? 1 : 0; all.at[n] = at; all.when[n] = at + k / angle.length;
    });
  });
  return all;
}

/* What stands on the stage */
const cap = new Group(), stage = new Group(), work = PLAIN ? null : new Work(); scene.add(cap, stage); if (work) scene.add(work);
let made = '', rings, loops = [], shells = [], ghosts = [], pools, frame;
let still = null;  // the part above the cuff, which stays the same while the cuff is rolled up
// room on the graphics card for this many loops, of every kind there is
function makeRoom(most) {
  if (pools?.most >= most) return;
  pools?.all.forEach(p => { p.removeFromParent(); p.dispose(); });
  const { far, near } = LOOKS, [farPurl, farKnit, nearPurl, nearKnit] = [far.purl, far.knit, near.purl, near.knit].map(g => pool(g, most)), fluff = pool(near.fluff, most, true);
  pools = { most, far: [farPurl, farKnit], near: [nearPurl, nearKnit], fluff, all: [farPurl, farKnit, nearPurl, nearKnit, fluff] };
  cap.add(...pools.all);
}
const clear = group => { for (const m of [...group.children]) { m.geometry?.dispose(); m.removeFromParent(); } };
function build(plan, view) {
  const knitting = view.mode === 'knit' && view.fold < 1, worn = view.mode === 'head', key = [plan.size, worn, knitting && view.fold].join(); if (key === made) return; made = key;
  const folding = knitting && view.fold > 0;
  if (still && !(folding && still.size === plan.size)) { shells.push(still.shell); still = null; }
  shells.concat(ghosts).forEach(m => { if (m !== still?.shell) m.geometry.dispose(); m.removeFromParent(); }); shells = []; ghosts = [];
  const turned = cuffRounds(plan), folded = turned - round((knitting ? foldAt(plan, view.fold) : 0) * ROUNDS); rings = face(ringsOf(plan, worn, knitting ? view.fold : 1), plan);
  const { tube } = plan, how = { folds: FOLDS }, body = knitting && !view.fold ? rings : rings.slice(turned), cuff = knitting ? [] : rings.slice(0, turned + 1);
  const closed = tube && knitting ? body : [...body, { ...body.at(-1), r: .01, wave: 0 }];  // the yarn is pulled tight
  const look = PLAIN ? 'painted' : 'lining', under = PLAIN ? 0 : -.3;
  if (folding) still ??= { size: plan.size, shell: surface(closed, { ...how, look, out: under }), loops: PLAIN ? null : stitches(rings.slice(turned), 0) };
  shells.push(still?.shell ?? surface(closed, { ...how, look, out: under })); if (cuff.length) shells.push(surface(cuff, { ...how, look, out: -under, face: -1 }));
  if (folding) shells.push(surface(rings.slice(folded, turned + 1), { ...how, look, out: under }));
  if (!knitting) ghosts.push(surface(closed, { ...how, look: 'tocome' }));
  cap.add(...shells, ...ghosts);
  if (!PLAIN) {
    loops = still ? [stitches(rings.slice(0, turned), folded), still.loops] : [stitches(rings, folded)];
    if (tube && !knitting) loops.push(stitches(rings.slice(0, turned), turned, .62));  // the divers' cuff is double too
    makeRoom(loops.reduce((n, l) => n + l.n, 0));
  }
  const R = plan.C / 2 / PI, edge = min(...rings.map(ring => ring.z)), top = max(...rings.map(ring => ring.z)), base = worn ? edge - GAP : edge - .12, wide = view.mode === 'knit' ? R + 9 : R + 2.6;
  clear(stage); stage.add(board(wide, base)); if (worn) stage.add(block(R, R * HEAD.tall, edge, base));
  frame = { r: R + 1, wide, low: base, high: top + .4, turned };
}

// the last three are also in the key on the page (style.css)
const RED = new Color('#ad1015'), LIGHT = new Color('#ffb09c'), REST = new Color('#f3e6c8'), PULLED = new Color('#f0a800'), BUNCHED = new Color('#1d6fb0');
// how hard a round is stretched, or how much it is bunched up
function strain({ stretch, extra }) {
  return extra > .02 ? REST.clone().lerp(BUNCHED, min(1, extra / .4)) : REST.clone().lerp(PULLED, min(1, max(0, stretch) / .2));
}
// the colour of each round
function dye(look, chosen) {
  return rings.map(ring => {
    if (look === 'strain') return ring.at === chosen ? strain(ring).lerp(RED, .6) : strain(ring);
    return ring.at === chosen ? LIGHT : RED;
  });
}

// Pick out the loops that can be seen, and hand them to the graphics card
const eye = new Vector3(), whole = new Matrix4();
function visible(view, done) {
  cap.updateMatrixWorld(); camera.updateMatrixWorld();
  eye.copy(camera.position).applyMatrix4(whole.copy(cap.matrixWorld).invert());
  const p = whole.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(cap.matrixWorld).elements;
  const intoIt = view.tilt < .12 && view.mode !== 'head' || done < rings.at(-1).at;  // then the far side shows too
  const seen = [];
  for (const l of loops) for (let n = 0; n < l.n; n++) {
    if (l.when[n] >= done) continue;
    const m = l.matrix, o = 16 * n, x = m[o + 12], y = m[o + 13], z = m[o + 14], edge = 1.08 * (p[3] * x + p[7] * y + p[11] * z + p[15]);
    if (abs(p[0] * x + p[4] * y + p[8] * z + p[12]) > edge || abs(p[1] * x + p[5] * y + p[9] * z + p[13]) > edge) continue;
    if (!intoIt) {
      const nx = m[o + 8], ny = m[o + 9], nz = m[o + 10], dx = eye.x - x, dy = eye.y - y, dz = eye.z - z;
      if (nx * dx + ny * dy + nz * dz < -.3 * hypot(dx, dy, dz) * hypot(nx, ny, nz)) continue;
    }
    seen.push(l, n);
  }
  return seen;
}
function gather(view, done) {
  const seen = visible(view, done), colours = dye(view.look, view.chosen), first = rings[0].at;
  // the decreases stand out when somebody looks for them
  const shown = at => view.look === 'strain' || at === view.chosen;
  const near = view.zoom > 2 && seen.length / 2 < (view.moving ? 2600 : 6000), kinds = near ? pools.near : pools.far;
  function put(mesh, l, n) {
    const k = mesh.count++; mesh.instanceMatrix.array.set(l.matrix.subarray(16 * n, 16 * n + 16), 16 * k); mesh.setColorAt(k, l.fewer[n] && shown(l.at[n]) ? RED : colours[l.at[n] - first]);
    return k;
  }
  for (const mesh of pools.all) mesh.count = 0;
  for (let i = 0; i < seen.length; i += 2) {
    const l = seen[i], n = seen[i + 1]; put(kinds[l.knit[n]], l, n);
    if (!near || !l.knit[n] || view.moving) continue;
    // every other tuft of fibres is turned half way round, so that they do not all look the same
    const k = put(pools.fluff, l, n), { array } = pools.fluff.instanceMatrix;
    if (n % 2) for (const d of [0, 1, 2, 4, 5, 6]) array[16 * k + d] *= -1;
  }
  for (const mesh of pools.all) if (mesh.count) for (const [part, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) { part.clearUpdateRanges(); part.addUpdateRange(0, size * mesh.count); part.needsUpdate = true; }
}

// How much the far ends of the needles must rise to stay clear of the knitting under them, in radians.
// Along the straight part they dip a little, as in the hands; over the top the knitting spreads out under them.
const DIP = 0, CLEAR = .3;
function lift(i) {
  const top = rings[i], inward = top.r * sin(lean(top.r)); let slope = tan(DIP);
  for (let j = 0; j < i; j++) {
    const ring = rings[j], wide = ring.r + ring.wave * abs(ring.aside); if (wide <= top.r) continue;
    const along = inward + sqrt(inward ** 2 + wide ** 2 - top.r ** 2);  // where the needle passes over that round
    if (along < span(top.r)) slope = max(slope, (ring.z + ring.wave * abs(ring.up) - top.z + CLEAR) / along);
  }
  return min(1.1, atan(slope));
}

// The knitting that spreads out under the needles, where the yarn lies on its way to the ball: a few rounds as [r, z]
function lyingUnder(i, raised) {
  const lying = []; let wide = rings[i].r + .4;
  for (let j = i - 1; j >= 0; j--) { const ring = rings[j], out = ring.r + ring.wave * abs(ring.aside); if (out > wide) { lying.push([out, ring.z + ring.wave * abs(ring.up) + raised]); wide = out + .8; } }
  return lying;
}

function render(plan, view, w, h, dots) {
  build(plan, view);
  const { r, wide, low, high, turned } = frame, lens = 2 * tan(VIEW / 2), up = cos(START.tilt), aside = sin(START.tilt), knitting = view.mode === 'knit' && view.fold < 1;
  // how far the picture reaches above and below the middle of the board
  const above = max((high - low) * up + r * aside, wide * aside), below = wide * aside + .8, middle = low + (above - below) / 2 / up;
  const far = 1.04 * max(above + below, 2.06 * wide * h / w) / lens + wide * .5;
  // While it is knitted the needles stay where the hands hold them, and the knitting hangs down and grows
  const done = view.mode === 'knit' ? view.done : view.knitted, last = rings.length - 1, now = min(done, last), under = rings[floor(now)], over = rings[min(floor(now) + 1, last)], needles = rings[last].z;
  cap.position.y = knitting && !view.fold ? needles - under.z - (over.z - under.z) * (now % 1) : 0;
  camera.aspect = w / h; camera.position.set(0, middle + far * sin(view.tilt), far * cos(view.tilt)); camera.lookAt(0, middle, 0);
  camera.setViewOffset(w, h, view.x, view.y, w / view.zoom, h / view.zoom);  // a closer look at a part of the picture
  // A knitter works from right to left, and the knitting turns under the needles
  const spun = knitting && !view.fold ? (done % 1) * 2 * PI * (view.follow ?? 1) : 0;
  // and the knitter sits where the one who looks is, so both needles show; the cap turns back as the cuff is folded
  const seat = view.mode === 'knit' ? START.turn * (1 - view.fold) : 0;
  cap.scale.x = -1; cap.rotation.y = view.turn + spun - seat; sun.target.position.set(0, middle, 0); sun.position.set(-26, middle + 40, 34); sun.target.updateMatrixWorld();
  for (const m of shells) reach(m, 0, m.userData.first < turned && !knitting ? Infinity : done);
  for (const m of ghosts) { m.visible = view.mode !== 'knit' && done < Infinity; if (m.visible) reach(m, done, Infinity); }
  if (!PLAIN) { WOOL.sheenColor.set(view.look === 'strain' ? '#8a8a8a' : '#e0564a'); gather(view, done); }
  if (work) {
    work.visible = view.mode === 'knit' && view.fold === 0 && done <= rings.at(-1).at + 1;
    if (work.visible) {
      work.rotation.y = view.turn - seat; work.dye(RED);
      work.put({ r: under.r, z: needles + .15, lift: lift(floor(now)) * (1 - now % 1) + lift(min(floor(now) + 1, last)) * (now % 1), turned: spun, over: lyingUnder(floor(now), cap.position.y), left: 1 - done / rings.length, place: { a: 1.1, r: r + 4.4 }, floor: low, colour: RED });
    }
  }
  renderer.setPixelRatio(dots); renderer.setSize(w, h, false); renderer.render(scene, camera);
}

function copyTo(canvas) {
  const from = renderer.domElement; if (canvas.width !== from.width || canvas.height !== from.height) { canvas.width = from.width; canvas.height = from.height; }
  const g = canvas.getContext('2d'); g.resetTransform(); g.globalCompositeOperation = 'copy'; g.drawImage(from, 0, 0);
  return canvas;
}
export function drawCap(canvas, plan, view, dots) {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  render(plan, view, w, h, dots);
  copyTo(canvas);
}
// for the PDF: the finished cap, always from the same side
export function picture(plan) {
  render(plan, { ...START, mode: 'table', fold: 1, knitted: Infinity, chosen: NOTHING }, 360, 344, 3);
  const copy = copyTo(document.createElement('canvas'));
  return { url: copy.toDataURL('image/png'), width: copy.width, height: copy.height };
}

// The round at a point on the canvas, counted from the cast-on, or NOTHING beside the cap
export function roundAt(x, y, w, h) {
  const v = new Vector3(), near = [];
  for (const { geometry, userData, matrixWorld } of shells) {
    const { array } = geometry.attributes.position, { index, drawRange } = geometry, wide = array.length / 3 / (index.count / userData.faces + 1), last = drawRange.count === Infinity ? index.count : drawRange.count;
    for (let i = 0; i < array.length; i += 3) {
      const ring = i / 3 / wide | 0; if (ring * userData.faces > last + userData.faces) break;
      const depth = v.fromArray(array, i).applyMatrix4(matrixWorld).distanceTo(camera.position); v.project(camera);
      const away = hypot((v.x + 1) / 2 * w - x, (1 - v.y) / 2 * h - y); if (away < 14) near.push({ away, depth, at: userData.first + ring });
    }
  }
  // of what lies there, the outside; and on the outside, the closest
  const front = min(...near.map(p => p.depth)), hit = near.filter(p => p.depth <= front + .4).sort((a, b) => a.away - b.away)[0];
  return hit ? min(hit.at, rings.at(-1).at) : NOTHING;
}

// What a round has in it: where in the pattern it is, its stitches, and how far around it is.
// "knitting" is how far around it would be by itself.
export function about(plan, at, mode) {
  const turned = cuffRounds(plan), shape = shapeOf(plan, mode === 'head'), crown = plan.tube ? 0 : max(0, at - firstOfCrown(plan) + 1);
  const ring = plan.tube && mode === 'knit' ? tubeRings(plan)[0] : shape[min(abs(at - turned), shape.length - 1)];
  return { stitches: ring.n, around: 2 * PI * ring.r, knitting: ring.n / plan.width, from: at / ROUNDS, cuff: at < turned, crown };
}
export const firstOfCrown = plan => cuffRounds(plan) + round((plan.start - plan.cuff) * ROUNDS);
export const lastRound = plan => plan.tube ? round(plan.start * ROUNDS) : firstOfCrown(plan) + plan.rows.length + 1;
