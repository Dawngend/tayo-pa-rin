'use strict';
// card.html: sealed envelope -> passcode -> opened letter -> closes back into the envelope.
// Every bit of user text is placed with textContent. Nothing here makes a network request.
(function () {
  const T = window.TPR, C = window.TPR_CITIES;
  const $ = id => document.getElementById(id);
  const body = document.body;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = ms => new Promise(r => setTimeout(r, reduce() ? 0 : ms));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  let opened = null, card = null, digits = '', busy = false, tries = 0, isDemo = false, isPreview = false;
  let scene = null, sceneState = null, ticker = 0, revealIO = null;

  // ---------------- state ----------------
  function setState(s) {
    body.dataset.state = s;
    $('envBtn').disabled = !(s === 'env');
    $('card').hidden = s !== 'card';
    $('stage').hidden = s === 'card';
    for (const id of ['code', 'closed']) $(id).hidden = s !== id;
    $('err').hidden = s !== 'error';
  }
  function applyPub(p) {
    $('toName').textContent = p.to || 'ikaw';
    const fl = $('fromLine'); fl.textContent = '';
    if (p.from) { fl.append('mula kay '); fl.append(el('b', null, p.from)); }
    $('envBtn').setAttribute('aria-label', p.from ? `Buksan ang sobre mula kay ${p.from}` : 'Buksan ang sobre');
    $('freeFoot').hidden = false;
    const h = $('codeHint'); h.textContent = '';
    if (p.hint) { h.append(el('b', null, 'Hint: ')); h.append(p.hint); }
    else h.textContent = 'Kailan naging tayo? Buwan, araw, taon.';
    document.title = p.to ? `May sulat para sa'yo, ${p.to} 💌` : `May sulat para sa'yo 💌`;
  }

  function showError(code) {
    const t = $('errTitle'), x = $('errText');
    if (code === 'empty') { t.textContent = "Walang laman ang link na 'to"; x.textContent = 'Kulang ang link. Pakisabi sa nagpadala na i-send ulit ang buong link, pati ang mahabang bahagi pagkatapos ng #.'; }
    else if (code === 'old') { t.textContent = "Luma na ang browser na 'to"; x.textContent = 'Hindi mabuksan dito ang sulat. Subukan sa updated na Chrome, Safari, o sa browser ng phone mo.'; }
    else { t.textContent = 'Mukhang putol ang link'; x.textContent = 'Baka hindi nakopya nang buo, o may nabago. Pakisabi sa nagpadala na kopyahin ulit ang buong link at i-send ulit.'; }
    setState('error');
  }

  // ---------------- passcode ----------------
  const slotEls = () => Array.from(document.querySelectorAll('#slots i'));
  function drawSlots() {
    slotEls().forEach((s, i) => { s.textContent = digits[i] || ''; s.classList.toggle('on', i < digits.length); s.classList.toggle('next', i === digits.length); });
    $('slots').setAttribute('aria-label', `Passcode: ${digits.length} sa 8 numero`);
  }
  function msg(s) { $('codeMsg').textContent = s; }
  function press(k) {
    if (busy || body.dataset.state !== 'code') return;
    if (k === 'back') { digits = digits.slice(0, -1); msg(''); }
    else if (k === 'ok') { submit(); return; }
    else if (/^\d$/.test(k) && digits.length < 8) { digits += k; msg(''); }
    drawSlots();
    if (digits.length === 8 && /^\d$/.test(k)) setTimeout(submit, 160);
  }
  function wrong(text) {
    msg(text);
    const s = $('slots'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake');
    setTimeout(() => { digits = ''; drawSlots(); s.classList.remove('shake'); }, 520);
    if (navigator.vibrate) try { navigator.vibrate(80); } catch (e) { /* ignore */ }
  }
  async function submit() {
    if (busy) return;
    if (digits.length < 8) { msg('Kulang pa. Walong numero: buwan, araw, taon.'); return; }
    const cands = T.passcodeDates(digits);
    if (!cands.length) { wrong('Walang ganyang petsa. Buwan muna, tapos araw, tapos taon.'); return; }
    busy = true; $('keypad').setAttribute('aria-busy', 'true'); msg('Sandali…');
    let res = null;
    try {
      for (const d of cands) { res = await T.unlock(opened, T.isoDate(d)); if (res) break; }
    } catch (e) { busy = false; $('keypad').removeAttribute('aria-busy'); showError('broken'); return; }
    busy = false; $('keypad').removeAttribute('aria-busy');
    if (!res || !res.date) {
      tries++;
      const from = opened.pub.from;
      wrong(tries >= 4 && from && !isDemo ? `'Di mo maalala? Tanungin mo si ${from} 😉` : tries >= 3 ? 'Hindi pa rin 😅 Buwan-araw-taon, hal. 02-14-2024.' : "Hindi 'yan. Subukan ulit.");
      return;
    }
    card = res;
    if (!isDemo) T.count('read');
    $('slots').classList.add('ok'); msg('Ayan! 💗');
    await sleep(450);
    openEnvelope();
  }


  // ---------------- open / close animation ----------------
  function sheetAt(r) {
    const s = el('div', 'sheet');
    Object.assign(s.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    document.body.appendChild(s); return s;
  }
  const cover = () => ({ left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight + 'px', borderRadius: '0px' });
  const rectKF = r => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: '8px' });

  async function openEnvelope() {
    setState('opening');
    const env = $('env');
    window.scrollTo(0, 0);
    if (reduce()) { env.classList.add('is-open', 'is-out'); showCard(); return; }
    await sleep(560);
    env.classList.add('is-open'); await sleep(520);
    env.classList.add('is-out'); await sleep(720);
    // The paper that comes out of the envelope grows into the card. The card lies over the page and shows only inside
    // the paper's shape, so the top of the card is on the paper the whole time it grows: never an empty page.
    const r = env.querySelector('.env-paper').getBoundingClientRect(), box = $('card');
    renderCard(card, false);
    box.classList.add('unfolding'); box.hidden = false;
    showTop();
    const paper = getComputedStyle(box).backgroundColor;
    const clip = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 8px)`;
    const grow = { duration: 560, easing: 'cubic-bezier(.6,0,.2,1)' };
    box.firstElementChild.animate([{ transform: `translateY(${r.top}px)` }, { transform: 'none' }], grow); // its top rides on the paper's top edge
    await box.animate([{ clipPath: clip }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], grow).finished;
    // back in the page at once (it scrolls), while the paper colour fades out on a layer under the text
    const sh = sheetAt({ left: 0, top: 0, width: innerWidth, height: innerHeight });
    sh.style.zIndex = 0; sh.style.borderRadius = 0; sh.style.background = paper;
    box.classList.replace('unfolding', 'unfolded');
    setState('card'); focusTop();
    await sh.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished;
    sh.remove();
  }
  function showCard() {
    renderCard(card, false);
    setState('card');
    window.scrollTo(0, 0);
    focusTop();
  }
  // what is on the first screen is there at once (the paper is its entrance); the rest still rises in on scroll
  function showTop() {
    for (const x of document.querySelectorAll('.reveal')) {
      if (x.getBoundingClientRect().top > innerHeight * .94) break;
      x.classList.add('in', 'now'); if (revealIO) revealIO.unobserve(x);
    }
  }
  function focusTop() { const top = $('cTo'); top.setAttribute('tabindex', '-1'); top.focus({ preventScroll: true }); }
  async function closeEnvelope() {
    const env = $('env');
    window.scrollTo({ top: 0, behavior: reduce() ? 'auto' : 'smooth' });
    if (reduce()) { env.classList.remove('is-open', 'is-out'); setState('closed'); $('againBtn').focus(); return; }
    const sh = sheetAt({ left: 0, top: 0, width: innerWidth, height: innerHeight });
    await sh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, fill: 'forwards' }).finished;
    env.classList.add('is-open', 'is-out');
    setState('closed'); $('closed').hidden = true;
    await sleep(30);
    const r = env.querySelector('.env-paper').getBoundingClientRect();
    await sh.animate([cover(), rectKF(r)], { duration: 560, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).finished;
    sh.remove();
    env.classList.remove('is-out'); await sleep(620);
    env.classList.remove('is-open'); await sleep(520);
    $('closed').hidden = false; $('againBtn').focus();
  }

  // ---------------- the card ----------------
  const ord = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  function fillClock(id, who, city, now) {
    const box = $(id), ck = T.clock(city.tz, now);
    box.querySelector('.clk-who').textContent = who || ' ';
    box.querySelector('.clk-city').textContent = city.name;
    box.querySelector('.clk-time b').textContent = ck.text;
    box.querySelector('.clk-time small').textContent = ck.ampm;
    box.querySelector('.clk-part').textContent = ck.part;
    box.setAttribute('aria-label', `${who || ''}, ${city.name}: ${ck.text} ${ck.ampm}, ${ck.part}`);
  }

  function updateLive(c, animateDay) {
    const A = C.get(c.cityA), B = C.get(c.cityB), now = Date.now();
    fillClock('clkA', c.from, A, now); fillClock('clkB', c.to, B, now);
    const date = T.parseDate(c.date), today = T.todayIn(B.tz, now);
    const ca = T.clock(A.tz, now), cb = T.clock(B.tz, now);
    const diff = T.offsetMin(A.tz, now) - T.offsetMin(B.tz, now);
    const same = c.cityA === c.cityB;
    const parts = ca.part === cb.part ? (same ? `${cap(ca.part)} dito sa ${A.name}.` : `Parehong ${ca.part} sa ${A.name} at ${B.name}.`) : `${cap(ca.part)} sa ${A.name}, ${cb.part} sa ${B.name}.`;
    $('cGap').textContent = diff ? `${parts} ${T.timeApart(Math.abs(diff))} ang pagitan, pero tayo pa rin.` : `${parts} Tayo pa rin.`;
    if (date) {
      const n = Math.max(1, T.dayNumber(date, today));
      if (animateDay && !reduce() && n > 1) countUp($('cDayNum'), n); else $('cDayNum').textContent = T.num(n);
      $('cSince').textContent = 'mula ' + T.longDate(date);
      const mon = $('cMon');
      if (T.isMonthsaryToday(date, today)) {
        const months = T.monthsCount(date, today);
        mon.textContent = months % 12 === 0 ? `Happy ${ord(months / 12)} anniversary natin 🥹` : `Ika-${months} na monthsary natin ngayon 🥹`;
        mon.hidden = false;
      } else mon.hidden = true;
      $('lDate').textContent = T.longDate(today);
    } else { $('cDayNum').textContent = '?'; $('cSince').textContent = ''; $('cMon').hidden = true; $('lDate').textContent = ''; }
    return { date, today };
  }
  function countUp(node, n) {
    const t0 = performance.now(), dur = 1400, from = Math.max(1, n - 120);
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); node.textContent = T.num(Math.round(from + (n - from) * e)); if (k < 1) requestAnimationFrame(step); };
    node.textContent = T.num(from); requestAnimationFrame(step);
  }

  function renderCard(c, quiet) {
    const A = C.get(c.cityA), B = C.get(c.cityB);
    const to = $('cTo'); to.textContent = c.to ? 'Para kay ' : "Para sa'yo"; to.append(el('b', null, c.to));
    const { date, today } = updateLive(c, !quiet);
    const km = Math.round(T.distanceKm(A, B));
    $('cKm').textContent = c.cityA === c.cityB || km < 5 ? 'Magkasama sa iisang lungsod 🏠' : `${T.num(km)} km ang layo natin`;

    // scene
    sceneState = { nameA: c.from || 'Ako', nameB: c.to || 'Ikaw', styleA: c.avA, styleB: c.avB, tzA: A.tz, tzB: B.tz, cityNameA: A.name, cityNameB: B.name };
    $('scene').setAttribute('aria-label', `Drawing: si ${sceneState.nameA} sa ${A.name} at si ${sceneState.nameB} sa ${B.name}, magkausap sa phone at nagpapadala ng puso sa isa't isa`);
    if (!scene) { scene = window.TPR_SCENE.create($('scene'), () => sceneState); scene.start(); } else scene.frame();

    // letter
    const short = s => { const w = s.split(/[ ,]/)[0]; return w.length > 11 ? w.slice(0, 10) + '.' : w; };
    $('stampRoute').textContent = c.cityA === c.cityB ? short(A.name) : `${short(A.name)} → ${short(B.name)}`;
    const first = (c.letter.split('\n')[0] || '').trim().toLowerCase();
    const toLow = (c.to || '').toLowerCase();
    const lto = $('lTo');
    lto.textContent = c.to ? `${c.to},` : '';
    lto.hidden = !c.to || (toLow && first.startsWith(toLow));
    const lb = $('lBody'); lb.textContent = '';
    if (c.letter) for (const para of c.letter.split(/\n{2,}/)) lb.append(el('p', null, para));
    c.prompts.forEach((ans, i) => {
      if (!ans) return;
      const p = el('p'); p.append(el('span', 'lead', T.PROMPTS[i])); p.append(' ' + ans); lb.append(p);
    });
    if (!lb.childNodes.length) lb.append(el('p', null, '…'));
    $('lSign').textContent = c.signoff || "Sa'yo pa rin,"; // straight apostrophe: Caveat's curly one is a faint tick that reads as "Sayo"
    $('lName').textContent = c.from || '';


    const monToday = date && T.isMonthsaryToday(date, today);
    const occasion = monToday && T.monthsCount(date, today) % 12 === 0 ? 'anniversary' : 'monthsary';
    for (const a of document.querySelectorAll('.reply')) a.textContent = c.from && !isDemo ? `Mag-reply kay ${c.from} 💌` : 'Gumawa ng sariling sulat 💌';
    $('cEndLine').textContent = monToday ? `Happy ${occasion}, ${c.to || 'mahal'}.` : `${c.to ? c.to + ', t' : 'T'}ayo pa rin.`;

    // reveal on scroll
    const items = document.querySelectorAll('.reveal');
    if (quiet || reduce() || !('IntersectionObserver' in window)) items.forEach(x => x.classList.add('in'));
    else {
      if (revealIO) revealIO.disconnect();
      // threshold 0: a long letter is many screens tall, so a percentage of it might never fit on screen at once
      revealIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
      items.forEach((x, i) => { x.classList.remove('in', 'now'); x.style.transitionDelay = i < 2 ? `${i * 160}ms` : '0ms'; revealIO.observe(x); });
    }
    clearInterval(ticker);
    ticker = setInterval(() => { if (body.dataset.state === 'card') updateLive(c, false); }, 1000);
  }

  // ---------------- preview (inside the maker) ----------------
  function initPreview() {
    isPreview = true; body.classList.add('is-preview');
    let view = 'card';
    window.addEventListener('message', e => {
      if (e.source !== window.parent) return;
      const m = e.data; if (!m || m.type !== 'tpr-preview') return;
      card = T.normalize(m.card || {});
      const pub = { from: card.from, to: card.to, hint: card.hint };
      applyPub(pub);
      const y = window.scrollY;
      if (m.view === 'env') { if (view !== 'env' || body.dataset.state !== 'env') { $('env').className = 'env'; setState('env'); } }
      else { renderCard(card, true); if (body.dataset.state !== 'card') setState('card'); window.scrollTo(0, view === m.view ? y : 0); }
      view = m.view;
    });
    $('envBtn').addEventListener('click', () => { if (isPreview) { renderCard(card, true); setState('card'); } }, true);
    window.parent.postMessage({ type: 'tpr-ready' }, T.messageTarget());
  }

  // ---------------- boot ----------------
  async function init() {
    if (!T.supported()) { showError('old'); return; }
    const q = new URLSearchParams(location.search);
    if (q.get('preview') === '1' && window.parent !== window) { initPreview(); return; }
    let frag = location.hash.slice(1);
    // The sealed part only uses A-Z a-z 0-9 - _. Chat apps and people stick things to the end ("link." "link)" "link💕"):
    // keep the sealed characters and stop at the first other one.
    try { frag = decodeURIComponent(frag); } catch (e) { /* keep it as it came */ }
    frag = /^[A-Za-z0-9_-]*/.exec(frag)[0];
    if (frag === 'demo') {
      isDemo = true; $('demoRibbon').hidden = false; body.classList.add('is-demo');
      frag = await T.encode(T.normalize(window.TPR_DEMO));
    }
    try { opened = await T.open(frag); } catch (e) { showError(e.code || 'broken'); return; }
    applyPub(opened.pub);
    setState('env');
  }

  $('envBtn').addEventListener('click', () => {
    if (isPreview || body.dataset.state !== 'env') return;
    setState('code'); digits = ''; drawSlots(); msg('');
    const t = $('codeTitle'); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
  });
  $('keypad').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) press(b.dataset.k); });
  document.addEventListener('keydown', e => {
    if (body.dataset.state !== 'code' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^\d$/.test(e.key)) { press(e.key); e.preventDefault(); }
    else if (e.key === 'Backspace') { press('back'); e.preventDefault(); }
    else if (e.key === 'Enter' && !(e.target.closest && e.target.closest('button'))) { press('ok'); e.preventDefault(); }
  });
  // The reader writes back. Same tab and same site, so the maker finds this draft in sessionStorage and opens
  // with the names, cities and drawings already filled in, turned around. The date is left out, because it opens the letter
  // and the phone may be shared. A letter already being written in this tab is kept. If storage is blocked, the maker opens empty.
  function hasOwnDraft() {
    try {
      const d = JSON.parse(sessionStorage.getItem('tpr-draft-v1') || 'null');
      return !!d && [String(d.letter || '').replace(`${d.to},`, ''), ...(d.prompts || [])].some(s => s.trim());
    } catch (e) { return false; }
  }
  for (const a of document.querySelectorAll('.reply')) a.addEventListener('click', () => {
    if (!card || isDemo || isPreview || hasOwnDraft()) return;
    const draft = { from: card.to, to: card.from, hint: '', date: '', cityA: card.cityB, cityB: card.cityA, avA: card.avB, avB: card.avA,
      letter: card.from ? `${card.from},\n\n` : '', prompts: ['', '', '', ''], signoff: '' };
    try { sessionStorage.setItem('tpr-draft-v1', JSON.stringify(draft)); } catch (e) { /* in-app browser without storage */ }
  });
  $('closeBtn').addEventListener('click', closeEnvelope);
  $('againBtn').addEventListener('click', openEnvelope);
  // The letter lives after the #, so this link may not change the address.
  document.querySelector('.skip').addEventListener('click', e => { e.preventDefault(); $('c-letter').focus(); });
  window.addEventListener('hashchange', () => location.reload());

  init();
})();
