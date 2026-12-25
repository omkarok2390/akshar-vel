/* गिरवण्याचा नमुना — works out how to write a letter from its shape.
   Rules (how Modi is written fast): 1) the headline (शिरोरेखा) first, left to right;
   2) then the letter hanging from it, starting top-left, in as few pen lifts as possible,
   always taking the smoothest way on at a crossing. Lift the pen only where the shape is broken.
   Input: an ink bitmap (Uint8Array, 1 = ink). Output: strokes as [[x,y],...] in bitmap pixels.
   Works in the browser (window.Strokes) and in node (require) for tests. */
(function (root) {
  // Zhang–Suen thinning: ink -> 1-pixel-wide centre lines
  const thin = (src, w, h) => {
    const a = Uint8Array.from(src);
    const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? a[y * w + x] : 0);
    let changed = true;
    while (changed) {
      changed = false;
      for (let pass = 0; pass < 2; pass++) {
        const del = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (!a[y * w + x]) continue;
          const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
          const B = p.reduce((s, v) => s + v, 0);
          if (B < 2 || B > 6) continue;
          let A = 0; for (let i = 0; i < 8; i++) if (!p[i] && p[(i + 1) % 8]) A++;
          if (A !== 1) continue;
          if (pass === 0 ? (p[0] && p[2] && p[4]) || (p[2] && p[4] && p[6]) : (p[0] && p[2] && p[6]) || (p[0] && p[4] && p[6])) continue;
          del.push(y * w + x);
        }
        if (del.length) { changed = true; for (const i of del) a[i] = 0; }
      }
    }
    // remove staircase corners: a pixel whose neighbours still touch each other without it
    // is not needed, and would otherwise look like a crossing on a smooth curve
    for (let pass = 0, again = true; again && pass < 4; pass++) {
      again = false;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!a[y * w + x]) continue;
        const nb = N8.map(([dx, dy]) => [x + dx, y + dy]).filter(([u, v]) => at(u, v));
        if (nb.length < 2 || nb.length > 3) continue;
        const grp = [nb[0]], rest = nb.slice(1);
        for (let k = 0; k < grp.length; k++) for (let j = rest.length - 1; j >= 0; j--) {
          if (Math.abs(rest[j][0] - grp[k][0]) <= 1 && Math.abs(rest[j][1] - grp[k][1]) <= 1) grp.push(rest.splice(j, 1)[0]);
        }
        if (!rest.length) { a[y * w + x] = 0; again = true; }
      }
    }
    return a;
  };

  const N8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

  // Centre lines -> graph: nodes are ends and crossings, edges are the lines between them
  const graph = (sk, w, h) => {
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && sk[y * w + x];
    const nb = (x, y) => N8.map(([dx, dy]) => [x + dx, y + dy]).filter(([u, v]) => on(u, v));
    const deg = new Map();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (sk[y * w + x]) deg.set(y * w + x, nb(x, y).length);
    // node pixels (deg != 2), grouped into clusters
    const node = new Map(); let nid = 0;
    for (const [i, d] of deg) {
      if (d === 2 || node.has(i)) continue;
      const stack = [i]; node.set(i, nid);
      while (stack.length) {
        const j = stack.pop(), x = j % w, y = (j / w) | 0;
        for (const [u, v] of nb(x, y)) { const k = v * w + u; if (deg.get(k) !== 2 && !node.has(k)) { node.set(k, nid); stack.push(k); } }
      }
      nid++;
    }
    const nodes = []; // id -> {x, y, end}
    for (const [i, id] of node) {
      const n = nodes[id] || (nodes[id] = { sx: 0, sy: 0, c: 0, end: true });
      n.sx += i % w; n.sy += (i / w) | 0; n.c++; if (deg.get(i) !== 1) n.end = false;
    }
    nodes.forEach((n) => { n.x = n.sx / n.c; n.y = n.sy / n.c; if (n.c > 1) n.end = false; });
    const edges = [], seen = new Set();
    const walk = (startNodePix, first) => {
      const pts = [[startNodePix % w, (startNodePix / w) | 0]];
      let prev = startNodePix, cur = first;
      for (;;) {
        pts.push([cur % w, (cur / w) | 0]);
        if (node.has(cur)) return { a: node.get(startNodePix), b: node.get(cur), pts };
        seen.add(cur);
        const x = cur % w, y = (cur / w) | 0;
        const nx = nb(x, y).map(([u, v]) => v * w + u).filter((k) => k !== prev && !seen.has(k));
        // prefer a node pixel, then any unseen line pixel
        let nxt = nx.find((k) => node.has(k)); if (nxt === undefined) nxt = nx[0];
        if (nxt === undefined) return { a: node.get(startNodePix), b: node.get(startNodePix), pts }; // should not happen
        prev = cur; cur = nxt;
      }
    };
    for (const [i] of node) {
      const x = i % w, y = (i / w) | 0;
      for (const [u, v] of nb(x, y)) {
        const k = v * w + u;
        if (node.has(k) || seen.has(k)) continue;
        edges.push(walk(i, k));
      }
    }
    // closed rings with no node at all (e.g. a plain "o")
    for (const [i, d] of deg) {
      if (d !== 2 || seen.has(i) || node.has(i)) continue;
      const id = nodes.length; nodes.push({ x: i % w, y: (i / w) | 0, end: false, c: 1 });
      node.set(i, id);
      const x = i % w, y = (i / w) | 0; const first = nb(x, y)[0];
      if (first) { seen.add(first[1] * w + first[0]); const e = walk(i, first[1] * w + first[0]); e.b = id; edges.push(e); }
      node.delete(i); seen.add(i);
    }
    return { nodes, edges };
  };

  const len = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  const dirOf = (pts, fromEnd) => {
    const n = pts.length, k = Math.min(8, n - 1);
    const [p, q] = fromEnd ? [pts[n - 1 - k], pts[n - 1]] : [pts[0], pts[k]];
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
    return [dx / L, dy / L];
  };

  const simplify = (pts, eps) => {
    if (pts.length < 3) return pts;
    let md = 0, mi = 0; const [x1, y1] = pts[0], [x2, y2] = pts[pts.length - 1]; const L = Math.hypot(x2 - x1, y2 - y1);
    for (let i = 1; i < pts.length - 1; i++) {
      const d = L ? Math.abs((x2 - x1) * (y1 - pts[i][1]) - (x1 - pts[i][0]) * (y2 - y1)) / L : Math.hypot(pts[i][0] - x1, pts[i][1] - y1);
      if (d > md) { md = d; mi = i; }
    }
    if (md <= eps) return [pts[0], pts[pts.length - 1]];
    return simplify(pts.slice(0, mi + 1), eps).slice(0, -1).concat(simplify(pts.slice(mi), eps));
  };
  const smooth = (pts, n = 2) => {
    let p = pts;
    for (let k = 0; k < n && p.length > 2; k++) {
      const q = [p[0]];
      for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
      q.push(p[p.length - 1]); p = q;
    }
    return p;
  };

  // Main: ink bitmap -> ordered strokes
  const order = (ink, w, h) => {
    let minX = w, maxX = -1, minY = h, maxY = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    if (maxX < 0) return [];
    const W = maxX - minX + 1, H = maxY - minY + 1, size = Math.max(W, H);
    const { nodes, edges: all } = graph(thin(ink, w, h), w, h);
    // drop tiny spurs that thinning leaves at corners
    let edges = all.filter((e) => len(e.pts) > 0);
    for (let round = 0; round < 3; round++) {
      const dg = new Map(); edges.forEach((e) => { dg.set(e.a, (dg.get(e.a) || 0) + 1); dg.set(e.b, (dg.get(e.b) || 0) + 1); });
      const spur = (e) => len(e.pts) < size * 0.07 && e.a !== e.b && ((dg.get(e.a) === 1 && dg.get(e.b) >= 3) || (dg.get(e.b) === 1 && dg.get(e.a) >= 3));
      const keep = edges.filter((e) => !spur(e));
      if (keep.length === edges.length) break; edges = keep;
    }
    // drop dots/scraps far smaller than the letter unless they stand alone (anusvara, visarga dots stay)
    edges = edges.filter((e) => len(e.pts) >= 2 || e.a === e.b);

    // 1) headline: lines lying in the top band and running sideways
    // (straight, flat lines in the upper part; some letters like ए curl above the headline,
    //  so take the flat lines at the height of the longest one)
    const flat = (e) => {
      const xs = e.pts.map((p) => p[0]); const ys = e.pts.map((p) => p[1]);
      const xr = Math.max(...xs) - Math.min(...xs), yr = Math.max(...ys) - Math.min(...ys);
      const straight = Math.hypot(e.pts[0][0] - e.pts[e.pts.length - 1][0], e.pts[0][1] - e.pts[e.pts.length - 1][1]) / (len(e.pts) || 1);
      const ym = ys.reduce((s, v) => s + v, 0) / ys.length;
      return xr >= W * 0.12 && yr <= Math.max(3, H * 0.08) && straight > 0.85 && ym <= minY + H * 0.45 ? { e, xr, ym } : null;
    };
    const flats = edges.map(flat).filter(Boolean);
    const longest = flats.reduce((b, f) => (!b || f.xr > b.xr ? f : b), null);
    const head = longest ? flats.filter((f) => Math.abs(f.ym - longest.ym) <= Math.max(4, H * 0.06)).map((f) => f.e) : [];
    const strokes = [];
    if (head.length) {
      const xs = head.flatMap((e) => e.pts.map((p) => p[0])), ys = head.flatMap((e) => e.pts.map((p) => p[1])).sort((a, b) => a - b);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), yMed = ys[ys.length >> 1];
      if (x1 - x0 >= W * 0.3) { strokes.push({ head: true, pts: [[x0, yMed], [x1, yMed]] }); edges = edges.filter((e) => !head.includes(e)); }
    }

    // 2) the body: walk the remaining lines with as few lifts as possible
    const left = new Set(edges);
    const incident = (n) => [...left].filter((e) => e.a === n || e.b === n);
    while (left.size) {
      // start where few lines meet (an end), nearest the top-left
      let best = null;
      for (const e of left) for (const n of [e.a, e.b]) {
        const d = incident(n).reduce((s, x) => s + (x.a === x.b ? 2 : 1), 0);
        const p = nodes[n] || { x: 0, y: 0 };
        const score = (d % 2 === 1 ? 0 : 10000) + (p.y - minY) + 0.6 * (p.x - minX);
        if (!best || score < best.score) best = { n, score };
      }
      let cur = best.n, dir = [0.25, 0.97], path = [];
      for (;;) {
        const opts = incident(cur);
        if (!opts.length) break;
        let pick = null;
        for (const e of opts) {
          const pts = e.a === cur ? e.pts : [...e.pts].reverse();
          const d = dirOf(pts, false), turn = 1 - (d[0] * dir[0] + d[1] * dir[1]);
          if (!pick || turn < pick.turn) pick = { e, pts, turn };
        }
        left.delete(pick.e);
        path = path.length ? path.concat(pick.pts.slice(1)) : pick.pts.slice();
        dir = dirOf(pick.pts, true);
        cur = pick.e.a === cur ? pick.e.b : pick.e.a;
      }
      if (path.length) strokes.push({ head: false, pts: path });
    }
    // 3) dots (अनुस्वार, विसर्ग, ङ…) have no line to follow: add each one as a tap, last
    const seenPix = new Uint8Array(w * h);
    for (let i = 0; i < ink.length; i++) {
      if (!ink[i] || seenPix[i]) continue;
      const comp = [i]; seenPix[i] = 1;
      for (let k = 0; k < comp.length; k++) {
        const x = comp[k] % w, y = (comp[k] / w) | 0;
        for (const [dx, dy] of N8) { const u = x + dx, v = y + dy, j = v * w + u; if (u >= 0 && v >= 0 && u < w && v < h && ink[j] && !seenPix[j]) { seenPix[j] = 1; comp.push(j); } }
      }
      let x0 = w, x1 = 0, y0 = h, y1 = 0, sx = 0, sy = 0;
      for (const j of comp) { const x = j % w, y = (j / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sx += x; sy += y; }
      const covered = strokes.some((s) => s.pts.some(([x, y]) => x >= x0 - 2 && x <= x1 + 2 && y >= y0 - 2 && y <= y1 + 2));
      if (!covered && comp.length >= 6) { const cx = sx / comp.length, cy = sy / comp.length; strokes.push({ head: false, dot: true, pts: [[cx, cy], [cx + 0.6, cy]] }); }
    }
    // tidy the lines for a natural, smooth pen
    return strokes.map((s) => ({ head: s.head, dot: !!s.dot, pts: s.head || s.dot ? s.pts : smooth(simplify(s.pts, 0.9), 2) }));
  };

  const api = { thin, graph, order, simplify, smooth };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Strokes = api;
})(typeof window !== 'undefined' ? window : globalThis);
