'use strict';
// The small animated scene: two phone windows, each with its own sky for that city's real local hour.
// A heart flies from one to the other and back. Pure function of (t, now) so it can be paused or drawn once.
(function () {
  const A = window.TPR_ART;
  const { clamp, lerp, P, eOut, eIO, TAU, rng, ell, rr, line, heartPath, softShadow, noShadow, person, POSE, lpArm } = A;
  const SW = 1000, SH = 720;
  const CYCLE = 9;
  const LOOKBG = [
    ['#FBE6D8', '#F6D2C2'],
  ];
  const ACCENT = [
    '#D2485E',
  ];
  const TRAIL = [
    'rgba(210,72,94,0.35)',
  ];

  function sky(h) {
    if (h < 5 || h >= 19) return { a: '#1D2949', b: '#3A4878', night: true, sun: null };
    if (h < 7) return { a: '#F4A99B', b: '#FCE3C2', night: false, sun: { y: 0.78, col: '#FFD58A' } };
    if (h < 17) return { a: '#A9D8EC', b: '#FFF1DA', night: false, sun: { y: 0.22, col: '#FFE08A' } };
    return { a: '#EE8E7E', b: '#FBD0A0', night: false, sun: { y: 0.74, col: '#FFB36B' } };
  }

  function windowBg(c, x, y, w, h, hour, t, seed) {
    const s = sky(hour);
    const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, s.a); g.addColorStop(1, s.b);
    c.fillStyle = g; c.fillRect(x, y, w, h);
    const r = rng(seed);
    if (s.night) {
      for (let i = 0; i < 22; i++) {
        const sx = x + r() * w, sy = y + r() * h * 0.55, tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.8 + r()) + i));
        c.fillStyle = `rgba(255,243,214,${tw})`; ell(c, sx, sy, 2.2, 2.2);
      }
      c.fillStyle = '#FFF1CF'; ell(c, x + w * 0.8, y + h * 0.3, 30, 30);
      c.fillStyle = s.a; ell(c, x + w * 0.8 + 13, y + h * 0.3 - 8, 26, 26);
    } else {
      const su = s.sun; const sx = x + w * 0.76, sy = y + 150 + h * su.y * 0.4;
      const gg = c.createRadialGradient(sx, sy, 0, sx, sy, 110); gg.addColorStop(0, 'rgba(255,240,200,0.75)'); gg.addColorStop(1, 'rgba(255,240,200,0)');
      c.fillStyle = gg; ell(c, sx, sy, 110, 110);
      c.fillStyle = su.col; ell(c, sx, sy, 34, 34);
      c.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 2; i++) {
        const cx = x + ((r() * w + t * (8 + i * 5)) % (w + 160)) - 80, cy = y + 70 + i * 60 + r() * 30;
        ell(c, cx, cy, 46, 16); ell(c, cx + 26, cy - 10, 28, 18); ell(c, cx - 22, cy - 6, 22, 14);
      }
    }
    // skyline
    const base = y + h * 0.62;
    c.fillStyle = s.night ? '#18213C' : 'rgba(120,70,70,0.22)';
    let bx = x - 10;
    while (bx < x + w) {
      const bw = 34 + r() * 46, bh = 40 + r() * 120;
      c.fillRect(bx, base - bh, bw, bh + h);
      if (s.night) { c.fillStyle = 'rgba(255,214,140,0.55)'; for (let k = 0; k < 4; k++) if (r() > 0.45) c.fillRect(bx + 8 + (k % 2) * 14, base - bh + 14 + Math.floor(k / 2) * 22, 7, 9); c.fillStyle = '#18213C'; }
      bx += bw + 4;
    }
    // room wall below the window line
    c.fillStyle = s.night ? '#2E3558' : '#F3D9C4'; c.fillRect(x, base + 40, w, h);
    c.fillStyle = s.night ? '#3A426A' : '#EAC9B0'; c.fillRect(x, base + 34, w, 10);
  }

  function fit(c, s, maxW) {
    if (c.measureText(s).width <= maxW) return s;
    while (s.length > 1 && c.measureText(s + '…').width > maxW) s = Array.from(s).slice(0, -1).join('');
    return s + '…';
  }
  function pill(c, x, y, text, sub, dark) {
    c.font = '700 22px Nunito, sans-serif'; sub = fit(c, sub, 330); const subW = c.measureText(sub).width;
    c.font = '800 30px Nunito, "Segoe UI Emoji", sans-serif'; const s = fit(c, text, 250), tw = c.measureText(s).width;
    const w = Math.max(tw, subW) + 44, h = 76;
    c.fillStyle = dark ? 'rgba(10,12,30,0.42)' : 'rgba(60,24,24,0.32)'; rr(c, x - w / 2, y, w, h, 25);
    c.fillStyle = '#FFF'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y + 27);
    c.font = '700 22px Nunito, sans-serif'; c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillText(sub, x, y + 56);
  }

  function phoneWin(c, st, side, rect, t, now, react, blinks) {
    const { x, y, w, h } = rect;
    const tz = side === 'L' ? st.tzA : st.tzB;
    const clock = window.TPR.clock(tz, now);
    const hour = clock.h + clock.mi / 60;
    c.save();
    softShadow(c, 40, 18, 'rgba(70,24,30,0.32)'); c.fillStyle = '#2B2630'; rr(c, x, y, w, h, 52); noShadow(c);
    const bz = 12; c.beginPath(); c.roundRect(x + bz, y + bz, w - bz * 2, h - bz * 2, 42); c.clip();
    windowBg(c, x + bz, y + bz, w - bz * 2, h - bz * 2, hour, t, side === 'L' ? 7 : 19);
    const C = A.STYLES[side === 'L' ? st.styleA : st.styleB] || A.STYLES.a;
    const k = react;
    const bounce = Math.sin(clamp(k) * Math.PI) * 14;
    const phonePose = side === 'L' ? POSE.phoneOneL : { e: [104, -96], h: [40, -160], item: 'phone' };
    const wave = side === 'L' ? { e: [-150, -170], h: [-170, -330] } : { e: [150, -170], h: [170, -330] };
    const arm = lpArm(phonePose, wave, eIO(clamp(k * 1.6)) * (k > 0 ? 1 : 0));
    arm.item = k > 0.35 ? null : 'phone';
    const o = {
      x: x + w / 2, y: y + h + 6, s: 0.8, t, legs: false, phase: side === 'L' ? 0.3 : 1.4,
      blink: A.blinkAt(t % CYCLE, blinks), smile: 1, lookX: side === 'L' ? 0.5 : -0.5, lookY: 0.4,
      turn: side === 'L' ? 0.18 : -0.18, tilt: (side === 'L' ? 0.05 : -0.05) + Math.sin(t * 0.7) * 0.02,
      blushUp: k, happy: k > 0.15 ? 1 : 0, open: k > 0.15 ? 0.3 : 0, bounce,
    };
    if (side === 'L') { o.armL = arm; o.armR = null; } else { o.armR = arm; o.armL = null; }
    person(c, C, o);
    c.restore();
  }
  function label(c, st, side, rect, now) {
    const left = side === 'L', clock = window.TPR.clock(left ? st.tzA : st.tzB, now);
    pill(c, rect.x + rect.w / 2, rect.y + 34, left ? st.nameA : st.nameB, `${clock.text} ${clock.ampm} · ${left ? st.cityNameA : st.cityNameB}`, sky(clock.h).night);
  }

  function floatHearts(c, t0, t, x0, y0, seed) {
    const r = rng(seed);
    for (let i = 0; i < 9; i++) {
      const st = t0 + i * 0.12 + r() * 0.1, life = 1.4 + r() * 0.5, k = (t - st) / life, dx = (r() - 0.5) * 220, s = 22 + r() * 26;
      if (k <= 0 || k >= 1) continue;
      c.save(); c.globalAlpha = Math.sin(k * Math.PI) * 0.95; c.fillStyle = ['#E2566B', '#F28C9A', '#FFB3BD', '#FFFFFF'][i % 4];
      heartPath(c, x0 + dx * eOut(k), y0 - eOut(k) * (150 + r() * 80), s); c.fill(); c.restore();
    }
  }

  function draw(c, st, t, now) {
    const look = st.look || 0;
    const bg = c.createLinearGradient(0, 0, 0, SH); bg.addColorStop(0, LOOKBG[look][0]); bg.addColorStop(1, LOOKBG[look][1]);
    c.fillStyle = bg; c.fillRect(0, 0, SW, SH);
    const L = { x: 46, y: 120, w: 420, h: 560 }, R = { x: 534, y: 120, w: 420, h: 560 };
    const ct = ((t % CYCLE) + CYCLE) % CYCLE;
    // heart L->R 0.4..2.6, R reacts 2.6..4.2; heart R->L 4.8..7.0, L reacts 7.0..8.6
    const reactR = st.still ? 0.5 : clamp((ct - 2.6) / 1.6);
    const reactL = st.still ? 0.5 : clamp((ct - 7.0) / 1.6);
    const bl = [0.9, 3.9, 6.3, 8.2];
    phoneWin(c, st, 'L', L, t, now, reactL > 0 && reactL < 1 ? reactL : st.still ? 0.5 : 0, bl);
    phoneWin(c, st, 'R', R, t, now, reactR > 0 && reactR < 1 ? reactR : st.still ? 0.5 : 0, bl.map(b => b + 0.5));
    // flight path
    const p0 = [226, 520], p2 = [774, 520], p1 = [500, -80];
    c.save(); c.setLineDash([3, 18]); c.lineCap = 'round'; c.lineWidth = 7;
    c.strokeStyle = TRAIL[look];
    c.beginPath(); c.moveTo(...p0); c.quadraticCurveTo(...p1, ...p2); c.stroke(); c.restore();
    const qb = (k) => { const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, d = k * k; return [a * p0[0] + b * p1[0] + d * p2[0], a * p0[1] + b * p1[1] + d * p2[1]]; };
    let hk = -1, dir = 1;
    if (!st.still) {
      if (ct >= 0.4 && ct <= 2.6) { hk = eIO((ct - 0.4) / 2.2); dir = 1; }
      else if (ct >= 4.8 && ct <= 7.0) { hk = 1 - eIO((ct - 4.8) / 2.2); dir = -1; }
    } else hk = 0.5;
    if (hk >= 0) {
      const [hx, hy] = qb(hk);
      const pulse = 1 + 0.08 * Math.sin(t * 9);
      c.save(); softShadow(c, 18, 6, 'rgba(90,20,40,0.35)');
      c.fillStyle = '#FFFFFF'; heartPath(c, hx, hy, 74 * pulse); c.fill(); noShadow(c);
      c.fillStyle = ACCENT[look]; heartPath(c, hx, hy, 58 * pulse); c.fill(); c.restore();
    }
    if (!st.still) { floatHearts(c, 2.6, ct, 774, 500, 5); floatHearts(c, 7.0, ct, 226, 500, 9); }
    // names and times go last, so no heart ever covers them
    label(c, st, 'L', L, now); label(c, st, 'R', R, now);
  }

  function create(canvas, getState, opts = {}) {
    const c = canvas.getContext('2d');
    let raf = 0, visible = true, t0 = performance.now(), running = false;
    const reduce = () => opts.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    function size() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = canvas.clientWidth || 340;
      const W = Math.round(cw * dpr), H = Math.round(cw * dpr * SH / SW);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    }
    function frame() {
      size();
      const st = getState(); if (!st) return;
      const still = reduce();
      c.setTransform(canvas.width / SW, 0, 0, canvas.width / SW, 0, 0);
      const t = still ? 0 : (performance.now() - t0) / 1000;
      draw(c, { ...st, still }, t, Date.now());
    }
    function loop() { raf = 0; frame(); if (running && visible && !reduce()) raf = requestAnimationFrame(loop); }
    function start() { running = true; if (!raf) raf = requestAnimationFrame(loop); }
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && running && !raf) raf = requestAnimationFrame(loop); }) : null;
    if (io) io.observe(canvas);
    // even when still, refresh once a minute so the clocks and skies stay true
    setInterval(() => { if (reduce() || !visible) frame(); }, 30000);
    window.addEventListener('resize', () => frame());
    return { start, frame, stop() { running = false; } };
  }

  window.TPR_SCENE = { create, draw, SW, SH };
})();
