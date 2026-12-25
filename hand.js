/* माझं अक्षर — handwriting engine.
   Every glyph is a set of pen strokes in "box units": the writing pad is BOX_W × BOX_H,
   the headline (शिरोरेखा) guide sits at HEAD and the baseline at BASE.
   Signs (काना-मात्रा) are written next to a guide letter; we keep that guide's left/right/centre
   so the sign can later be placed next to any letter.
   Works in the browser (window.Hand) and in node (require) for tests. */
(function (root) {
  const BOX_W = 1.6, BOX_H = 1.4, G0 = 0.3, G1 = 1.3, HEAD = 0.45, BASE = 1.05, LW = 0.065;
  const GAP = -0.01, SPACE = 0.42;

  const VOWELS = [...'अआइईउऊऋएऐओऔ'];
  const CONS = [...'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ'];
  const LIGS = ['क्ष', 'ज्ञ', 'श्र', 'त्र'];
  const SIGNS = [...'ािीुूृेैोौंःँ्'];
  const DIGITS = [...'०१२३४५६७८९'];
  const GROUPS = [
    { key: 'vowels', name: 'स्वर', chars: VOWELS },
    { key: 'cons', name: 'व्यंजन', chars: [...CONS, ...LIGS] },
    { key: 'signs', name: 'काना-मात्रा', chars: SIGNS },
    { key: 'digits', name: 'अंक', chars: DIGITS },
  ];
  // Letters the app can also build from others, so they are optional
  const OPTIONAL = new Set(['आ', 'ओ', 'औ', 'ो', 'ौ', 'ँ', ...LIGS, ...DIGITS]);
  const CORE = [...VOWELS, ...CONS, ...SIGNS].filter((c) => !OPTIONAL.has(c));

  const RIGHT_SPACE = new Set([...'ाीोौः']);   // spacing, sit right of the letter
  const LEFT_SPACE = new Set(['ि']);           // spacing, sits left of the letter
  const RIGHT_MARK = new Set([...'ेैंँ्']);    // no width, hang from the letter's right stem
  const CENTER_MARK = new Set([...'ुूृ']);     // no width, under the letter's middle
  const IGNORE = new Set(['‌', '‍', '़']);
  const isSign = (c) => RIGHT_SPACE.has(c) || LEFT_SPACE.has(c) || RIGHT_MARK.has(c) || CENTER_MARK.has(c);
  const isCons = (c) => { const x = c.charCodeAt(0); return (x >= 0x915 && x <= 0x939) || (x >= 0x958 && x <= 0x95f); };

  const bbox = (strokes) => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const s of strokes) for (const [x, y] of s) {
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    if (minX === Infinity) return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    const h = LW / 2; // the pen has width
    return { minX: minX - h, maxX: maxX + h, minY: minY - h, maxY: maxY + h };
  };

  // Drop points closer than eps and round, so saved glyphs stay small
  const tidy = (strokes, eps = 0.008) => strokes.map((s) => {
    const out = [];
    for (const p of s) {
      const q = [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000];
      const l = out[out.length - 1];
      if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) >= eps) out.push(q);
    }
    if (out.length === 1 && s.length > 1) out.push(s[s.length - 1].map((v) => Math.round(v * 1000) / 1000));
    return out;
  }).filter((s) => s.length);

  // ---------- text -> clusters ----------
  const tokenize = (text, hand) => {
    const ch = [...text.normalize('NFC')].filter((c) => !IGNORE.has(c));
    const out = [];
    let i = 0;
    const pushSign = (cl, c) => { if (LEFT_SPACE.has(c)) cl.left = c; else cl.signs.push(c); cl.raw += c; };
    while (i < ch.length) {
      const c = ch[i];
      if (c === ' ' || c === '\n' || c === '\t') { out.push({ space: c }); i++; continue; }
      if (isSign(c)) {
        let cl = out[out.length - 1];
        if (!cl || cl.space) { cl = { bases: [], signs: [], left: null, raw: '' }; out.push(cl); }
        pushSign(cl, c); i++; continue;
      }
      const cl = { bases: [], signs: [], left: null, raw: '' };
      for (;;) {
        const lig = LIGS.find((l) => hand[l] && ch.slice(i, i + [...l].length).join('') === l);
        const b = { ch: lig || ch[i], half: false };
        cl.raw += b.ch; i += lig ? [...lig].length : 1;
        cl.bases.push(b);
        if (isCons(b.ch[b.ch.length - 1] || '') && ch[i] === '्' && i + 1 < ch.length && isCons(ch[i + 1])) { b.half = true; cl.raw += '्'; i++; continue; }
        break;
      }
      while (i < ch.length && (isSign(ch[i]) || IGNORE.has(ch[i]))) { pushSign(cl, ch[i]); i++; }
      out.push(cl);
    }
    return out;
  };

  // Build missing letters from written ones: आ = अ + ा, ो = ा + े ...
  const rewrite = (cl, hand) => {
    const b0 = cl.bases[0];
    const COMP = { 'आ': ['अ', 'ा'], 'ओ': ['अ', 'ो'], 'औ': ['अ', 'ौ'] };
    if (b0 && !hand[b0.ch] && COMP[b0.ch] && hand['अ']) { cl.signs.unshift(COMP[b0.ch][1]); b0.ch = 'अ'; }
    const SIGN_COMP = { 'ो': ['ा', 'े'], 'ौ': ['ा', 'ै'], 'ँ': ['ं'] };
    cl.signs = cl.signs.flatMap((s) => (!hand[s] && SIGN_COMP[s] && SIGN_COMP[s].every((x) => hand[x]) ? SIGN_COMP[s] : [s]));
    return cl;
  };

  const canHand = (cl, hand) => cl.bases.length > 0
    && cl.bases.every((b) => hand[b.ch] && (!b.half || hand['्']))
    && cl.signs.every((s) => hand[s]) && (!cl.left || hand[cl.left]);

  // Lay out one run of text. measure(str) -> width in box units for letters not written yet.
  const layout = (text, hand, measure) => {
    const items = []; let pen = 0; const missing = new Set();
    for (const tk of tokenize(text, hand)) {
      if (tk.space) { pen += SPACE; continue; }
      const cl = rewrite(tk, hand);
      if (!canHand(cl, hand)) {
        for (const c of [...cl.bases.map((b) => b.ch), ...cl.signs, cl.left].filter(Boolean)) if (!hand[c]) missing.add(c);
        if (cl.bases.some((b) => b.half) && !hand['्']) missing.add('्');
        const w = measure(tk.raw); items.push({ text: tk.raw, x: pen, w }); pen += w; continue;
      }
      let extent = pen;
      if (cl.left) {
        const L = hand[cl.left], lb = bbox(L.s);
        const pre = Math.max(0, L.g[0] - lb.minX);
        items.push({ s: L.s, dx: pen + pre - L.g[0] });
        pen += pre;
      }
      let right = pen, center = pen;
      for (const b of cl.bases) {
        const r = hand[b.ch], bb = bbox(r.s);
        items.push({ s: r.s, dx: pen - bb.minX });
        right = pen + (bb.maxX - bb.minX); center = (pen + right) / 2;
        if (b.half) {
          const H = hand['्'], hb = bbox(H.s);
          items.push({ s: H.s, dx: right - H.g[1] });
          right = Math.max(right, right + hb.maxX - H.g[1]);
        }
        extent = Math.max(extent, right);
        pen = right + GAP;
      }
      let cRight = right;
      for (const s of cl.signs) {
        const r = hand[s], sb = bbox(r.s);
        if (RIGHT_SPACE.has(s)) { const dx = cRight - r.g[1]; items.push({ s: r.s, dx }); cRight = Math.max(cRight, sb.maxX + dx); }
        else if (RIGHT_MARK.has(s)) { const dx = cRight - r.g[1]; items.push({ s: r.s, dx }); extent = Math.max(extent, sb.maxX + dx); }
        else { const dx = center - r.g[2]; items.push({ s: r.s, dx }); extent = Math.max(extent, sb.maxX + dx); }
      }
      pen = Math.max(cRight, extent) + GAP;
    }
    return { items, width: Math.max(0, pen), missing: [...missing] };
  };

  // Word-wrap into lines no wider than maxW (box units)
  const wrap = (text, hand, measure, maxW) => {
    const lines = [];
    for (const para of text.split('\n')) {
      let cur = '';
      for (const word of para.split(' ')) {
        const next = cur ? cur + ' ' + word : word;
        if (cur && layout(next, hand, measure).width > maxW) { lines.push(cur); cur = word; } else cur = next;
      }
      lines.push(cur);
    }
    return lines.map((l) => layout(l, hand, measure));
  };

  // Draw laid-out items on a 2D canvas. o = {scale, x, y (top of the line box), color, font}
  const draw = (ctx, items, o) => {
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = o.color; ctx.fillStyle = o.color;
    ctx.lineWidth = (o.lw || LW) * o.scale;
    for (const it of items) {
      if (it.text != null) {
        ctx.font = `${0.95 * o.scale}px ${o.font || 'sans-serif'}`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        ctx.fillText(it.text, o.x + it.x * o.scale, o.y + (BASE - 0.08) * o.scale);
        continue;
      }
      for (const s of it.s) {
        ctx.beginPath();
        s.forEach(([x, y], i) => { const X = o.x + (x + it.dx) * o.scale, Y = o.y + y * o.scale; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
        if (s.length === 1) ctx.lineTo(o.x + (s[0][0] + it.dx) * o.scale + 0.01, o.y + s[0][1] * o.scale);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // ---------- bitmap -> outline (for the .ttf) ----------
  // Boundary edges keep ink on their right; joined edges give closed loops (outer and holes opposite ways).
  const trace = (ink, w, h) => {
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && ink[y * w + x];
    const next = new Map(); // "x,y" -> [[x2,y2], ...]
    const add = (a, b, c, d) => { const k = a + ',' + b; (next.get(k) || next.set(k, []).get(k)).push([c, d]); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      if (!at(x, y - 1)) add(x, y, x + 1, y);
      if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!at(x - 1, y)) add(x, y + 1, x, y);
    }
    const loops = [];
    for (const [k, list] of next) {
      while (list.length) {
        const [sx, sy] = k.split(',').map(Number);
        const loop = [[sx, sy]];
        let [cx, cy] = list.pop();
        let guard = 0;
        while (!(cx === sx && cy === sy) && guard++ < 1e6) {
          loop.push([cx, cy]);
          const l = next.get(cx + ',' + cy);
          if (!l || !l.length) break;
          [cx, cy] = l.pop();
        }
        if (loop.length >= 4) loops.push(loop);
      }
    }
    return loops;
  };
  // Douglas–Peucker on a closed loop
  const simplify = (pts, eps) => {
    if (pts.length < 4) return pts;
    const dp = (a, b, out) => {
      let md = 0, mi = -1; const [x1, y1] = pts[a], [x2, y2] = pts[b]; const L = Math.hypot(x2 - x1, y2 - y1) || 1e-9;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((x2 - x1) * (y1 - pts[i][1]) - (x1 - pts[i][0]) * (y2 - y1)) / L; if (d > md) { md = d; mi = i; } }
      if (md > eps) { dp(a, mi, out); dp(mi, b, out); } else out.push(pts[b]);
    };
    const half = Math.floor(pts.length / 2);
    const out = [pts[0]]; dp(0, half, out); const tail = [...pts.slice(half), pts[0]];
    const o2 = []; (function dp2(a, b) {
      let md = 0, mi = -1; const [x1, y1] = tail[a], [x2, y2] = tail[b]; const L = Math.hypot(x2 - x1, y2 - y1) || 1e-9;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((x2 - x1) * (y1 - tail[i][1]) - (x1 - tail[i][0]) * (y2 - y1)) / L; if (d > md) { md = d; mi = i; } }
      if (md > eps) { dp2(a, mi); dp2(mi, b); } else o2.push(tail[b]);
    })(0, tail.length - 1);
    return out.concat(o2.slice(0, -1));
  };

  // Build the font. raster(strokes) -> {ink:Uint8Array, w, h, R} (R = pixels per box unit).
  const UPM = 1000, S = UPM / BOX_H;
  const buildFont = (hand, opentype, raster, name) => {
    const cons = CONS.filter((c) => hand[c]).map((c) => bbox(hand[c].s));
    const avgW = cons.length ? cons.reduce((a, b) => a + b.maxX - b.minX, 0) / cons.length : 0.9;
    const glyphs = [
      new opentype.Glyph({ name: '.notdef', unicode: undefined, advanceWidth: Math.round(0.6 * S), path: new opentype.Path() }),
      new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: Math.round(SPACE * S), path: new opentype.Path() }),
    ];
    const outline = (path, strokes, shiftX) => {
      const r = raster(strokes);
      for (const loop of trace(r.ink, r.w, r.h)) {
        const pts = simplify(loop, 0.75).reverse();
        pts.forEach(([px, py], i) => {
          const fx = Math.round((px / r.R + shiftX) * S), fy = Math.round((BASE - py / r.R) * S);
          i ? path.lineTo(fx, fy) : path.moveTo(fx, fy);
        });
        path.close();
      }
    };
    const add = (ch, parts, adv) => {
      const path = new opentype.Path();
      for (const [strokes, shift] of parts) outline(path, strokes, shift);
      glyphs.push(new opentype.Glyph({ name: 'u' + ch.codePointAt(0).toString(16).toUpperCase(), unicode: ch.codePointAt(0), advanceWidth: Math.max(0, Math.round(adv * S)), path }));
    };
    const single = [...VOWELS, ...CONS, ...DIGITS];
    for (const ch of single) {
      let parts, adv;
      if (hand[ch]) { const b = bbox(hand[ch].s); parts = [[hand[ch].s, -b.minX]]; adv = b.maxX - b.minX + GAP; }
      else if ({ 'आ': 'ा', 'ओ': 'ो', 'औ': 'ौ' }[ch] && hand['अ'] && hand[{ 'आ': 'ा', 'ओ': 'ो', 'औ': 'ौ' }[ch]]) {
        const a = hand['अ'], ab = bbox(a.s), m = hand[{ 'आ': 'ा', 'ओ': 'ो', 'औ': 'ौ' }[ch]], mb = bbox(m.s);
        const aw = ab.maxX - ab.minX;
        parts = [[a.s, -ab.minX], [m.s, aw - m.g[1]]]; adv = Math.max(aw, aw + mb.maxX - m.g[1]) + GAP;
      } else continue;
      add(ch, parts, adv);
    }
    for (const ch of SIGNS) {
      let r = hand[ch], extra = null;
      if (!r && { 'ो': 1, 'ौ': 1 }[ch] && hand['ा'] && hand[ch === 'ो' ? 'े' : 'ै']) { r = hand['ा']; extra = hand[ch === 'ो' ? 'े' : 'ै']; }
      if (!r && ch === 'ँ' && hand['ं']) r = hand['ं'];
      if (!r) continue;
      const b = bbox(r.s);
      if (RIGHT_SPACE.has(ch)) {
        const parts = [[r.s, -r.g[1]]];
        if (extra) parts.push([extra.s, Math.max(0, b.maxX - r.g[1]) - extra.g[1]]);
        add(ch, parts, Math.max(0, b.maxX - r.g[1]) + GAP);
      } else if (LEFT_SPACE.has(ch)) add(ch, [[r.s, -b.minX]], Math.max(0, r.g[0] - b.minX));
      else if (RIGHT_MARK.has(ch)) add(ch, [[r.s, -r.g[1]]], 0);
      else add(ch, [[r.s, -r.g[2] - avgW / 2]], 0);
    }
    return new opentype.Font({ familyName: name || 'Maza Akshar', styleName: 'Regular', unitsPerEm: UPM,
      ascender: Math.round(BASE * S), descender: -Math.round((BOX_H - BASE) * S), glyphs });
  };

  const api = { BOX_W, BOX_H, G0, G1, HEAD, BASE, LW, GROUPS, CORE, OPTIONAL, LIGS, SIGNS, RIGHT_SPACE, LEFT_SPACE, RIGHT_MARK, CENTER_MARK,
    isSign, bbox, tidy, tokenize, layout, wrap, draw, trace, simplify, buildFont };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Hand = api;
})(typeof window !== 'undefined' ? window : globalThis);
