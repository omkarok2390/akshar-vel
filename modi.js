/* Devanagari <-> Modi transliteration (Unicode Modi block U+11600–U+1165F).
   Works in the browser (window.Modi) and in node (require) for tests. */
(function (root) {
  const D = (s) => [...s];
  const M = (cp) => String.fromCodePoint(cp);

  // Devanagari character -> Modi string
  const toModi = new Map();
  const add = (deva, modiCp) => toModi.set(deva, typeof modiCp === 'number' ? M(modiCp) : modiCp);

  // Independent vowels
  D('अआइईउऊऋॠऌॡएऐओऔ').forEach((c, i) => add(c, 0x11600 + i));
  // Consonants, Modi order KA..HA, then LLA
  D('कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह').forEach((c, i) => add(c, 0x1160E + i));
  add('ळ', 0x1162F);
  // Dependent vowel signs
  D('ािीुूृॄॢॣेैोौ').forEach((c, i) => add(c, 0x11630 + i));
  add('ं', 0x1163D); add('ँ', 0x1163D); add('ः', 0x1163E); add('्', 0x1163F);
  add('।', 0x11641); add('॥', 0x11642); add('॰', 0x11643);
  for (let i = 0; i < 10; i++) add(String.fromCharCode(0x0966 + i), 0x11650 + i);
  // Close approximations (Modi has no exact letter)
  add('ॲ', M(0x11600) + M(0x11640)); add('ऍ', M(0x1160A) + M(0x11640)); add('ऑ', M(0x1160C) + M(0x11640));
  add('ॅ', M(0x11639) + M(0x11640)); add('ॉ', M(0x1163B) + M(0x11640));
  add('ऩ', M(0x11621)); add('ऱ', M(0x11628)); add('ऴ', M(0x1162F));
  // Nukta letters -> base letter
  const NUKTA = { 'क़': 'क', 'ख़': 'ख', 'ग़': 'ग', 'ज़': 'ज', 'ड़': 'ड', 'ढ़': 'ढ', 'फ़': 'फ', 'य़': 'य' };
  for (const [k, v] of Object.entries(NUKTA)) toModi.set(k, toModi.get(v));
  toModi.set('़', ''); // nukta sign: dropped

  // Modi -> Devanagari (first mapping wins; approximations excluded)
  const toDeva = new Map();
  const APPROX = new Set(['ॲ', 'ऍ', 'ऑ', 'ॅ', 'ॉ', 'ऩ', 'ऱ', 'ऴ', 'ँ', '़', ...Object.keys(NUKTA)]);
  for (const [d, m] of toModi) if (!APPROX.has(d) && [...m].length === 1 && !toDeva.has(m)) toDeva.set(m, d);
  toDeva.set(M(0x11640), 'ँ');
  toDeva.set(M(0x11644), 'हुवा');

  const devaToModi = (text) => {
    let out = '';
    for (const ch of text.normalize('NFC')) out += toModi.has(ch) ? toModi.get(ch) : ch;
    return out;
  };
  const modiToDeva = (text) => {
    let out = '';
    for (const ch of text) out += toDeva.has(ch) ? toDeva.get(ch) : ch;
    return out;
  };
  const isModi = (ch) => { const c = ch.codePointAt(0); return c >= 0x11600 && c <= 0x1165F; };
  // Which way to convert: more Modi characters than Devanagari -> Modi to Devanagari
  const detect = (text) => {
    let m = 0, d = 0;
    for (const ch of text) { if (isModi(ch)) m++; else { const c = ch.codePointAt(0); if (c >= 0x0900 && c <= 0x097F) d++; } }
    return m > d ? 'modi' : 'deva';
  };
  const convert = (text) => (detect(text) === 'modi' ? modiToDeva(text) : devaToModi(text));

  // Letters for the learning screens
  const VOWELS = D('अआइईउऊऋएऐओऔ').concat(['अं', 'अः']);
  const CONSONANTS = D('कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ').concat(['क्ष', 'ज्ञ']);
  const SIGNS = D('ािीुूेैोौ');

  const api = { devaToModi, modiToDeva, convert, detect, isModi, VOWELS, CONSONANTS, SIGNS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Modi = api;
})(typeof window !== 'undefined' ? window : globalThis);
