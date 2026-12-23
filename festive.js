// Festive motion for both overlays (shared file: keep identical in malabar-live and random-overlay-studio).
// Christmas: layered snowfall that settles into soft caps on panels and the bar edges, wind gusts,
// clumps that slide off full edges, icicles and frost. New Year: a real fireworks show with
// rockets, several shell types, glitter and a midnight finale at 00:00 IST on 1 January.
// season.js decides the season and sets data-festive; this file only draws while that is set.
(() => {
  const stage = document.querySelector('#stage');
  const root = stage || document.documentElement;
  const twitch = !stage;
  const IST = 19800000;
  // OBS is a broadcast surface: the streaming PC's Windows "reduce animations" setting must not switch the
  // effects off for viewers. Only the overlay's own motion switch does; the OS setting counts in previews.
  const preview = typeof location !== 'undefined' && new URLSearchParams(location.search || '').get('preview') === '1';
  const reduced = () => preview && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = () => reduced() || (stage ? stage.classList.contains('no-motion') : document.body.dataset.motion === 'none');
  // Never draw over the payment QR, so it always scans.
  const AVOID = ['.support-qr'];
  // Fireworks never pop on the main text lines.
  const QUIET = ['#channel', '#reward-name', '#footer-message', '#footer-name', '.season-title'];
  // Snow settles on the top edge of these (Malabar side panel modules).
  const SHELVES = ['.left-zone > section', '.right-zone > section'];
  const GAME_ALPHA = twitch ? 0.34 : 0.38;
  const COL = 3;
  // ?snow=full starts with fully built snow (for previews).
  const FULL = typeof location !== 'undefined' && /[?&]snow=full\b/.test(location.search || '');
  const canvas = document.createElement('canvas');
  canvas.className = 'festive-fx';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const caps = document.createElement('canvas');
  const cctx = caps.getContext('2d');
  let W = 0, H = 0, unit = 1, zones = [], game = null, avoid = [], quiet = [], season = 'normal', last = 0, running = false;
  let flakes = [], surfaces = [], walls = [], icicles = [], drops = [], chunks = [], frost = [];
  let particles = [], rockets = [], flashes = [], smoke = [], glints = [];
  let nextBurst = 0, nextGlint = 0, nextChunk = 0, layoutAt = 0, capsAt = 0, capsDirty = true, born = 0, shape = '';
  let wind = 0, gust = 0, gustUntil = 0, nextGust = 0, settledAt = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const inside = (r, x, y, pad = 0) => r && x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
  const hit = (list, x, y, pad) => list.some(r => inside(r, x, y, pad));
  function alphaAt(x, y) {
    if (hit(avoid, x, y, 4 * unit)) return 0;
    return inside(game, x, y) ? GAME_ALPHA : 1;
  }
  // Smooth value noise so caps and drifts look natural, not random.
  const noise = (i, seed) => { const s = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return s - Math.floor(s); };
  const smooth = (x, seed) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return noise(i, seed) * (1 - u) + noise(i + 1, seed) * u; };

  function rects(selectors, scope, box, k) {
    return selectors.flatMap(q => [...(scope.querySelectorAll ? scope.querySelectorAll(q) : [])]).map(el => {
      const r = el.getBoundingClientRect();
      return { x: (r.left - box.left) * k, y: (r.top - box.top) * k, w: r.width * k, h: r.height * k };
    }).filter(r => r.w > 0 && r.h > 0);
  }

  function measure() {
    const box = stage ? stage.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth };
    if (stage) {
      W = 1920; H = 1080; unit = 1;
      const css = getComputedStyle(stage), v = n => parseFloat(css.getPropertyValue('--' + n)) || 0;
      const sx = v('sx'), sy = v('sy'), sw = v('sw') || 1920, sh = v('sh') || 1080;
      game = { x: sx, y: sy, w: sw, h: sh };
      zones = [
        { x: 0, y: 0, w: W, h: sy, kind: 'bar' },
        { x: 0, y: sy + sh, w: W, h: H - sy - sh, kind: 'bar' },
        { x: 0, y: sy, w: sx, h: sh, kind: 'panel' },
        { x: sx + sw, y: sy, w: W - sx - sw, h: sh, kind: 'panel' },
      ];
    } else {
      W = innerWidth; H = innerHeight; unit = W / 1920;
      zones = ['#top', '#bottom'].map(q => document.querySelector(q)).filter(el => el && el.offsetParent !== null)
        .map(el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, kind: 'bar' }; });
      const top = zones.find(z => z.y < 2), bottom = zones.find(z => z.y > 2);
      const y0 = top ? top.y + top.h : 0, y1 = bottom ? bottom.y : H;
      game = { x: 0, y: y0, w: W, h: Math.max(0, y1 - y0) };
    }
    const k = box.width ? W / box.width : 1, scope = stage || document;
    avoid = rects(AVOID, scope, box, k);
    quiet = rects(QUIET, scope, box, k);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; caps.width = W; caps.height = H; }
    const key = JSON.stringify([W, H, game, stage ? rects(SHELVES, scope, box, k).map(r => [Math.round(r.x), Math.round(r.y), Math.round(r.w)]) : 0]);
    if (key !== shape) { shape = key; if (season === 'christmas') build(scope, box, k); }
    layoutAt = performance.now();
  }

  // ---------- sprites: pre-drawn once so each frame stays cheap inside OBS ----------
  function sprite(size, paint) { const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size); return c; }
  const dot = sprite(32, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(.45, 'rgba(255,255,255,.75)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
  });
  const bokeh = sprite(64, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, s * .12, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(236,246,255,.55)'); grad.addColorStop(.7, 'rgba(226,240,255,.32)'); grad.addColorStop(1, 'rgba(226,240,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
  });
  const crystalSprites = [0, 1, 2].map(kind => sprite(48, (g, s) => {
    g.translate(s / 2, s / 2); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.shadowColor = 'rgba(190,225,255,.9)'; g.shadowBlur = 3;
    const R = s * .42;
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3); g.lineWidth = 1.7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R);
      const arms = kind === 0 ? [.45, .7] : kind === 1 ? [.35, .55, .75] : [.6];
      for (const a of arms) { const l = R * (kind === 2 ? .38 : .24) * (1.1 - a * .5); g.moveTo(0, -R * a); g.lineTo(l, -R * a - l * .9); g.moveTo(0, -R * a); g.lineTo(-l, -R * a - l * .9); }
      g.stroke();
      if (kind === 2) { g.lineWidth = 1.2; g.beginPath(); g.moveTo(-R * .16, -R * .3); g.lineTo(0, -R * .4); g.lineTo(R * .16, -R * .3); g.stroke(); }
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 2.2, 0, 7); g.fill();
  }));
  const glowCache = new Map();
  function glow(color) {
    if (!glowCache.has(color)) glowCache.set(color, sprite(32, (g, s) => {
      const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(.18, color); grad.addColorStop(.5, color + '55'); grad.addColorStop(1, color + '00');
      g.fillStyle = grad; g.fillRect(0, 0, s, s);
    }));
    return glowCache.get(color);
  }

  // ---------- Christmas: falling snow ----------
  function flake(top) {
    const layer = Math.random(), depth = layer > .93 ? 3 : layer > .72 ? 2 : layer > .38 ? 1 : 0;
    const r = [rand(.9, 1.3), rand(1.4, 2), rand(2.2, 3), rand(5, 7.5)][depth] * unit;
    return {
      depth, r, x: rand(-20, W + 20), y: top ? rand(-H * .08, -6) : rand(0, H), py: 0,
      vy: [rand(14, 21), rand(24, 34), rand(36, 50), rand(52, 64)][depth] * unit,
      a: [rand(.3, .42), rand(.5, .66), rand(.7, .88), 1][depth],
      sway: rand(4, 14) * unit, f: rand(.25, .75), p: rand(0, 6.3),
      rot: rand(0, 6.3), spin: rand(-.6, .6), kind: Math.floor(Math.random() * 3),
      crystal: depth === 2 && Math.random() < (twitch ? .18 : .3), bokeh: depth === 3,
    };
  }

  // A surface collects snow along a horizontal edge; heights are kept per 3px column.
  function surface(x, y, w, max, kind, seed) {
    const n = Math.max(2, Math.ceil(w / COL)), h = new Float32Array(n), target = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), ends = Math.min(1, Math.min(t, 1 - t) * w / (14 * unit));
      let env = Math.sqrt(clamp(ends, 0, 1));
      if (kind === 'floor') env *= .55 + .45 * Math.max(0, 1 - Math.min(t, 1 - t) * 3.2) ** 1.5;
      target[i] = max * env * (.5 + .36 * smooth(i * .06, seed) + .2 * smooth(i * .23, seed + 3) + .06 * smooth(i * .9, seed + 5));
    }
    return { x, y, w, n, h, target, max, kind, seed };
  }

  function build(scope, box, k) {
    surfaces = []; walls = []; icicles = []; frost = [];
    const s0 = Math.random() * 100;
    if (stage) {
      const shelves = rects(SHELVES, scope, box, k).sort((a, b) => a.y - b.y);
      shelves.forEach((r, i) => {
        const above = shelves.filter(o => o !== r && o.y + o.h <= r.y + 1 && o.x < r.x + r.w && o.x + o.w > r.x);
        const ceiling = above.length ? Math.max(...above.map(o => o.y + o.h)) : game.y;
        const gap = r.y - ceiling;
        if (gap < 7) return;
        const max = clamp(gap * .7, 6, 16);
        if (avoid.some(a => a.x < r.x + r.w && a.x + a.w > r.x && a.y < r.y + 2 && a.y + a.h > r.y - max - 4)) return;
        surfaces.push(surface(r.x - 3, r.y, r.w + 6, max, 'shelf', s0 + i * 7));
      });
      const floorY = game.y + game.h;
      surfaces.push(surface(0, floorY, game.x - 6, 13, 'floor', s0 + 40));
      surfaces.push(surface(game.x + game.w + 6, floorY, W - game.x - game.w - 6, 13, 'floor', s0 + 50));
      // Wind-plastered snow on the outside of the game frame.
      for (const [x, side] of [[game.x - 7, -1], [game.x + game.w + 7, 1]]) {
        const n = Math.ceil(game.h / 4);
        walls.push({ x, side, y: game.y, n, d: Float32Array.from({ length: n }, (_, j) => smooth(j * .22, s0 + x) > .62 ? rand(1, 3) : 0) });
      }
      for (const [x0, x1] of [[10, game.x - 14], [game.x + game.w + 14, W - 10]]) addIcicles(x0, x1, game.y, 9, 22);
      frost.push([0, game.y, 1, 1], [game.x - 7, game.y, -1, 1], [game.x + game.w + 7, game.y, 1, 1], [W, game.y, -1, 1]);
    } else {
      const top = zones.find(z => z.y < 2), bottom = zones.find(z => z.y > 2);
      if (bottom) surfaces.push(surface(0, bottom.y, W, 18 * unit, 'floor', s0 + 1));
      if (top) addIcicles(30 * unit, W - 30 * unit, top.y + top.h, 7, 16);
      if (top) frost.push([0, top.y + top.h, 1, 1], [W, top.y + top.h, -1, 1]);
    }
    for (const s of surfaces) for (let i = 0; i < s.n; i++) s.h[i] = s.target[i] * (FULL ? rand(.95, 1.02) : rand(.55, .68));
    for (const ic of icicles) if (FULL) ic.len = ic.m;
    capsDirty = true;
  }
  function addIcicles(x0, x1, y, every, maxLen) {
    for (let x = x0; x < x1; x += rand(every * .6, every * 1.9) * unit) {
      if (smooth(x * .02, 9) < .35) continue;
      const m = rand(.25, 1) ** 1.6 * maxLen * unit;
      icicles.push({ x, y, m, len: m * rand(.45, .8), w: rand(2.4, 4.4) * unit, drip: rand(4, 30) });
    }
  }

  function surfaceHeight(s, x) { const i = clamp(Math.round((x - s.x) / COL), 0, s.n - 1); return s.h[i]; }
  function land(s, x, r) {
    const c = (x - s.x) / COL, spread = Math.max(1.5, r * 1.6 / COL);
    for (let i = Math.floor(c - spread * 2); i <= Math.ceil(c + spread * 2); i++) {
      if (i < 0 || i >= s.n) continue;
      const add = r * .35 * Math.exp(-((i - c) ** 2) / (spread * spread));
      s.h[i] = Math.min(s.target[i] * 1.12, s.h[i] + add);
    }
    capsDirty = true;
  }

  function settle(dt, s) {
    // Snow keeps building slowly towards a full cap over ~20 minutes, then holds.
    const level = Math.min(1, .62 + (s - born) / 1200), rate = dt * .012;
    for (const f of surfaces) {
      const h = f.h, n = f.n;
      for (let i = 0; i < n; i++) {
        const want = f.target[i] * level;
        if (h[i] < want) h[i] += (want - h[i]) * rate;
      }
      // Gentle relaxation keeps the surface rounded, like real powder.
      for (let i = 1; i < n - 1; i++) {
        const avg = (h[i - 1] + h[i + 1]) / 2;
        h[i] += (avg - h[i]) * Math.min(1, dt * .4);
      }
    }
    capsDirty = true;
  }

  function shed(s) {
    // A full shelf sometimes drops a clump off its downwind end.
    const full = surfaces.filter(f => f.kind === 'shelf' && f.h[0] + f.h[f.n - 1] > f.max * .7);
    if (!full.length) return;
    const f = full[Math.floor(Math.random() * full.length)], right = wind > 0 ? Math.random() < .7 : Math.random() < .3;
    const span = Math.min(f.n, Math.round(rand(5, 11))), x = right ? f.x + f.w - 3 : f.x + 3;
    let lost = 0;
    for (let j = 0; j < span; j++) {
      const i = right ? f.n - 1 - j : j, take = f.h[i] * (1 - j / span) * .75;
      f.h[i] -= take; lost += take;
    }
    const count = Math.round(clamp(lost / 3, 4, 14));
    for (let j = 0; j < count; j++) chunks.push({ x: x + rand(-4, 4), y: f.y - rand(2, 8), vx: (right ? 1 : -1) * rand(8, 26) + wind * 6, vy: rand(-12, 4), r: rand(1.4, 3.2) * unit, life: rand(1.6, 2.6), t: 0 });
    capsDirty = true;
  }

  function paintCaps() {
    cctx.clearRect(0, 0, W, H);
    // Frost creeping in from the corners.
    for (const [x, y, sx, sy] of frost) drawFrost(x, y, sx, sy);
    for (const f of surfaces) {
      const pts = [];
      for (let i = 0; i < f.n; i++) pts.push([f.x + i * COL, f.y - f.h[i]]);
      const trace = () => {
        // Ends curl a little over the edge, like a real snow lip.
        cctx.moveTo(f.x + 2, f.y + 1); cctx.quadraticCurveTo(f.x - 2.5, f.y + 3.5, pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; cctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my); }
        cctx.lineTo(f.x + f.w, pts[pts.length - 1][1]); cctx.quadraticCurveTo(f.x + f.w + 2.5, f.y + 3.5, f.x + f.w - 2, f.y + 1);
      };
      // Contact shadow under the snow.
      cctx.save(); cctx.globalAlpha = .55; cctx.fillStyle = 'rgba(6,20,34,.55)';
      cctx.fillRect(f.x, f.y, f.w, 2.5 * unit); cctx.restore();
      cctx.save();
      cctx.shadowColor = 'rgba(3,14,30,.45)'; cctx.shadowBlur = 7 * unit; cctx.shadowOffsetY = 2 * unit;
      const grad = cctx.createLinearGradient(0, f.y - f.max, 0, f.y + 1);
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(.55, '#f1f7fd'); grad.addColorStop(1, '#bcd3e8');
      cctx.fillStyle = grad; cctx.beginPath(); trace(); cctx.closePath(); cctx.fill();
      cctx.restore();
      // Soft blue shade in the hollows and a bright rim where light catches the top.
      cctx.save(); cctx.beginPath(); trace(); cctx.closePath(); cctx.clip();
      const shade = cctx.createLinearGradient(0, f.y - 4 * unit, 0, f.y + 1);
      shade.addColorStop(0, 'rgba(150,185,220,0)'); shade.addColorStop(1, 'rgba(120,160,205,.55)');
      cctx.fillStyle = shade; cctx.fillRect(f.x - 2, f.y - 6 * unit, f.w + 4, 8 * unit);
      cctx.restore();
      cctx.save(); cctx.strokeStyle = 'rgba(255,255,255,.95)'; cctx.lineWidth = 1.1 * unit; cctx.beginPath();
      cctx.moveTo(pts[0][0], pts[0][1] + .6);
      for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2; cctx.quadraticCurveTo(pts[i][0], pts[i][1] + .6, mx, my + .6); }
      cctx.stroke(); cctx.restore();
    }
    // Snow stuck to the sides of the game frame.
    cctx.fillStyle = '#eef6fd';
    for (const wl of walls) {
      cctx.beginPath();
      for (let j = 0; j < wl.n; j++) {
        const d = wl.d[j]; if (d < .6) continue;
        const y = wl.y + j * 4;
        cctx.moveTo(wl.x, y - 3); cctx.quadraticCurveTo(wl.x + wl.side * d * 1.4, y + 2, wl.x, y + 7);
      }
      cctx.fill();
    }
    // Icicles hanging under the top bar.
    for (const ic of icicles) {
      if (ic.len < 1.5) continue;
      const g = cctx.createLinearGradient(0, ic.y, 0, ic.y + ic.len);
      g.addColorStop(0, 'rgba(250,253,255,.95)'); g.addColorStop(.7, 'rgba(205,228,250,.75)'); g.addColorStop(1, 'rgba(205,228,250,.15)');
      cctx.fillStyle = g; cctx.beginPath();
      cctx.moveTo(ic.x - ic.w / 2, ic.y); cctx.quadraticCurveTo(ic.x - ic.w * .25, ic.y + ic.len * .6, ic.x, ic.y + ic.len);
      cctx.quadraticCurveTo(ic.x + ic.w * .25, ic.y + ic.len * .6, ic.x + ic.w / 2, ic.y); cctx.fill();
      cctx.strokeStyle = 'rgba(255,255,255,.8)'; cctx.lineWidth = .8 * unit; cctx.beginPath();
      cctx.moveTo(ic.x - ic.w * .18, ic.y + 1); cctx.lineTo(ic.x - ic.w * .05, ic.y + ic.len * .7); cctx.stroke();
    }
    capsDirty = false;
  }
  let frostArt = null;
  function drawFrost(x, y, sx, sy) {
    if (!frostArt) frostArt = sprite(160, (g, s) => {
      g.strokeStyle = 'rgba(225,240,255,.5)'; g.lineCap = 'round';
      const branch = (bx, by, ang, len, depth) => {
        if (depth > 4 || len < 3) return;
        const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
        g.lineWidth = Math.max(.5, 1.6 - depth * .3); g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.stroke();
        for (let i = 1; i <= 2; i++) {
          const t = i / 3, px = bx + (ex - bx) * t, py = by + (ey - by) * t;
          branch(px, py, ang + .9 + rand(-.2, .2), len * .42, depth + 1);
          branch(px, py, ang - .9 + rand(-.2, .2), len * .42, depth + 1);
        }
        branch(ex, ey, ang + rand(-.35, .35), len * .62, depth + 1);
      };
      for (let i = 0; i < 6; i++) branch(0, 0, rand(.05, 1.5), rand(28, 62), 0);
      const fade = g.createRadialGradient(0, 0, 0, 0, 0, s);
      fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade; g.fillRect(0, 0, s, s);
    });
    cctx.save(); cctx.translate(x, y); cctx.scale(sx * unit * .62, sy * unit * .62); cctx.globalAlpha = .42; cctx.drawImage(frostArt, 0, 0); cctx.restore();
  }

  function snow(s, dt) {
    // Wind drifts slowly and gusts every so often.
    if (s > nextGust) { gust = rand(-1, 1) > 0 ? rand(1.2, 2.4) : -rand(.8, 1.6); gustUntil = s + rand(3, 6); nextGust = s + rand(18, 40); }
    const base = Math.sin(s * .05) * .45 + Math.sin(s * .013 + 1) * .35, want = base + (s < gustUntil ? gust : 0);
    wind += (want - wind) * Math.min(1, dt * .8);
    if (s > nextChunk) { shed(s); nextChunk = s + rand(7, 16); }
    if (!settledAt || s - settledAt > .25) { settle(settledAt ? s - settledAt : 0, s); settledAt = s; }
    if (capsDirty && performance.now() - capsAt > 300) { paintCaps(); capsAt = performance.now(); }
    ctx.drawImage(caps, 0, 0);
    for (const f of flakes) {
      f.py = f.y;
      f.y += f.vy * dt;
      f.x += wind * (14 + f.depth * 9) * unit * dt;
      f.rot += f.spin * dt;
      if (f.y > H + 10 || f.x < -40 || f.x > W + 40) { Object.assign(f, flake(true)); if (f.x < 0 && wind < 0) f.x = W + 10; continue; }
      const x = f.x + Math.sin(s * f.f + f.p) * f.sway;
      // Mid and near flakes land on surfaces; far flakes pass behind them.
      if (f.depth === 1 || f.depth === 2) {
        let landed = false;
        for (const sf of surfaces) {
          if (x < sf.x || x > sf.x + sf.w) continue;
          const top = sf.y - surfaceHeight(sf, x);
          if (f.py <= top && f.y >= top) { land(sf, x, f.r); landed = true; break; }
        }
        if (!landed) for (const wl of walls) {
          const j = Math.floor((f.y - wl.y) / 4);
          if (j < 0 || j >= wl.n || Math.sign(wind) !== -wl.side || Math.abs(x - wl.x) > 3) continue;
          wl.d[j] = Math.min(6, wl.d[j] + f.r * .5); capsDirty = true; landed = Math.random() < .5; break;
        }
        if (landed) { Object.assign(f, flake(true)); continue; }
      }
      let a = f.a * alphaAt(x, f.y);
      if (f.bokeh && inside(game, x, f.y, 30)) a = 0;
      if (a <= .01) continue;
      ctx.globalAlpha = a;
      if (f.bokeh) ctx.drawImage(bokeh, x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4);
      else if (f.crystal) { const z = f.r * 3.4; ctx.save(); ctx.translate(x, f.y); ctx.rotate(f.rot); ctx.drawImage(crystalSprites[f.kind], -z, -z, z * 2, z * 2); ctx.restore(); }
      else ctx.drawImage(dot, x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4);
    }
    // Falling clumps break up as they drop.
    chunks = chunks.filter(c => {
      c.t += dt; if (c.t > c.life || c.y > H) return false;
      c.vy += 260 * unit * dt; c.vx *= .985; c.x += c.vx * dt; c.y += c.vy * dt;
      const a = (1 - c.t / c.life) * alphaAt(c.x, c.y); if (a <= .01) return true;
      ctx.globalAlpha = a; ctx.drawImage(dot, c.x - c.r * 2, c.y - c.r * 2, c.r * 4, c.r * 4); return true;
    });
    // Icicles grow very slowly and drip now and then.
    for (const ic of icicles) {
      if (ic.len < ic.m) { ic.len += dt * .02 * unit; if (Math.random() < dt * .3) capsDirty = true; }
      ic.drip -= dt;
      if (ic.drip <= 0) { ic.drip = rand(10, 40); if (ic.len > 6 * unit) drops.push({ x: ic.x, y: ic.y + ic.len, vy: 0, t: 0 }); }
    }
    drops = drops.filter(d => {
      d.t += dt; d.vy += 600 * unit * dt; d.y += d.vy * dt;
      if (d.t < .35) { ctx.globalAlpha = .85 * alphaAt(d.x, d.y); ctx.fillStyle = '#e6f3ff'; ctx.beginPath(); ctx.arc(d.x, d.y, 1.4 * unit, 0, 7); ctx.fill(); }
      return d.t < .35;
    });
    // A few glints sparkle on the settled snow.
    if (s > nextGlint && surfaces.length) {
      const f = surfaces[Math.floor(Math.random() * surfaces.length)], i = Math.floor(Math.random() * f.n);
      if (f.h[i] > 3) glints.push({ x: f.x + i * COL, y: f.y - f.h[i] + rand(1, 3), t: 0, life: rand(.6, 1.2), s: rand(2.2, 3.6) * unit, c: '#ffffff' });
      nextGlint = s + rand(.15, .45);
    }
    ctx.globalCompositeOperation = 'lighter'; drawGlints(dt); ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  function drawGlints(dt) {
    glints = glints.filter(g => {
      g.t += dt; const p = g.t / g.life; if (p >= 1) return false;
      if (hit(avoid, g.x, g.y, 6)) return false;
      const a = Math.sin(p * Math.PI), s = g.s * (.6 + .4 * a);
      ctx.globalAlpha = a * .9 * (inside(game, g.x, g.y) ? GAME_ALPHA : 1); ctx.fillStyle = g.c; ctx.beginPath();
      ctx.moveTo(g.x, g.y - s); ctx.quadraticCurveTo(g.x, g.y, g.x + s, g.y); ctx.quadraticCurveTo(g.x, g.y, g.x, g.y + s);
      ctx.quadraticCurveTo(g.x, g.y, g.x - s, g.y); ctx.quadraticCurveTo(g.x, g.y, g.x, g.y - s); ctx.fill();
      return true;
    });
  }

  // ---------- New Year: fireworks ----------
  const PALETTES = [['#ffd27a', '#fff1c9'], ['#ff6f91', '#ffd27a'], ['#8fd3ff', '#ffffff'], ['#b79bff', '#ffd27a'], ['#7cf0c0', '#fff1c9'], ['#ff8a4c', '#ffe3a3']];
  const SHELLS = ['peony', 'peony', 'chrysanthemum', 'willow', 'ring', 'crossette', 'palm', 'strobe'];
  function istParts(ms) { const d = new Date(ms + IST); return { m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), min: d.getUTCMinutes() }; }
  function midnight(now) { const p = istParts(now); return p.m === 0 && p.d === 1 && p.h === 0 && p.min < 3; }
  function eve(now) { const p = istParts(now); return p.m === 11 && p.d === 31 && p.h >= 18; }
  function spot(zone, radius) {
    for (let i = 0; i < 10; i++) {
      const x = rand(zone.x + radius * .8, zone.x + zone.w - radius * .8), y = rand(zone.y + radius * .8, zone.y + zone.h - radius * .7);
      if (!hit(avoid, x, y, radius + 10 * unit) && !hit(quiet, x, y, radius * .5)) return { x, y };
    }
    return null;
  }
  function pickZone(filter) {
    const list = zones.filter(filter); if (!list.length) return null;
    let n = Math.random() * list.reduce((s, z) => s + z.w * z.h, 0);
    for (const z of list) if ((n -= z.w * z.h) <= 0) return z;
    return list[list.length - 1];
  }
  function spark(x, y, vx, vy, o) {
    particles.push(Object.assign({ x, y, px: x, py: y, vx, vy, t: 0, life: 1.4, drag: 2.2, g: 60, size: 2.2, c: '#ffd27a', trail: .8, twinkle: 0, split: 0 }, o));
  }
  function burst(x, y, radius, type, grand) {
    const [c1, c2] = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    const k = radius / 90, speed = radius * 2.4;
    flashes.push({ x, y, r: radius * .55, t: 0, c: c2 });
    for (let i = 0; i < 4; i++) smoke.push({ x: x + rand(-radius, radius) * .4, y: y + rand(-radius, radius) * .4, r: radius * rand(.35, .6), t: 0, life: rand(2.5, 4) });
    const n = Math.round((type === 'palm' ? 12 : type === 'ring' ? 36 : type === 'crossette' ? 14 : 64) * (grand ? 1 : .8) * Math.max(.55, Math.min(1, k + .2)));
    const tilt = rand(0, Math.PI), flat = rand(.35, .7);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + rand(-.05, .05);
      let vx = Math.cos(ang), vy = Math.sin(ang), sp = speed * (type === 'ring' ? 1 : rand(.55, 1));
      if (type === 'ring') { const rx = vx, ry = vy * flat; vx = rx * Math.cos(tilt) - ry * Math.sin(tilt); vy = rx * Math.sin(tilt) + ry * Math.cos(tilt); }
      const o = { c: i % 4 ? c1 : c2, size: 2.2 * unit };
      if (type === 'willow') Object.assign(o, { c: '#ffcf6e', life: rand(2.4, 3.2), drag: 3.2, g: 34 * unit, trail: 1.6, size: 1.9 * unit });
      if (type === 'chrysanthemum') Object.assign(o, { life: rand(1.5, 1.9), trail: 1.4 });
      if (type === 'palm') Object.assign(o, { life: 1.6, size: 3.2 * unit, trail: 1.8, drag: 1.8, c: '#ffd27a' });
      if (type === 'strobe') Object.assign(o, { c: '#ffffff', twinkle: 1, life: rand(1.6, 2.1), trail: .3 });
      if (type === 'crossette') Object.assign(o, { split: .55, life: .7, trail: 1.1 });
      if (type === 'peony' && Math.random() < .25) o.twinkle = .6;
      spark(x, y, vx * sp, vy * sp, o);
    }
  }
  function launch(grand) {
    const type = SHELLS[Math.floor(Math.random() * SHELLS.length)];
    const panels = zones.filter(z => z.kind === 'panel' && z.h > 300);
    const big = panels.length && Math.random() < .8 ? pickZone(z => z.kind === 'panel' && z.h > 300) : null;
    if (big) {
      const radius = (grand ? rand(95, 135) : rand(60, 95)) * unit, s = spot(big, grand ? radius * .55 : radius);
      if (s) {
        const y0 = Math.min(big.y + big.h - 8, s.y + rand(160, 300) * unit);
        rockets.push({ x: s.x + rand(-20, 20), y: y0, tx: s.x, ty: s.y, t: 0, life: rand(.8, 1.15), radius, type, grand, tick: 0 });
        return;
      }
    }
    if (twitch && grand && game.h > 200) {
      const radius = rand(70, 120) * unit, x = rand(W * .1, W * .9), y = game.y + rand(game.h * .15, game.h * .4);
      rockets.push({ x, y: game.y + game.h, tx: x, ty: y, t: 0, life: 1.1, radius, type, grand, tick: 0 }); return;
    }
    const bar = pickZone(z => z.kind === 'bar');
    if (bar) { const radius = Math.min(bar.h * .42, 44 * unit), s = spot(bar, radius); if (s) burst(s.x, s.y, radius, type === 'ring' ? 'peony' : type, grand); }
  }

  function newYear(now, dt) {
    const wall = Date.now(), grand = midnight(wall), busy = grand || eve(wall);
    if (now >= nextBurst && rockets.length < (grand ? 5 : 2) && particles.length < (grand ? 1400 : 600)) {
      launch(grand);
      if (grand && Math.random() < .4) launch(grand);
      nextBurst = now + (grand ? rand(420, 950) : busy ? rand(3500, 7000) : rand(7000, 13000));
    }
    if (now >= nextGlint) {
      const z = pickZone(() => true);
      if (z) { const x = rand(z.x, z.x + z.w), y = rand(z.y, z.y + z.h); if (alphaAt(x, y) === 1 && !hit(quiet, x, y, 4)) glints.push({ x, y, t: 0, life: rand(1.2, 2), s: rand(3.5, 6) * unit, c: Math.random() < .7 ? '#ffe7a8' : '#d8cbff' }); }
      nextGlint = now + rand(220, 420);
    }
    // Drifting smoke from earlier bursts, drawn underneath.
    smoke = smoke.filter(m => {
      m.t += dt; const p = m.t / m.life; if (p >= 1) return false;
      m.y -= 6 * unit * dt; m.x += 4 * unit * dt;
      const a = Math.sin(p * Math.PI) * .07 * alphaAt(m.x, m.y); if (a <= .005) return true;
      ctx.globalAlpha = a; const r = m.r * (1 + p * .6); ctx.drawImage(bokeh, m.x - r, m.y - r, r * 2, r * 2); return true;
    });
    ctx.globalCompositeOperation = 'lighter';
    rockets = rockets.filter(r => {
      r.t += dt; const p = Math.min(1, r.t / r.life), e = 1 - (1 - p) ** 2.2;
      const x = r.x + (r.tx - r.x) * e, y = r.y + (r.ty - r.y) * e;
      r.tick += dt;
      if (r.tick > .02) { r.tick = 0; spark(x + rand(-1, 1), y + 2, rand(-8, 8), rand(10, 40), { c: '#ffcf8a', life: rand(.35, .6), size: 1.6 * unit, drag: 4, g: 40, trail: .2 }); }
      const a = alphaAt(x, y);
      if (a > .01) { ctx.globalAlpha = a; ctx.drawImage(glow('#ffe2a8'), x - 5 * unit, y - 5 * unit, 10 * unit, 10 * unit); }
      if (p >= 1) { burst(r.tx, r.ty, r.radius, r.type, r.grand); return false; }
      return true;
    });
    const next = [];
    for (const k of particles) {
      k.t += dt; const p = k.t / k.life; if (p >= 1) {
        if (k.split) for (let i = 0; i < 4; i++) { const ang = i * Math.PI / 2 + rand(-.3, .3); spark(k.x, k.y, Math.cos(ang) * 90 * unit, Math.sin(ang) * 90 * unit, { c: k.c, life: .6, size: 1.8 * unit, trail: .9 }); }
        continue;
      }
      k.px = k.x; k.py = k.y;
      const d = Math.exp(-k.drag * dt);
      k.vx *= d; k.vy = k.vy * d + k.g * unit * dt;
      k.x += k.vx * dt; k.y += k.vy * dt;
      next.push(k);
      let a = (1 - p) ** 1.3 * alphaAt(k.x, k.y);
      if (k.twinkle && p > .35) a *= Math.random() < .5 ? 1 : .15;
      if (a <= .01) continue;
      ctx.globalAlpha = Math.min(1, a);
      if (k.trail > .3) {
        ctx.strokeStyle = k.c; ctx.lineWidth = k.size * .7; ctx.beginPath();
        ctx.moveTo(k.x - k.vx * dt * k.trail * 3, k.y - k.vy * dt * k.trail * 3); ctx.lineTo(k.x, k.y); ctx.stroke();
      }
      const z = k.size * 3; ctx.drawImage(glow(k.c), k.x - z, k.y - z, z * 2, z * 2);
    }
    particles = next;
    flashes = flashes.filter(f => {
      f.t += dt; const p = f.t / .3; if (p >= 1) return false;
      ctx.globalAlpha = (1 - p) * .6 * alphaAt(f.x, f.y);
      ctx.drawImage(glow(f.c), f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      return true;
    });
    drawGlints(dt);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  // ---------- loop ----------
  function reset() {
    flakes = []; particles = []; rockets = []; flashes = []; smoke = []; glints = []; chunks = []; drops = [];
    surfaces = []; walls = []; icicles = []; frost = []; shape = '';
    if (season === 'christmas') {
      const count = Math.round((twitch ? 95 : 150) * Math.max(.6, unit));
      for (let i = 0; i < count; i++) flakes.push(flake(false));
      born = performance.now() / 1000 - (FULL ? 1200 : 0); settledAt = 0;
    }
    nextBurst = performance.now() + rand(1200, 3000); nextGlint = 0; nextChunk = performance.now() / 1000 + rand(6, 12); nextGust = performance.now() / 1000 + rand(8, 20);
    capsDirty = true;
  }

  function frame(t) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
    if (t - layoutAt > 2000) measure();
    ctx.clearRect(0, 0, W, H);
    if (season === 'christmas') snow(t / 1000, dt); else newYear(t, dt);
  }

  function sync() {
    const want = still() ? 'normal' : (root.dataset.festive || 'normal');
    if (want === season && (running || want === 'normal')) return;
    season = want;
    root.classList.toggle('fx-on', season !== 'normal');
    root.classList.toggle('fx-still', still());
    if (season === 'normal') {
      running = false; canvas.remove(); return;
    }
    (stage || document.body).append(canvas);
    measure(); reset(); measure();
    if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
  }
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-festive', 'class'] });
  if (!stage) new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-motion'] });
  addEventListener('resize', () => running && measure());
  setInterval(sync, 5000);
  sync();
  // Read-only view for tests and the Studio preview.
  window.FestiveFX = Object.freeze({ state: () => ({ season, running, surfaces: surfaces.map(f => ({ x: f.x, y: f.y, w: f.w, max: f.max, kind: f.kind, depth: Math.max(...f.h), fill: f.h.reduce((a, b) => a + b, 0) / f.target.reduce((a, b) => a + b, 0) })), icicles: icicles.length, particles: particles.length }) });
})();
