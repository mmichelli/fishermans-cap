// The cap as a model, knitted from the same numbers as the pattern: as many ribs as there are knit
// stitches, eaten up along four lines on the way to the top. Drawn onto the page's own canvas.

import { BufferAttribute, BufferGeometry, CanvasTexture, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, RepeatWrapping, Scene, SRGBColorSpace, WebGLRenderer } from './vendor/three-0.188.0.min.js';

const { sin, cos, tan, PI, abs, max, min, exp } = Math;
const ROUNDS = 3.4, TILT = .4, RIB = .17, VIEW = 18 * PI / 180;
const renderer = new WebGLRenderer({ alpha: true, antialias: true }), scene = new Scene(), camera = new PerspectiveCamera(18, 1, 1, 1000);
const sky = new HemisphereLight('#ffffff', '#7d3a34', 1.5), sun = new DirectionalLight('#fff2dc', 2.6); sun.position.set(-7, 9, 10); scene.add(sky, sun);
let cap, made = '';

// one knit stitch and one purl, one round high
function stitches() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#7c1610'; g.fillRect(0, 0, 128, 64);
  g.lineCap = 'round';
  for (const side of [-1, 1]) for (const up of [-64, 0, 64]) {
    for (const [colour, wide] of [['#a41f17', 30], ['#cf2e21', 22], ['#de4435', 7]]) { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); g.moveTo(64 + side * 27, up + 4); g.lineTo(64 + side * 9, up + 54); g.stroke(); }
  }
  const map = new CanvasTexture(c); map.wrapS = map.wrapT = RepeatWrapping; map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  return map;
}
const wool = new MeshStandardMaterial({ map: stitches(), roughness: .95, side: DoubleSide });

// A surface from a profile: [radius, height, distance knitted, stitches left between two lines]
function knit(profile, full, lines) {
  const across = full * 5, places = [], uvs = [], faces = [], wide = 4 * (across + 1);
  profile.forEach(([r, z, d, left], n) => {
    const [r0, z0] = profile[max(0, n - 1)], [r1, z1] = profile[min(profile.length - 1, n + 1)], long = Math.hypot(r1 - r0, z1 - z0) || 1, out = (z1 - z0) / long, up = -(r1 - r0) / long;
    for (let q = 0; q < 4; q++) for (let i = 0; i <= across; i++) {
      const u = (i / across - .5) * left, a = (q + .5 + u / left) * PI / 2, line = exp(-(((left / 2 - abs(u)) / .8) ** 2));
      const raised = RIB * max(cos(PI * (u - full / 2)), lines ? 1.25 * line : -1) * min(1, r / 2);
      const R = r + raised * out;
      places.push(R * sin(a), z + raised * up, R * cos(a)); uvs.push((u - full / 2) / 2 + .5, d * ROUNDS);
      if (n && i < across) { const here = n * wide + q * (across + 1) + i, below = here - wide; faces.push(below, below + 1, here, below + 1, here + 1, here); }
    }
  });
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3)); shape.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); shape.setIndex(faces); shape.computeVertexNormals();
  return new Mesh(shape, wool);
}
function build({ C, H, w, crown, cuff, tube }) {
  cap?.children.forEach(m => m.geometry.dispose()); cap?.removeFromParent();
  const r = C / 2 / PI, straight = max(0, H - r * PI / 2), body = [], fold = [];
  for (let n = 0; n <= 110; n++) {
    const d = H * n / 110, f = max(0, (d - straight) / (H - straight)) * PI / 2, eaten = tube ? 0 : max(0, (d - (H - crown)) / crown);
    body.push([max(.02, r * cos(f) ** .92), min(d, straight) + r * sin(f), d, w - (w - 4) * eaten]);
  }
  // the cuff: up on the outside, and in over the edge at both ends
  for (let n = 0; n <= 40; n++) { const u = n / 40, end = max(0, abs(u - .5) * 2 - .86) / .14; fold.push([r + (tube ? 1 : .62) - .5 * end ** 2, -.1 + (cuff + .2) * u, cuff * u, w]); }
  cap = new Group(); cap.add(knit(body, w, !tube), knit(fold, w, !tube)); scene.add(cap);
  return { r: r + (tube ? 1.2 : .8), straight };
}
let size;
export default function drawCap(canvas, plan, turn) {
  const key = [plan.C, plan.H, plan.w, plan.cuff, plan.tube].join();
  if (key !== made) { size = build(plan); made = key; }
  const dots = min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  // how far the cap reaches above and below its own middle when it is tilted towards you
  const over = size.straight * cos(TILT) + size.r, under = size.r * sin(TILT), seen = 1.08 * max(over + under, 2 * size.r * h / w), far = seen / 2 / tan(VIEW / 2) + size.r;
  const middle = (over - under) / 2 / cos(TILT);
  camera.aspect = w / h; camera.position.set(0, middle + far * sin(TILT), far * cos(TILT)); camera.lookAt(0, middle, 0); camera.updateProjectionMatrix();
  cap.rotation.y = turn; renderer.setPixelRatio(dots); renderer.setSize(w, h, false); renderer.render(scene, camera);
  canvas.width = w * dots; canvas.height = h * dots; canvas.getContext('2d').drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height);
}
