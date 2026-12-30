// Turning, zooming and pointing at the cap, and knitting it. cap.js draws it.
import { about, drawCap, firstOfCrown, lastRound, NOTHING, picture, PLAIN, roundAt, START } from './cap.js';

const { min, max, hypot, exp, abs, floor } = Math, CLOSEST = 8, FOLDING = 8, within = (v, low, high) => min(high, max(low, v));
const KEYS = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, -.15], ArrowDown: [0, .15] };
const calm = matchMedia('(prefers-reduced-motion:reduce)');

// "words" gives the texts in the language of the page
export default function twin(canvas, words) {
  const $ = id => document.getElementById(id), view = { ...START, mode: 'table', look: 'yarn', chosen: NOTHING, knitted: Infinity, done: 0, fold: 1 };
  let plan, ticked = 0, waiting = 0, settling = 0, playing = false, spin = 0, last = 0, sharp = 1, slow = 0;

  /* Drawing. While something moves the picture may get coarser, if the machine needs it; when all is still it is drawn once more, sharp. */
  const full = () => PLAIN ? 1 : min(2, devicePixelRatio || 1);
  function draw(moving = false) { view.moving = moving; if (moving) { clearTimeout(settling); settling = setTimeout(() => draw(), 140); } if (visible) waiting ||= requestAnimationFrame(frame); }
  // out of sight nothing is drawn, and the knitting waits
  let visible = false;
  new IntersectionObserver(([seen]) => { visible = seen.isIntersecting; last = performance.now(); if (visible) draw(playing); }, { rootMargin: '100px' }).observe(canvas);
  function frame(now) {
    waiting = 0; if (!plan) return;
    const gap = max(0, now - last); last = now;  // a frame can be stamped a little before the moment it was asked for
    if (view.moving && gap < 200) { slow = .8 * slow + .2 * gap; if (slow > 26 && sharp > .4) { sharp *= .8; slow = 17; } else if (slow < 17.5 && sharp < 1) sharp = min(1, sharp * 1.03); }
    let going = false;
    if (playing) { knit(min(gap, 60) / 1000); going = playing; }
    if (spin && !down.size) { view.turn += spin; spin *= .94; if (abs(spin) < .0008) spin = 0; else going = true; }
    drawCap(canvas, plan, view, view.moving ? max(.6, full() * sharp) : full());
    if (going) draw(true);
  }

  /* Looking */
  function stay() {
    view.x = within(view.x, 0, canvas.clientWidth * (1 - 1 / view.zoom)); view.y = within(view.y, 0, canvas.clientHeight * (1 - 1 / view.zoom));
    canvas.classList.toggle('near', view.zoom > 1); $('in').disabled = view.zoom >= CLOSEST; $('out').disabled = view.zoom <= 1;
  }
  function turn(dx, dy) { view.turn += dx; view.tilt = within(view.tilt + dy, -.6, 1.55); draw(true); }
  // what lies under the point stays under it
  function zoom(by, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
    const next = within(view.zoom * by, 1, CLOSEST);
    view.x += x / view.zoom - x / next; view.y += y / view.zoom - y / next; view.zoom = next; stay(); draw(true);
  }
  function show(name, on) { $(name).setAttribute('aria-pressed', on); }
  function say() {
    const knitting = view.mode === 'knit', worn = view.mode === 'head', at = knitting && view.fold < 1 ? min(floor(view.done), lastRound(plan) - 1) : view.chosen, edge = way => about(plan, 0, way);
    $('twin').textContent = at === NOTHING ? words().whole(edge('table'), edge('head'), worn) : words().part(about(plan, at, view.mode), plan);
    for (const mode of ['table', 'head', 'knit']) show(mode, view.mode === mode); show('yarn', view.look === 'yarn'); show('strain', view.look === 'strain');
    $('legend').hidden = view.look !== 'strain'; $('knitting').hidden = !knitting; $('play').textContent = playing ? words().pause : words().play; $('twin').setAttribute('aria-live', playing ? 'off' : 'polite');
  }
  function point(e) {
    const box = canvas.getBoundingClientRect(), at = roundAt(e.clientX - box.left, e.clientY - box.top, box.width, box.height);
    view.chosen = at === view.chosen ? NOTHING : at; if (view.mode === 'knit' && at !== NOTHING && view.fold < 1) { stop(); return go(at + 1); } say(); draw();
  }

  /* Knitting: round by round to the top, and then the cuff is folded up */
  const end = () => lastRound(plan) + FOLDING;
  function go(at) {
    const rounds = lastRound(plan), over = max(0, at - rounds) / FOLDING; view.at = at; view.done = min(at, rounds);
    view.fold = plan.tube ? +(over > .5) : over * over * (3 - 2 * over); $('rounds').max = end(); $('rounds').value = at; say(); $('rounds').setAttribute('aria-valuetext', $('twin').textContent); draw(playing);
  }
  // the first rounds slowly, so that you see each stitch come, then quicker, and slower again at the top
  function speed(at) {
    const rounds = lastRound(plan); if (at >= rounds) return FOLDING / 1.8;
    return at > firstOfCrown(plan) && !plan.tube ? 2.4 : min(plan.tube ? 14 : 9, .35 + max(0, at - 1) ** 2 * .9);
  }
  function knit(time) {
    const pace = speed(view.at); view.follow = pace < 1.2 ? 1 : 0; const next = view.at + pace * time;
    if (next >= end()) { playing = false; go(end()); } else go(next);
  }
  function stop() { playing = false; view.follow = 1; }
  function play() { if (playing) stop(); else { playing = true; last = performance.now(); if (view.at >= end()) go(0); } say(); draw(playing); }
  function choose(mode) {
    stop(); view.mode = mode; view.chosen = NOTHING; view.fold = 1;
    // start where the reader is in their own cap, if they have ticked off rounds
    if (mode === 'knit') { go(ticked ? firstOfCrown(plan) + ticked : 0); if (!ticked && !calm.matches) play(); }
    say(); draw();
  }

  /* One finger or the mouse turns it, two fingers zoom and turn. A press that does not move points. */
  const down = new Map(); let moved = 0;
  const middle = () => { const all = [...down.values()], n = all.length, x = all.reduce((s, p) => s + p.x, 0) / n, y = all.reduce((s, p) => s + p.y, 0) / n; return { x, y, apart: n > 1 ? hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 }; };
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); spin = 0; if (!down.size) moved = 0; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (down.size > 1) moved = 99; };
  canvas.onpointermove = e => {
    if (!down.has(e.pointerId)) return;
    const from = middle(); down.set(e.pointerId, { x: e.clientX, y: e.clientY }); const to = middle(), dx = to.x - from.x, dy = to.y - from.y;
    moved += hypot(dx, dy); if (moved < 5) return;
    spin = calm.matches ? 0 : .6 * spin + .4 * dx / 110 / view.zoom; canvas.dataset.at = e.timeStamp; turn(dx / 110 / view.zoom, dy / 110 / view.zoom);
    if (from.apart && to.apart) { const box = canvas.getBoundingClientRect(); zoom(to.apart / from.apart, to.x - box.left, to.y - box.top); }
  };
  canvas.onpointerup = e => {
    if (!down.delete(e.pointerId) || down.size) return;
    if (moved < 5) { spin = 0; return point(e); }
    if (e.timeStamp - canvas.dataset.at > 60 || view.zoom > 1) spin = 0; draw(true);  // it only keeps turning if it was let go on the move
  };
  canvas.onpointercancel = e => { down.delete(e.pointerId); spin = 0; };
  // The wheel scrolls the page until the cap has been clicked; pinching on a trackpad always zooms.
  canvas.addEventListener('wheel', e => {
    const wants = e.ctrlKey || (document.activeElement === canvas && (view.zoom > 1 || e.deltaY < 0)); if (!wants) return;
    e.preventDefault(); const box = canvas.getBoundingClientRect(), notch = e.deltaMode ? 30 : 1;
    zoom(exp(-within(e.deltaY * notch, -60, 60) * (e.ctrlKey ? .012 : .005)), e.clientX - box.left, e.clientY - box.top);
  }, { passive: false });
  canvas.onpointerleave = () => { if (!down.size && document.activeElement === canvas && !canvas.matches(':focus-visible')) canvas.blur(); };
  canvas.onkeydown = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.key]) turn(...KEYS[e.key].map(v => v / view.zoom)); else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4); else return;
    e.preventDefault();
  };
  $('in').onclick = () => zoom(1.6); $('out').onclick = () => zoom(1 / 1.6);
  for (const mode of ['table', 'head', 'knit']) $(mode).onclick = () => choose(mode);
  for (const look of ['yarn', 'strain']) $(look).onclick = () => { view.look = look; say(); draw(); };
  $('play').onclick = play; $('rounds').oninput = () => { stop(); go(+$('rounds').value); draw(true); };
  $('looks').hidden = PLAIN;  // the colours are on the loops of yarn
  canvas.tabIndex = 0; canvas.setAttribute('role', 'application'); canvas.closest('.hat').classList.add('live');

  return {
    draw: () => draw(),
    // a new size, another language, or another round ticked off
    show(next, rounds) {
      const other = next.size !== plan?.size; plan = next; ticked = rounds; view.knitted = ticked ? firstOfCrown(plan) + ticked : Infinity;
      if (other) { view.chosen = NOTHING; if (view.mode === 'knit') { stop(); go(end()); } }
      stay(); say(); draw();
    },
    picture: () => { const made = picture(plan); draw(); return made; }
  };
}
