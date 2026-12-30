// What the models are made with: paint, card, wood and brass.
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Shape, SphereGeometry, SRGBColorSpace, Vector2 } from './vendor/three-0.188.0.min.js';

const { PI } = Math;
export const COLOUR = {
  white: '#f3eee0', cream: '#f0dfb8', yellow: '#f2c230', ochre: '#c99a3a', blue: '#a9cbd9', pale: '#cfe3e6', navy: '#1b3246', teal: '#2f7f79', aqua: '#45adc6', mint: '#a9d3bf',
  pink: '#e5b3a8', wood: '#a8713f', dark: '#5e4030', brass: '#c08a3e', red: '#c5281c', black: '#15202a',
};

/* Tools: a thing is made, painted, put in its place and handed back */
const paints = new Map();
export function paint(colour, glow = 0, more = {}) {
  const key = colour + glow + JSON.stringify(more);
  if (!paints.has(key)) paints.set(key, new MeshStandardMaterial({ color: colour, roughness: .85, emissive: colour, emissiveIntensity: glow, ...more }));
  return paints.get(key);
}
export function put(home, shape, material, x = 0, y = 0, z = 0) {
  const thing = new Mesh(shape, material);
  thing.position.set(x, y, z); thing.castShadow = thing.receiveShadow = true; home.add(thing);
  return thing;
}
export function box(home, w, h, d, colour, x, y, z, glow) { return put(home, new BoxGeometry(w, h, d), paint(colour, glow), x, y, z); }
export function rod(home, r, h, colour, x, y, z, glow, top = r) { return put(home, new CylinderGeometry(top, r, h, r < .12 ? 10 : 24), paint(colour, glow), x, y, z); }
export function ball(home, r, colour, x, y, z, glow) { return put(home, new SphereGeometry(r, ...r < .25 ? [14, 10] : [24, 18]), paint(colour, glow), x, y, z); }
export function slab(home, points, thick, colour, x = 0, y = 0, z = 0, glow = 0) {
  const shape = new Shape(points.map(([a, b]) => new Vector2(a, b)));
  return put(home, new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }), paint(colour, glow), x, y, z);
}
export function group(home, x = 0, y = 0, z = 0) { const g = new Group(); g.position.set(x, y, z); home.add(g); return g; }
export function picture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  return map;
}

export function submarineHull(home) {
  const g = group(home);
  put(g, new CapsuleGeometry(.8, 2.6, 12, 28), paint(COLOUR.yellow, .16)).rotation.z = PI / 2;
  box(g, 3.6, .09, 1.64, COLOUR.white, 0, -.1, 0, .2); box(g, 1.1, .7, .7, COLOUR.yellow, -.1, 1, 0, .16); box(g, 1.3, .1, .9, COLOUR.ochre, -.1, 1.38, 0, .16);
  rod(g, .05, .7, COLOUR.ochre, .1, 1.75, 0, .1); box(g, .3, .1, .1, COLOUR.ochre, .2, 2.08, 0, .1);
  for (const x of [-1, -.1, .8]) { rod(g, .27, .1, COLOUR.navy, x, .28, .72).rotation.x = PI / 2 - .3; rod(g, .19, .12, '#ffe2a0', x, .29, .74, 1).rotation.x = PI / 2 - .3; }
  for (const x of [-1, 1]) box(g, .1, .5, .9, COLOUR.navy, x, -.95, 0); for (const z of [-.45, .45]) rod(g, .07, 3.4, COLOUR.navy, 0, -1.2, z).rotation.z = PI / 2;
  slab(g, [[-1.7, 0], [-2.6, .75], [-2.35, 0], [-2.6, -.75]], .08, COLOUR.ochre, 0, 0, -.04, .1);
  const screw = group(g, -2.6, 0, 0); box(screw, .06, 1, .18, COLOUR.white, 0, 0, 0, .2); box(screw, .06, .18, 1, COLOUR.white, 0, 0, 0, .2);
  ball(g, .17, '#fff2c8', 2.05, -.25, .2, 1);
  return { g, move(t) { screw.rotation.x = t * 5; } };
}

// Things that never move by themselves are melted together, one lump for each paint: a few hundred
// small parts then cost no more to draw than a handful.
export function melt(home, but = []) {
  home.updateMatrixWorld(true);
  const lumps = new Map(), moves = new Set(but), back = home.matrixWorld.clone().invert();
  (function look(thing) {
    if (moves.has(thing)) return;
    for (const child of [...thing.children]) look(child);
    if (!thing.isMesh || Array.isArray(thing.material)) return;
    const key = [thing.material.uuid, thing.castShadow].join(), shape = (thing.geometry.index ? thing.geometry.toNonIndexed() : thing.geometry.clone()).applyMatrix4(back.clone().multiply(thing.matrixWorld));
    if (!lumps.has(key)) lumps.set(key, { material: thing.material, casts: thing.castShadow, shapes: [] });
    lumps.get(key).shapes.push(shape); thing.removeFromParent(); thing.geometry.dispose();
    for (const child of [...thing.children]) home.attach(child);
  })(home);
  for (const { material, casts, shapes } of lumps.values()) {
    const whole = new BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const all = new Float32Array(shapes.reduce((n, g) => n + g.attributes.position.count * size, 0)); let at = 0;
      for (const g of shapes) { if (g.attributes[name]) all.set(g.attributes[name].array, at); at += g.attributes.position.count * size; }
      whole.setAttribute(name, new BufferAttribute(all, size));
    }
    put(home, whole, material).castShadow = casts;
  }
}
