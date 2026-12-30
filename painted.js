// The knitting as a picture on a surface: what a machine without a graphics card draws, and the part of
// the cap that is not knitted yet.
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from './vendor/three-0.188.0.min.js';
import { after, before } from './fabric.js';

const { sin, cos, PI, max, min, sqrt, round, hypot } = Math;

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

// A surface from rings of { r, z, aside, up, wave, at } and where their stitches stand (crownOf in fabric.js),
// moved out by "out". "face" is 1 when the right side of the knitting is on the outside, and -1 on a cuff
// that is folded up. Every stitch in the first round has a strip of its own, from the left edge of the
// stitch over its middle, and where stitches are knitted together all strips but that of the one on top close up.
export function surface(rings, { folds, look, out = 0, face = 1 }) {
  const many = rings[0].angle.length, wide = 2 * many + 1, rib = look === 'lining' ? 0 : .17, places = new Float32Array(rings.length * wide * 3), uvs = new Float32Array(rings.length * wide * 2), faces = [];
  rings.forEach(({ r, z, aside, up, wave, at, angle, home, top }, n) => {
    function strip(i) {
      const k = home?.[i] ?? i, left = (before(angle, k) + angle[k]) / 2, right = (angle[k] + after(angle, k)) / 2;
      if (!top || top[k] === i) return [left, angle[k]];
      return i < top[k] ? [left, left] : [right, right];
    }
    for (let c = 0; c < wide; c++) {
      const i = c >> 1, a = i < many ? strip(i)[c % 2] : strip(0)[0] + 2 * PI, raised = c % 2 ? rib * (i % 2 ? -1 : 1) * min(1, r / 2) : 0;
      const push = out + face * (raised - wave * cos(folds * a)), R = max(0, r + push * aside), k = n * wide + c;
      places.set([R * sin(a), z + push * up, R * cos(a)], 3 * k);
      uvs.set([c / 4 + .25, at], 2 * k);
      if (n && c) { const below = k - wide; if (face > 0) faces.push(below - 1, below, k - 1, below, k, k - 1); else faces.push(below - 1, k - 1, below, below, k - 1, k); }
    }
  });
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(places, 3)); shape.setAttribute('uv', new BufferAttribute(uvs, 2)); shape.setIndex(faces); shape.computeVertexNormals();
  smooth(shape.attributes.normal.array, rings.length, wide);
  const mesh = new Mesh(shape, { lining: LINING, painted: PAINTED, tocome: TO_COME }[look]);
  mesh.castShadow = look !== 'tocome'; mesh.receiveShadow = look === 'painted'; mesh.userData = { first: rings[0].at, faces: faces.length / (rings.length - 1) };
  return mesh;
}
// Show the rounds from one to another; the last one may be half done
export function reach({ geometry, userData: { first, faces } }, from, to) {
  const all = geometry.index.count, at = v => 6 * round(min(all, max(0, (v - first - 1) * faces)) / 6), start = at(from); geometry.setDrawRange(start, max(0, at(to) - start));
}
// The round begins and ends in the same place, and gets the same normal there, or the light shows a seam
function smooth(normals, rings, wide) {
  for (let n = 0; n < rings; n++) {
    const a = 3 * n * wide, b = a + 3 * (wide - 1), sum = [0, 1, 2].map(k => normals[a + k] + normals[b + k]), long = hypot(...sum) || 1;
    for (const k of [0, 1, 2]) normals[a + k] = normals[b + k] = sum[k] / long;
  }
}
