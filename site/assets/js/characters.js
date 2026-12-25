'use strict';
// Bea and Migs. Original art made in code for Tayo Pa Rin. Style 'a' = long hair (Bea), style 'b' = short hair (Migs).
(function () {
// ---------- math ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const P = (t, a, b) => clamp((t - a) / (b - a));
const eOut = x => 1 - Math.pow(1 - x, 3);
const eOut5 = x => 1 - Math.pow(1 - x, 5);
const eIn = x => x * x * x;
const eIO = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eBack = x => { const c1 = 1.25, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const TAU = Math.PI * 2;
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// pose lerp helpers
const lp2 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
function lpArm(a, b, k) { return { e: lp2(a.e, b.e, k), h: lp2(a.h, b.h, k), item: k < .5 ? a.item : b.item, rot: lerp(a.rot || 0, b.rot || 0, k) }; }
// blink: list of start times, 0.17 s each
function blinkAt(t, times) { for (const b of times) { const k = (t - b) / 0.17; if (k >= 0 && k <= 1) return Math.sin(k * Math.PI); } return 0; }
function blinkTimes(seed, from, to) { const r = rng(seed); const out = []; let x = from + r() * 1.2; while (x < to) { out.push(x); x += 1.9 + r() * 1.8; } return out; }
// ---------- drawing helpers ----------
function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), rot, 0, TAU); c.fill(); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
function line(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
function heartPath(c, x, y, s) {
  const w = s / 2; c.beginPath();
  c.moveTo(x, y + w * 0.92);
  c.bezierCurveTo(x - w * 1.25, y + w * 0.05, x - w * 0.9, y - w * 1.02, x, y - w * 0.42);
  c.bezierCurveTo(x + w * 0.9, y - w * 1.02, x + w * 1.25, y + w * 0.05, x, y + w * 0.92);
  c.closePath();
}
function font(w, s, fam = 'Nunito') { return `${w} ${s}px ${fam}, "Segoe UI Emoji", sans-serif`; }
function wrap(c, text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { const test = cur ? cur + ' ' + w : w; if (c.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
  if (cur) lines.push(cur); return lines;
}
function softShadow(c, blur, oy, col) { c.shadowColor = col; c.shadowBlur = blur; c.shadowOffsetY = oy; c.shadowOffsetX = 0; }
function noShadow(c) { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; }

// ---------- palettes ----------
const BEA = { id: 'bea', skin: '#EDB792', skinSh: '#D99A74', blush: '240,112,122', hair: '#2B1A16', hairHi: '#5E3A2D', top: '#E8848C', topSh: '#C96872', cuff: '#F4A3A9', inner: '#FFF1DF', pants: '#8FA8CD', pantsSh: '#7790B8', shoe: '#FBF3EA', sleeveLong: true, caseCol: '#F2A7B0' };
const MIGS = { id: 'migs', skin: '#CC906A', skinSh: '#B47751', blush: '222,108,96', hair: '#1A1210', hairHi: '#3E2B22', top: '#2E8A8C', topSh: '#22706F', collar: '#3BA0A0', pants: '#4A4A5C', pantsSh: '#3A3A4B', shoe: '#6B4532', sleeveLong: false, caseCol: '#3B3F4E' };

// ---------- characters ----------
function facePath(c) {
  c.beginPath(); c.moveTo(-90, -8);
  c.bezierCurveTo(-92, -82, -54, -110, 0, -110);
  c.bezierCurveTo(54, -110, 92, -82, 90, -8);
  c.bezierCurveTo(89, 48, 56, 100, 0, 103);
  c.bezierCurveTo(-56, 100, -89, 48, -90, -8);
  c.closePath();
}
function backHair(c, C) {
  if (C.id !== 'bea') return;
  c.fillStyle = C.hair; c.beginPath();
  c.moveTo(0, -128);
  c.bezierCurveTo(72, -128, 114, -82, 112, 0);
  c.bezierCurveTo(110, 82, 130, 150, 118, 200);
  c.quadraticCurveTo(60, 222, 0, 208);
  c.quadraticCurveTo(-60, 222, -118, 200);
  c.bezierCurveTo(-130, 150, -110, 82, -112, 0);
  c.bezierCurveTo(-114, -82, -72, -128, 0, -128);
  c.fill();
}
function frontHair(c, C) {
  const A0 = c.globalAlpha; c.fillStyle = C.hair;
  if (C.id === 'bea') {
    c.beginPath();
    c.moveTo(-101, 24);
    c.bezierCurveTo(-110, -72, -62, -122, 0, -122);
    c.bezierCurveTo(68, -122, 108, -74, 101, 24);
    c.bezierCurveTo(94, -8, 82, -34, 60, -46);
    c.bezierCurveTo(32, -60, -4, -48, -36, -64);
    c.bezierCurveTo(-54, -42, -72, -18, -86, 22);
    c.closePath(); c.fill();
    // side locks over the shoulders
    c.beginPath(); c.moveTo(-101, 0); c.bezierCurveTo(-110, 70, -100, 140, -114, 206); c.bezierCurveTo(-98, 214, -84, 206, -76, 194); c.bezierCurveTo(-84, 120, -80, 60, -86, 6); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(101, 0); c.bezierCurveTo(110, 70, 100, 140, 114, 206); c.bezierCurveTo(98, 214, 84, 206, 76, 194); c.bezierCurveTo(84, 120, 80, 60, 86, 6); c.closePath(); c.fill();
    // shine
    c.strokeStyle = C.hairHi; c.lineWidth = 7; c.lineCap = 'round'; c.globalAlpha = A0 * .7;
    c.beginPath(); c.moveTo(-66, -92); c.quadraticCurveTo(-30, -112, 8, -110); c.stroke(); c.globalAlpha = A0;
    // hair clip
    c.save(); c.translate(64, -66); c.rotate(-0.6); c.fillStyle = '#FFD36E'; rr(c, -15, -6, 30, 12, 6); c.fillStyle = '#F7B941'; rr(c, -15, 1, 30, 5, 3); c.restore();
  } else {
    c.beginPath();
    c.moveTo(-98, 8);
    c.bezierCurveTo(-106, -40, -96, -94, -60, -114);
    c.quadraticCurveTo(-46, -134, -22, -123);
    c.quadraticCurveTo(-6, -142, 16, -127);
    c.quadraticCurveTo(38, -140, 54, -118);
    c.quadraticCurveTo(86, -112, 97, -78);
    c.bezierCurveTo(106, -48, 102, -14, 98, 8);
    c.bezierCurveTo(92, -14, 88, -36, 70, -52);
    c.bezierCurveTo(40, -42, 8, -66, -22, -62);
    c.bezierCurveTo(-52, -56, -74, -40, -86, -18);
    c.bezierCurveTo(-91, -8, -94, 0, -98, 8);
    c.closePath(); c.fill();
    c.strokeStyle = C.hairHi; c.lineWidth = 6; c.lineCap = 'round'; c.globalAlpha = A0 * .8;
    c.beginPath(); c.moveTo(-50, -100); c.quadraticCurveTo(-10, -118, 30, -110); c.stroke(); c.globalAlpha = A0;
  }
}
function eye(c, x, y, C, o) {
  const hp = o.happy || 0, bl = o.blink || 0;
  c.lineCap = 'round';
  if (hp > 0.5) {
    c.strokeStyle = '#2A1A16'; c.lineWidth = 6;
    c.beginPath(); c.arc(x, y + 8, 12, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); return;
  }
  const ry = 15.5 * (1 - bl) * (1 + (o.wide || 0) * 0.18);
  const lx = (o.lookX || 0) * 3.5, ly = (o.lookY || 0) * 3;
  if (ry < 3) {
    c.strokeStyle = '#2A1A16'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(x - 11, y + 3); c.quadraticCurveTo(x, y + 8, x + 11, y + 3); c.stroke();
  } else {
    c.fillStyle = '#2A1A16'; ell(c, x + lx, y + ly, 11.5, ry);
    c.fillStyle = '#fff'; ell(c, x + lx + 3.6, y + ly - ry * 0.38, 4.2 * ry / 15.5, 4.2 * ry / 15.5);
    ell(c, x + lx - 3.4, y + ly + ry * 0.42, 1.8, 1.8);
  }
  if (C.id === 'bea' && ry >= 3) { // lashes
    c.strokeStyle = '#2A1A16'; c.lineWidth = 3.5; const sd = x > 0 ? 1 : -1;
    line(c, x + sd * 10, y - ry * 0.6, x + sd * 17, y - ry * 0.9);
  }
}
function drawHead(c, C, o) {
  const fx = (o.turn || 0) * 16;
  // ears
  c.fillStyle = C.skinSh; ell(c, -88 + fx * .25, 14, 15, 21); ell(c, 88 + fx * .25, 14, 15, 21);
  facePath(c); c.fillStyle = C.skin; c.fill();
  c.save(); facePath(c); c.clip();
  const g = c.createRadialGradient(-34 + fx, -46, 10, 0, 6, 135);
  g.addColorStop(0, 'rgba(255,244,230,0.38)'); g.addColorStop(.6, 'rgba(255,244,230,0)'); g.addColorStop(1, 'rgba(120,50,30,0.16)');
  c.fillStyle = g; c.fillRect(-120, -130, 240, 260);
  if (o.glow) { // phone light on face
    const g2 = c.createRadialGradient(0, 90, 10, 0, 40, 150); g2.addColorStop(0, o.glow); g2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g2; c.fillRect(-120, -130, 240, 260);
  }
  if (o.lift) { // soft warm light so the face does not go grey in a dark room
    c.globalCompositeOperation = 'screen';
    const g4 = c.createRadialGradient(fx * 0.6, 10, 10, fx * 0.6, 10, 125); g4.addColorStop(0, `rgba(255,190,140,${o.lift})`); g4.addColorStop(1, 'rgba(255,190,140,0)');
    c.fillStyle = g4; c.fillRect(-120, -130, 240, 260); c.globalCompositeOperation = 'source-over';
  }
  c.restore();
  // blush
  for (const sx of [-1, 1]) {
    const bx = fx + sx * 56, by = 50;
    const g3 = c.createRadialGradient(bx, by, 2, bx, by, 26); g3.addColorStop(0, `rgba(${C.blush},${0.42 + (o.blushUp || 0) * 0.25})`); g3.addColorStop(1, `rgba(${C.blush},0)`);
    c.fillStyle = g3; ell(c, bx, by, 28, 22);
  }
  // brows
  const bu = (o.brow || 0) * 7;
  c.strokeStyle = C.hair; c.lineCap = 'round'; c.lineWidth = C.id === 'migs' ? 8 : 5.5;
  for (const sx of [-1, 1]) {
    c.beginPath(); c.moveTo(fx + sx * 22, -16 - bu); c.quadraticCurveTo(fx + sx * 36, -26 - bu, fx + sx * 50, -18 - bu * .6); c.stroke();
  }
  eye(c, fx - 35, 18, C, o); eye(c, fx + 35, 18, C, o);
  // nose
  c.strokeStyle = C.skinSh; c.lineWidth = 4.5; c.beginPath(); c.moveTo(fx * 1.25 - 5, 44); c.quadraticCurveTo(fx * 1.25, 49, fx * 1.25 + 5, 44); c.stroke();
  mouth(c, fx * 1.2, 66, o);
  frontHair(c, C);
}
function mouth(c, x, y, o) {
  const op = o.open || 0;
  if (op > 0.05) {
    const w = 20 + op * 7, d = 6 + op * 24;
    c.beginPath(); c.moveTo(x - w, y - 3); c.quadraticCurveTo(x, y + 1, x + w, y - 3);
    c.bezierCurveTo(x + w * 0.85, y + d * 1.15, x - w * 0.85, y + d * 1.15, x - w, y - 3); c.closePath();
    c.fillStyle = '#7A2C33'; c.fill();
    c.save(); c.clip(); c.fillStyle = '#FFFDF8'; c.fillRect(x - w, y - 6, w * 2, 8);
    c.fillStyle = '#E27880'; ell(c, x, y + d * 1.0, w * .62, d * .42); c.restore();
  } else if (o.mouthO) {
    c.fillStyle = '#7A2C33'; ell(c, x, y + 4, 7 + o.mouthO * 2, 8 + o.mouthO * 3);
  } else {
    const sm = o.smile == null ? 1 : o.smile;
    c.strokeStyle = '#7A3532'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 15 - sm * 2, y - sm * 2); c.quadraticCurveTo(x, y + 6 + 9 * sm, x + 15 + sm * 2, y - sm * 2); c.stroke();
  }
}
function torso(c, C, shY) {
  c.beginPath();
  c.moveTo(-40, shY - 8);
  c.bezierCurveTo(-80, shY - 8, -103, shY + 4, -104, shY + 52);
  c.bezierCurveTo(-104, shY + 110, -92, -40, -88, -8);
  c.bezierCurveTo(-86, 14, -70, 24, -50, 26);
  c.lineTo(50, 26);
  c.bezierCurveTo(70, 24, 86, 14, 88, -8);
  c.bezierCurveTo(92, -40, 104, shY + 110, 104, shY + 52);
  c.bezierCurveTo(103, shY + 4, 80, shY - 8, 40, shY - 8);
  c.closePath();
  c.fillStyle = C.top; c.fill();
  c.save(); c.clip();
  const g = c.createLinearGradient(-104, 0, 104, 0);
  g.addColorStop(0, 'rgba(60,20,30,0.16)'); g.addColorStop(.3, 'rgba(0,0,0,0)'); g.addColorStop(.72, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,20,30,0.2)');
  c.fillStyle = g; c.fillRect(-110, shY - 20, 220, 280);
  if (C.id === 'bea') {
    c.fillStyle = C.inner; c.beginPath(); c.moveTo(-36, shY - 10); c.lineTo(36, shY - 10); c.lineTo(24, 30); c.lineTo(-24, 30); c.closePath(); c.fill();
    c.fillStyle = C.skin; c.beginPath(); c.moveTo(-26, shY - 10); c.quadraticCurveTo(0, shY + 26, 26, shY - 10); c.closePath(); c.fill();
    c.strokeStyle = '#E2AE45'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-23, shY - 8); c.quadraticCurveTo(0, shY + 34, 23, shY - 8); c.stroke();
    c.fillStyle = '#E8B64C'; heartPath(c, 0, shY + 30, 15); c.fill();
    c.strokeStyle = C.topSh; c.lineWidth = 4; line(c, -36, shY - 8, -24, 28); line(c, 36, shY - 8, 24, 28);
    c.fillStyle = '#FFF6EE'; for (const y of [shY + 80, shY + 140]) { ell(c, -30, y, 4.5, 4.5); }
  } else {
    c.fillStyle = C.skin; c.beginPath(); c.moveTo(-24, shY - 10); c.lineTo(0, shY + 26); c.lineTo(24, shY - 10); c.closePath(); c.fill();
    c.fillStyle = C.collar;
    c.beginPath(); c.moveTo(-38, shY - 12); c.lineTo(-1, shY + 27); c.lineTo(-30, shY + 34); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(38, shY - 12); c.lineTo(1, shY + 27); c.lineTo(30, shY + 34); c.closePath(); c.fill();
    c.strokeStyle = C.topSh; c.lineWidth = 3.5; line(c, 0, shY + 27, 0, 26);
    c.fillStyle = '#E9F4F1'; for (const y of [shY + 70, shY + 125, shY + 180]) ell(c, 0, y, 4, 4);
  }
  c.restore();
}
function legs(c, C) {
  c.fillStyle = C.pantsSh; rr(c, -82, 62, 60, 132, 26); rr(c, 22, 62, 60, 132, 26);
  c.fillStyle = C.shoe; ell(c, -52, 198, 47, 21); ell(c, 52, 198, 47, 21);
  c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(-98, 204, 92, 6); c.fillRect(6, 204, 92, 6);
  c.fillStyle = C.pants; rr(c, -96, -10, 192, 64, 30);
  ell(c, -50, 58, 47, 38); ell(c, 50, 58, 47, 38);
  c.fillStyle = 'rgba(255,255,255,0.12)'; ell(c, -50, 46, 30, 15); ell(c, 50, 46, 30, 15);
}
function phoneBack(c, x, y, rot, col, glowCol) {
  c.save(); c.translate(x, y); c.rotate(rot);
  if (glowCol) { const g = c.createRadialGradient(0, -20, 10, 0, -20, 150); g.addColorStop(0, glowCol); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; ell(c, 0, -30, 150, 150); }
  c.fillStyle = col; rr(c, -30, -54, 60, 108, 13);
  c.fillStyle = 'rgba(255,255,255,0.18)'; rr(c, -30, -54, 8, 108, 6);
  c.fillStyle = 'rgba(0,0,0,0.35)'; rr(c, -20, -44, 20, 22, 7);
  c.restore();
}
function mug(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.strokeStyle = '#F6EBDD'; c.lineWidth = 8; c.beginPath(); c.arc(30, 2, 15, -1.2, 1.2); c.stroke();
  c.fillStyle = '#F6EBDD'; rr(c, -30, -34, 60, 70, 14);
  c.fillStyle = '#E8848C'; c.fillRect(-30, -8, 60, 12);
  c.fillStyle = '#5A3424'; ell(c, 0, -34, 28, 7);
  c.restore();
}
function hand(c, C, x, y, ang) {
  c.save(); c.translate(x, y); c.rotate(ang);
  c.fillStyle = C.skin; ell(c, 8, 0, 23, 19);
  c.fillStyle = C.skinSh; ell(c, 2, -14, 9, 7, -0.4);
  c.restore();
}
function arm(c, C, a, side, shY) {
  if (!a) return;
  const sx = side * 80, sy = shY + 24;
  const [ex, ey] = a.e, [hx, hy] = a.h;
  const ang = Math.atan2(hy - ey, hx - ex);
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (a.item === 'phone') phoneBack(c, hx + Math.cos(ang) * 6, hy - 30, a.rot || 0, C.caseCol, a.glow);
  if (a.item === 'mug') mug(c, hx + Math.cos(ang) * 14 - side * 8, hy - 6, 1);
  if (C.sleeveLong) {
    c.strokeStyle = C.top; c.lineWidth = 40; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(hx - Math.cos(ang) * 14, hy - Math.sin(ang) * 14); c.stroke();
    c.strokeStyle = C.cuff; c.lineWidth = 36; line(c, hx - Math.cos(ang) * 22, hy - Math.sin(ang) * 22, hx - Math.cos(ang) * 16, hy - Math.sin(ang) * 16);
  } else {
    c.strokeStyle = C.skin; c.lineWidth = 31; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke();
    const mx = lerp(sx, ex, .55), my = lerp(sy, ey, .55);
    c.strokeStyle = C.top; c.lineWidth = 44; line(c, sx, sy, mx, my);
    if (side < 0) { c.strokeStyle = '#2B2B33'; c.lineWidth = 34; line(c, hx - Math.cos(ang) * 26, hy - Math.sin(ang) * 26, hx - Math.cos(ang) * 20, hy - Math.sin(ang) * 20); }
  }
  hand(c, C, hx, hy, ang);
  if (a.item === 'coin') { c.fillStyle = '#E9B949'; ell(c, hx + 14, hy - 8, 11, 11); c.fillStyle = '#F7D77E'; ell(c, hx + 12, hy - 10, 6, 6); }
}
// o: x,y,s,t,lean,tilt,turn,lookX,lookY,blink,happy,open,smile,brow,armL,armR,legs,bounce
function person(c, C, o) {
  c.save(); c.translate(o.x, o.y); c.scale(o.s, o.s);
  const br = Math.sin(((o.t || 0) + (o.phase || 0)) * TAU / 3.4);
  const shY = -212 + br * 2.4 - (o.bounce || 0);
  if (o.legs !== false) legs(c, C);
  c.save(); c.rotate(o.lean || 0);
  const nx = 0, ny = shY - 20, hx = o.headDX || 0, hy = shY - 145;
  const headXf = () => { c.translate(nx, ny); c.rotate(o.tilt || 0); c.translate(hx - nx, hy - ny); };
  c.save(); headXf(); backHair(c, C); c.restore();
  c.fillStyle = C.skinSh; rr(c, -22, shY - 62, 44, 72, 14);
  torso(c, C, shY);
  c.save(); headXf(); drawHead(c, C, o); c.restore();
  arm(c, C, o.armL, -1, shY); arm(c, C, o.armR, 1, shY);
  c.restore(); c.restore();
}
// standard arm poses (local units, pelvis at 0,0)
const POSE = {
  lapL: { e: [-104, -104], h: [-56, -22] }, lapR: { e: [104, -104], h: [56, -22] },
  coinR: { e: [112, -96], h: [52, -132], item: 'coin' },
  phoneL: { e: [-100, -92], h: [-26, -150], item: 'phone' }, phoneR: { e: [100, -92], h: [26, -150] },
  mugR: { e: [104, -92], h: [46, -126], item: 'mug' },
  sipR: { e: [112, -150], h: [26, -246], item: 'mug' },
  mouthR: { e: [96, -140], h: [22, -282] },
  headL: { e: [-152, -330], h: [-86, -402] },
  phoneOneL: { e: [-104, -96], h: [-40, -160], item: 'phone' },
};
window.TPR_ART = { clamp, lerp, P, eOut, eIO, eBack, TAU, rng, lp2, lpArm, blinkAt, blinkTimes, ell, rr, line, heartPath, softShadow, noShadow, person, POSE, STYLES: { a: BEA, b: MIGS } };
})();
