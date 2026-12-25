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
  window.addEventListener('popstate', () => { if (!$('#sheet').hidden) $('#sheet').hidden = true; });
  const closeSheet = () => { if ($('#sheet').hidden) return; if (history.state && history.state.sheet) history.back(); else $('#sheet').hidden = true; };
  $('#sh-close').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });
  $('#sh-say').addEventListener('click', () => say(sheetLetter));
  $('#sh-trace').addEventListener('click', () => {
    const i = ALL.indexOf(sheetLetter);
    trList = i >= 0 ? ALL : [sheetLetter, ...ALL]; trIdx = i >= 0 ? i : 0;
    closeSheet(); showTab('trace'); setTrace(true);
  });

  // ---------- गिरवा (tracing) ----------
  const pad = $('#pad'), px = pad.getContext('2d');
  let trList = ALL, trIdx = 0, strokes = [], cur = null, W = 300;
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
    else ctx.fillText(text, x, y);
  };
  const sizePad = () => {
    const r = pad.getBoundingClientRect(); if (!r.width) return;
    W = r.width; const dpr = window.devicePixelRatio || 1;
    pad.width = W * dpr; pad.height = W * dpr; px.setTransform(dpr, 0, 0, dpr, 0, 0); drawPad();
  };
  // ---- writing-order demo (नमुना): headline first, then the letter with as few pen lifts as possible ----
  const MODEL_N = 200, modelCache = new Map();
  const modelFor = (text) => {
    if (modelCache.has(text)) return modelCache.get(text);
    const c = document.createElement('canvas'); c.width = c.height = MODEL_N;
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000';
    glyph(x, text, MODEL_N, 'fill');
    const d = x.getImageData(0, 0, MODEL_N, MODEL_N).data, ink = new Uint8Array(MODEL_N * MODEL_N);
    for (let i = 0; i < ink.length; i++) ink[i] = d[i * 4 + 3] > 110 ? 1 : 0;
    const m = Strokes.order(ink, MODEL_N, MODEL_N).map((s) => ({ head: s.head, pts: s.pts.map(([a, b]) => [a / MODEL_N, b / MODEL_N]) }));
    if (document.fonts.check('40px Modi', text)) modelCache.set(text, m); // don't cache before the font is ready
    return m;
  };
  const segLen = (p) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : s), 0);
  let demo = null; // {model, t0, speed, raf}
  let slow = false;
  const LIFT = 0.45; // seconds of "pen up" between strokes
  const demoTimes = (model, speed) => {
    let t = 0.25; return model.map((s) => { const a = t, d = Math.max(0.18, segLen(s.pts) / speed); t = a + d + LIFT; return { a, d }; });
  };
  const drawDemo = (now) => {
    if (!demo) return;
    const el = (now - demo.t0) / 1000, { model, times } = demo;
    px.save(); px.lineCap = 'round'; px.lineJoin = 'round';
    let pen = null, lifting = -1; const badges = [];
    model.forEach((s, i) => {
      const { a, d } = times[i]; if (el < a) { if (i > 0 && el >= times[i - 1].a + times[i - 1].d) lifting = i; return; }
      const f = Math.min(1, (el - a) / d), total = segLen(s.pts);
      let need = total * f, out = [s.pts[0]];
      for (let k = 1; k < s.pts.length && need > 0; k++) {
        const p = s.pts[k - 1], q = s.pts[k], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (L <= need) { out.push(q); need -= L; } else { const r = need / L; out.push([p[0] + (q[0] - p[0]) * r, p[1] + (q[1] - p[1]) * r]); need = 0; }
      }
      px.strokeStyle = s.head ? css('--ok') : css('--acc'); px.lineWidth = W * 0.05; px.globalAlpha = 0.9;
      px.beginPath(); out.forEach(([x, y], k) => (k ? px.lineTo(x * W, y * W) : px.moveTo(x * W, y * W))); px.stroke();
      if (f < 1) pen = out[out.length - 1];
      // number at the start of each line: ① शिरोरेखा, then ②, ③…
      const r = W * 0.04; let bx = s.pts[0][0] * W, by = s.pts[0][1] * W - r * 1.6;
      while (badges.some(([x, y]) => Math.hypot(x - bx, y - by) < r * 2.1)) bx += r * 2.2; // don't cover an earlier number
      badges.push([bx, by]);
      px.globalAlpha = 1; px.fillStyle = s.head ? css('--ok') : css('--acc');
      px.beginPath(); px.arc(bx, by, r, 0, Math.PI * 2); px.fill();
      px.fillStyle = '#fff'; px.font = `bold ${r * 1.3}px "PS", sans-serif`; px.textAlign = 'center'; px.textBaseline = 'middle';
      px.fillText(devaNum(i + 1), bx, by + 1);
    });
    if (pen) { px.fillStyle = css('--ink'); px.beginPath(); px.arc(pen[0] * W, pen[1] * W, W * 0.028, 0, Math.PI * 2); px.fill(); }
    if (lifting > 0) {
      px.fillStyle = css('--ink'); px.globalAlpha = 0.85; px.font = `bold ${W * 0.06}px "PS", sans-serif`; px.textAlign = 'center'; px.textBaseline = 'top';
      px.fillText('✋ हात उचला', W / 2, W * 0.02);
    }
    px.restore();
    const end = times[times.length - 1];
    if (demo.raf) cancelAnimationFrame(demo.raf);
    if (end && el < end.a + end.d + 0.1) demo.raf = requestAnimationFrame((t) => { drawPad(t); });
    else demo.done = true;
  };
  const stopDemo = () => { if (demo && demo.raf) cancelAnimationFrame(demo.raf); demo = null; };
  const playDemo = async () => {
    stopDemo();
    await document.fonts.load('40px Modi', toM('क'));
    const model = modelFor(toM(trList[trIdx]));
    if (!model.length) return;
    const speed = slow ? 0.35 : 0.9; // box widths per second; fast = how Modi is written
    demo = { model, times: demoTimes(model, speed), t0: performance.now() };
    strokes = []; drawPad(performance.now());
  };
  const renderTip = () => {
    const model = modelCache.get(toM(trList[trIdx])) || (document.fonts.check('40px Modi', toM('क')) ? modelFor(toM(trList[trIdx])) : null);
    if (!model) { $('#tr-tip').textContent = ''; return; }
    const head = model.some((s) => s.head), body = model.length - (head ? 1 : 0);
    $('#tr-tip').textContent = (head ? '① आधी शिरोरेखा, डावीकडून उजवीकडे. ' : '') +
      (body <= 1 ? 'मग हात न उचलता संपूर्ण अक्षर.' : `मग अक्षर ${devaNum(body)} भागांत (मध्ये ${devaNum(body - 1)} वेळा हात उचला).`);
  };

  const drawPad = (now) => {
    px.clearRect(0, 0, W, W);
    px.fillStyle = css('--muted'); px.globalAlpha = 0.28;
    glyph(px, toM(trList[trIdx]), W, 'fill');
    px.globalAlpha = 1;
    if (demo) drawDemo(typeof now === 'number' ? now : performance.now());
    px.strokeStyle = css('--acc'); px.lineWidth = W * 0.045; px.lineCap = 'round'; px.lineJoin = 'round';
    for (const s of strokes) { px.beginPath(); s.forEach((p, i) => (i ? px.lineTo(p[0] * W, p[1] * W) : px.moveTo(p[0] * W, p[1] * W))); if (s.length === 1) px.lineTo(s[0][0] * W + .1, s[0][1] * W); px.stroke(); }
  };
  const setTrace = (autoplay) => {
    const l = trList[trIdx];
    stopDemo();
    $('#tr-modi').textContent = toM(l); $('#tr-deva').textContent = l;
    strokes = []; const r = $('#tr-result'); r.className = 'result'; r.textContent = 'आधी "▶ कसं लिहायचं" पाहा, मग फिकट अक्षरावरून बोट फिरवा आणि "तपासा" दाबा.';
    drawPad(); renderTip();
    if (autoplay) playDemo();
  };
  const pt = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  pad.addEventListener('pointerdown', (e) => { stopDemo(); pad.setPointerCapture(e.pointerId); cur = [pt(e)]; strokes.push(cur); drawPad(); });
  $('#tr-demo').addEventListener('click', playDemo);
  $('#tr-speed').addEventListener('click', () => {
    slow = !slow; const b = $('#tr-speed'); b.setAttribute('aria-pressed', String(slow)); b.textContent = slow ? '🐇 जलद' : '🐢 हळू'; playDemo();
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
    const ink = (lw) => mask((x) => { x.lineWidth = lw; x.lineCap = x.lineJoin = 'round';
      for (const s of strokes) { x.beginPath(); s.forEach((p, i) => (i ? x.lineTo(p[0] * N, p[1] * N) : x.moveTo(p[0] * N, p[1] * N))); if (s.length === 1) x.lineTo(s[0][0] * N + .1, s[0][1] * N); x.stroke(); } });
    const u = ink(N * 0.045), uWide = ink(N * 0.13);
    let gN = 0, gHit = 0, uN = 0, uHit = 0;
    for (let i = 3; i < g.length; i += 4) {
      if (g[i] > 100) { gN++; if (uWide[i] > 100) gHit++; }
      if (u[i] > 100) { uN++; if (gWide[i] > 100) uHit++; }
    }
    if (!uN || !gN) return 0;
    return Math.min(gHit / gN, uHit / uN);
  };
  $('#tr-check').addEventListener('click', () => {
    const r = $('#tr-result');
    if (!strokes.length) { r.className = 'result bad'; r.textContent = 'आधी अक्षर गिरवा.'; return; }
    const s = Math.round(score() * 100);
    // fast Modi = few pen lifts: compare with the model
    const model = modelCache.get(toM(trList[trIdx]));
    const extra = model && strokes.length > model.length + 1
      ? ` नमुन्यात ${devaNum(model.length)} वेळा लिहिलं, तुम्ही ${devaNum(strokes.length)} वेळा. कमी वेळा हात उचलून लिहा.` : '';
    if (s >= 70) { r.className = 'result ok'; r.textContent = `छान! ${devaNum(s)}% बरोबर ✅${extra}`; learn(trList[trIdx]); }
    else if (s >= 45) { r.className = 'result bad'; r.textContent = `जवळ आलात (${devaNum(s)}%). पूर्ण अक्षर गिरवा.${extra}`; }
    else { r.className = 'result bad'; r.textContent = `पुन्हा करा (${devaNum(s)}%). "▶ कसं लिहायचं" पाहून फिकट रेषेवरूनच बोट फिरवा.`; }
  });
  $('#tr-clear').addEventListener('click', () => setTrace(false));
  $('#tr-say').addEventListener('click', () => say(trList[trIdx]));
  $('#tr-prev').addEventListener('click', () => { trIdx = (trIdx - 1 + trList.length) % trList.length; setTrace(true); });
  $('#tr-next').addEventListener('click', () => { trIdx = (trIdx + 1) % trList.length; setTrace(true); });
  window.addEventListener('resize', () => { if ($('#tab-trace').classList.contains('active')) sizePad(); });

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
  renderProg(); renderGrid(); renderStats(); runConvert();
  document.fonts.load('40px Modi', toM('क')).then(() => { renderTip(); if ($('#tab-trace').classList.contains('active')) drawPad(); });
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
