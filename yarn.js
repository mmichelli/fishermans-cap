// The yarn itself: one loop for every stitch, the wool it is made of, the needles and the ball.

import { BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3 } from './vendor/three-0.188.0.min.js';

const { sin, cos, asin, PI, min, max } = Math;
export const STITCH = 10 / 27.5, ROUND = 1 / 3.4;  // how wide and how high a loop is drawn before it is fitted, in cm

// the same "random" numbers every time, so that the cap does not change from one picture to the next
export function dice(seed = 1) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

function painted(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'));
  const map = new CanvasTexture(c); map.wrapS = map.wrapT = RepeatWrapping; map.anisotropy = 8; return map;
}
// the twist of the yarn and its fibres, as heights
const twist = painted(128, 128, g => {
  const roll = dice(7); g.fillStyle = '#777'; g.fillRect(0, 0, 128, 128);
  for (let i = -2; i < 6; i++) for (let k = 0; k < 16; k++) { g.strokeStyle = `rgba(${k < 8 ? '0,0,0' : '255,255,255'},.16)`; g.lineWidth = 32 - 2 * k; g.beginPath(); g.moveTo(i * 43, 0); g.lineTo(i * 43 + 43, 128); g.stroke(); }
  for (let i = 0; i < 420; i++) { const x = roll() * 128, y = roll() * 128, long = 8 + roll() * 22; g.strokeStyle = roll() < .5 ? '#0006' : '#fff6'; g.lineWidth = .8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + long * .35, y + long); g.stroke(); }
});
export const WOOL = new MeshPhysicalMaterial({ vertexColors: true, roughness: .92, bumpMap: twist, bumpScale: 3, sheen: .7, sheenRoughness: .5 });
const FLUFF = new MeshStandardMaterial({ roughness: 1, side: DoubleSide, transparent: true, opacity: .55, depthWrite: false });

// The way the yarn takes through a stitch: in from the side, up a leg, over the head and down again.
// A knit stitch has its legs in front of the knitting and a purl behind it. The legs come forward on the
// way up and the head goes back, so that the next loop can come through it.
function way(t, knit) {
  const x = t / 2 / PI - .5 + .19 * sin(2 * t), y = -.92 * cos(t), deep = .02 * sin(t / 2) ** 2 + .23 * sin(t) ** 2 * (1 - .75 * cos(t));
  return new Vector3(x * STITCH * (knit ? 1.12 : 1), y * ROUND, knit ? deep : -deep);
}
function loop(knit, strands, along, around) {
  const places = [], normals = [], uvs = [], colours = [], faces = [], thick = strands > 1 ? .058 : .098;
  for (let s = 0; s < strands; s++) {
    const first = places.length / 3;
    for (let i = 0; i <= along; i++) {
      const t = 2 * PI * i / along, at = way(t, knit), ahead = way(t + .01, knit).sub(way(t - .01, knit)).normalize();
      const side = new Vector3(0, 0, 1).cross(ahead).normalize(), out = ahead.clone().cross(side);
      if (strands > 1) at.addScaledVector(side, (s ? 1 : -1) * thick * .82);
      for (let k = 0; k <= around; k++) {
        const a = 2 * PI * k / around, n = side.clone().multiplyScalar(cos(a)).addScaledVector(out, sin(a)), p = at.clone().addScaledVector(n, thick);
        places.push(p.x / STITCH, p.y / ROUND, p.z); normals.push(n.x * STITCH, n.y * ROUND, n.z); uvs.push(k / around, i / along * 3.2);
        // deep in the knitting it is dark
        const light = min(1, max(0, (p.z + .24) / .54)), tone = .2 + .8 * light; colours.push(tone, tone, tone);
        if (i && k) { const here = first + i * (around + 1) + k, below = here - around - 1; faces.push(below - 1, below, here - 1, below, here, here - 1); }
      }
    }
  }
  return shape(places, normals, faces, uvs, colours);
}
function shape(places, normals, faces, uvs, colours) {
  const g = new BufferGeometry(), put = (name, from, n) => g.setAttribute(name, new BufferAttribute(new Float32Array(from), n));
  put('position', places, 3); put('normal', normals, 3); if (uvs) put('uv', uvs, 2); if (colours) put('color', colours, 3); g.setIndex(faces); return g;
}
// a few loose fibres that stand out from a stitch
function fluff() {
  const roll = dice(3), places = [], normals = [], faces = [];
  for (let i = 0; i < 16; i++) {
    let x = roll() - .5, y = roll() - .5, z = .2 + roll() * .16, a = roll() * 2 * PI; const n = places.length / 3;
    for (let k = 0; k < 5; k++) { const wide = .011 * (1 - k / 5); places.push(x - wide * sin(a), y + wide * cos(a), z, x + wide * sin(a), y - wide * cos(a), z); normals.push(0, 0, 1, 0, 0, 1); x += .09 * cos(a); y += .09 * sin(a); z += .02 * (1.6 - k); a += (roll() - .5) * 1.5; if (k) { const at = n + 2 * k; faces.push(at - 2, at - 1, at, at - 1, at + 1, at); } }
  }
  return shape(places, normals, faces);
}
// Two looks: plain loops for the whole cap, and both strands with fibres for close up
export const LOOKS = {
  far: { knit: loop(true, 1, 14, 5), purl: loop(false, 1, 10, 4) },
  near: { knit: loop(true, 2, 26, 8), purl: loop(false, 2, 20, 6), fluff: fluff() }
};
export const pool = (geometry, most, fibres) => { const mesh = new InstancedMesh(geometry, fibres ? FLUFF : WOOL, most); mesh.frustumCulled = false; mesh.receiveShadow = !fibres; mesh.count = 0; return mesh; };

const plain = (geometry, colour) => new BufferAttribute(new Float32Array(Array.from({ length: geometry.attributes.position.count }, () => colour).flat()), 3);

/* The things around it */
const grain = painted(512, 512, g => {
  const roll = dice(11); g.fillStyle = '#c9a06a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 150; i++) { const y = roll() * 512, bow = roll() * 14; g.strokeStyle = roll() < .6 ? '#8a5c2c22' : '#f0d2a233'; g.lineWidth = 1 + roll() * 4; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + bow, 340, y - bow, 512, y); g.stroke(); }
});
grain.colorSpace = SRGBColorSpace;
const WOOD = new MeshStandardMaterial({ map: grain, roughness: .7 }), BIRCH = new MeshStandardMaterial({ color: '#e8c993', roughness: .5 }), CORD = new MeshStandardMaterial({ color: '#f1ead9', roughness: .4 });
const turned = profile => { const m = new Mesh(new LatheGeometry(profile.map(p => new Vector2(...p)), 96), WOOD); m.castShadow = m.receiveShadow = true; return m; };
// a round board, and a wooden block shaped like a head
export function board(r, z) {
  const m = turned([[0, z - 1], [r - .3, z - 1], [r, z - .75], [r, z - .25], [r - .2, z], [0, z]]), { position, uv } = m.geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 30, (position.getZ(i) + position.getY(i)) / 30);
  return m;
}
export function block(wide, tall, edge, foot) {
  const p = [[wide * .8, foot], [wide * .8, foot + .4], [wide * .58, foot + .9], [wide * .55, edge - 1.4], [wide * .8, edge - .4]];
  for (let k = 0; k <= 16; k++) { const a = k / 16 * PI / 2; p.push([wide * .93 * cos(a) + .001, tall * .86 * sin(a)]); }
  return turned(p);
}
// The needles hold the round that is being knitted; the yarn runs from there to the ball.
// The knitter sits in front: one tip of the circular needle comes in from each side, they cross in the stitch
// that is being knitted, and the knitting turns under them. A round that is too small for the circular needle
// sits on four double-pointed needles, and a fifth one does the knitting.
const TIP = 7.5, PIN = 20;
export const TIGHT = 34;  // cm around: less than this does not go on the circular needle
// how far a tip turns in from the edge of the round, so that the stitches nearest the point lie along it
export const lean = r => 2 * PI * r < TIGHT ? 0 : .9 * asin(min(1, TIP / 2 / r));
export const span = r => 2 * PI * r < TIGHT ? PIN - 1.3 : TIP - 1.3;
function needle(long) {
  const all = new Group(), stick = new Mesh(new CylinderGeometry(.17, .17, long - 1.1, 16), BIRCH), point = new Mesh(new ConeGeometry(.17, 1.1, 16), BIRCH);
  point.position.y = long / 2; all.add(stick, point); return all;
}
export class Work extends Group {
  constructor() {
    super();
    this.cord = new Mesh(new BufferGeometry(), CORD);
    const tip = needle(TIP), pin = needle(PIN - 1.1), back = pin.children[1].clone(); back.position.y *= -1; back.rotation.z = PI; pin.add(back);
    this.tips = [tip, tip.clone()]; this.pin = pin; this.four = new Group(); this.four.add(...[0, 1, 2, 3].map(() => pin.clone()));
    const roll = dice(5), hoop = new TorusGeometry(1, .055, 6, 40), turnTo = new Matrix4(), many = 110;
    this.ball = new InstancedMesh(hoop, WOOL, many); hoop.setAttribute('color', plain(hoop, [.62, .62, .62]));
    for (let i = 0; i < many; i++) { const s = .9 + .08 * i / many; turnTo.makeRotationFromEuler(new Mesh().rotation.set(roll() * PI, roll() * PI, roll() * PI)); turnTo.scale(new Vector3(s, s, s)); this.ball.setMatrixAt(i, turnTo); }
    this.threads = [new Mesh(new BufferGeometry(), WOOL), new Mesh(new BufferGeometry(), WOOL)];  // the yarn is held double
    this.add(this.cord, ...this.tips, this.pin, this.four, this.ball, ...this.threads);
    this.traverse(m => { m.castShadow = true; });
  }
  dye(colour) { for (let i = 0; i < this.ball.count; i++) this.ball.setColorAt(i, colour); this.ball.instanceColor.needsUpdate = true; }
  // "lift" is how much the far ends of the needles rise, "turned" how far the knitting has turned under them, both
  // in radians; "over" is the knitting the yarn lies on before it hangs free, as [r, z] from the needles outwards;
  // "left" is how much yarn there is left, from 1 to 0
  put({ r, z, lift, turned, over, left, place, floor, colour }) {
    const at = new Vector3(0, z, r), pins = 2 * PI * r < TIGHT, size = 3.7 * (.12 + .88 * left) ** (1 / 3);
    // a needle from one side: its point a little past the stitch, the rest of it out to that side
    const hold = (stick, way, long, turn, tilt) => { stick.position.copy(at); stick.rotation.set(0, way * turn, 0); stick.rotateZ(way * (PI / 2 + tilt)); stick.translateY(1.3 - long / 2); stick.translateZ(way > 0 ? .4 : .1); stick.updateMatrix(); };
    for (const tip of this.tips) tip.visible = !pins; this.cord.visible = !pins; this.pin.visible = this.four.visible = pins;
    if (pins) {
      hold(this.pin, 1, PIN, 0, 0); this.pin.position.y += .55; this.four.rotation.y = turned;  // the fifth needle lies level across the others
      this.four.children.forEach((stick, i) => { const a = i * PI / 2 + PI / 4, half = .82 * r; stick.position.set(half * sin(a), z + .1 + .34 * (i % 2), half * cos(a)); stick.rotation.set(0, a, PI / 2); });
    } else {
      this.tips.forEach((tip, i) => hold(tip, i ? 1 : -1, TIP, lean(r), lift));
      // the cord leaves the back end of one tip, goes round behind with the stitches on it, and comes back to the other
      const ends = this.tips.map(tip => [-TIP / 2 + .5, -TIP / 2 - 1.2].map(y => new Vector3(0, y, 0).applyMatrix4(tip.matrix)));
      const from = min(2.6, Math.atan2(ends[1][1].x, ends[1][1].z) + .45), round = [];
      for (let a = from; a <= 2 * PI - from + .001; a += (2 * PI - 2 * from) / 40) round.push(new Vector3((r + .05) * sin(a), z, (r + .05) * cos(a)));
      this.cord.geometry.dispose(); this.cord.geometry = new TubeGeometry(new CatmullRomCurve3([...ends[1], ...round, ...ends[0].reverse()], false, 'centripetal'), 160, .055, 6);
    }
    const home = new Vector3(place.r * sin(place.a), floor + size, place.r * cos(place.a)); this.ball.position.copy(home); this.ball.scale.setScalar(size);
    // the yarn comes from the stitch that was knitted last, on the right needle, and lies on the knitting as far as that goes
    const end = home.clone().setY(floor + size * 1.85), far = over.at(-1)?.[0] ?? r;
    this.threads.forEach((thread, i) => {
      const start = at.clone().add(new Vector3(.45 + .12 * i, .2, .45)), last = end.clone().add(new Vector3(.3 * i - .15, 0, 0));
      const lying = over.map(([wide, high]) => { const a = place.a * (wide - r) / (far - r || 1) + .03 * i; return new Vector3((wide + .3) * sin(a), high + .3, (wide + .3) * cos(a)); });
      const from = lying.at(-1) ?? start, out = new Vector3(from.x, 0, from.z).normalize();
      const drop = (part, away) => from.clone().lerp(last, part).addScaledVector(out, away).setY(from.y + (last.y - from.y) * part ** .7);
      const curve = new CatmullRomCurve3([start, ...lying, from.clone().addScaledVector(out, 1).setY(from.y - .3), drop(.3, 2 - .25 * i), drop(.7, 1.2), last], false, 'centripetal');
      thread.geometry.dispose(); thread.geometry = new TubeGeometry(curve, 64, .06, 7);
      thread.geometry.setAttribute('color', plain(thread.geometry, colour.toArray().map(v => .7 * v)));
    });
  }
}
