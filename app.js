/* अक्षरवेल — Modi learning app. Everything runs on the phone; progress lives in localStorage. */
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const toM = Modi.devaToModi;

  // ---------- saved progress ----------
  // learned: letters passed once · q: per letter {r right, w wrong, run right-in-a-row, k "needs practice" weight}
  // conf: per letter, which wrong letters were picked for it · bests: best score per game
  const KEY = 'akv1';
  let S = { learned: {}, best: 0, days: [], q: {}, conf: {}, tr: {}, bests: {}, stars: 0, games: 0 };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) {}
  if (S.best && !S.bests.look) S.bests.look = S.best; // older saves kept one best score
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {} };
  const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const today = () => dayKey(new Date());
  const touchDay = () => { if (!S.days.includes(today())) { S.days.push(today()); S.days = S.days.slice(-400); } };

  const ALL = [...Modi.VOWELS, ...Modi.CONSONANTS];
  const SINGLE = ALL.filter((l) => [...l].length === 1); // letters with one Modi glyph (used in games)
  const devaNum = (n) => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[d]);
  const learn = (l) => { if (!S.learned[l]) { S.learned[l] = 1; save(); } refresh(); };
  const qOf = (l) => (S.q[l] = S.q[l] || { r: 0, w: 0, run: 0, k: 0 });
  const weak = () => ALL.filter((l) => S.q[l] && S.q[l].k > 0).sort((a, b) => S.q[b].k - S.q[a].k);
  // One answer about letter l. picked = the wrong letter chosen (for the confusion list)
  const record = (l, ok, picked) => {
    const q = qOf(l);
    if (ok) { q.r++; q.run++; q.k = Math.max(0, q.k - (q.run >= 3 ? 2 : 1)); learn(l); }
    else {
      q.w++; q.run = 0; q.k = Math.min(9, q.k + 3);
      if (picked) { const c = (S.conf[l] = S.conf[l] || {}); c[picked] = (c[picked] || 0) + 1; }
    }
    touchDay(); save();
  };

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

  // ---------- small celebrations ----------
  const confetti = () => {
    const box = document.createElement('div'); box.className = 'confetti';
    const cols = ['#c2410c', '#f59e0b', '#15803d', '#0e7490', '#be185d'];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('i');
      s.style.left = `${50 + (Math.random() - 0.5) * 30}%`; s.style.background = cols[i % cols.length];
      s.style.setProperty('--dx', `${(Math.random() - 0.5) * 340}px`); s.style.setProperty('--dy', `${-180 - Math.random() * 260}px`);
      s.style.setProperty('--r', `${Math.random() * 720}deg`); s.style.animationDelay = `${Math.random() * 0.1}s`;
      box.appendChild(s);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 1600);
  };
  const starStr = (n) => '⭐'.repeat(n) + '☆'.repeat(3 - n);

  // ---------- tabs ----------
  const showTab = (name) => {
    $$('.bar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    $$('.tab').forEach((t) => t.classList.toggle('active', t.id === `tab-${name}`));
    if (name === 'trace') sizePad();
    if (name === 'prog') renderProgress();
    window.scrollTo(0, 0);
  };
  $$('.bar button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $('#prog').addEventListener('click', () => showTab('prog'));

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
  const markCells = () => $$('#grid .cell').forEach((c) => {
    const l = c.dataset.l;
    c.classList.toggle('done', !!S.learned[l]);
    c.classList.toggle('weak', !!(S.q[l] && S.q[l].k > 0));
  });
  $$('.seg button').forEach((b) => b.addEventListener('click', () => {
    $$('.seg button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); }); set = b.dataset.set; renderGrid();
  }));
  $('#bk-pick').addEventListener('click', (e) => { const c = e.target.closest('button'); if (c) { bkBase = c.dataset.c; renderGrid(); } });

  let sheetLetter = null;
  const openSheet = (l) => {
    sheetLetter = l;
    $('#sh-modi').textContent = toM(l);
    $('#sh-deva').textContent = l;
    $('#sh-word').innerHTML = EX[l] ? `<span class="modi">${toM(EX[l])}</span> · ${EX[l]}` : '';
    const c = S.conf[l] ? Object.entries(S.conf[l]).sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]) : [];
    $('#sh-conf').innerHTML = c.length ? `गोंधळ होतो: ${c.map((x) => `<span class="modi">${toM(x)}</span> ${x}`).join(', ')}` : '';
    if ($('#sheet').hidden) { try { history.pushState({ sheet: 1 }, ''); } catch (_) {} }
    $('#sheet').hidden = false;
    say(l);
  };
  $('#grid').addEventListener('click', (e) => { const c = e.target.closest('.cell'); if (c) openSheet(c.dataset.l); });
  // Android back button: close the letter card instead of leaving the app
  window.addEventListener('popstate', () => { if (!$('#sheet').hidden) $('#sheet').hidden = true; });
  const closeSheet = () => { if ($('#sheet').hidden) return; if (history.state && history.state.sheet) history.back(); else $('#sheet').hidden = true; };
  $('#sh-close').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });
  $('#sh-say').addEventListener('click', () => say(sheetLetter));
  const traceLetter = (l) => {
    const i = ALL.indexOf(l);
    trList = i >= 0 ? ALL : [l, ...ALL]; trIdx = i >= 0 ? i : 0;
    showTab('trace'); setTrace();
  };
  $('#sh-trace').addEventListener('click', () => { const l = sheetLetter; closeSheet(); traceLetter(l); });

  // ---------- गिरवा (tracing) ----------
  // Modes: fade = trace over a faded letter · line = only a thin outline · mem = blank board, write from memory
  const pad = $('#pad'), px = pad.getContext('2d');
  let trList = ALL, trIdx = 0, strokes = [], cur = null, W = 300, trMode = 'fade', reveal = null, passed = false;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  // Draws the glyph centred in a size×size box on ctx (fill or stroke)
  const glyph = (ctx, text, size, mode, lw) => {
    let fs = size * 0.62;
    ctx.font = `${fs}px Modi`;
    let m = ctx.measureText(text);
    const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const k = Math.min(1, (size * 0.8) / Math.max(w, 1), (size * 0.8) / Math.max(h, 1));
    fs *= k; ctx.font = `${fs}px Modi`; m = ctx.measureText(text);
    const x = size / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
    const y = size / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    if (mode === 'stroke') { ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); ctx.fillText(text, x, y); }
    else if (mode === 'outline') { ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); }
    else ctx.fillText(text, x, y);
  };
  const inkPath = (ctx, n) => {
    for (const s of strokes) { ctx.beginPath(); s.forEach((p, i) => (i ? ctx.lineTo(p[0] * n, p[1] * n) : ctx.moveTo(p[0] * n, p[1] * n))); if (s.length === 1) ctx.lineTo(s[0][0] * n + .1, s[0][1] * n); ctx.stroke(); }
  };
  const sizePad = () => {
    const r = pad.getBoundingClientRect(); if (!r.width) return;
    W = r.width; const dpr = window.devicePixelRatio || 1;
    pad.width = W * dpr; pad.height = W * dpr; px.setTransform(dpr, 0, 0, dpr, 0, 0); drawPad();
  };
  const drawGuide = () => {
    // writing-book guide: a centre cross in light dashes
    px.save(); px.strokeStyle = css('--line'); px.lineWidth = 1; px.setLineDash([6, 6]);
    px.beginPath(); px.moveTo(W / 2, 8); px.lineTo(W / 2, W - 8); px.moveTo(8, W / 2); px.lineTo(W - 8, W / 2); px.stroke(); px.restore();
  };
  const drawPad = () => {
    px.clearRect(0, 0, W, W);
    drawGuide();
    const text = toM(trList[trIdx]);
    if (reveal) {
      // after "तपासा": the letter in green where the finger went, red where it was missed
      px.drawImage(reveal, 0, 0, W, W);
      px.strokeStyle = css('--ink'); px.globalAlpha = 0.35; px.lineWidth = W * 0.03; px.lineCap = px.lineJoin = 'round'; inkPath(px, W); px.globalAlpha = 1;
      return;
    }
    if (trMode === 'fade') { px.fillStyle = css('--muted'); px.globalAlpha = 0.28; glyph(px, text, W, 'fill'); px.globalAlpha = 1; }
    else if (trMode === 'line') { px.strokeStyle = css('--muted'); px.globalAlpha = 0.7; px.setLineDash([5, 5]); glyph(px, text, W, 'outline', 1.5); px.setLineDash([]); px.globalAlpha = 1; }
    px.strokeStyle = css('--acc'); px.lineWidth = W * 0.045; px.lineCap = 'round'; px.lineJoin = 'round';
    inkPath(px, W);
  };
  const makeReveal = (memory) => {
    const dpr = window.devicePixelRatio || 1, n = Math.round(W * dpr);
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
    const text = toM(trList[trIdx]);
    if (memory) { x.fillStyle = css('--ok'); x.globalAlpha = 0.45; glyph(x, text, n, 'fill'); return c; }
    x.fillStyle = css('--err'); glyph(x, text, n, 'fill');
    x.globalCompositeOperation = 'source-atop'; x.strokeStyle = css('--ok'); x.lineWidth = n * 0.13; x.lineCap = x.lineJoin = 'round'; inkPath(x, n);
    return c;
  };
  const trMsg = (cls, html) => { const r = $('#tr-result'); r.className = 'result' + (cls ? ' ' + cls : ''); r.innerHTML = html; };
  const HINT = { fade: 'फिकट अक्षरावरून बोट फिरवा, मग "तपासा" दाबा.', line: 'ठिपक्यांच्या रेषेवरून अक्षर काढा.',
    mem: 'अक्षर न पाहता आठवून लिहा, मग "तपासा" दाबा.' };
  const setTrace = () => {
    const l = trList[trIdx];
    $('#tr-modi').textContent = trMode === 'mem' ? '?' : toM(l); $('#tr-deva').textContent = l;
    strokes = []; reveal = null; passed = false;
    $('#tr-check').textContent = 'तपासा'; $('#tr-self').hidden = true; $('#tr-main').hidden = false;
    trMsg('', HINT[trMode]);
    drawPad();
  };
  $('#tr-mode').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    trMode = b.dataset.m; $$('#tr-mode button').forEach((x) => x.classList.toggle('on', x === b)); setTrace();
  });
  const pt = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  pad.addEventListener('pointerdown', (e) => {
    if (reveal) { if (passed) return; strokes = []; reveal = null; $('#tr-self').hidden = true; $('#tr-main').hidden = false; } // new try
    pad.setPointerCapture(e.pointerId); cur = [pt(e)]; strokes.push(cur); drawPad();
  });
  pad.addEventListener('pointermove', (e) => { if (cur) { cur.push(pt(e)); drawPad(); } });
  const end = () => { cur = null; };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);

  // Score: how much of the letter the strokes cover, and how much of the strokes stay on the letter
  const N = 160;
  const mask = (draw) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = x.strokeStyle = '#000'; draw(x); return x.getImageData(0, 0, N, N).data; };
  const score = () => {
    const text = toM(trList[trIdx]);
    const g = mask((x) => glyph(x, text, N, 'fill'));
    const gWide = mask((x) => glyph(x, text, N, 'stroke', N * 0.09));
    const ink = (lw) => mask((x) => { x.lineWidth = lw; x.lineCap = x.lineJoin = 'round'; inkPath(x, N); });
    const u = ink(N * 0.045), uWide = ink(N * 0.13);
    let gN = 0, gHit = 0, uN = 0, uHit = 0;
    for (let i = 3; i < g.length; i += 4) {
      if (g[i] > 100) { gN++; if (uWide[i] > 100) gHit++; }
      if (u[i] > 100) { uN++; if (gWide[i] > 100) uHit++; }
    }
    if (!uN || !gN) return 0;
    return Math.min(gHit / gN, uHit / uN);
  };
  const nextLetter = () => { trIdx = (trIdx + 1) % trList.length; setTrace(); };
  const trPassed = (l, stars) => {
    passed = true; learn(l); touchDay();
    S.tr[l] = Math.max(S.tr[l] || 0, stars); S.stars += stars; save(); refresh();
    $('#tr-check').textContent = 'पुढचं अक्षर ›';
    if (stars === 3) confetti();
  };
  $('#tr-check').addEventListener('click', () => {
    const l = trList[trIdx];
    if (passed) return nextLetter();
    if (!strokes.length) { trMsg('bad', 'आधी अक्षर लिहा.'); return; }
    if (trMode === 'mem') {
      // A machine cannot tell look-alike Modi letters apart from a free drawing, so show the real letter over
      // the writing and let the learner say honestly whether it matched. A "no" feeds the practice game.
      reveal = makeReveal(true); drawPad(); $('#tr-modi').textContent = toM(l);
      trMsg('', 'हिरवं अक्षर तुमच्या लिखाणावर दिसतंय. तुमचं अक्षर तसंच आलं का?');
      $('#tr-main').hidden = true; $('#tr-self').hidden = false; return;
    }
    const s = Math.round(score() * 100);
    reveal = makeReveal(false); drawPad();
    const stars = s >= 88 ? 3 : s >= 78 ? 2 : s >= 70 ? 1 : 0;
    if (stars) { trMsg('ok', `<span class="stars">${starStr(stars)}</span> छान! ${devaNum(s)}% बरोबर`); trPassed(l, stars); }
    else trMsg('bad', `${devaNum(s)}% · <b>लाल</b> भाग राहिला. पाटीवर टॅप करून पुन्हा गिरवा.`);
  });
  $('#tr-yes').addEventListener('click', () => {
    const l = trList[trIdx]; record(l, true); trPassed(l, 3);
    trMsg('ok', '<span class="stars">⭐⭐⭐</span> शाब्बास! आठवणीतून लिहिलंत.');
    $('#tr-self').hidden = true; $('#tr-main').hidden = false;
  });
  $('#tr-no').addEventListener('click', () => {
    const l = trList[trIdx]; record(l, false); refresh();
    trMode = 'fade'; $$('#tr-mode button').forEach((x) => x.classList.toggle('on', x.dataset.m === 'fade')); setTrace();
    trMsg('bad', 'काही हरकत नाही. आधी फिकट अक्षरावर गिरवा, मग पुन्हा "न पाहता" करून पाहा. हे अक्षर सरावात जास्त वेळा येईल.');
  });
  $('#tr-clear').addEventListener('click', () => { if (passed) setTrace(); else { strokes = []; reveal = null; $('#tr-self').hidden = true; $('#tr-main').hidden = false; drawPad(); } });
  $('#tr-say').addEventListener('click', () => say(trList[trIdx]));
  $('#tr-prev').addEventListener('click', () => { trIdx = (trIdx - 1 + trList.length) % trList.length; setTrace(); });
  $('#tr-next').addEventListener('click', nextLetter);
  window.addEventListener('resize', () => { if ($('#tab-trace').classList.contains('active')) sizePad(); });

  // ---------- look-alike letters (for hard wrong answers) ----------
  // Overlap of the letter shapes, worked out once on the phone after the Modi font loads
  let SIM = null;
  const similar = (l) => {
    if (!SIM) {
      SIM = {}; const n = 36;
      const m = {}; SINGLE.forEach((x) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); glyph(g, toM(x), n, 'fill');
        const d = g.getImageData(0, 0, n, n).data; const a = new Uint8Array(n * n); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 90 ? 1 : 0; m[x] = a; });
      SINGLE.forEach((a) => {
        SIM[a] = SINGLE.filter((b) => b !== a).map((b) => { let i = 0, u = 0; for (let k = 0; k < m[a].length; k++) { i += m[a][k] & m[b][k]; u += m[a][k] | m[b][k]; } return [b, u ? i / u : 0]; })
          .sort((p, q) => q[1] - p[1]).map((p) => p[0]);
      });
    }
    return SIM[l] || [];
  };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Wrong options: letters this learner mixed up before, then look-alikes, then one random
  const distractors = (ans) => {
    const out = [];
    const add = (x) => { if (x && x !== ans && !out.includes(x) && SINGLE.includes(x)) out.push(x); };
    if (S.conf[ans]) Object.entries(S.conf[ans]).sort((a, b) => b[1] - a[1]).slice(0, 2).forEach((e) => add(e[0]));
    shuffle(similar(ans).slice(0, 6)).forEach((x) => { if (out.length < 2) add(x); });
    shuffle(SINGLE.slice()).forEach((x) => { if (out.length < 3) add(x); });
    return out.slice(0, 3);
  };
  // Next letter to ask: letters often got wrong come much more often; unseen letters next; well-known ones now and then
  let lastAsked = null;
  const pickLetter = (pool) => {
    const w = pool.map((l) => { const q = S.q[l]; const base = !q ? 2 : q.k > 0 ? 2 + q.k * 2 : q.run >= 3 ? 0.6 : 1.2; return l === lastAsked ? 0 : base; });
    let t = w.reduce((a, b) => a + b, 0) * Math.random();
    for (let i = 0; i < pool.length; i++) { t -= w[i]; if (t <= 0) return (lastAsked = pool[i]); }
    return (lastAsked = pool[0]);
  };

  // ---------- खेळ ----------
  const WORDS = [...new Set([...Object.values(EX).filter((w) => [...w].length <= 6), 'बाबा', 'पाणी', 'शाळा', 'मराठी', 'पुणे', 'राजा', 'किल्ला',
    'दिवा', 'फूल', 'झाड', 'पान', 'गाय', 'मोर', 'पोपट', 'आंबा', 'चिमणी', 'भाकरी', 'वही', 'पुस्तक', 'नदी', 'डोंगर', 'सूर्य', 'चंद्र', 'तारा'])];
  const GAMES = {
    mix: { n: 0, name: '🔁 अखंड सराव' }, look: { n: 10, name: '👁️ अक्षर ओळखा' }, hear: { n: 10, name: '👂 ऐकून ओळखा' },
    word: { n: 10, name: '📖 शब्द वाचा' }, race: { n: 0, secs: 60, name: '⏱️ ६० सेकंद शर्यत' },
  };
  let G = null; // current game: {mode, i, right, wrong, ans, lock, end, timer}
  const streak = () => {
    let n = 0; const d = new Date();
    const has = (x) => S.days.includes(dayKey(x));
    if (!has(d)) d.setDate(d.getDate() - 1);
    while (has(d)) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };
  const renderStats = () => {
    $('#st-streak').textContent = devaNum(streak()); $('#st-stars').textContent = devaNum(S.stars);
    $$('#q-modes [data-g]').forEach((b) => { const v = S.bests[b.dataset.g]; b.querySelector('small').textContent = b.dataset.g === 'mix'
      ? (weak().length ? `${devaNum(weak().length)} अक्षरं सरावाला` : 'कितीही वेळ खेळा') : v ? `सर्वोत्तम ${devaNum(v)}` : 'नवीन'; });
  };
  const showModes = () => { $('#q-modes').hidden = false; $('#quiz').hidden = true; clearInterval(G && G.timer); G = null; renderStats(); };
  const startGame = (mode) => {
    G = { mode, i: 0, right: 0, wrong: 0, lock: false, focus: null };
    if (mode === 'mix' && weak().length) G.focus = null;
    $('#q-modes').hidden = true; $('#quiz').hidden = false; $('#q-end').hidden = true; $('#q-stop').hidden = !(mode === 'mix');
    if (mode === 'race') {
      G.end = Date.now() + GAMES.race.secs * 1000;
      G.timer = setInterval(() => { const left = Math.ceil((G.end - Date.now()) / 1000); if (left <= 0) finishGame(); else $('#q-count').textContent = `⏱️ ${devaNum(left)} से.`; }, 250);
    }
    nextQ();
  };
  $('#q-modes').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b) startGame(b.dataset.g); });
  const nextQ = () => {
    const g = G, def = GAMES[g.mode];
    if (def.n && g.i >= def.n) return finishGame();
    g.lock = false;
    const big = $('#q-big'), opts = $('#q-opts');
    if (g.mode === 'word') {
      g.ans = WORDS[Math.floor(Math.random() * WORDS.length)];
      const o = shuffle([g.ans, ...shuffle(WORDS.filter((w) => w !== g.ans)).slice(0, 3)]);
      $('#q-ask').textContent = 'हा मोडी शब्द कोणता?';
      big.className = 'q-big modi word'; big.textContent = toM(g.ans);
      opts.innerHTML = o.map((x) => `<button data-o="${x}">${x}</button>`).join('');
    } else {
      g.ans = pickLetter(SINGLE);
      const o = shuffle([g.ans, ...distractors(g.ans)]);
      // look / mix / race: mostly see Modi and pick Devanagari; sometimes the other way round
      const kind = g.mode === 'hear' ? 'hear' : Math.random() < 0.65 ? 'modi' : 'deva';
      $('#q-ask').textContent = kind === 'hear' ? 'ऐका आणि मोडी अक्षर निवडा' : kind === 'modi' ? 'हे मोडी अक्षर कोणतं?' : 'याचं मोडी अक्षर कोणतं?';
      if (kind === 'hear') { big.className = 'q-big'; big.innerHTML = '<button class="hear" id="q-hear" aria-label="पुन्हा ऐका">🔊</button>'; say(g.ans); }
      else { big.className = 'q-big' + (kind === 'modi' ? ' modi' : ''); big.textContent = kind === 'modi' ? toM(g.ans) : g.ans; }
      opts.innerHTML = o.map((x) => `<button data-o="${x}" class="${kind === 'modi' ? '' : 'modi'}">${kind === 'modi' ? x : toM(x)}</button>`).join('');
    }
    big.classList.add('pop');
    const def2 = GAMES[g.mode];
    if (g.mode !== 'race') $('#q-count').textContent = def2.n ? `प्रश्न ${devaNum(g.i + 1)}/${devaNum(def2.n)}` : def2.name;
    $('#q-score').textContent = `✅ ${devaNum(g.right)}  ❌ ${devaNum(g.wrong)}`;
  };
  $('#q-big').addEventListener('click', (e) => { if (e.target.closest('#q-hear') && G) say(G.ans); });
  $('#q-opts').addEventListener('click', (e) => {
    const b = e.target.closest('button'); const g = G; if (!b || !g || g.lock) return; g.lock = true;
    const ok = b.dataset.o === g.ans;
    if (ok) g.right++; else g.wrong++;
    if (g.mode !== 'word') record(g.ans, ok, ok ? null : b.dataset.o); else { touchDay(); save(); }
    b.classList.add(ok ? 'right' : 'wrong');
    const fb = $('#q-fb');
    if (!ok) {
      $$('#q-opts button').find((x) => x.dataset.o === g.ans).classList.add('right');
      // show both shapes side by side so the difference sticks
      fb.innerHTML = g.mode === 'word' ? `बरोबर: <b>${g.ans}</b>`
        : `<span class="pair"><span class="modi">${toM(g.ans)}</span><b>${g.ans}</b></span><span class="vs">≠</span><span class="pair bad"><span class="modi">${toM(b.dataset.o)}</span><b>${b.dataset.o}</b></span>`;
      fb.hidden = false;
    }
    if (g.mode !== 'hear' && g.mode !== 'word' && g.mode !== 'race') say(g.ans);
    refresh();
    g.i++;
    const wait = g.mode === 'race' ? (ok ? 250 : 900) : ok ? 700 : 2200;
    setTimeout(() => { if (G !== g) return; fb.hidden = true; nextQ(); }, wait);
  });
  const finishGame = () => {
    const g = G; if (!g) return; clearInterval(g.timer); g.lock = true;
    const def = GAMES[g.mode], sc = g.right;
    const stars = g.mode === 'race' ? (sc >= 20 ? 3 : sc >= 14 ? 2 : sc >= 8 ? 1 : 0)
      : g.mode === 'mix' ? (g.right + g.wrong >= 10 ? (g.right / (g.right + g.wrong) >= 0.9 ? 3 : g.right / (g.right + g.wrong) >= 0.75 ? 2 : 1) : 0)
      : (sc >= 10 ? 3 : sc >= 8 ? 2 : sc >= 6 ? 1 : 0);
    const prev = S.bests[g.mode] || 0, newBest = g.mode !== 'mix' && sc > prev;
    if (g.mode !== 'mix') S.bests[g.mode] = Math.max(prev, sc);
    S.stars += stars; S.games++; touchDay(); save(); refresh();
    $('#q-ask').textContent = newBest && prev ? 'नवीन विक्रम! 🎉' : stars === 3 ? 'शाब्बास! 🎉' : 'छान खेळलात';
    const big = $('#q-big'); big.className = 'q-big';
    big.innerHTML = `<div class="stars big">${starStr(stars)}</div><div class="final">✅ ${devaNum(g.right)}  ❌ ${devaNum(g.wrong)}</div>`;
    const w = weak().slice(0, 6);
    $('#q-opts').innerHTML = ''; $('#q-count').textContent = def.name; $('#q-score').textContent = ''; $('#q-stop').hidden = true;
    $('#q-weak').innerHTML = w.length ? `सरावाची गरज: ${w.map((l) => `<span class="modi">${toM(l)}</span>`).join(' ')}` : '';
    $('#q-end').hidden = false; $('#q-again').dataset.g = g.mode;
    if (stars === 3) confetti();
  };
  $('#q-stop').addEventListener('click', finishGame);
  $('#q-again').addEventListener('click', (e) => startGame(e.currentTarget.dataset.g));
  $('#q-practice').addEventListener('click', () => startGame('mix'));
  $('#q-back').addEventListener('click', showModes);

  // ---------- प्रगती ----------
  const refresh = () => {
    const n = ALL.filter((l) => S.learned[l]).length;
    $('#prog').innerHTML = `<b>${devaNum(n)}</b>/${devaNum(ALL.length)} अक्षरं`;
    markCells(); renderStats();
    const w = weak();
    const nudge = $('#nudge');
    nudge.hidden = !w.length;
    if (w.length) nudge.querySelector('span').innerHTML = `<b>${devaNum(w.length)}</b> अक्षरं सारखी चुकतायत: ${w.slice(0, 5).map((l) => `<span class="modi">${toM(l)}</span>`).join(' ')}`;
    if ($('#tab-prog').classList.contains('active')) renderProgress();
  };
  $('#nudge').addEventListener('click', () => { showTab('quiz'); startGame('mix'); });
  const renderProgress = () => {
    const n = ALL.filter((l) => S.learned[l]).length, pct = Math.round((n / ALL.length) * 100);
    $('#ring').style.setProperty('--p', pct);
    $('#ring-n').textContent = `${devaNum(pct)}%`;
    $('#pg-learned').textContent = `${devaNum(n)}/${devaNum(ALL.length)}`;
    $('#pg-streak').textContent = devaNum(streak()); $('#pg-stars').textContent = devaNum(S.stars); $('#pg-games').textContent = devaNum(S.games);
    // last 7 days
    const d = new Date(); d.setDate(d.getDate() - 6); const names = ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'];
    let wk = '';
    for (let i = 0; i < 7; i++) { wk += `<div class="${S.days.includes(dayKey(d)) ? 'on' : ''}"><i></i>${names[d.getDay()]}</div>`; d.setDate(d.getDate() + 1); }
    $('#pg-week').innerHTML = wk;
    // letter map
    const st = (l) => (S.q[l] && S.q[l].k > 0 ? 'weak' : S.learned[l] ? 'done' : '');
    $('#pg-map').innerHTML = ALL.map((l) => `<button class="${st(l)}" data-l="${l}"><span class="modi">${toM(l)}</span><small>${l}</small></button>`).join('');
    // letters that keep going wrong, with what they get mixed up with
    const w = weak();
    $('#pg-weak').innerHTML = w.length ? w.slice(0, 8).map((l) => {
      const q = S.q[l], c = S.conf[l] ? Object.entries(S.conf[l]).sort((a, b) => b[1] - a[1])[0] : null;
      return `<button class="wk" data-l="${l}"><span class="modi">${toM(l)}</span><span><b>${l}</b> · ${devaNum(q.w)} वेळा चुकलं${c ? ` <em>(${c[0]} शी गोंधळ: <span class="modi">${toM(c[0])}</span>)</em>` : ''}</span><span>✍️</span></button>`;
    }).join('') : '<p class="hint">अजून कोणतंही अक्षर वारंवार चुकलेलं नाही. 👍</p>';
    $('#pg-practice').hidden = !w.length;
  };
  $('#pg-map').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) openSheet(b.dataset.l); });
  $('#pg-weak').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) traceLetter(b.dataset.l); });
  $('#pg-practice').addEventListener('click', () => { showTab('quiz'); startGame('mix'); });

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
  renderGrid(); runConvert(); refresh();
  document.fonts.load('40px Modi', toM('क')).then(() => { SIM = null; if ($('#tab-trace').classList.contains('active')) drawPad(); });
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
