import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';import assert from 'node:assert/strict';import test from 'node:test';
function harness(source, malabar, opts = {}) {
  const draws = [], strokes = { n: 0 };
  const ctx = new Proxy({ globalAlpha: 1 }, { get(t, k) {
    if (k in t) return t[k];
    if (k === 'drawImage') return (img, x, y, w, h) => draws.push({ x: x + w / 2, y: y + h / 2, a: t.globalAlpha, w });
    if (k === 'stroke') return () => strokes.n++;
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
    return () => {};
  }, set(t, k, v) { t[k] = v; return true; } });
  let canvasParent = null;
  const makeCanvas = () => ({ width: 0, height: 0, setAttribute() {}, getContext: () => ctx, remove() { canvasParent = null; } });
  const classes = new Set();
  const qr = { getBoundingClientRect: () => ({ left: 1660, top: 150, width: 220, height: 220 }) };
  const box = (left, top, width, height) => ({ getBoundingClientRect: () => ({ left, top, width, height }) });
  // Two left modules, the UPI module (QR inside, 14px below its top) and one more right module.
  const shelves = [box(28, 126, 364, 229), box(28, 377, 364, 600), box(1646, 136, 248, 290), box(1646, 448, 248, 197)];
  const holder = { dataset: {}, classList: { contains: c => classes.has(c), toggle: (c, on) => on ? classes.add(c) : classes.delete(c), add: c => classes.add(c), remove: c => classes.delete(c) },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }),
    querySelectorAll: q => !malabar ? [] : q === '.support-qr' ? [qr] : q === '.left-zone > section' ? shelves.slice(0, 2) : q === '.right-zone > section' ? shelves.slice(2) : [], append(c) { canvasParent = holder; } };
  const bar = top => ({ offsetParent: {}, getBoundingClientRect: () => top ? { left: 0, top: 0, width: 1920, height: 88 } : { left: 0, top: 984, width: 1920, height: 96 } });
  const body = { dataset: {}, append() { canvasParent = body; } };
  let rafs = [], intervals = [], now = 0, wall = Date.parse('2026-12-10T12:00:00Z');
  const document = {
    documentElement: holder, body,
    querySelector: q => q === '#stage' ? (malabar ? holder : null) : q === '#top' ? bar(true) : q === '#bottom' ? bar(false) : null,
    querySelectorAll: q => holder.querySelectorAll(q),
    createElement: () => makeCanvas(),
  };
  const css = { '--sx': '420px', '--sy': '100px', '--sw': '1200px', '--sh': '900px' };
  const ctxGlobal = {
    document, Math, Proxy, Set, Object,
    window: { matchMedia: () => ({ matches: !!opts.reduced }) }, matchMedia: () => ({ matches: !!opts.reduced }), location: { search: opts.search || '' },
    getComputedStyle: () => ({ getPropertyValue: k => css[k] || '' }),
    performance: { now: () => now }, URLSearchParams, Date: class extends Date { static now() { return wall; } },
    requestAnimationFrame: f => rafs.push(f), setInterval: f => intervals.push(f),
    MutationObserver: class { observe() {} }, addEventListener() {}, innerWidth: 1920, innerHeight: 1080,
  };
  runInNewContext(source, ctxGlobal);
  const sync = () => intervals.forEach(f => f());
  const run = seconds => { for (let i = 0; i < seconds * 60; i++) { now += 1000 / 60; wall += 1000 / 60; const list = rafs; rafs = []; list.forEach(f => f(now)); } };
  return { holder, body, classes, draws, strokes, sync, run, setWall: iso => { wall = Date.parse(iso); }, canvas: () => canvasParent, fx: () => ctxGlobal.window.FestiveFX.state() };
}

function checkFestive(source) {
  for (const malabar of [true, false]) {
    const h = harness(source, malabar);
    const root = h.holder;
    assert.equal(h.canvas(), null, 'nothing is drawn outside festive dates');
    root.dataset.festive = 'christmas'; h.sync(); h.run(20);
    assert.ok(h.canvas(), 'Christmas adds the snow layer');
    assert.ok(h.draws.length > 1000, 'snow falls');
    const snowAt = h.fx();
    if (malabar) {
      assert.equal(snowAt.surfaces.filter(f => f.kind === 'shelf').length, 4, 'snow settles on top of each side module');
      const floors = snowAt.surfaces.filter(f => f.kind === 'floor');
      assert.equal(floors.length, 2, 'snow drifts at the foot of both side panels');
      assert.ok(floors.every(f => f.x + f.w <= 420 || f.x >= 1620), 'drifts never cover the game window');
      assert.ok(snowAt.surfaces.every(f => !(f.x < 1880 && f.x + f.w > 1660 && f.y - f.max - 4 < 370 && f.y + 2 > 150)), 'no snow cap touches the UPI QR');
    } else {
      assert.equal(JSON.stringify(snowAt.surfaces.map(f => [f.kind, f.y, f.w])), '[["floor",984,1920]]', 'snow settles along the top of the bottom bar');
    }
    assert.ok(snowAt.icicles > 0, 'icicles hang under the top bar');
    assert.ok(snowAt.surfaces.every(f => f.depth > 0 && f.depth <= f.max * 1.13), 'caps stay within their height');
    h.run(90);
    const later = h.fx();
    assert.ok(later.surfaces.reduce((a, f) => a + f.fill, 0) > snowAt.surfaces.reduce((a, f) => a + f.fill, 0), 'snow keeps building up');
    if (malabar) {
      assert.ok(!h.draws.some(d => d.a > 0 && d.x >= 1656 && d.x <= 1884 && d.y >= 146 && d.y <= 374), 'snow never covers the UPI QR');
      assert.ok(h.draws.filter(d => d.x > 430 && d.x < 1610 && d.y > 110 && d.y < 990).every(d => d.a <= .381), 'snow stays faint over gameplay');
      h.classes.add('no-motion'); h.sync();
      assert.equal(h.canvas(), null, 'motion off removes the effects');
      h.classes.delete('no-motion'); h.sync();
      assert.ok(h.canvas(), 'motion on brings them back');
    } else {
      h.body.dataset.motion = 'none'; h.sync();
      assert.equal(h.canvas(), null, 'motion off removes the effects');
      delete h.body.dataset.motion; h.sync();
    }
    root.dataset.festive = 'newyear'; h.sync();
    h.setWall('2027-01-01T10:00:00Z'); h.strokes.n = 0; h.run(30); const calm = h.strokes.n;
    root.dataset.festive = 'normal'; h.sync(); root.dataset.festive = 'newyear';
    h.setWall('2026-12-31T18:30:05Z'); h.sync(); h.strokes.n = 0; h.run(30); const finale = h.strokes.n;
    assert.ok(calm > 0, 'New Year fireworks appear');
    assert.ok(finale > calm * 2, 'midnight IST on 1 January plays a bigger finale');
    root.dataset.festive = 'normal'; h.sync();
    assert.equal(h.canvas(), null, 'the layer is removed when the season ends');
  }
}
function checkOsSetting(source) {
  for (const malabar of [true, false]) {
    const live = harness(source, malabar, { reduced: true });
    live.holder.dataset.festive = 'christmas'; live.sync(); live.run(2);
    assert.ok(live.canvas() && live.draws.length > 50, 'Windows "reduce animations" on the streaming PC does not hide the snow in OBS');
    const preview = harness(source, malabar, { reduced: true, search: '?preview=1' });
    preview.holder.dataset.festive = 'christmas'; preview.sync();
    assert.equal(preview.canvas(), null, 'design previews still respect the OS setting');
  }
}
test('festive effects: settling snow, QR kept clear, motion switch, New Year finale and cleanup',()=>checkFestive(readFileSync('festive.js','utf8')));
test('the streaming PC\'s OS animation setting does not hide effects in OBS',()=>checkOsSetting(readFileSync('festive.js','utf8')));
