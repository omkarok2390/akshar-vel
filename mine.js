/* माझं अक्षर — write your letters, use them as stickers/pictures, build a .ttf font. All on the phone. */
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const H = window.Hand;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const devaNum = (n) => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[d]);
  const FONT = '"PS", sans-serif';

  // ---------- saved letters ----------
  const KEY = 'akv1-hand';
  let hand = {};
  try { hand = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { hand = {}; }
  const saveHand = () => {
    try { localStorage.setItem(KEY, JSON.stringify(hand)); return true; }
    catch (_) { alert('फोनमध्ये जागा नाही, अक्षर जतन झालं नाही.'); return false; }
  };

  const ORDER = H.GROUPS.flatMap((g) => g.chars);
  const isSign = (c) => H.SIGNS.includes(c);

  // ---------- sub views ----------
  let view = 'write';
  const showView = (v) => {
    view = v;
    $$('#mine-seg button').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
    $('#mv-write').hidden = v !== 'write'; $('#mv-use').hidden = v !== 'use'; $('#mv-font').hidden = v !== 'font';
    if (v === 'write') requestAnimationFrame(sizePad);
    if (v === 'use') requestAnimationFrame(renderUse);
  };
  $$('#mine-seg button').forEach((b) => b.addEventListener('click', () => showView(b.dataset.view)));
  $$('.bar button').forEach((b) => b.addEventListener('click', () => { if (b.dataset.tab === 'mine') requestAnimationFrame(() => showView(view)); }));

  // ---------- guide letter for signs (own क if written, else the font's क) ----------
  let fontK = null; // {g:[l,r,c]} in box units for the font's क drawn at x = G0
  const measureFontK = () => {
    const c = document.createElement('canvas').getContext('2d');
    c.font = `100px ${FONT}`; const m = c.measureText('क');
    const l = H.G0 - m.actualBoundingBoxLeft / 100 * 0.95, r = H.G0 + m.actualBoundingBoxRight / 100 * 0.95;
    fontK = { g: [l, r, (l + r) / 2] };
  };
  const guide = () => {
    if (hand['क']) {
      const b = H.bbox(hand['क'].s), dx = H.G0 - b.minX, w = b.maxX - b.minX;
      return { own: true, s: hand['क'].s, dx, g: [H.G0, H.G0 + w, H.G0 + w / 2] };
    }
    if (!fontK) measureFontK();
    return { own: false, g: fontK.g };
  };

  // ---------- writing pad ----------
  const pad = $('#wpad'), px = pad.getContext('2d');
  let W = 300, U = 1, cur = ORDER.find((c) => !hand[c] && H.CORE.includes(c)) || ORDER[0];
  let strokes = [], live = null, model = true;
  try { model = localStorage.getItem('akv1-model') !== '0'; } catch (_) {}

  const sizePad = () => {
    const r = pad.getBoundingClientRect(); if (!r.width) return;
    W = r.width; U = W / H.BOX_W; const dpr = window.devicePixelRatio || 1;
    pad.width = W * dpr; pad.height = (W * H.BOX_H / H.BOX_W) * dpr; px.setTransform(dpr, 0, 0, dpr, 0, 0); drawPad();
  };
  const drawPad = () => {
    const Hh = U * H.BOX_H;
    px.clearRect(0, 0, W, Hh);
    // guide lines
    px.save(); px.setLineDash([6, 6]); px.lineWidth = 1; px.strokeStyle = css('--muted'); px.globalAlpha = 0.45;
    for (const y of [H.HEAD, H.BASE]) { px.beginPath(); px.moveTo(0, y * U); px.lineTo(W, y * U); px.stroke(); }
    px.restore();
    const sign = isSign(cur);
    if (sign) {
      const gd = guide();
      px.save(); px.globalAlpha = 0.32;
      if (gd.own) H.draw(px, [{ s: gd.s, dx: gd.dx }], { scale: U, x: 0, y: 0, color: css('--muted') });
      else { px.fillStyle = css('--muted'); px.font = `${0.95 * U}px ${FONT}`; px.fillText('क', H.G0 * U, (H.BASE - 0.08) * U); }
      px.restore();
    }
    if (model) {
      px.save(); px.globalAlpha = 0.13; px.fillStyle = css('--ink'); px.font = `${0.95 * U}px ${FONT}`;
      if (!sign) px.fillText(cur, H.G0 * U, (H.BASE - 0.08) * U);
      else if (!guide().own) px.fillText('क' + cur, H.G0 * U, (H.BASE - 0.08) * U);
      px.restore();
    }
    H.draw(px, [{ s: strokes, dx: 0 }], { scale: U, x: 0, y: 0, color: css('--ink') });
  };
  const pt = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * H.BOX_W, (e.clientY - r.top) / r.height * H.BOX_H]; };
  pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); live = [pt(e)]; strokes.push(live); drawPad(); });
  pad.addEventListener('pointermove', (e) => { if (!live) return; const co = e.getCoalescedEvents ? e.getCoalescedEvents() : []; const evs = co.length ? co : [e]; for (const ev of evs) live.push(pt(ev)); drawPad(); });
  const endStroke = () => { live = null; };
  pad.addEventListener('pointerup', endStroke); pad.addEventListener('pointercancel', endStroke);

  const NOTE = { 'ि': 'क च्या आधी येणारी वेलांटी', 'ा': 'क नंतरचा काना', '्': 'पाय मोडणं (हलंत)', 'ं': 'अनुस्वार', 'ः': 'विसर्ग', 'ँ': 'चंद्रबिंदू' };
  const setChar = (c) => {
    cur = c; strokes = (hand[c] ? hand[c].s : []).map((s) => s.map((p) => p.slice()));
    $('#w-char').textContent = isSign(c) ? 'क' + c : c;
    $('#w-note').textContent = isSign(c) ? (NOTE[c] || 'फक्त मात्रा लिहा, फिकट क वर') : (H.OPTIONAL.has(c) ? 'ऐच्छिक' : (hand[c] ? 'लिहिलेलं ✓' : ''));
    drawPad(); renderGroups();
  };
  const step = (d) => { const i = ORDER.indexOf(cur); setChar(ORDER[(i + d + ORDER.length) % ORDER.length]); };
  $('#w-prev').addEventListener('click', () => step(-1));
  $('#w-next').addEventListener('click', () => step(1));
  $('#w-undo').addEventListener('click', () => { strokes.pop(); drawPad(); });
  $('#w-clear').addEventListener('click', () => { strokes = []; drawPad(); });
  const setModelBtn = () => $('#w-model').setAttribute('aria-pressed', String(model));
  $('#w-model').addEventListener('click', () => { model = !model; setModelBtn(); try { localStorage.setItem('akv1-model', model ? '1' : '0'); } catch (_) {} drawPad(); });
  setModelBtn();

  $('#w-save').addEventListener('click', () => {
    const s = H.tidy(strokes);
    if (!s.length) { delete hand[cur]; }
    else {
      const rec = { s };
      if (isSign(cur)) rec.g = guide().g.map((v) => Math.round(v * 1000) / 1000);
      hand[cur] = rec;
    }
    if (!saveHand()) return;
    const i = ORDER.indexOf(cur);
    const next = ORDER.slice(i + 1).concat(ORDER.slice(0, i)).find((c) => !hand[c] && H.CORE.includes(c))
      || ORDER.slice(i + 1).find((c) => !hand[c]) || ORDER[(i + 1) % ORDER.length];
    setChar(next);
  });

  // ---------- letter grid ----------
  const thumb = (cv, c) => {
    const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    const x = cv.getContext('2d'); x.scale(dpr, dpr);
    const rec = hand[c]; const b = H.bbox(rec.s);
    let items = [{ s: rec.s, dx: 0 }], minX = b.minX, maxX = b.maxX, minY = Math.min(b.minY, H.HEAD - 0.1), maxY = Math.max(b.maxY, H.BASE);
    if (isSign(c)) { const gd = guide(); if (gd.own) { items.unshift({ s: gd.s, dx: gd.dx, faint: true }); minX = Math.min(minX, gd.g[0]); maxX = Math.max(maxX, gd.g[1]); } }
    const sc = Math.min((r.width - 8) / (maxX - minX), (r.height - 8) / (maxY - minY));
    const ox = (r.width - (maxX - minX) * sc) / 2 - minX * sc, oy = (r.height - (maxY - minY) * sc) / 2 - minY * sc;
    for (const it of items) H.draw(x, [it], { scale: sc, x: ox, y: oy, color: it.faint ? css('--line') : css('--ink'), lw: 0.09 });
  };
  const renderGroups = () => {
    const core = H.CORE.filter((c) => hand[c]).length;
    $('#w-prog').textContent = `मुख्य अक्षरं ${devaNum(core)}/${devaNum(H.CORE.length)} लिहिली. ठिपका असलेली ऐच्छिक आहेत (ती बाकीच्यांवरून बनतात).`;
    $('#w-groups').innerHTML = H.GROUPS.map((g) => `<div class="wg"><h3>${g.name}</h3><div class="wgrid">${g.chars.map((c) =>
      `<button class="wcell${hand[c] ? ' has' : ''}${c === cur ? ' cur' : ''}${H.OPTIONAL.has(c) ? ' opt' : ''}" data-c="${c}" aria-label="${c}">${hand[c] ? '<canvas></canvas>' : (isSign(c) ? '◌' + c : c)}</button>`).join('')}</div></div>`).join('');
    $$('#w-groups .wcell.has canvas').forEach((cv) => thumb(cv, cv.parentElement.dataset.c));
  };
  $('#w-groups').addEventListener('click', (e) => { const b = e.target.closest('.wcell'); if (b) { setChar(b.dataset.c); $('#mv-write .card').scrollIntoView({ behavior: 'smooth' }); } });

  // ---------- वापरा ----------
  const uIn = $('#u-in'), uCv = $('#u-prev'), ux = uCv.getContext('2d');
  let ink = '#2b2118';
  try { uIn.value = localStorage.getItem('akv1-use') || 'शुभ सकाळ'; } catch (_) { uIn.value = 'शुभ सकाळ'; }
  const measurer = (() => { const c = document.createElement('canvas').getContext('2d'); return (s) => { c.font = `100px ${FONT}`; return c.measureText(s).width / 100 * 0.95; }; })();
  const LINE = H.BOX_H - 0.15;
  const linesFor = (maxW) => H.wrap(uIn.value.trim() || ' ', hand, measurer, maxW);
  const renderUse = () => {
    const r = uCv.getBoundingClientRect(); if (!r.width) return;
    const lines = linesFor(7);
    const wMax = Math.max(1, ...lines.map((l) => l.width));
    const sc = Math.min((r.width - 24) / wMax, 64);
    const hh = lines.length * LINE * sc + 20, dpr = window.devicePixelRatio || 1;
    uCv.style.height = hh + 'px'; uCv.width = r.width * dpr; uCv.height = hh * dpr; ux.setTransform(dpr, 0, 0, dpr, 0, 0);
    ux.clearRect(0, 0, r.width, hh);
    lines.forEach((l, i) => H.draw(ux, l.items, { scale: sc, x: (r.width - l.width * sc) / 2, y: 10 + i * LINE * sc - 0.1 * sc, color: ink, font: FONT }));
    const miss = [...new Set(lines.flatMap((l) => l.missing))];
    $('#u-miss').textContent = miss.length ? `ही अक्षरं अजून लिहिली नाहीत (साध्या टायपात दिसतील): ${miss.join(' ')}` : '';
  };
  uIn.addEventListener('input', () => { try { localStorage.setItem('akv1-use', uIn.value); } catch (_) {} renderUse(); });
  $('#u-ink').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; ink = b.dataset.c; $$('#u-ink button').forEach((x) => x.classList.toggle('on', x === b)); renderUse(); });
  window.addEventListener('resize', () => { if (!$('#tab-mine').classList.contains('active')) return; if (view === 'use') renderUse(); if (view === 'write') sizePad(); });

  const share = (canvas, name) => canvas.toBlob(async (blob) => {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (_) {} return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');

  // Sticker: 512×512, transparent, white outline around the ink (WhatsApp sticker size)
  $('#u-sticker').addEventListener('click', () => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    let best = null;
    for (const mw of [3, 4, 5, 6, 8, 10]) {
      const lines = linesFor(mw), wMax = Math.max(1, ...lines.map((l) => l.width)), h = lines.length * LINE;
      const sc = Math.min(440 / wMax, 440 / h);
      if (!best || sc > best.sc) best = { lines, sc, h };
    }
    const { lines, sc, h } = best, top = (512 - h * sc) / 2;
    const at = (l, i) => ({ scale: sc, x: (512 - l.width * sc) / 2, y: top + i * LINE * sc - 0.1 * sc, font: FONT });
    lines.forEach((l, i) => H.draw(x, l.items, { ...at(l, i), color: '#ffffff', lw: H.LW + 0.11 }));
    lines.forEach((l, i) => H.draw(x, l.items, { ...at(l, i), color: ink }));
    share(c, 'maza-akshar-sticker.png');
  });
  // Picture: on paper, 1080 wide
  $('#u-image').addEventListener('click', () => {
    const lines = linesFor(7), wMax = Math.max(1, ...lines.map((l) => l.width));
    const sc = Math.min(900 / wMax, 150), h = Math.max(540, lines.length * LINE * sc + 260);
    const c = document.createElement('canvas'); c.width = 1080; c.height = Math.round(h); const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 1080, h); g.addColorStop(0, '#fbf3e4'); g.addColorStop(1, '#f1dfc2');
    x.fillStyle = g; x.fillRect(0, 0, 1080, h);
    const top = (h - lines.length * LINE * sc) / 2 - 20;
    lines.forEach((l, i) => H.draw(x, l.items, { scale: sc, x: (1080 - l.width * sc) / 2, y: top + i * LINE * sc - 0.1 * sc, color: ink, font: FONT }));
    x.fillStyle = '#b08a60'; x.font = `30px ${FONT}`; x.textAlign = 'center'; x.fillText('माझ्या अक्षरात · अक्षरवेल', 540, h - 40);
    share(c, 'maza-akshar.png');
  });

  // ---------- Font ----------
  const loadOT = () => new Promise((res, rej) => {
    if (window.opentype) return res(window.opentype);
    const s = document.createElement('script'); s.src = 'lib/opentype.min.js'; s.onload = () => res(window.opentype); s.onerror = rej; document.head.appendChild(s);
  });
  const raster = (strokes) => {
    const R = 140, c = document.createElement('canvas'); c.width = Math.ceil(H.BOX_W * R); c.height = Math.ceil(H.BOX_H * R);
    const x = c.getContext('2d'); H.draw(x, [{ s: strokes, dx: 0 }], { scale: R, x: 0, y: 0, color: '#000' });
    const d = x.getImageData(0, 0, c.width, c.height).data, ink = new Uint8Array(c.width * c.height);
    for (let i = 0; i < ink.length; i++) ink[i] = d[i * 4 + 3] > 110 ? 1 : 0;
    return { ink, w: c.width, h: c.height, R };
  };
  $('#f-build').addEventListener('click', async () => {
    const msg = $('#f-msg');
    const core = H.CORE.filter((c) => hand[c]).length;
    if (!core) { msg.textContent = 'आधी "लिहा" मध्ये काही अक्षरं लिहा.'; return; }
    msg.textContent = 'Font बनत आहे…'; $('#f-build').disabled = true;
    try {
      const ot = await loadOT();
      await new Promise((r) => setTimeout(r, 30));
      const name = ($('#f-name').value || 'Maza Akshar').replace(/[^\w \-]/g, '').trim() || 'Maza Akshar';
      const font = H.buildFont(hand, ot, raster, name);
      const buf = font.toArrayBuffer();
      const face = new FontFace('MineTest', buf); await face.load(); document.fonts.add(face);
      const t = $('#f-test'); t.hidden = false; t.style.fontFamily = 'MineTest, sans-serif';
      t.textContent = uIn.value.trim() || 'नमस्कार मंडळी';
      const blob = new Blob([buf], { type: 'font/ttf' }), file = new File([blob], name.replace(/ /g, '-') + '.ttf', { type: 'font/ttf' });
      msg.textContent = `तयार! ${devaNum(font.glyphs.length - 2)} अक्षरं font मध्ये. ${core < H.CORE.length ? `(अजून ${devaNum(H.CORE.length - core)} मुख्य अक्षरं बाकी)` : ''}`;
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (_) {} }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    } catch (e) { msg.textContent = 'Font बनला नाही: ' + (e && e.message ? e.message : e); }
    $('#f-build').disabled = false;
  });

  // ---------- backup ----------
  $('#b-save').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: 'akshar-vel', v: 1, hand })], { type: 'application/json' });
    const file = new File([blob], 'maza-akshar-backup.json', { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $('#b-load').addEventListener('click', () => $('#b-file').click());
  $('#b-file').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || j.app !== 'akshar-vel' || typeof j.hand !== 'object') throw new Error('ही अक्षरवेलची बॅकअप फाइल नाही');
      const ok = Object.entries(j.hand).filter(([k, v]) => ORDER.includes(k) && v && Array.isArray(v.s));
      hand = Object.fromEntries(ok); saveHand(); setChar(cur); $('#f-msg').textContent = `${devaNum(ok.length)} अक्षरं परत आली ✓`;
    } catch (err) { $('#f-msg').textContent = 'बॅकअप वाचता आला नाही: ' + err.message; }
    e.target.value = '';
  });

  // ---------- start ----------
  document.fonts.load(`40px ${FONT}`, 'क').then(() => { fontK = null; if ($('#tab-mine').classList.contains('active')) drawPad(); });
  setChar(cur);
})();
