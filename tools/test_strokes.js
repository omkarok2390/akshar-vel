// node tools/test_strokes.js — writing-order demo: headline first, few lifts, smooth path
const assert = require('assert');
const S = require('../strokes.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const W = 60, H = 60;
const canvas = () => new Uint8Array(W * H);
const rect = (b, x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) b[y * W + x] = 1; };
const ring = (b, cx, cy, r0, r1) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - cx, y - cy); if (d >= r0 && d <= r1) b[y * W + x] = 1; } };

t('T shape: headline first left->right, then one stroke going down', () => {
  const b = canvas(); rect(b, 8, 8, 52, 13); rect(b, 28, 8, 33, 52);
  const s = S.order(b, W, H);
  assert.strictEqual(s.length, 2, JSON.stringify(s.map((x) => x.pts.length)));
  assert.ok(s[0].head); assert.ok(s[0].pts[0][0] < s[0].pts[1][0]);
  const p = s[1].pts; assert.ok(p[0][1] < p[p.length - 1][1], 'body goes down');
});
t('L shape without headline: one continuous stroke from the top', () => {
  const b = canvas(); rect(b, 10, 10, 15, 50); rect(b, 10, 45, 50, 50);
  const s = S.order(b, W, H);
  assert.strictEqual(s.length, 1); const p = s[0].pts; assert.ok(p[0][1] < 20, 'starts at the top');
});
t('ring: one closed stroke, no lift', () => {
  const b = canvas(); ring(b, 30, 32, 14, 18);
  const s = S.order(b, W, H); assert.strictEqual(s.length, 1);
});
t('two separate parts: two strokes (a lift), top-left first', () => {
  const b = canvas(); rect(b, 8, 30, 13, 55); rect(b, 40, 30, 45, 55);
  const s = S.order(b, W, H); assert.strictEqual(s.length, 2); assert.ok(s[0].pts[0][0] < s[1].pts[0][0]);
});
t('headline with two legs (like ग): headline + as few strokes as possible', () => {
  const b = canvas(); rect(b, 6, 8, 54, 13); rect(b, 14, 8, 19, 40); rect(b, 40, 8, 45, 54); rect(b, 14, 36, 30, 40);
  const s = S.order(b, W, H); assert.ok(s[0].head); assert.ok(s.length <= 3, String(s.length));
});
t('separate dot becomes a tap stroke at the end', () => {
  const b = canvas(); rect(b, 8, 8, 40, 13); rect(b, 22, 8, 27, 50); rect(b, 46, 30, 52, 36);
  const s = S.order(b, W, H); const last = s[s.length - 1];
  assert.ok(last.dot, JSON.stringify(s.map((x) => [x.head, x.dot]))); assert.ok(Math.abs(last.pts[0][0] - 48.5) < 1.5);
});
t('empty bitmap: no strokes', () => assert.deepStrictEqual(S.order(canvas(), W, H), []));
console.log(`\n${n} tests passed`);
