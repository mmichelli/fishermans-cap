// The shape the knitting takes. Every knitted round is a ring that knows how many stitches it has, and
// the rings settle where the knitting is strained the least: by itself, or pulled over a head. Nothing
// is drawn here, so it can be run and checked without a page. All lengths are in centimetres.
//
// Known, from the pattern: the stitches in every round, and how wide a stitch is (the test square).
// Estimated: 3.4 rounds to a centimetre, how stretchy rib is (GIVE), and the shape of the head (HEAD).

const { PI, abs, max, min, round, sqrt } = Math;
export const ROUNDS = 3.4;
// How hard the knitting resists: getting longer or shorter, getting wider, being bunched up, bending.
// Rib gives easily sideways and hardly at all lengthwise.
export const GIVE = { long: 1, wide: .12, bunch: .02, bend: .004 };
// As wide as the measure, a little taller than half a ball, and the cap comes down past the widest part.
export const HEAD = { tall: 1.15, below: 3 };
const HOLE = .25;  // what is left in the middle when the yarn is pulled tight

// The stitches in each round, from the fold at the bottom edge to the top
export function counts({ N, rows, start, cuff, tube }) {
  if (tube) return [...Array(round((start / 2 - cuff) * ROUNDS)).fill(N), N / 2, N / 4];
  return [...Array(round((start - cuff) * ROUNDS)).fill(N), ...rows.map(row => row.n), 8];
}

// The strain in the knitting, and which way each ring is pulled. x holds radius and height, ring by ring.
function strain(x, pull, { around, cuffRounds, head, give }) {
  const n = around.length, step = 1 / ROUNDS; let sum = 0; pull.fill(0);
  for (let i = 0; i < n; i++) {
    const r = x[2 * i], z = x[2 * i + 1], c = around[i], layers = i < cuffRounds ? 2 : 1;
    if (i + 1 < n) {
      const wide = 2 * PI * r / c - 1, k = (wide > 0 ? give.wide : give.bunch) * layers * c;
      sum += k * wide * wide; pull[2 * i] += 2 * k * wide * 2 * PI / c;
      const r1 = x[2 * i + 2], dr = r1 - r, dz = x[2 * i + 3] - z, d = sqrt(dr * dr + dz * dz) || 1e-9;
      const long = d / step - 1, q = give.long * layers * c, f = 2 * q * long / step / d; sum += q * long * long;
      pull[2 * i] -= f * dr; pull[2 * i + 1] -= f * dz; pull[2 * i + 2] += f * dr; pull[2 * i + 3] += f * dz;
      // a breath of air, only so that a loose cap stands up instead of falling in
      const air = .0003; sum -= air * PI * (r + r1) ** 2 / 4 * dz;
      pull[2 * i] -= air * PI * (r + r1) / 2 * dz; pull[2 * i + 2] -= air * PI * (r + r1) / 2 * dz; pull[2 * i + 1] += air * PI * (r + r1) ** 2 / 4; pull[2 * i + 3] -= air * PI * (r + r1) ** 2 / 4;
    }
    if (i > 0 && i + 1 < n) for (const k of [0, 1]) {
      const b = x[2 * i - 2 + k] - 2 * x[2 * i + k] + x[2 * i + 2 + k], f = 2 * give.bend * c / step ** 2 * b;
      sum += give.bend * c * (b / step) ** 2; pull[2 * i - 2 + k] += f; pull[2 * i + k] -= 2 * f; pull[2 * i + 2 + k] += f;
    }
    if (head) {
      const up = max(0, z) / head.high, out = r / head.wide, q = sqrt(up * up + out * out);
      if (q < 1) { const k = 60 * c, f = -2 * k * (1 - q) / (q || 1); sum += k * (1 - q) ** 2; pull[2 * i] += f * out / head.wide; pull[2 * i + 1] += f * up / head.high; }
    }
    if (r < 0) { sum += 100 * r * r; pull[2 * i] += 200 * r; }
  }
  const hole = x[2 * n - 2] - HOLE; sum += 400 * hole * hole; pull[2 * n - 2] += 800 * hole;  // drawn together
  pull[1] = 0;  // the edge stays where it is put
  return sum;
}

// Downhill until nothing moves (L-BFGS)
function rest(x, measure, most = 1500) {
  const n = x.length, past = []; let g = new Float64Array(n), e = measure(x, g);
  const dot = (a, b) => { let s = 0; for (let i = 0; i < n; i++) s += a[i] * b[i]; return s; };
  for (let turn = 0; turn < most; turn++) {
    const d = Float64Array.from(g), as = [];
    for (let k = past.length - 1; k >= 0; k--) { const { s, y, p } = past[k], a = p * dot(s, d); as[k] = a; for (let i = 0; i < n; i++) d[i] -= a * y[i]; }
    const newest = past.at(-1), scale = newest ? 1 / (newest.p * dot(newest.y, newest.y)) : .001;
    for (let i = 0; i < n; i++) d[i] *= scale;
    past.forEach(({ s, y, p }, k) => { const b = p * dot(y, d); for (let i = 0; i < n; i++) d[i] += s[i] * (as[k] - b); });
    const slope = dot(g, d); let far = 1, next, g1 = new Float64Array(n), e1;
    for (;; far /= 2) { next = x.map((v, i) => v - far * d[i]); e1 = measure(next, g1); if (e1 <= e - 1e-4 * far * slope || far < 1e-9) break; }
    if (far < 1e-9) { if (!past.length) break; past.length = 0; continue; }
    const s = next.map((v, i) => v - x[i]), y = g1.map((v, i) => v - g[i]), sy = dot(s, y);
    if (sy > 1e-12) { past.push({ s, y, p: 1 / sy }); if (past.length > 12) past.shift(); }
    const gain = e - e1; x = next; g = g1; e = e1;
    if (gain < 1e-9 * abs(e) && Math.hypot(...s) < 1e-4) break;
  }
  return x;
}

// The rings of a cap, from the edge up: radius, height, stitches, and how much knitting there is too
// much of (.2 is a fifth more than fits, so it folds). "width" is stitches per centimetre.
export function settle(plan, width, worn, give = GIVE) {
  const stitches = counts(plan), around = stitches.map(n => n / width), wide = plan.C / 2 / PI;
  const head = worn ? { wide, high: wide * HEAD.tall } : null, cuffRounds = round(plan.cuff * ROUNDS), last = stitches.length - 1;
  // begin as a tall ball that is already outside the head
  const x = new Float64Array(2 * stitches.length), low = worn ? -HEAD.below : 0, radius = worn ? wide * 1.02 : around[0] / 2 / PI;
  stitches.forEach((_, i) => { const u = i / last; x[2 * i] = radius * sqrt(max(.0004, 1 - u ** 4)); x[2 * i + 1] = low + last / ROUNDS * u * .95; });
  const at = rest(x, (v, pull) => strain(v, pull, { around, cuffRounds, head, give }));
  return stitches.map((n, i) => { const r = max(.02, at[2 * i]); return { r, z: at[2 * i + 1], n, stretch: 2 * PI * r / around[i] - 1, extra: max(0, around[i] / (2 * PI * r) - 1) }; });
}

// Where the stitches of the crown stand: each above the ones it grew out of, and as evenly as it can.
// The first row is the last straight round, then one row for every round of the crown, and last the one
// where they are knitted together two and two. In every row
//   angle: which way each stitch faces, in radians       from: the stitches under it, the one on top first
//   to: the stitch above it                              home: where each of the first N has ended up
//   top: which of the first N shows there
export function crownOf({ N, rows }) {
  const pairs = Array.from({ length: 8 }, (_, k) => [2 * k, 2 * k + 1]), alone = n => Array.from({ length: n }, (_, k) => [k]);
  const all = [{ angle: evenly(N), from: null, home: alone(N).flat(), top: alone(N).flat() }];
  for (const from of [...rows.map(row => row.from ?? alone(row.n)), pairs]) {
    const under = all.at(-1); under.to = []; from.forEach((parents, k) => parents.forEach(p => { under.to[p] = k; }));
    all.push({ from, angle: from.map(parents => middle(parents, under.angle)), home: under.home.map(k => under.to[k]), top: from.map(([first]) => under.top[first]) });
  }
  // halfway between its neighbours, and halfway between what is under and over it
  for (let turn = 0; turn < 160; turn++) for (let i = 1; i < all.length; i++) {
    const { angle, from, to } = all[i], n = angle.length, under = all[i - 1].angle, over = all[i + 1]?.angle;
    for (let k = 0; k < n; k++) {
      const beside = (before(angle, k) + after(angle, k)) / 2, below = middle(from[k], under);
      angle[k] = .5 * beside + (over ? .25 * below + .25 * over[to[k]] : .5 * below);
    }
  }
  return all;
}
const middle = (parents, angle) => parents.reduce((sum, p) => sum + angle[p], 0) / parents.length;
export const evenly = n => Array.from({ length: n }, (_, k) => (k + .5) / n * 2 * PI);
// the neighbours of a stitch, also across the start of the round
export const before = (angle, k) => k ? angle[k - 1] : angle.at(-1) - 2 * PI;
export const after = (angle, k) => k < angle.length - 1 ? angle[k + 1] : angle[0] + 2 * PI;
