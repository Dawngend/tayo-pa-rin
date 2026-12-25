'use strict';
// Shared by the maker (index.html) and the card (card.html).
// Text rules, dates and time zones, and the link codec (compress + encrypt + base64url).
(function () {
  const TPR = {};

  // ---------------- limits ----------------
  // The whole link should stay under LINK_SAFE characters (see README, "Link length").
  TPR.LIMITS = { name: 40, hint: 80, letter: 2400, prompt: 280, signoff: 60 };
  TPR.LINK_SAFE = 2000;
  // Used to count the link length before the page is online. build.py puts the real address here.
  TPR.ONLINE_BASE = 'https://tayoparin.pages.dev/card.html#';
  // Pages opened as plain files have no origin to name.
  TPR.messageTarget = () => location.protocol === 'file:' ? '*' : location.origin;
  // Daily counter: off unless build.py --count turns it on (README, "Counting").
  // It sends one word (maker, made or read) and nothing else: no names, no date, no letter, no cookie.
  TPR.COUNT = true;
  TPR.count = word => {
    if (!TPR.COUNT || location.protocol === 'file:' || !navigator.sendBeacon) return;
    try { navigator.sendBeacon('/api/count', word); } catch (e) { /* counting never gets in the way */ }
  };
  TPR.PROMPTS = [
    'Naaalala ko pa noong…',
    'Ang pinaka-miss ko sa\u2019yo…',
    'Salamat kasi…',
    'Pag nagkita tayo ulit, gusto kong…',
  ];

  // ---------------- text ----------------
  // Strip control chars (keep \n), bidi overrides, normalise. Never used for HTML: all output uses textContent.
  const BAD = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
  TPR.clean = function (s, max, multiline) {
    if (typeof s !== 'string') return '';
    s = s.normalize('NFC').replace(/\r\n?/g, '\n').replace(BAD, '');
    if (!multiline) s = s.replace(/\n+/g, ' ');
    else s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    s = s.trim();
    if (max && TPR.len(s) > max) s = Array.from(s).slice(0, max).join('').trim();
    return s;
  };
  TPR.len = s => Array.from(s || '').length;


  // ---------------- dates ----------------
  const pad = n => String(n).padStart(2, '0');
  TPR.daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m is 1-12
  TPR.parseDate = function (s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > TPR.daysInMonth(y, mo)) return null;
    return { y, m: mo, d };
  };
  TPR.isoDate = o => `${o.y}-${pad(o.m)}-${pad(o.d)}`;
  const epochDay = o => Date.UTC(o.y, o.m - 1, o.d) / 86400000;
  const fmtCache = {};
  function parts(tz, ms) {
    const k = tz;
    const f = fmtCache[k] || (fmtCache[k] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
    const o = {}; for (const p of f.formatToParts(new Date(ms))) o[p.type] = p.value;
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second };
  }
  TPR.zoned = parts;
  TPR.todayIn = (tz, ms) => { const p = parts(tz, ms); return { y: p.y, m: p.m, d: p.d }; };
  TPR.offsetMin = function (tz, ms) {
    const p = parts(tz, ms);
    return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000) / 60000);
  };
  // Day 1 is the date itself.
  TPR.dayNumber = (date, today) => epochDay(today) - epochDay(date) + 1;
  TPR.isFuture = (date, today) => epochDay(date) > epochDay(today);
  // the monthsary day in a given month (29, 30, 31 fall back to the last day of short months)
  TPR.monthsaryDay = (date, y, m) => Math.min(date.d, TPR.daysInMonth(y, m));
  TPR.monthsCount = function (date, today) {
    let n = (today.y - date.y) * 12 + (today.m - date.m);
    if (today.d < TPR.monthsaryDay(date, today.y, today.m)) n--;
    return Math.max(0, n);
  };
  TPR.isMonthsaryToday = (date, today) => epochDay(today) > epochDay(date) && today.d === TPR.monthsaryDay(date, today.y, today.m);

  const MONTHS = ['Enero', 'Pebrero', 'Marso', 'Abril', 'Mayo', 'Hunyo', 'Hulyo', 'Agosto', 'Setyembre', 'Oktubre', 'Nobyembre', 'Disyembre'];
  const MON3 = ['Ene', 'Peb', 'Mar', 'Abr', 'May', 'Hun', 'Hul', 'Ago', 'Set', 'Okt', 'Nob', 'Dis'];
  const DAYS = ['Linggo', 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado'];
  TPR.longDate = o => `${MONTHS[o.m - 1]} ${o.d}, ${o.y}`;
  TPR.shortDate = o => `${MON3[o.m - 1]} ${o.d}`;
  TPR.weekday = o => DAYS[new Date(Date.UTC(o.y, o.m - 1, o.d)).getUTCDay()];
  TPR.clock = function (tz, ms) {
    const p = parts(tz, ms); const h12 = p.h % 12 || 12;
    return { text: `${h12}:${pad(p.mi)}`, ampm: p.h < 12 ? 'AM' : 'PM', h: p.h, mi: p.mi, s: p.s, part: TPR.dayPart(p.h) };
  };
  TPR.dayPart = h => h < 5 ? 'madaling-araw' : h < 11 ? 'umaga' : h < 13 ? 'tanghali' : h < 18 ? 'hapon' : 'gabi';
  TPR.num = n => n.toLocaleString('en-US');
  // How far apart two clocks are, for the maker and the card: "5 oras", "4 na oras", "4½ oras", "30 minuto".
  // The linker follows the number as it is spoken. Apat, anim and siyam end in a consonant and take "na"
  // (4, 6, 9, 14, 16, 19: "apat na oras"); the others take "-ng" in speech, which a numeral does not show ("5 oras").
  // With a half hour the fraction is said last, so "4½ oras" takes no "na".
  const linked = n => [4, 6, 9].includes(n % 10) ? `${n} na` : `${n}`;
  TPR.timeApart = function (minutes) {
    const h = Math.floor(minutes / 60), r = minutes % 60;
    if (r === 0) return `${linked(h)} oras`;
    if (r === 30) return h === 0 ? '30 minuto' : `${h}½ oras`;
    return h === 0 ? `${linked(r)} minuto` : `${linked(h)} oras at ${linked(r)} minuto`;
  };

  TPR.distanceKm = function (a, b) {
    const R = 6371, r = x => x * Math.PI / 180;
    const dLa = r(b.lat - a.lat), dLo = r(b.lon - a.lon);
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  };

  // Web Crypto and raw deflate are missing in old browsers.
  TPR.supported = function () {
    try { new CompressionStream('deflate-raw'); new DecompressionStream('deflate-raw'); return !!crypto.subtle; } catch (e) { return false; }
  };

  // ---------------- bytes ----------------
  const te = new TextEncoder(), td = new TextDecoder('utf-8', { fatal: true });
  TPR.b64url = function (bytes) {
    let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  TPR.unb64url = function (s) {
    if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('chars');
    s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    const bin = atob(s); const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out;
  };
  async function pipe(bytes, stream) {
    const s = new Blob([bytes]).stream().pipeThrough(stream);
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  const deflate = b => pipe(b, new CompressionStream('deflate-raw'));
  const inflate = b => pipe(b, new DecompressionStream('deflate-raw'));
  const concat = arrs => { const n = arrs.reduce((a, b) => a + b.length, 0), o = new Uint8Array(n); let i = 0; for (const a of arrs) { o.set(a, i); i += a.length; } return o; };
  const sha = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b));

  // ---------------- key ----------------
  const ITER = 200000;
  async function deriveKey(dateIso, salt) {
    const base = await crypto.subtle.importKey('raw', te.encode('tayoparin/v1/' + dateIso), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  // ---------------- link format v1 ----------------
  // [1 version][1 flags][16 salt][12 iv][2 publen][pub JSON utf8][ciphertext][4 checksum]
  // Everything before the ciphertext is sent as AES-GCM additional data, so names and hint cannot be changed either.
  function pack(card) {
    let flags = 0;
    const inner = [card.date, card.cityA, card.cityB, card.avA + card.avB, card.letter, card.prompts, card.signoff];
    return { flags, pub: te.encode(JSON.stringify([card.from, card.to, card.hint])), inner: te.encode(JSON.stringify(inner)) };
  }
  TPR.encode = async function (card) {
    const { flags, pub, inner } = pack(card);
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const head = concat([new Uint8Array([1, flags]), salt, iv, new Uint8Array([pub.length >> 8, pub.length & 255]), pub]);
    const key = await deriveKey(card.date, salt);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head }, key, await deflate(inner)));
    const body = concat([head, ct]);
    const sum = (await sha(body)).subarray(0, 4);
    return TPR.b64url(concat([body, sum]));
  };

  // Exact length of the part after # without doing the slow key step (AES-GCM adds 16 bytes).
  TPR.measure = async function (card) {
    const { pub, inner } = pack(card);
    const n = 32 + pub.length + (await deflate(inner)).length + 16 + 4;
    return Math.ceil(n * 4 / 3);
  };

  // Step 1: read the sealed link without the passcode. Throws {code:'broken'} if the link is cut or edited.
  TPR.open = async function (frag) {
    const broken = why => Object.assign(new Error('broken: ' + why), { code: 'broken' });
    if (!frag) throw Object.assign(new Error('empty'), { code: 'empty' });
    let b; try { b = TPR.unb64url(frag); } catch (e) { throw broken('base64'); }
    if (b.length < 1 + 1 + 16 + 12 + 2 + 16 + 4) throw broken('short');
    if (b[0] !== 1) throw broken('version');
    const body = b.subarray(0, b.length - 4), sum = b.subarray(b.length - 4);
    const want = (await sha(body)).subarray(0, 4);
    if (want.some((x, i) => x !== sum[i])) throw broken('checksum');
    const salt = b.slice(2, 18), iv = b.slice(18, 30), plen = (b[30] << 8) | b[31];
    if (32 + plen + 16 > body.length) throw broken('length');
    let pubArr; try { pubArr = JSON.parse(td.decode(b.subarray(32, 32 + plen))); } catch (e) { throw broken('pub'); }
    if (!Array.isArray(pubArr)) throw broken('pub2');
    const pub = {
      from: TPR.clean(pubArr[0], TPR.LIMITS.name), to: TPR.clean(pubArr[1], TPR.LIMITS.name), hint: TPR.clean(pubArr[2], TPR.LIMITS.hint),
    };
    return { sealed: { salt, iv, head: body.slice(0, 32 + plen), ct: body.slice(32 + plen) }, pub };
  };

  // Turn what was typed (8 digits) into the dates it could mean. MM-DD-YYYY first, then DD-MM-YYYY.
  TPR.passcodeDates = function (digits) {
    if (!/^\d{8}$/.test(digits)) return [];
    const a = +digits.slice(0, 2), b = +digits.slice(2, 4), y = +digits.slice(4);
    const out = [];
    for (const [m, d] of [[a, b], [b, a]]) {
      const o = TPR.parseDate(`${y}-${pad(m)}-${pad(d)}`);
      if (o && !out.some(x => TPR.isoDate(x) === TPR.isoDate(o))) out.push(o);
    }
    return out;
  };

  // Step 2: try the passcode. Returns the whole card or null if wrong.
  TPR.unlock = async function (opened, dateIso) {
    const { sealed, pub } = opened;
    let plain;
    try {
      const key = await deriveKey(dateIso, sealed.salt);
      plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.iv, additionalData: sealed.head }, key, sealed.ct));
    } catch (e) { return null; }
    let a;
    try { a = JSON.parse(td.decode(await inflate(plain))); } catch (e) { throw Object.assign(new Error('inner'), { code: 'broken' }); }
    const card = {
      ...pub, date: a[0], cityA: a[1], cityB: a[2], avA: String(a[3] || '')[0], avB: String(a[3] || '')[1],
      letter: a[4], prompts: a[5], signoff: a[6],
    };
    return TPR.normalize(card);
  };

  // Clean any card object (from a link, the form, or the preview) into a safe shape.
  TPR.normalize = function (c) {
    const C = window.TPR_CITIES;
    const prompts = Array.isArray(c.prompts) ? c.prompts : [];
    const date = TPR.parseDate(c.date);
    const out = {
      from: TPR.clean(c.from, TPR.LIMITS.name), to: TPR.clean(c.to, TPR.LIMITS.name), hint: TPR.clean(c.hint, TPR.LIMITS.hint),
      date: date ? TPR.isoDate(date) : '',
      cityA: C.get(c.cityA) ? c.cityA : 'mnl', cityB: C.get(c.cityB) ? c.cityB : 'mnl',
      avA: c.avA === 'b' ? 'b' : 'a', avB: c.avB === 'a' ? 'a' : 'b',
      letter: TPR.clean(c.letter, TPR.LIMITS.letter, true),
      prompts: [0, 1, 2, 3].map(i => TPR.clean(prompts[i], TPR.LIMITS.prompt, true)),
      signoff: TPR.clean(c.signoff, TPR.LIMITS.signoff),
    };
    return out;
  };

  window.TPR = TPR;
})();
