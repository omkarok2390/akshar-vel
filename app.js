/* अक्षरवेल — Modi learning app. Everything runs on the phone; progress lives in localStorage. */
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const toM = Modi.devaToModi;

  // ---------- saved progress ----------
  const KEY = 'akv1';
  let S = { learned: {}, best: 0, days: [] };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {} };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

  const ALL = [...Modi.VOWELS, ...Modi.CONSONANTS];
  const devaNum = (n) => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[d]);
  const learn = (l) => { if (!S.learned[l]) { S.learned[l] = 1; save(); } renderProg(); markCells(); };
  const renderProg = () => { $('#prog').textContent = `शिकलेली अक्षरं ${devaNum(ALL.filter((l) => S.learned[l]).length)}/${devaNum(ALL.length)}`; };

  // ---------- speech ----------
  let voice = null;
  const pickVoice = () => {
    const v = speechSynthesis.getVoices();
    voice = v.find((x) => /^mr/i.test(x.lang)) || v.find((x) => /^hi/i.test(x.lang)) || null;
  };
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  // A lone letter sounds odd in the phone's voice, so say it with a familiar word: "क, कमळ"
  const EX = { 'अ': 'अननस', 'आ': 'आई', 'इ': 'इमारत', 'ई': 'ईडलिंबू', 'उ': 'उखळ', 'ऊ': 'ऊस', 'ऋ': 'ऋषी', 'ए': 'एडका', 'ऐ': 'ऐरण',
    'ओ': 'ओझे', 'औ': 'औषध', 'अं': 'अंगठी', 'क': 'कमळ', 'ख': 'खटारा', 'ग': 'गणपती', 'घ': 'घर', 'च': 'चमचा', 'छ': 'छत्री', 'ज': 'जहाज',
    'झ': 'झबले', 'ट': 'टरबूज', 'ठ': 'ठसा', 'ड': 'डमरू', 'ढ': 'ढग', 'ण': 'बाण', 'त': 'तलवार', 'थ': 'थवा', 'द': 'दप्तर', 'ध': 'धनुष्य',
    'न': 'नळ', 'प': 'पतंग', 'फ': 'फणस', 'ब': 'बदक', 'भ': 'भटजी', 'म': 'मासा', 'य': 'यज्ञ', 'र': 'रथ', 'ल': 'लसूण', 'व': 'वजन',
    'श': 'शहामृग', 'ष': 'षट्कोन', 'स': 'ससा', 'ह': 'हरीण', 'ळ': 'बाळ', 'क्ष': 'क्षत्रिय', 'ज्ञ': 'ज्ञानेश्वर' };
  const SPOKEN = { 'अः': 'अह' };
  // The phone's own voice (iPhone has no Marathi voice) is only the fallback
  const speak = (text) => {
    if (!('speechSynthesis' in window)) return;
    if (!voice) pickVoice(); // iPhone loads its voices late
    speechSynthesis.cancel();
    const words = SPOKEN[text] || (EX[text] ? `${text}… ${EX[text]}` : (/ः$/.test(text) ? text.slice(0, -1) + 'ह' : text));
    const u = new SpeechSynthesisUtterance(words);
    u.lang = voice ? voice.lang : 'hi-IN'; if (voice) u.voice = voice; u.rate = 0.75;
    speechSynthesis.speak(u);
  };
  // Clear Marathi recordings (audio/<code points>.mp3) played with Web Audio: it is unlocked by the
  // first tap, so a clip fetched a moment later still plays on iPhone (an <audio> tag would be blocked)
  let actx = null, playing = null, sayId = 0;
  const clips = new Map();
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {} // play even on silent mode
  const audioCtx = () => {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    if (!actx) actx = new C();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  };
  document.addEventListener('pointerdown', audioCtx, { capture: true, passive: true });
  const clipKey = (t) => [...t].map((c) => c.codePointAt(0).toString(16).padStart(4, '0')).join('-');
  const loadClip = (ctx, key) => {
    if (!clips.has(key)) {
      clips.set(key, fetch(`audio/${key}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then((buf) => new Promise((res, rej) => ctx.decodeAudioData(buf, res, rej)))
        .catch((e) => { clips.delete(key); throw e; }));
    }
    return clips.get(key);
  };
  const say = (text) => {
    if (!text) return;
    const id = ++sayId, ctx = audioCtx();
    if (playing) { try { playing.stop(); } catch (_) {} playing = null; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (!ctx) { speak(text); return; }
    loadClip(ctx, clipKey(text)).then((buf) => {
      if (id !== sayId) return; // a newer tap already asked for another sound
      const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); src.start(0); playing = src;
    }).catch(() => { if (id === sayId) speak(text); });
  };

  // ---------- tabs ----------
  const showTab = (name) => {
    $$('.bar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    $$('.tab').forEach((t) => t.classList.toggle('active', t.id === `tab-${name}`));
    if (name === 'trace') sizePad();
    if (name === 'path') renderPath();
    window.scrollTo(0, 0);
  };
  $$('.bar button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // ---------- शिका ----------
  let set = 'vowels', bkBase = 'क';
  const cellHTML = (deva) => `<button class="cell" data-l="${deva}"><span class="m">${toM(deva)}</span><span class="d">${deva}</span></button>`;
  const renderGrid = () => {
    const pick = $('#bk-pick');
    pick.hidden = set !== 'barakhadi';
    $('#learn-hint').textContent = set === 'barakhadi'
      ? 'व्यंजन निवडा: त्याची मोडी बाराखडी (काना-मात्रा लावून) दिसेल.'
      : 'अक्षरावर टॅप करा: मोठं अक्षर, उच्चार आणि गिरवण्याचा सराव.';
    let items;
    if (set === 'vowels') items = Modi.VOWELS;
    else if (set === 'consonants') items = Modi.CONSONANTS;
    else {
      pick.innerHTML = Modi.CONSONANTS.map((c) => `<button class="${c === bkBase ? 'on' : ''}" data-c="${c}">${c}</button>`).join('');
      items = [bkBase, ...Modi.SIGNS.map((m) => bkBase + m), bkBase + 'ं', bkBase + 'ः'];
    }
    $('#grid').innerHTML = items.map(cellHTML).join('');
    markCells();
  };
  const markCells = () => $$('#grid .cell').forEach((c) => c.classList.toggle('done', !!S.learned[c.dataset.l]));
  $$('.seg button').forEach((b) => b.addEventListener('click', () => {
    $$('.seg button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); }); set = b.dataset.set; renderGrid();
  }));
  $('#bk-pick').addEventListener('click', (e) => { const c = e.target.closest('button'); if (c) { bkBase = c.dataset.c; renderGrid(); } });

  let sheetLetter = null;
  $('#grid').addEventListener('click', (e) => {
    const c = e.target.closest('.cell'); if (!c) return;
    sheetLetter = c.dataset.l;
    $('#sh-modi').textContent = toM(sheetLetter);
    $('#sh-deva').textContent = sheetLetter;
    if ($('#sheet').hidden) { try { history.pushState({ sheet: 1 }, ''); } catch (_) {} }
    $('#sheet').hidden = false;
    say(sheetLetter);
  });
  // Android back button: close the letter card instead of leaving the app
  window.addEventListener('popstate', () => {
    if (!$('#sheet').hidden) $('#sheet').hidden = true;
    if (!$('#lesson').hidden) closeLesson();
  });
  const closeSheet = () => { if ($('#sheet').hidden) return; if (history.state && history.state.sheet) history.back(); else $('#sheet').hidden = true; };
  $('#sh-close').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });
  $('#sh-say').addEventListener('click', () => say(sheetLetter));
  $('#sh-trace').addEventListener('click', () => {
    const i = ALL.indexOf(sheetLetter);
    trList = i >= 0 ? ALL : [sheetLetter, ...ALL]; trIdx = i >= 0 ? i : 0;
    closeSheet(); showTab('trace'); setTrace();
  });

  // ---------- writing pads (गिरवा tab and the lessons share this) ----------
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  // Draws the glyph centred in a w×h box on ctx (fill or stroke)
  const glyph = (ctx, text, w, h, mode, lw) => {
    const size = Math.min(w, h);
    let fs = size * 0.62;
    ctx.font = `${fs}px Modi`;
    let m = ctx.measureText(text);
    const gw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, gh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const k = Math.min(w / h > 1.3 ? 3 : 1, (w * 0.86) / Math.max(gw, 1), (h * 0.8) / Math.max(gh, 1));
    fs *= k; ctx.font = `${fs}px Modi`; m = ctx.measureText(text);
    const x = w / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
    const y = h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    if (mode === 'stroke') { ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); ctx.fillText(text, x, y); }
    else ctx.fillText(text, x, y);
  };
  const inkPaths = (ctx, strokes, kx, ky, map) => {
    for (const s of strokes) {
      ctx.beginPath();
      s.forEach((p, i) => { const q = map ? map(p) : p; (i ? ctx.lineTo(q[0] * kx, q[1] * ky) : ctx.moveTo(q[0] * kx, q[1] * ky)); });
      if (s.length === 1) { const q = map ? map(s[0]) : s[0]; ctx.lineTo(q[0] * kx + .1, q[1] * ky); }
      ctx.stroke();
    }
  };
  // A pad: points are stored as fractions of the pad's width and height.
  // guide: 'full' = faint letter, 'dots' = dotted letter, 'none' = blank slate
  const makePad = (canvas) => {
    const ctx = canvas.getContext('2d');
    const p = { strokes: [], text: '', guide: 'full', W: 300, H: 300, overlay: null };
    let cur = null, dotCache = null;
    p.size = () => {
      const r = canvas.getBoundingClientRect(); if (!r.width) return;
      p.W = r.width; p.H = r.height; const dpr = window.devicePixelRatio || 1;
      canvas.width = p.W * dpr; canvas.height = p.H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); dotCache = null; p.draw();
    };
    const dots = () => {
      const key = `${p.text}|${p.W}|${p.H}|${css('--muted')}`;
      if (dotCache && dotCache.key === key) return dotCache.c;
      const dpr = window.devicePixelRatio || 1, c = document.createElement('canvas');
      c.width = p.W * dpr; c.height = p.H * dpr; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = css('--muted'); glyph(x, p.text, p.W, p.H, 'fill');
      x.globalCompositeOperation = 'destination-in';
      const g = Math.min(p.W, p.H) * 0.034, rr = g * 0.3; x.beginPath();
      for (let yy = g / 2; yy < p.H; yy += g) for (let xx = g / 2; xx < p.W; xx += g) { x.moveTo(xx + rr, yy); x.arc(xx, yy, rr, 0, 7); }
      x.fill(); dotCache = { key, c }; return c;
    };
    p.draw = () => {
      const { W, H } = p; ctx.clearRect(0, 0, W, H);
      if (p.text && p.guide === 'full') { ctx.fillStyle = css('--muted'); ctx.globalAlpha = 0.28; glyph(ctx, p.text, W, H, 'fill'); ctx.globalAlpha = 1; }
      else if (p.text && p.guide === 'dots') { ctx.globalAlpha = 0.85; ctx.drawImage(dots(), 0, 0, W, H); ctx.globalAlpha = 1; }
      ctx.strokeStyle = css('--acc'); ctx.lineWidth = Math.min(W, H) * 0.045; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      inkPaths(ctx, p.strokes, W, H);
      if (p.overlay) { // the right letter in green, laid over the user's own writing
        const o = p.overlay, w = (o.w * W) / 0.86, h = (o.h * H) / 0.8;
        ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = css('--ok');
        ctx.translate(o.cx * W - w / 2, o.cy * H - h / 2); glyph(ctx, o.text, w, h, 'fill'); ctx.restore();
      }
    };
    p.showOverlay = (text) => {
      let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
      for (const s of p.strokes) for (const [x, y] of s) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      p.overlay = { text, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: Math.max(x1 - x0, 0.35), h: Math.max(y1 - y0, 0.35) }; p.draw();
    };
    p.clear = () => { p.strokes = []; p.overlay = null; p.draw(); };
    p.set = (text, guide) => { p.text = text; p.guide = guide; p.strokes = []; p.overlay = null; p.draw(); };
    const pt = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    canvas.addEventListener('pointerdown', (e) => { if (p.locked) return; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} cur = [pt(e)]; p.strokes.push(cur); p.draw(); });
    canvas.addEventListener('pointermove', (e) => { if (cur) { cur.push(pt(e)); p.draw(); } });
    const end = () => { cur = null; };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    return p;
  };

  // Score 0..1: how much of the letter the ink covers, and how much of the ink stays on the letter.
  // free = written from memory on a blank slate: the ink is first moved and resized onto the letter.
  const NB = 160, FREE_TOL = [0.07, 0.09]; // tested: tighter than tracing, still passes a neat letter written small or off-centre
  const scoreInk = (text, strokes, aspect = 1, free = false, tol = free ? FREE_TOL : [0.09, 0.13], fit = free ? 'box' : 'max') => {
    const NW = NB, NH = Math.round(NB * aspect);
    const mask = (draw) => { const c = document.createElement('canvas'); c.width = NW; c.height = NH; const x = c.getContext('2d'); x.fillStyle = x.strokeStyle = '#000'; draw(x); return x.getImageData(0, 0, NW, NH).data; };
    const g = mask((x) => glyph(x, text, NW, NH, 'fill'));
    const gWide = mask((x) => glyph(x, text, NW, NH, 'stroke', NB * tol[0]));
    let map = null;
    if (free) {
      let gx0 = NW, gy0 = NH, gx1 = 0, gy1 = 0;
      for (let i = 3, j = 0; i < g.length; i += 4, j++) if (g[i] > 100) { const x = j % NW, y = (j / NW) | 0; gx0 = Math.min(gx0, x); gx1 = Math.max(gx1, x); gy0 = Math.min(gy0, y); gy1 = Math.max(gy1, y); }
      let sx0 = 1, sy0 = 1, sx1 = 0, sy1 = 0;
      for (const s of strokes) for (const [x, y] of s) { sx0 = Math.min(sx0, x); sx1 = Math.max(sx1, x); sy0 = Math.min(sy0, y); sy1 = Math.max(sy1, y); }
      const sw = (sx1 - sx0) * NW, sh = (sy1 - sy0) * NH;
      if (Math.max(sw, sh) < NB * 0.08) return 0; // a dot or a tiny scribble
      const kk = Math.max(gx1 - gx0, gy1 - gy0) / Math.max(sw, sh);
      // 'box': stretch each way onto the letter's box (but not more than 1.6× out of shape)
      let kx = kk, ky = kk;
      if (fit === 'box') { kx = (gx1 - gx0) / Math.max(sw, 1); ky = (gy1 - gy0) / Math.max(sh, 1); const r = kx / ky; if (r > 1.6) kx = ky * 1.6; if (r < 1 / 1.6) ky = kx * 1.6; }
      const gcx = (gx0 + gx1) / 2, gcy = (gy0 + gy1) / 2, scx = (sx0 + sx1) / 2 * NW, scy = (sy0 + sy1) / 2 * NH;
      map = (q) => [(gcx + (q[0] * NW - scx) * kx) / NW, (gcy + (q[1] * NH - scy) * ky) / NH];
    }
    const ink = (lw) => mask((x) => { x.lineWidth = lw; x.lineCap = x.lineJoin = 'round'; inkPaths(x, strokes, NW, NH, map); });
    const u = ink(NB * 0.045), uWide = ink(NB * tol[1]);
    let gN = 0, gHit = 0, uN = 0, uHit = 0;
    for (let i = 3; i < g.length; i += 4) {
      if (g[i] > 100) { gN++; if (uWide[i] > 100) gHit++; }
      if (u[i] > 100) { uN++; if (gWide[i] > 100) uHit++; }
    }
    if (!uN || !gN) return 0;
    return Math.min(gHit / gN, uHit / uN);
  };

  // ---------- गिरवा (free tracing practice) ----------
  const tp = makePad($('#pad'));
  let trList = ALL, trIdx = 0;
  const sizePad = () => tp.size();
  const setTrace = () => {
    const l = trList[trIdx];
    $('#tr-modi').textContent = toM(l); $('#tr-deva').textContent = l;
    const r = $('#tr-result'); r.className = 'result'; r.textContent = 'फिकट अक्षरावरून बोट फिरवा, मग "तपासा" दाबा.';
    tp.set(toM(l), 'full');
  };
  $('#tr-check').addEventListener('click', () => {
    const r = $('#tr-result');
    if (!tp.strokes.length) { r.className = 'result bad'; r.textContent = 'आधी अक्षर गिरवा.'; return; }
    const s = Math.round(scoreInk(toM(trList[trIdx]), tp.strokes) * 100);
    if (s >= 70) { r.className = 'result ok'; r.textContent = `छान! ${devaNum(s)}% बरोबर ✅`; learn(trList[trIdx]); }
    else if (s >= 45) { r.className = 'result bad'; r.textContent = `जवळ आलात (${devaNum(s)}%). पूर्ण अक्षर गिरवा.`; }
    else { r.className = 'result bad'; r.textContent = `पुन्हा करा (${devaNum(s)}%). फिकट रेषेवरूनच बोट फिरवा.`; }
  });
  $('#tr-clear').addEventListener('click', () => setTrace());
  $('#tr-say').addEventListener('click', () => say(trList[trIdx]));
  $('#tr-prev').addEventListener('click', () => { trIdx = (trIdx - 1 + trList.length) % trList.length; setTrace(); });
  $('#tr-next').addEventListener('click', () => { trIdx = (trIdx + 1) % trList.length; setTrace(); });
  window.addEventListener('resize', () => { if ($('#tab-trace').classList.contains('active')) sizePad(); if (!$('#lesson').hidden) lp.size(); });

  // ---------- धडे (learning path) ----------
  // Each letter: see + hear → trace twice → trace the dots → write from memory → recognise it twice.
  // Only then the next one opens. Words come once all their letters are learned.
  const UNITS = [
    { t: 'स्वर १', items: ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ'] },
    { t: 'स्वर २', items: ['ऋ', 'ए', 'ऐ', 'ओ', 'औ', 'अं', 'अः'] },
    { t: 'क ख ग घ ङ', items: ['क', 'ख', 'ग', 'घ', 'ङ'] },
    { t: 'च छ ज झ ञ', items: ['च', 'छ', 'ज', 'झ', 'ञ', 'w:जग'] },
    { t: 'ट ठ ड ढ ण', items: ['ट', 'ठ', 'ड', 'ढ', 'ण', 'w:घट'] },
    { t: 'त थ द ध न', items: ['त', 'थ', 'द', 'ध', 'न', 'w:दगड', 'w:धन'] },
    { t: 'प फ ब भ म', items: ['प', 'फ', 'ब', 'भ', 'म', 'w:बदक', 'w:कप'] },
    { t: 'य र ल व', items: ['य', 'र', 'ल', 'व', 'w:घर', 'w:रथ', 'w:वजन', 'w:मगर'] },
    { t: 'श ष स ह ळ', items: ['श', 'ष', 'स', 'ह', 'ळ', 'w:कमळ', 'w:नळ', 'w:फणस', 'w:शहर'] },
    { t: 'क्ष ज्ञ', items: ['क्ष', 'ज्ञ', 'w:कलश', 'w:हरण'] },
  ];
  const ORDER = UNITS.flatMap((u) => u.items);
  const isW = (id) => id.startsWith('w:');
  const txt = (id) => (isW(id) ? id.slice(2) : id);
  const WORDS = ORDER.filter(isW);
  const LETTERS = ORDER.filter((x) => !isW(x));
  S.path = S.path || {};
  const dayNum = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 60000) / 864e5); };
  const GAPS = [1, 2, 4, 7, 15, 30]; // days until the next उजळणी, growing with each right answer
  const nextOpen = () => ORDER.find((id) => !S.path[id]);
  const isOpen = (id) => !!S.path[id] || id === nextOpen();
  const dueList = () => ORDER.filter((id) => S.path[id] && S.path[id].due <= dayNum()).sort((a, b) => S.path[a].due - S.path[b].due);
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

  const renderPath = () => {
    const done = ORDER.filter((id) => S.path[id]).length;
    const st = ORDER.reduce((a, id) => a + (S.path[id] ? S.path[id].stars : 0), 0);
    $('#pa-done').textContent = `${devaNum(done)}/${devaNum(ORDER.length)}`;
    $('#pa-stars').textContent = devaNum(st);
    const due = dueList();
    $('#pa-review').hidden = !due.length;
    $('#pa-review-n').textContent = devaNum(Math.min(due.length, 8));
    const nx = nextOpen();
    $('#pa-go').hidden = !nx;
    if (nx) $('#pa-go-l').innerHTML = `<span class="modi">${toM(txt(nx))}</span> ${txt(nx)}`;
    $('#pa-units').innerHTML = UNITS.map((u, ui) => {
      const ok = u.items.filter((id) => S.path[id]).length;
      return `<div class="unit card"><div class="unit-h"><b>धडा ${devaNum(ui + 1)} · ${u.t}</b><span>${devaNum(ok)}/${devaNum(u.items.length)}</span></div><div class="nodes">${
        u.items.map((id) => {
          const p = S.path[id], cls = p ? 'done' : id === nx ? 'cur' : 'lock';
          return `<button class="node ${cls}${isW(id) ? ' w' : ''}" data-id="${id}" aria-label="${txt(id)}${cls === 'lock' ? ' (बंद)' : ''}"><span class="modi">${toM(txt(id))}</span>${
            p ? `<small>${stars(p.stars)}</small>` : cls === 'lock' ? '<small>🔒</small>' : '<small>सुरू</small>'}</button>`;
        }).join('')}</div></div>`;
    }).join('');
    renderProg();
  };
  $('#pa-units').addEventListener('click', (e) => {
    const b = e.target.closest('.node'); if (!b) return;
    if (!isOpen(b.dataset.id)) { flash('🔒 आधीचा धडा पूर्ण करा'); return; }
    startLesson(b.dataset.id);
  });
  $('#pa-go').addEventListener('click', () => { const nx = nextOpen(); if (nx) startLesson(nx); });
  $('#pa-review').addEventListener('click', startReview);
  let flashT = 0;
  const flash = (msg) => {
    let t = $('#flash'); if (!t) { t = document.createElement('div'); t.id = 'flash'; t.className = 'toast flash'; document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(flashT); flashT = setTimeout(() => { t.hidden = true; }, 1800);
  };

  // ----- one lesson (or one उजळणी round) -----
  const lp = makePad($('#lpad'));
  let L = null;
  const stepsFor = (id) => (isW(id)
    ? ['intro', 'pickD', 'trace', 'mem']
    : ['intro', 'trace', 'trace', 'dots', 'mem', 'pickD', 'pickM']).map((k) => ({ k, id }));
  const TH = { trace: 70, dots: 65 };
  const openLesson = () => {
    if ($('#lesson').hidden) { try { history.pushState({ lesson: 1 }, ''); } catch (_) {} }
    $('#lesson').hidden = false; document.documentElement.classList.add('locked');
  };
  const closeLesson = () => { $('#lesson').hidden = true; document.documentElement.classList.remove('locked'); L = null; renderPath(); };
  function startLesson(id) { L = { id, review: false, steps: stepsFor(id), i: 0, total: stepsFor(id).length, miss: 0, hint: 0 }; openLesson(); renderStep(); }
  function startReview() {
    const ids = dueList().slice(0, 8); if (!ids.length) return;
    const steps = ids.map((id) => ({ k: isW(id) ? (Math.random() < 0.5 ? 'pickD' : 'mem') : ['mem', 'pickD', 'pickM'][Math.floor(Math.random() * 3)], id }));
    L = { review: true, steps, i: 0, total: steps.length, miss: 0, hint: 0, wrong: {} }; openLesson(); renderStep();
  }
  $('#ls-close').addEventListener('click', () => {
    if (L && L.i > 0 && !L.over && !confirm('धडा मध्येच सोडायचा? आत्ताची प्रगती जाईल.')) return;
    if (history.state && history.state.lesson) history.back(); else closeLesson();
  });

  const setBtns = (a, b, c) => {
    [['#ls-a', a], ['#ls-b', b], ['#ls-c', c]].forEach(([s, v]) => { const el = $(s); el.hidden = !v; if (v) el.textContent = v; });
  };
  const result = (cls, msg) => { const r = $('#ls-res'); r.className = 'result ' + cls; r.textContent = msg; };
  const step = () => L.steps[L.i];
  function renderStep() {
    const s = step(), t = txt(s.id), m = toM(t), w = isW(s.id);
    L.busy = false; L.over = false; L.judge = false; lp.locked = false;
    $('#ls-bar').style.width = `${Math.round((L.i / Math.max(L.total, L.steps.length)) * 100)}%`;
    $('#ls-show').hidden = true; $('#ls-padw').hidden = true; $('#ls-opts').hidden = true; $('#ls-done').hidden = true; $('#ls-ask').hidden = true;
    result('', '');
    const ask = (h, big) => { $('#ls-ask').hidden = false; $('#ls-q').textContent = h; $('#ls-qbig').textContent = big || ''; $('#ls-qbig').hidden = !big; };
    if (s.k === 'intro') {
      $('#ls-title').textContent = w ? 'नवा शब्द' : 'नवं अक्षर';
      $('#ls-show').hidden = false;
      $('#ls-smodi').textContent = m; $('#ls-sdeva').textContent = t;
      $('#ls-sex').textContent = !w && EX[t] ? `${t}… ${EX[t]}` : w ? `${[...t].filter((c) => !/[ा-्ंः]/.test(c)).map(toM).join(' + ')}` : '';
      $('#ls-sex').classList.toggle('modi', w);
      result('', w ? 'मोडी अक्षरं जोडून शब्द बनतो. नीट पाहा, ऐका.' : 'हे अक्षर नीट पाहा आणि ऐका.');
      setBtns('🔊 ऐका', null, 'पुढे ›'); say(t);
    } else if (s.k === 'trace' || s.k === 'dots' || s.k === 'mem') {
      const nth = s.k === 'trace' && !w ? L.steps.slice(0, L.i + 1).filter((x) => x.k === 'trace').length : 0;
      $('#ls-title').textContent = s.k === 'trace' ? `गिरवा${nth ? ` (${devaNum(nth)}/२)` : ''}` : s.k === 'dots' ? 'ठिपक्यांवरून गिरवा' : 'आठवून लिहा';
      if (s.k === 'mem') ask(`"${t}" मोडीत लिहा — कोऱ्या पाटीवर, न पाहता`, '');
      $('#ls-padw').hidden = false; $('#lpad').classList.toggle('wide', w);
      lp.size(); lp.set(m, s.k === 'trace' ? 'full' : s.k === 'dots' ? 'dots' : 'none');
      L.tries = 0; L.peek = false;
      result('', s.k === 'trace' ? 'फिकट अक्षरावरून बोट फिरवा, मग "तपासा".' : s.k === 'dots' ? 'आता फक्त ठिपके आहेत. त्यांवरून लिहा.' : 'आठवत नसेल तर 💡 मदत घ्या.');
      setBtns('पुसा', s.k === 'mem' ? '💡 मदत' : '🔊 ऐका', 'तपासा');
    } else { // pickD: see Modi, choose Devanagari · pickM: see Devanagari, choose Modi
      $('#ls-title').textContent = 'ओळखा';
      const modiAsk = s.k === 'pickD';
      ask(modiAsk ? (w ? 'हा मोडी शब्द कोणता?' : 'हे मोडी अक्षर कोणतं?') : (w ? 'याचा मोडी शब्द कोणता?' : 'याचं मोडी अक्षर कोणतं?'), modiAsk ? m : t);
      $('#ls-qbig').classList.toggle('modi', modiAsk);
      const known = ORDER.filter((x) => isW(x) === w && x !== s.id && (S.path[x] || UNITS.some((u) => u.items.includes(x) && u.items.includes(s.id))));
      const rest = (w ? WORDS : LETTERS).filter((x) => x !== s.id && !known.includes(x));
      const others = [...shuffle(known), ...shuffle(rest)].slice(0, 3);
      const opts = shuffle([s.id, ...others]);
      $('#ls-opts').hidden = false;
      $('#ls-opts').innerHTML = opts.map((o) => `<button data-o="${o}" class="${modiAsk ? '' : 'modi'}">${modiAsk ? txt(o) : toM(txt(o))}</button>`).join('');
      setBtns(null, null, null);
    }
  }
  const advance = () => {
    L.i++;
    if (L.i < L.steps.length) renderStep(); else finish();
  };
  const markMiss = (s) => { L.miss++; if (L.review) L.wrong[s.id] = 1; };

  $('#ls-a').addEventListener('click', () => {
    if (!L) return;
    if (L.over) { if (history.state && history.state.lesson) history.back(); else closeLesson(); return; }
    const s = step(); if (s.k === 'intro') { say(txt(s.id)); return; }
    if (L.judge) { endJudge(); markMiss(s); L.tries++; }
    lp.clear(); if (s.k === 'mem' && L.peek) { lp.guide = 'none'; L.peek = false; lp.draw(); } result('', '');
  });
  $('#ls-b').addEventListener('click', () => {
    const s = step();
    if (L.judge) return;
    if (s.k === 'mem') { L.peek = !L.peek; lp.guide = L.peek ? 'dots' : 'none'; lp.draw(); if (L.peek) L.hint++; result('', L.peek ? 'ठिपक्यांवरून लिहा. पुढच्या वेळी न पाहता!' : ''); return; }
    say(txt(s.id));
  });
  $('#ls-c').addEventListener('click', () => {
    if (!L || L.busy) return;
    if (L.over) { if (L.next) startLesson(L.next); return; }
    const s = step();
    if (L.judge) { endJudge(); passStep(s, null); return; }
    if (s.k === 'intro') { advance(); return; }
    if (!lp.strokes.length) { result('bad', 'आधी लिहा.'); return; }
    const free = s.k === 'mem' && !L.peek;
    const th = s.k === 'mem' ? TH.dots : TH[s.k];
    const sc = Math.round(scoreInk(toM(txt(s.id)), lp.strokes, lp.H / lp.W, free) * 100);
    if (free && sc < MEM_AUTO && sc >= MEM_FAIL) { // unsure: show the right letter over theirs and let them judge
      L.judge = true; lp.locked = true; lp.showOverlay(toM(txt(s.id)));
      result('', 'हिरवं अक्षर बरोबर आहे. तुमचं अक्षर त्याच्याशी जुळतं का?');
      setBtns('नाही, पुन्हा', null, 'हो, जुळतं ✓'); return;
    }
    if (free ? sc >= MEM_AUTO : sc >= th) passStep(s, sc);
    else {
      markMiss(s); L.tries++;
      let msg = sc >= th - 20 ? `जवळ आलात (${devaNum(sc)}%). पुसा आणि पुन्हा लिहा.` : `पुन्हा करा (${devaNum(sc)}%).`;
      if (s.k === 'mem' && L.tries >= 2 && !L.peek) msg += ' 💡 मदत घ्या.';
      if (s.k !== 'mem') msg += s.k === 'dots' ? ' ठिपक्यांवरूनच लिहा.' : ' फिकट रेषेवरूनच बोट फिरवा.';
      result('bad', msg);
    }
  });
  const MEM_AUTO = 88, MEM_FAIL = 45;
  const endJudge = () => { L.judge = false; lp.locked = false; lp.clear(); setBtns('पुसा', '💡 मदत', 'तपासा'); };
  const passStep = (s, sc) => {
    L.busy = true; result('ok', sc == null ? 'छान! ✅' : `छान! ${devaNum(sc)}% ✅`); say(txt(s.id));
    setTimeout(advance, 900);
  };
  $('#ls-opts').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || L.busy) return; L.busy = true;
    const s = step(), ok = b.dataset.o === s.id;
    b.classList.add(ok ? 'right' : 'wrong');
    if (!ok) {
      $$('#ls-opts button').find((x) => x.dataset.o === s.id).classList.add('right');
      markMiss(s); L.steps.push({ ...s }); // a wrong answer comes back at the end
      result('bad', `हे "${txt(s.id)}" आहे. शेवटी परत विचारू.`);
    } else result('ok', 'बरोबर ✅');
    say(txt(s.id));
    setTimeout(advance, ok ? 800 : 1700);
  });

  function finish() {
    const d = dayNum();
    let msg;
    if (L.review) {
      const ids = [...new Set(L.steps.map((x) => x.id))];
      ids.forEach((id) => { const p = S.path[id]; if (!p) return;
        p.box = L.wrong[id] ? 0 : Math.min((p.box || 0) + 1, GAPS.length - 1); p.due = d + GAPS[p.box]; });
      const right = ids.filter((id) => !L.wrong[id]).length;
      msg = `उजळणी झाली: ${devaNum(right)}/${devaNum(ids.length)} पहिल्या फटक्यात बरोबर`;
      $('#ls-dbig').textContent = '🔁'; $('#ls-dbig').classList.remove('modi');
      $('#ls-dstars').textContent = '';
    } else {
      const n = L.miss + L.hint === 0 ? 3 : L.miss + L.hint <= 2 ? 2 : 1;
      const p = S.path[L.id];
      S.path[L.id] = { stars: Math.max(n, p ? p.stars : 0), box: 0, due: d + GAPS[0] };
      if (!isW(L.id)) learn(L.id);
      msg = `"${txt(L.id)}" शिकलात! उद्या उजळणीत परत येईल.`;
      $('#ls-dbig').textContent = toM(txt(L.id)); $('#ls-dbig').classList.add('modi');
      $('#ls-dstars').textContent = stars(n);
    }
    if (!S.days.includes(today())) S.days.push(today());
    S.days = S.days.slice(-400); save(); renderStats();
    L.over = true; L.busy = false;
    $('#ls-bar').style.width = '100%';
    $('#ls-title').textContent = 'शाब्बास! 🎉';
    $('#ls-show').hidden = true; $('#ls-padw').hidden = true; $('#ls-opts').hidden = true; $('#ls-ask').hidden = true; $('#ls-done').hidden = false;
    $('#ls-dmsg').textContent = msg; result('', '');
    const nx = nextOpen();
    setBtns('मार्गावर परत', null, nx ? `पुढचा धडा: ${txt(nx)} ›` : null);
    L.next = nx;
    renderPath();
  }

  // ---------- खेळ (quiz) ----------
  const QN = 10;
  let qi = 0, qs = 0, qAns = null, qLock = false;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const streak = () => {
    let n = 0; const d = new Date();
    const has = (x) => S.days.includes(`${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`);
    if (!has(d)) d.setDate(d.getDate() - 1);
    while (has(d)) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };
  const renderStats = () => { $('#st-streak').textContent = devaNum(streak()); $('#st-best').textContent = `${devaNum(S.best)}/${devaNum(QN)}`; };
  const nextQ = () => {
    if (qi >= QN) return finishQ();
    qLock = false;
    const pool = ALL.filter((l) => [...l].length === 1);
    qAns = pool[Math.floor(Math.random() * pool.length)];
    const opts = shuffle([qAns, ...shuffle(pool.filter((x) => x !== qAns)).slice(0, 3)]);
    const modiAsk = Math.random() < 0.6; // mostly: see Modi, pick Devanagari
    $('#q-count').textContent = `प्रश्न ${devaNum(qi + 1)}/${devaNum(QN)}`;
    $('#q-score').textContent = `गुण ${devaNum(qs)}`;
    $('#q-ask').textContent = modiAsk ? 'हे मोडी अक्षर कोणतं?' : 'याचं मोडी अक्षर कोणतं?';
    const big = $('#q-big'); big.className = 'q-big' + (modiAsk ? ' modi' : ''); big.textContent = modiAsk ? toM(qAns) : qAns;
    $('#q-opts').innerHTML = opts.map((o) => `<button data-o="${o}" class="${modiAsk ? '' : 'modi'}">${modiAsk ? o : toM(o)}</button>`).join('');
    $('#q-start').hidden = true;
  };
  $('#q-opts').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || qLock) return; qLock = true;
    const ok = b.dataset.o === qAns;
    if (ok) { qs++; learn(qAns); }
    b.classList.add(ok ? 'right' : 'wrong');
    if (!ok) $$('#q-opts button').find((x) => x.dataset.o === qAns).classList.add('right');
    say(qAns);
    qi++; setTimeout(nextQ, ok ? 700 : 1400);
  });
  const finishQ = () => {
    if (!S.days.includes(today())) S.days.push(today());
    S.days = S.days.slice(-400);
    const newBest = qs > S.best; if (newBest) S.best = qs; save(); renderStats();
    $('#q-ask').textContent = qs === QN ? 'शाब्बास! सगळे बरोबर 🎉' : newBest ? 'नवीन विक्रम! 🎉' : 'खेळ संपला';
    const big = $('#q-big'); big.className = 'q-big'; big.textContent = `${devaNum(qs)}/${devaNum(QN)}`;
    $('#q-opts').innerHTML = ''; $('#q-count').textContent = ''; $('#q-score').textContent = '';
    const b = $('#q-start'); b.textContent = 'पुन्हा खेळा'; b.hidden = false;
  };
  $('#q-start').addEventListener('click', () => { qi = 0; qs = 0; nextQ(); });

  // ---------- रूपांतर ----------
  const cvIn = $('#cv-in'), cvOut = $('#cv-out');
  const runConvert = () => {
    const t = cvIn.value, dir = Modi.detect(t);
    cvOut.textContent = Modi.convert(t);
    cvOut.classList.toggle('deva', dir === 'modi');
    $('#cv-dir').textContent = dir === 'modi' ? 'देवनागरीत' : 'मोडीत';
    try { localStorage.setItem('akv1-cv', t); } catch (_) {}
  };
  try { cvIn.value = localStorage.getItem('akv1-cv') || 'श्रीगणेशाय नमः'; } catch (_) { cvIn.value = 'श्रीगणेशाय नमः'; }
  cvIn.addEventListener('input', () => {
    runConvert();
    if (!$('#img-card').hidden) { if (cvIn.value.trim()) drawShare(); else $('#img-card').hidden = true; } // never share an old picture
  });
  $('#cv-copy').addEventListener('click', async () => {
    if (!cvOut.textContent.trim()) { $('#cv-copy').textContent = 'आधी लिहा'; setTimeout(() => { $('#cv-copy').textContent = 'कॉपी'; }, 1500); return; }
    try { await navigator.clipboard.writeText(cvOut.textContent); $('#cv-copy').textContent = 'कॉपी झालं ✓'; }
    catch (_) { $('#cv-copy').textContent = 'कॉपी झालं नाही'; }
    setTimeout(() => { $('#cv-copy').textContent = 'कॉपी'; }, 1500);
  });

  // Name picture: Modi big, Devanagari below, on paper
  const sc = $('#share-cv'), sx = sc.getContext('2d');
  const fit = (text, family, max, maxW) => { let s = max; sx.font = `${s}px ${family}`; while (sx.measureText(text).width > maxW && s > 20) { s -= 4; sx.font = `${s}px ${family}`; } return s; };
  const drawShare = () => {
    const one = cvIn.value.replace(/\s+/g, ' ');
    const deva = Modi.detect(one) === 'modi' ? Modi.modiToDeva(one) : one;
    const modi = toM(deva).trim(), d = deva.trim();
    const g = sx.createLinearGradient(0, 0, 1080, 1080); g.addColorStop(0, '#fbf3e4'); g.addColorStop(1, '#f1dfc2');
    sx.fillStyle = g; sx.fillRect(0, 0, 1080, 1080);
    sx.strokeStyle = '#c2410c'; sx.lineWidth = 6; sx.strokeRect(48, 48, 984, 984);
    sx.lineWidth = 2; sx.strokeRect(64, 64, 952, 952);
    sx.textAlign = 'center'; sx.textBaseline = 'middle';
    sx.fillStyle = '#2b2118'; fit(modi, 'Modi', 220, 860); sx.fillText(modi, 540, 470);
    sx.fillStyle = '#8a5a2b'; fit(d, '"PS"', 80, 820); sx.fillText(d, 540, 720);
    sx.fillStyle = '#b08a60'; sx.font = '34px "PS"'; sx.fillText('मोडी लिपीत · अक्षरवेल', 540, 950);
  };
  $('#cv-img').addEventListener('click', async () => {
    if (!cvIn.value.trim()) return;
    await document.fonts.load('80px Modi', toM('क'));
    drawShare(); $('#img-card').hidden = false; $('#img-card').scrollIntoView({ behavior: 'smooth' });
  });
  $('#img-share').addEventListener('click', () => {
    sc.toBlob(async (blob) => {
      const file = new File([blob], 'modi-nav.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'मोडीत नाव' }); } catch (_) {}
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'modi-nav.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
    }, 'image/png');
  });

  // No zoom: Safari on iPhone ignores user-scalable=no, so also block its pinch gestures.
  // (Double-tap zoom is stopped in CSS with touch-action, which keeps fast taps working.)
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

  // ---------- start ----------
  renderProg(); renderGrid(); renderStats(); runConvert(); renderPath();
  window.AKV = { scoreInk, toM }; // used by tools/iphone_test.py
  document.fonts.load('40px Modi', toM('क')).then(() => { if ($('#tab-trace').classList.contains('active')) drawPad(); });
  if (window.matchMedia) {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const redraw = () => { if ($('#tab-trace').classList.contains('active')) drawPad(); };
    if (mq.addEventListener) mq.addEventListener('change', redraw); else if (mq.addListener) mq.addListener(redraw);
  }
  setTrace();
  // Offline + updates: when a new version has installed, offer a one-tap reload
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadOld = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadOld || $('#upd')) return;
      const t = document.createElement('div'); t.id = 'upd'; t.className = 'toast';
      t.innerHTML = '<span>नवीन आवृत्ती आली ✨</span><button class="btn">उघडा</button>';
      t.querySelector('button').addEventListener('click', () => location.reload());
      document.body.appendChild(t);
    });
  }
})();
