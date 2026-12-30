// The knitting as a picture on a surface: what a machine without a graphics card draws, and the part of
// the cap that is not knitted yet.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from './vendor/three-0.188.0.min.js';

const { sin, cos, PI, abs, max, min, exp, sqrt, round, hypot } = Math;

// One knit stitch with half a purl on either side, one round high. The yarn
// is held double, so there are two strands side by side everywhere. "tone" takes 0 (deep) to 1 (high).
function stitch(tone) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 256; c.height = 128; g.lineCap = 'round';
  g.fillStyle = tone(0); g.fillRect(0, 0, 256, 128);
  // a round strand from one point to another, with a little twist in it
  function strand(x1, y1, x2, y2, wide, low, high) {
    const long = hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / long, dy = (y2 - y1) / long;
    for (let k = 0; k <= 8; k++) { g.strokeStyle = tone(low + (high - low) * sqrt(1 - (1 - k / 8) ** 2)); g.lineWidth = wide * (1 - .9 * k / 8); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    g.strokeStyle = tone(low + (high - low) * .72); g.lineWidth = 1.5;
    for (let at = 0; at < long; at += 9) { const x = x1 + dx * at, y = y1 + dy * at, h = wide * .3; g.beginPath(); g.moveTo(x - dy * h - dx * 4, y + dx * h - dy * 4); g.lineTo(x + dy * h + dx * 4, y - dx * h + dy * 4); g.stroke(); }
  }
  for (const up of [-128, 0, 128]) for (const x of [0, 256]) for (const [y, bow] of [[38, 12], [66, 12]]) { strand(x - 58, up + y + bow, x, up + y, 32, .05, .5); strand(x, up + y, x + 58, up + y + bow, 32, .05, .5); }
  for (const up of [128, 0, -128]) for (const side of [-1, 1]) for (const apart of [27, 0]) strand(128 + side * (36 + apart), up - 12, 128 + side * (8 + apart * .8), up + 118, 31, .3, 1);
  const map = new CanvasTexture(c); map.wrapS = map.wrapT = RepeatWrapping; map.anisotropy = 8;
  return map;
}
const mix = t => [[92, 14, 10], [222, 58, 44]].reduce((a, b) => a.map((v, i) => round(v + (b[i] - v) * t)));
const map = stitch(t => `rgb(${mix(t)})`);
map.colorSpace = SRGBColorSpace;
const PAINTED = new MeshStandardMaterial({ map, roughness: .95, side: DoubleSide });
const TO_COME = new MeshStandardMaterial({ map, roughness: 1, side: DoubleSide, transparent: true, opacity: .3, depthWrite: false });
// what lies behind the yarn, so that nothing shines through between the stitches
const LINING = new MeshStandardMaterial({ color: '#3d0806', roughness: 1 });

// Where the stitches stand between two lines, as [part of the way from the middle, stitches from the
// end]. The outermost half stitch on each side belongs to the line itself.
function columns(full) {
  const many = round((full - 1) * 2), end = [0, .17, .33, .5];
  return [...end.map(e => [-1, e]), ...Array.from({ length: many + 1 }, (_, i) => [2 * i / many - 1, .5]), ...end.toReversed().map(e => [1, e])];
}

// A surface from rings of { r, z, aside, up, wave, left, at }, moved out by "out". "face" is 1 when the
// right side of the knitting is on the outside, and -1 on a cuff that is folded up.
export function surface(rings, { full, lines, folds, look, out = 0, face = 1 }) {
  const across = columns(full), wide = 4 * across.length, rib = look === 'lining' ? 0 : .17, places = new Float32Array(rings.length * wide * 3), uvs = new Float32Array(rings.length * wide * 2), faces = [];
  rings.forEach(({ r, z, aside, up, wave, left, at }, n) => {
    for (let q = 0; q < 4; q++) across.forEach(([part, end], i) => {
      const own = end < .5, u = part * (left / 2 - end), a = (q + .5 + u / left) * PI / 2, near = left / 2 - abs(u);
      const raised = rib * max(cos(PI * (u - full / 2)), lines ? 1.25 * exp(-((near / .8) ** 2)) : -1) * min(1, r / 2);
      const push = out + face * (raised - wave * cos(folds * a)), R = max(0, r + push * aside), k = n * wide + q * across.length + i;
      places.set([R * sin(a), z + push * up, R * cos(a)], 3 * k);
      uvs.set([(own && lines ? part * near : u - full / 2) / 2 + .5, at], 2 * k);
      if (n && i) { const below = k - wide; if (face > 0) faces.push(below - 1, below, k - 1, below, k, k - 1); else faces.push(below - 1, k - 1, below, below, k - 1, k); }
    });
  });
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(places, 3)); shape.setAttribute('uv', new BufferAttribute(uvs, 2)); shape.setIndex(faces); shape.computeVertexNormals();
  smooth(shape.attributes.normal.array, rings.length, across);
  const mesh = new Mesh(shape, { lining: LINING, painted: PAINTED, tocome: TO_COME }[look]);
  mesh.castShadow = look !== 'tocome'; mesh.receiveShadow = look === 'painted'; mesh.userData = { first: rings[0].at, faces: faces.length / (rings.length - 1) };
  return mesh;
}
// Show the rounds from one to another; the last one may be half done
export function reach({ geometry, userData: { first, faces } }, from, to) {
  const all = geometry.index.count, at = v => 6 * round(min(all, max(0, (v - first - 1) * faces)) / 6), start = at(from); geometry.setDrawRange(start, max(0, at(to) - start));
}
// Neighbours that stand in the same place get the same normal, or the light shows a seam there
function smooth(normals, rings, across) {
  const m = across.length, wide = 4 * m;
  for (let n = 0; n < rings; n++) for (let q = 0; q < 4; q++) for (const i of [3, m - 5, m - 1]) {
    const a = 3 * (n * wide + q * m + i), b = 3 * (n * wide + (q * m + i + 1) % wide), sum = [0, 1, 2].map(k => normals[a + k] + normals[b + k]), long = hypot(...sum) || 1;
    for (const k of [0, 1, 2]) normals[a + k] = normals[b + k] = sum[k] / long;
  }
}

