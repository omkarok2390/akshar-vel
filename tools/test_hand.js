// node tools/test_hand.js — handwriting engine: clusters, layout, outline tracing, font
const assert = require('assert');
const H = require('../hand.js');
const opentype = require('../lib/opentype.min.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };

// A fake hand: every letter is a box stroke 0.3..1.2 wide; signs written next to a guide at [0.3,1.3]
const box = (x0, x1, y0 = 0.45, y1 = 1.05) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
const hand = {};
for (const c of [...'अइईउऊएऐकखगघचजटडतदनपबमयरलवशसहळ']) hand[c] = { s: box(0.3, 1.2) };
const G = [0.3, 1.3, 0.8];
hand['ा'] = { s: [[[1.4, 0.45], [1.4, 1.05]]], g: G };
hand['ि'] = { s: [[[0.2, 0.45], [0.2, 1.05]], [[0.2, 0.3], [1.0, 0.3]]], g: G };
hand['ी'] = { s: [[[1.4, 0.45], [1.4, 1.05]], [[0.6, 0.3], [1.4, 0.3]]], g: G };
hand['े'] = { s: [[[1.2, 0.4], [0.9, 0.1]]], g: G };
hand['ं'] = { s: [[[1.1, 0.25]]], g: G };
hand['ु'] = { s: [[[0.8, 1.1], [0.8, 1.3]]], g: G };
hand['्'] = { s: [[[1.2, 1.05], [1.0, 1.3]]], g: G };
const measure = (s) => 0.8 * [...s].length;

t('tokenize simple word', () => { const k = H.tokenize('कमल', hand); assert.strictEqual(k.length, 3); assert.deepStrictEqual(k.map((c) => c.raw), ['क', 'म', 'ल']); });
t('tokenize matras + left i', () => { const k = H.tokenize('किरण', hand); assert.strictEqual(k[0].left, 'ि'); assert.strictEqual(k[0].raw, 'कि'); });
t('tokenize conjunct', () => { const k = H.tokenize('स्नेह', hand); assert.strictEqual(k[0].bases.length, 2); assert.ok(k[0].bases[0].half); assert.deepStrictEqual(k[0].signs, ['े']); });
t('tokenize ligature only when written', () => {
  assert.strictEqual(H.tokenize('क्षमा', hand)[0].bases.length, 2);
  const h2 = { ...hand, 'क्ष': { s: box(0.3, 1.2) } };
  assert.strictEqual(H.tokenize('क्षमा', h2)[0].bases[0].ch, 'क्ष');
});
t('tokenize spaces', () => assert.strictEqual(H.tokenize('क ख', hand)[1].space, ' '));

t('layout widths: letters touch, space adds', () => {
  const a = H.layout('क', hand, measure).width, b = H.layout('कक', hand, measure).width, c = H.layout('क क', hand, measure).width;
  assert.ok(Math.abs(a - 0.955) < 1e-9, a);
  assert.ok(Math.abs(b - 2 * a) < 1e-9);
  assert.ok(Math.abs(c - 2 * a - 0.42) < 1e-9, c);
});
t('layout aa sits right of the letter', () => {
  const L = H.layout('का', hand, measure);
  const aa = L.items[1]; assert.ok(Math.abs(aa.dx - (0.965 - 1.3)) < 1e-9, aa.dx); // anchored at the letter's right edge
  assert.ok(L.width > H.layout('क', hand, measure).width);
});
t('layout short i comes before the letter', () => {
  const L = H.layout('कि', hand, measure);
  const iDx = L.items[0].dx, kDx = L.items[1].dx;
  assert.ok(iDx + 0.2 < kDx + 0.3, 'ि stem left of क');
});
t('layout centre mark under the middle', () => {
  const L = H.layout('कु', hand, measure); const u = L.items[1];
  assert.ok(Math.abs(u.dx + 0.8 - (0.965 / 2)) < 0.02);
});
t('missing letters fall back to text and are reported', () => {
  const L = H.layout('कफ', hand, measure);
  assert.strictEqual(L.items[1].text, 'फ'); assert.deepStrictEqual(L.missing, ['फ']);
});
t('आ built from अ + ा', () => { const L = H.layout('आ', hand, measure); assert.strictEqual(L.missing.length, 0); assert.strictEqual(L.items.length, 2); });
t('ो built from ा + े', () => { const L = H.layout('को', hand, measure); assert.strictEqual(L.missing.length, 0); assert.strictEqual(L.items.length, 3); });
t('wrap splits long text', () => { const lines = H.wrap('कमल कमल कमल कमल', hand, measure, 6); assert.ok(lines.length >= 2); lines.forEach((l) => assert.ok(l.width <= 6 || l.items.length <= 4)); });
t('tidy drops near points and rounds', () => { const s = H.tidy([[[0, 0], [0.001, 0.001], [0.5, 0.5123456]]]); assert.deepStrictEqual(s, [[[0, 0], [0.5, 0.512]]]); });

t('trace square = one loop, ring = outer + hole opposite ways', () => {
  const w = 10, h = 10, sq = new Uint8Array(w * h);
  for (let y = 2; y < 6; y++) for (let x = 2; x < 6; x++) sq[y * w + x] = 1;
  const l1 = H.trace(sq, w, h); assert.strictEqual(l1.length, 1);
  const ring = new Uint8Array(w * h);
  for (let y = 1; y < 9; y++) for (let x = 1; x < 9; x++) ring[y * w + x] = (x < 3 || x > 6 || y < 3 || y > 6) ? 1 : 0;
  const l2 = H.trace(ring, w, h); assert.strictEqual(l2.length, 2);
  const area = (p) => p.reduce((a, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return a + x * y2 - x2 * y; }, 0) / 2;
  const [a, b] = l2.map(area); assert.ok(a * b < 0, 'opposite winding'); assert.strictEqual(Math.abs(a) + Math.abs(b), 64 + 16);
  assert.strictEqual(H.simplify(l1[0], 0.5).length, 4);
});

// tiny rasteriser for the font test
const raster = (strokes) => {
  const R = 60, w = Math.ceil(H.BOX_W * R), h = Math.ceil(H.BOX_H * R), ink = new Uint8Array(w * h), r = (H.LW / 2) * R;
  const seg = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy; let tt = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0; tt = Math.max(0, Math.min(1, tt)); return Math.hypot(px - ax - tt * dx, py - ay - tt * dy); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const s of strokes) {
    const P = s.map(([a, b]) => [a * R, b * R]); let hit = false;
    for (let i = 0; i < P.length; i++) { const A = P[i], B = P[Math.min(i + 1, P.length - 1)]; if (seg(x + 0.5, y + 0.5, A[0], A[1], B[0], B[1]) <= r) { hit = true; break; } }
    if (hit) { ink[y * w + x] = 1; break; }
  }
  return { ink, w, h, R };
};
t('font builds, parses back, maps letters and signs', () => {
  const font = H.buildFont(hand, opentype, raster, 'Test Akshar');
  const back = opentype.parse(font.toArrayBuffer());
  const g = (c) => back.charToGlyph(c);
  assert.ok(g('क').advanceWidth > 600 && g('क').advanceWidth < 750, g('क').advanceWidth);
  assert.strictEqual(g('े').advanceWidth, 0);
  assert.ok(g('ि').advanceWidth > 0);
  assert.ok(g('आ').unicode === 'आ'.codePointAt(0), 'आ composed');
  assert.ok(g('ो').unicode === 'ो'.codePointAt(0), 'ो composed');
  assert.ok(g('क').path.commands.length > 4);
  assert.strictEqual(g('फ').index, 0, 'unwritten letter is notdef');
});
console.log(`\n${n} tests passed`);
