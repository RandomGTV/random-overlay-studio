// Gentle festive motion for both overlays: snow at Christmas, fireworks and glitter at New Year.
// season.js decides the season and sets data-festive; this file only draws while that is set.
(() => {
  const stage = document.querySelector('#stage');
  const root = stage || document.documentElement;
  const twitch = !stage;
  const IST = 19800000;
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = () => reduced() || (stage ? stage.classList.contains('no-motion') : document.body.dataset.motion === 'none');
  // Never draw over the payment QR, so it always scans.
  const AVOID = ['.support-qr'];
  // Fireworks never pop on the main text lines.
  const QUIET = ['#channel', '#reward-name', '#footer-message', '#footer-name', '.season-title'];
  const GAME_ALPHA = twitch ? 0.22 : 0.3;
  const canvas = document.createElement('canvas');
  canvas.className = 'festive-fx';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, unit = 1, zones = [], game = null, avoid = [], quiet = [], season = 'normal', last = 0, running = false;
  let flakes = [], crystals = [], sparks = [], glints = [], rockets = [], flashes = [], nextBurst = 0, nextGlint = 0, layoutAt = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const inside = (r, x, y, pad = 0) => r && x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
  function alphaAt(x, y) {
    if (avoid.some(r => inside(r, x, y, 4 * unit))) return 0;
    return inside(game, x, y) ? GAME_ALPHA : 1;
  }

  function measure() {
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
      const box = stage.getBoundingClientRect(), k = box.width ? W / box.width : 1;
      avoid = AVOID.flatMap(q => [...stage.querySelectorAll(q)]).map(el => {
        const r = el.getBoundingClientRect();
        return { x: (r.left - box.left) * k, y: (r.top - box.top) * k, w: r.width * k, h: r.height * k };
      }).filter(r => r.w && r.h);
    } else {
      W = innerWidth; H = innerHeight; unit = W / 1920;
      zones = ['#top', '#bottom'].map(q => document.querySelector(q)).filter(el => el && el.offsetParent !== null)
        .map(el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, kind: 'bar' }; });
      const top = zones.find(z => z.y < 2), bottom = zones.find(z => z.y > 2);
      const y0 = top ? top.y + top.h : 0, y1 = bottom ? bottom.y : H;
      game = { x: 0, y: y0, w: W, h: Math.max(0, y1 - y0) };
      avoid = AVOID.flatMap(q => [...document.querySelectorAll(q)]).map(el => el.getBoundingClientRect()).map(r => ({ x: r.left, y: r.top, w: r.width, h: r.height })).filter(r => r.w && r.h);
    }
    const base = stage ? stage.getBoundingClientRect() : { left: 0, top: 0, width: W }, k = base.width ? W / base.width : 1;
    quiet = QUIET.flatMap(q => [...(stage || document).querySelectorAll(q)]).map(el => el.getBoundingClientRect())
      .map(r => ({ x: (r.left - base.left) * k, y: (r.top - base.top) * k, w: r.width * k, h: r.height * k })).filter(r => r.w && r.h);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    layoutAt = performance.now();
  }

  // Pre-drawn soft dots keep each frame cheap inside OBS.
  const dot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d'), grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(.45, 'rgba(255,255,255,.75)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32); return c;
  })();

  function flake(top) {
    const layer = Math.random(), near = layer > .88, mid = layer > .55;
    return {
      x: rand(0, W), y: top ? rand(-H * .1, 0) : rand(0, H),
      r: (near ? rand(2.7, 3.6) : mid ? rand(1.7, 2.4) : rand(1.1, 1.6)) * unit,
      vy: (near ? rand(42, 56) : mid ? rand(28, 40) : rand(16, 26)) * unit,
      a: near ? rand(.75, .9) : mid ? rand(.58, .72) : rand(.38, .5),
      sway: rand(5, 13) * unit, f: rand(.25, .7), p: rand(0, 6.3),
    };
  }
  function crystal(top) {
    const z = pickZone(z => z.kind === 'panel') || { x: 0, y: 0, w: W };
    return { x: rand(z.x + 15 * unit, z.x + z.w - 15 * unit), y: top ? -12 * unit : rand(0, H), s: rand(7, 12) * unit,
      vy: rand(20, 30) * unit, rot: rand(0, 6.3), spin: rand(-.35, .35), sway: rand(8, 16) * unit, f: rand(.2, .45), p: rand(0, 6.3), a: rand(.55, .75) };
  }
  function pickZone(filter) {
    const list = zones.filter(filter); if (!list.length) return null;
    let n = Math.random() * list.reduce((s, z) => s + z.w * z.h, 0);
    for (const z of list) if ((n -= z.w * z.h) <= 0) return z;
    return list[list.length - 1];
  }

  function reset() {
    flakes = []; crystals = []; sparks = []; glints = []; rockets = []; flashes = [];
    if (season === 'christmas') {
      const count = Math.round((twitch ? 70 : 110) * Math.max(.6, unit));
      for (let i = 0; i < count; i++) flakes.push(flake(false));
      for (let i = 0; i < (twitch ? 0 : 8); i++) crystals.push(crystal(false));
    }
    nextBurst = performance.now() + rand(1500, 3500); nextGlint = 0;
  }

  const PALETTES = [['#ffdb88', '#fff3d6'], ['#b29aff', '#ffdb88'], ['#7be4ba', '#fff3d6'], ['#ff9fbe', '#ffdb88']];
  function midnight(now) {
    const ist = new Date(now + IST);
    return ist.getUTCMonth() === 0 && ist.getUTCDate() === 1 && ist.getUTCHours() === 0 && ist.getUTCMinutes() < 3;
  }
  function spot(zone, radius) {
    for (let i = 0; i < 8; i++) {
      const x = rand(zone.x + radius, zone.x + zone.w - radius), y = rand(zone.y + radius * .9, zone.y + zone.h - radius * .9);
      if (![...avoid, ...quiet].some(r => inside(r, x, y, radius + 6 * unit))) return { x, y };
    }
    return null;
  }
  function burst(x, y, radius) {
    const [c1, c2] = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    const n = radius > 50 * unit ? 42 : 22, life = radius > 50 * unit ? rand(1.5, 1.9) : rand(.9, 1.2);
    flashes.push({ x, y, r: radius * .35, t: 0, c: c2 });
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + rand(-.08, .08);
      sparks.push({ x, y, ox: x, oy: y, dx: Math.cos(ang), dy: Math.sin(ang), R: radius * rand(.75, 1.05), t: 0, life, c: i % 3 ? c1 : c2 });
    }
  }
  function launch(now) {
    const big = pickZone(z => z.kind === 'panel' && z.h > 300);
    if (big && Math.random() < .75) {
      const radius = rand(60, 92) * unit, s = spot(big, radius);
      if (s) {
        const rise = Math.min(rand(120, 200) * unit, big.y + big.h - s.y - 10 * unit);
        rockets.push({ x: s.x, y0: s.y + rise, y1: s.y, t: 0, life: .85, radius });
        return;
      }
    }
    const bar = pickZone(z => z.kind === 'bar');
    if (bar) { const radius = Math.min(bar.h * .4, 40 * unit), s = spot(bar, radius); if (s) burst(s.x, s.y, radius); }
  }

  function frame(t) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
    if (t - layoutAt > 2000) measure();
    ctx.clearRect(0, 0, W, H);
    if (season === 'christmas') snow(t / 1000, dt); else newYear(t, dt);
  }

  function snow(s, dt) {
    const wind = Math.sin(s * .07) * 9 * unit;
    for (const f of flakes) {
      f.y += f.vy * dt; f.x += wind * dt;
      if (f.y > H + 6) Object.assign(f, flake(true));
      if (f.x < -10) f.x += W + 20; else if (f.x > W + 10) f.x -= W + 20;
      const x = f.x + Math.sin(s * f.f + f.p) * f.sway, a = f.a * alphaAt(x, f.y);
      if (a <= .01) continue;
      ctx.globalAlpha = a; ctx.drawImage(dot, x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4);
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
    for (const c of crystals) {
      c.y += c.vy * dt; c.rot += c.spin * dt;
      if (c.y > H + 14 * unit) Object.assign(c, crystal(true));
      const x = c.x + Math.sin(s * c.f + c.p) * c.sway, a = c.a * alphaAt(x, c.y);
      if (a <= .01) continue;
      ctx.globalAlpha = a; ctx.lineWidth = 1.2 * unit;
      ctx.save(); ctx.translate(x, c.y); ctx.rotate(c.rot); ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.moveTo(0, 0); ctx.lineTo(0, -c.s);
        ctx.moveTo(0, -c.s * .55); ctx.lineTo(c.s * .25, -c.s * .78);
        ctx.moveTo(0, -c.s * .55); ctx.lineTo(-c.s * .25, -c.s * .78);
      }
      ctx.stroke(); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function newYear(now, dt) {
    const wall = Date.now(), grand = midnight(wall);
    if (now >= nextBurst && rockets.length + (sparks.length ? 1 : 0) < (grand ? 4 : 2)) {
      launch(now);
      nextBurst = now + (grand ? rand(650, 1300) : rand(6000, 12000));
    }
    if (now >= nextGlint) {
      const z = pickZone(() => true);
      if (z) { const x = rand(z.x, z.x + z.w), y = rand(z.y, z.y + z.h); if (alphaAt(x, y) === 1) glints.push({ x, y, t: 0, life: rand(1.2, 2), s: rand(3.5, 6) * unit, c: Math.random() < .7 ? '#ffe7a8' : '#d8cbff' }); }
      nextGlint = now + rand(220, 420);
    }
    ctx.globalCompositeOperation = 'lighter';
    rockets = rockets.filter(r => {
      r.t += dt; const p = Math.min(1, r.t / r.life), e = 1 - (1 - p) ** 2, y = r.y0 + (r.y1 - r.y0) * e;
      const grad = ctx.createLinearGradient(r.x, y, r.x, y + 26 * unit);
      grad.addColorStop(0, 'rgba(255,230,170,.85)'); grad.addColorStop(1, 'rgba(255,230,170,0)');
      ctx.globalAlpha = 1; ctx.strokeStyle = grad; ctx.lineWidth = 1.6 * unit;
      ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x, y + 26 * unit); ctx.stroke();
      if (p >= 1) { burst(r.x, r.y1, r.radius); return false; }
      return true;
    });
    sparks = sparks.filter(k => {
      k.t += dt; const p = k.t / k.life; if (p >= 1) return false;
      const e = 1 - (1 - p) ** 3, drop = 34 * unit * k.t * k.t;
      const x = k.ox + k.dx * k.R * e, y = k.oy + k.dy * k.R * e + drop;
      const tail = 0.10, e0 = 1 - (1 - Math.max(0, p - tail)) ** 3;
      const px = k.ox + k.dx * k.R * e0, py = k.oy + k.dy * k.R * e0 + 34 * unit * Math.max(0, k.t - tail * k.life) ** 2;
      let a = (1 - p) ** 1.4 * alphaAt(x, y);
      if (p > .55) a *= .6 + .4 * Math.sin(k.t * 40 + k.dx * 9);
      if (a <= .01) return true;
      ctx.globalAlpha = Math.min(1, a * 1.1); ctx.strokeStyle = k.c; ctx.lineWidth = 1.9 * unit;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      return true;
    });
    flashes = flashes.filter(f => {
      f.t += dt; const p = f.t / .35; if (p >= 1) return false;
      ctx.globalAlpha = (1 - p) * .55 * alphaAt(f.x, f.y);
      ctx.drawImage(dot, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      return true;
    });
    glints = glints.filter(g => {
      g.t += dt; const p = g.t / g.life; if (p >= 1) return false;
      const a = Math.sin(p * Math.PI), s = g.s * (.6 + .4 * a);
      ctx.globalAlpha = a * .8; ctx.fillStyle = g.c; ctx.beginPath();
      ctx.moveTo(g.x, g.y - s); ctx.quadraticCurveTo(g.x, g.y, g.x + s, g.y); ctx.quadraticCurveTo(g.x, g.y, g.x, g.y + s);
      ctx.quadraticCurveTo(g.x, g.y, g.x - s, g.y); ctx.quadraticCurveTo(g.x, g.y, g.x, g.y - s); ctx.fill();
      return true;
    });
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  function sync() {
    const want = still() ? 'normal' : (root.dataset.festive || 'normal');
    if (want === season && (running || want === 'normal')) return;
    season = want;
    root.classList.toggle('fx-on', season !== 'normal');
    if (season === 'normal') {
      running = false; canvas.remove(); return;
    }
    (stage || document.body).append(canvas);
    measure(); reset();
    if (!running) { running = true; last = 0; requestAnimationFrame(frame); }
  }
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-festive', 'class'] });
  if (!stage) new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-motion'] });
  addEventListener('resize', () => running && measure());
  setInterval(sync, 5000);
  sync();
})();
