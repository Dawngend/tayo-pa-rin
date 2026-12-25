'use strict';
// index.html: the form, live preview, checks, and the finished link.
(function () {
  const T = window.TPR, C = window.TPR_CITIES, ART = window.TPR_ART;
  const $ = id => document.getElementById(id);
  const form = $('form'), pv = $('pv');
  const DRAFT_KEY = 'tpr-draft-v1';
  let view = 'card', pvReady = false, lastLink = '';

  if (location.protocol === 'file:') $('localNote').hidden = false;
  T.count('maker');
  if (!T.supported()) {
    $('errSummary').textContent = "Luma na ang browser na 'to kaya hindi makakagawa ng link. Subukan sa updated na Chrome o Safari.";
    $('errSummary').hidden = false; $('makeBtn').disabled = true; return;
  }

  // ---------------- build controls ----------------
  for (const id of ['cityA', 'cityB']) {
    const s = $(id);
    for (const g of C.groups) {
      const og = document.createElement('optgroup'); og.label = g.label;
      for (const c of g.cities) { const o = document.createElement('option'); o.value = c.id; o.textContent = c.name + (c.cc === 'PH' ? '' : `, ${c.cc}`); og.append(o); }
      s.append(og);
    }
  }
  $('cityA').value = 'mnl'; $('cityB').value = 'dxb';

  // avatar pickers, drawn with the same code as the card
  function avatarCanvas(style) {
    const cv = document.createElement('canvas'); cv.width = 120; cv.height = 120; cv.setAttribute('aria-hidden', 'true');
    const c = cv.getContext('2d');
    c.fillStyle = style === 'a' ? '#FBD7CF' : '#CFE3E8'; c.beginPath(); c.arc(60, 60, 60, 0, Math.PI * 2); c.fill();
    c.save(); c.beginPath(); c.arc(60, 60, 60, 0, Math.PI * 2); c.clip();
    ART.person(c, ART.STYLES[style], { x: 60, y: 210, s: 0.36, t: 0, legs: false, happy: 1, open: 0.25, smile: 1 });
    c.restore(); return cv;
  }
  document.querySelectorAll('.av-pick').forEach(box => {
    const name = box.dataset.name;
    [['a', 'Mahaba ang buhok'], ['b', 'Maikli ang buhok']].forEach(([v, label]) => {
      const l = document.createElement('label'); l.className = 'av';
      const i = document.createElement('input'); i.type = 'radio'; i.name = name; i.value = v;
      i.checked = (name === 'avA' ? 'a' : 'b') === v;
      l.append(i, avatarCanvas(v)); const s = document.createElement('span'); s.textContent = label; l.append(s);
      box.append(l);
    });
  });


  // prompts
  T.PROMPTS.forEach((p, i) => {
    const f = document.createElement('div'); f.className = 'field prompt';
    const l = document.createElement('label'); l.htmlFor = 'p' + i; l.textContent = p;
    const ta = document.createElement('textarea'); ta.id = 'p' + i; ta.name = 'p' + i; ta.rows = 2; ta.maxLength = T.LIMITS.prompt * 2;
    ta.placeholder = ['hal. nag-video call tayo nang alas-tres ng madaling-araw…', 'hal. ang tawa mo pag nanonood tayo nang sabay', 'hal. hindi ka nagsasawang maghintay sa reply ko', 'hal. kumain ulit ng isaw sa Maginhawa'][i];
    const m = document.createElement('p'); m.className = 'msg'; m.id = 'p' + i + '-msg';
    f.append(l, ta, m); $('promptList').append(f);
  });

  // ---------------- read the form ----------------
  function raw() {
    const v = id => $(id).value;
    const radio = n => (form.querySelector(`input[name="${n}"]:checked`) || {}).value;
    const r = {
      from: v('from'), to: v('to'), hint: v('hint'), date: v('date'), cityA: v('cityA'), cityB: v('cityB'),
      avA: radio('avA'), avB: radio('avB'), letter: v('letter'), prompts: [0, 1, 2, 3].map(i => v('p' + i)), signoff: v('signoff'),
    };
    return r;
  }
  function cardFrom(r) {
    const c = { ...r };
    return T.normalize(c);
  }
  // Longest of "here" and "online", so a link made on localhost is not counted too short.
  const cardUrl = () => new URL('card.html', location.href).href + '#';
  const linkLength = fragLen => fragLen + Math.max(T.ONLINE_BASE.length, location.protocol === 'file:' ? 0 : cardUrl().length);

  // ---------------- live parts ----------------
  function cityInfo() {
    const A = C.get($('cityA').value), B = C.get($('cityB').value), now = Date.now();
    if (!A || !B) return;
    const km = Math.round(T.distanceKm(A, B));
    const diff = T.offsetMin(A.tz, now) - T.offsetMin(B.tz, now);
    $('cityInfo').textContent = A.id === B.id ? 'Iisang lungsod. Ayos lang, gagana pa rin.' :
      `${T.num(km)} km ang layo. ${diff === 0 ? 'Pareho kayo ng oras.' : `${T.timeApart(Math.abs(diff))} ang pagitan ng oras ninyo.`}`;
  }
  function letterCount() {
    const n = T.len($('letter').value.trim()), max = T.LIMITS.letter;
    const el = $('letter-count'); el.textContent = `${T.num(n)} / ${T.num(max)}`;
    el.classList.toggle('over', n > max);
  }
  let measureTok = 0;
  async function meter() {
    const tok = ++measureTok;
    const card = cardFrom(raw());
    if (!card.date) card.date = '2025-01-01';
    const n = linkLength(await T.measure(card));
    if (tok !== measureTok) return;
    const k = n / T.LINK_SAFE;
    $('meterFill').style.width = Math.min(100, k * 100) + '%';
    $('meter').classList.toggle('warn', k > 0.85 && k <= 1); $('meter').classList.toggle('over', k > 1);
    $('meterText').textContent = k <= 1 ? `Haba ng link: ${T.num(n)} / ${T.num(T.LINK_SAFE)}` : `Masyadong mahaba ang link (${T.num(n)} / ${T.num(T.LINK_SAFE)}). Paikliin ang sulat.`;
    return n;
  }

  function post() {
    if (!pvReady) return;
    pv.contentWindow.postMessage({ type: 'tpr-preview', card: cardFrom(raw()), view }, T.messageTarget());
  }
  window.addEventListener('message', e => { if (e.source === pv.contentWindow && e.data && e.data.type === 'tpr-ready') { pvReady = true; post(); } });

  let deb = 0;
  function changed() {
    letterCount(); cityInfo();
    clearTimeout(deb); deb = setTimeout(() => { post(); meter(); saveDraft(); }, 220);
  }
  form.addEventListener('input', changed);
  form.addEventListener('change', changed);

  // preview tabs and phone sheet
  document.querySelectorAll('.pv-tabs [role=tab]').forEach(b => b.addEventListener('click', () => {
    view = b.dataset.view;
    document.querySelectorAll('.pv-tabs [role=tab]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    post();
  }));
  function sheet(open) {
    document.body.classList.toggle('pv-open', open);
    $('pvOpen').setAttribute('aria-expanded', String(open));
    if (open) { $('previewWrap').setAttribute('role', 'dialog'); $('previewWrap').setAttribute('aria-modal', 'true'); $('pvClose').focus(); post(); }
    else { $('previewWrap').removeAttribute('role'); $('previewWrap').removeAttribute('aria-modal'); $('pvOpen').focus(); }
  }
  $('pvOpen').addEventListener('click', () => sheet(true));
  $('pvClose').addEventListener('click', () => sheet(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('pv-open')) sheet(false); });

  // ---------------- checks ----------------
  function setMsg(id, text) {
    const input = $(id), m = $(id + '-msg');
    if (m) m.textContent = text || '';
    if (input) { if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  }
  form.addEventListener('input', e => {
    setMsg(e.target.id, '');
    if (e.target.closest('.prompt')) setMsg('letter', '');
    if (!form.querySelector('[aria-invalid]')) $('errSummary').hidden = true;
  });
  async function check(r) {
    const errs = [];
    const add = (id, t) => { errs.push([id, t]); setMsg(id, t); };
    ['from', 'to', 'date', 'letter', 'hint'].forEach(id => setMsg(id, ''));
    if (!T.clean(r.from)) add('from', 'Ilagay ang pangalan mo.');
    if (!T.clean(r.to)) add('to', 'Ilagay ang pangalan niya.');
    const d = T.parseDate(r.date), A = C.get(r.cityA);
    if (!r.date) add('date', 'Ilagay ang date ninyo. Ito ang passcode.');
    else if (!d) add('date', 'Hindi mabasa ang petsang ito. Pumili ulit sa kalendaryo.');
    else if (T.isFuture(d, T.todayIn(A.tz, Date.now()))) add('date', "Hindi pa dumarating ang petsang 'yan. Ilagay ang araw na nagsimula kayo.");
    const hasText = T.clean(r.letter, 0, true) || r.prompts.some(p => T.clean(p, 0, true));
    if (!hasText) add('letter', 'Sulatan mo muna siya, kahit ilang linya lang.');
    if (T.len(r.letter.trim()) > T.LIMITS.letter) add('letter', `Hanggang ${T.num(T.LIMITS.letter)} na character lang ang sulat para hindi masyadong humaba ang link.`);
    r.prompts.forEach((p, i) => { setMsg('p' + i, ''); if (T.len(p.trim()) > T.LIMITS.prompt) add('p' + i, `Hanggang ${T.LIMITS.prompt} na character lang dito.`); });
    if (!errs.length) {
      const n = await meter();
      if (n > T.LINK_SAFE) add('letter', `Masyadong mahaba ang link. Bawasan ang sulat nang mga ${T.num(Math.ceil((n - T.LINK_SAFE) * 0.9))} na character, lalo na ang emoji.`);
    }
    return errs;
  }

  // ---------------- make the link ----------------
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const r = raw();
    const errs = await check(r);
    const sum = $('errSummary');
    if (errs.length) {
      sum.textContent = errs.length === 1 ? `May isang kulang: ${errs[0][1]}` : `May ${errs.length} na kailangang ayusin. Tingnan ang mga pula sa ibaba.`;
      sum.hidden = false; sum.focus();
      setTimeout(() => $(errs[0][0]).focus({ preventScroll: false }), 50);
      return;
    }
    sum.hidden = true;
    $('makeBtn').disabled = true; $('makeBtn').textContent = 'Ginagawa…';
    try {
      const card = cardFrom(r);
      let frag = await T.encode(card);
      // Some chat apps leave a last "-" or "_" out of the link they underline. A new salt gives a new ending.
      for (let i = 0; i < 6 && /[-_]$/.test(frag); i++) frag = await T.encode(card);
      lastLink = cardUrl() + frag;
      T.count('made');
      $('linkOut').value = lastLink;
      $('openBtn').href = lastLink;
      $('shareBtn').hidden = !navigator.share;
      $('copyMsg').textContent = '';
      $('tipLen').textContent = `Haba ng link: mga ${T.num(linkLength(frag.length))} na character. Subukan mo munang i-send sa sarili mo at buksan.`;
      form.hidden = true; $('result').hidden = false; $('result').focus();
      window.scrollTo(0, $('result').offsetTop - 12);
    } finally { $('makeBtn').disabled = false; $('makeBtn').textContent = 'Gawin ang link 💌'; }
  });

  $('editBtn').addEventListener('click', () => { $('result').hidden = true; form.hidden = false; $('makeBtn').focus(); });
  $('copyBtn').addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(lastLink); ok = true; } catch (e) { /* fall back below */ }
    if (!ok) { const ta = $('linkOut'); ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch (e) { ok = false; } }
    $('copyMsg').textContent = ok ? 'Nakopya na ✓ I-paste mo na sa chat ninyo.' : 'Hindi ma-kopya nang kusa. Pindutin nang matagal ang link sa itaas at piliin ang Copy.';
  });
  $('shareBtn').addEventListener('click', async () => {
    try { await navigator.share({ title: "May sulat para sa'yo 💌", text: "May pinadala ako sa'yo 💌", url: lastLink }); $('copyMsg').textContent = ''; }
    catch (e) { if (e && e.name !== 'AbortError') $('copyMsg').textContent = 'Hindi gumana ang share dito. Kopyahin na lang ang link.'; }
  });
  $('linkOut').addEventListener('focus', e => e.target.select());

  // ---------------- draft (this tab only) ----------------
  function saveDraft() { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(raw())); } catch (e) { /* private mode */ } }
  function loadDraft() {
    let d; try { d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') return;
    for (const id of ['from', 'to', 'hint', 'date', 'letter', 'signoff']) if (typeof d[id] === 'string') $(id).value = d[id];
    for (const id of ['cityA', 'cityB']) if (C.get(d[id])) $(id).value = d[id];
    if (Array.isArray(d.prompts)) d.prompts.forEach((p, i) => { if (typeof p === 'string' && $('p' + i)) $('p' + i).value = p; });
    for (const n of ['avA', 'avB']) { const i = form.querySelector(`input[name="${n}"][value="${d[n] === 'b' ? 'b' : 'a'}"]`); if (i) i.checked = true; }
  }
  $('clearBtn').addEventListener('click', () => {
    if (!confirm('Buburahin ang lahat ng nasulat mo. Sigurado ka?')) return;
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignore */ }
    form.reset(); $('cityA').value = 'mnl'; $('cityB').value = 'dxb';
    form.querySelectorAll('.msg').forEach(m => { m.textContent = ''; });
    form.querySelectorAll('[aria-invalid]').forEach(i => i.removeAttribute('aria-invalid'));
    $('errSummary').hidden = true;
    lastLink = ''; $('linkOut').value = ''; $('openBtn').removeAttribute('href');
    changed();
  });

  const today = T.todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Manila', Date.now());
  $('date').max = T.isoDate(today);
  loadDraft();
  changed();
})();
