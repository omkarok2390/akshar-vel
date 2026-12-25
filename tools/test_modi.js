// node tools/test_modi.js  — checks the Devanagari <-> Modi converter
const assert = require('assert');
const Modi = require('../modi.js');
const cp = (s) => [...s].map((c) => c.codePointAt(0).toString(16)).join(' ');

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', name); };

t('vowel अ', () => assert.strictEqual(cp(Modi.devaToModi('अ')), '11600'));
t('vowel औ', () => assert.strictEqual(cp(Modi.devaToModi('औ')), '1160d'));
t('consonant क', () => assert.strictEqual(cp(Modi.devaToModi('क')), '1160e'));
t('consonant न', () => assert.strictEqual(cp(Modi.devaToModi('न')), '11621'));
t('consonant प', () => assert.strictEqual(cp(Modi.devaToModi('प')), '11622'));
t('consonant ह', () => assert.strictEqual(cp(Modi.devaToModi('ह')), '1162e'));
t('consonant ळ', () => assert.strictEqual(cp(Modi.devaToModi('ळ')), '1162f'));
t('word नमस्कार', () => assert.strictEqual(cp(Modi.devaToModi('नमस्कार')), '11621 11626 1162d 1163f 1160e 11630 11628'));
t('matras', () => assert.strictEqual(cp(Modi.devaToModi('कीर्ती')), '1160e 11632 11628 1163f 1161d 11632'));
t('anusvara visarga', () => assert.strictEqual(cp(Modi.devaToModi('अंतःकरण')), '11600 1163d 1161d 1163e 1160e 11628 1161c'));
t('digits + danda', () => assert.strictEqual(cp(Modi.devaToModi('१२।')), '11651 11652 11641'));
t('spaces and English kept', () => assert.strictEqual(Modi.modiToDeva(Modi.devaToModi('Om नमः 7')), 'Om नमः 7'));
t('nukta letter', () => assert.strictEqual(Modi.devaToModi('ज़'), Modi.devaToModi('ज')));
const words = ['महाराष्ट्र', 'शिवाजी महाराज', 'ज्ञानेश्वर', 'क्षत्रिय', 'पुणे ४११००१', 'श्रीगणेशाय नमः ॥'];
t('round trip words', () => words.forEach((w) => assert.strictEqual(Modi.modiToDeva(Modi.devaToModi(w)), w, w)));
t('detect', () => { assert.strictEqual(Modi.detect('नमस्कार'), 'deva'); assert.strictEqual(Modi.detect(Modi.devaToModi('नमस्कार')), 'modi'); });
t('convert both ways', () => assert.strictEqual(Modi.convert(Modi.convert('गणपती बाप्पा मोरया')), 'गणपती बाप्पा मोरया'));
t('every learning letter maps to Modi', () => [...Modi.VOWELS, ...Modi.CONSONANTS].forEach((l) =>
  [...Modi.devaToModi(l)].forEach((c) => assert.ok(Modi.isModi(c), l))));
console.log(`\n${n} tests passed`);
