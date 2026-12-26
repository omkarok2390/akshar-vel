# Makes the "ऐका" clips: every letter (with its example word), every बाराखडी syllable and the धडे words,
# in a clear Marathi voice (Microsoft "Aarohi", via the edge-tts package).
# Usage: python tools/make_audio.py   (needs: pip install edge-tts; internet)
import asyncio, os, re, json
import edge_tts
VOICE, RATE = 'mr-IN-AarohiNeural', '-35%'  # slow and clear: one word at a time
OUT = os.path.join(os.path.dirname(__file__), '..', 'audio')
src = open(os.path.join(os.path.dirname(__file__), '..', 'app.js'), encoding='utf-8').read()
EX = dict(re.findall(r"'([^']+)': '([^']+)'", src[src.index('const EX'):src.index('const SPOKEN')]))
VOWELS = list('अआइईउऊऋएऐओऔ') + ['अं', 'अः']
CONS = list('कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळ') + ['क्ष', 'ज्ञ']
SIGNS = list('ािीुूेैोौ')
key = lambda t: '-'.join('%04x' % ord(c) for c in t)
jobs = {}
for l in VOWELS + CONS:
    jobs[l] = f'{l}… {EX[l]}' if l in EX else ({'अः': 'अह'}.get(l, l))
for c in CONS:
    for m in SIGNS + ['ं', 'ः']:
        jobs[c + m] = c + m
# words of the धडे path ('w:कमळ' in app.js)
for w in re.findall(r"'w:([^']+)'", src):
    jobs[w] = w
async def one(sem, text, words):
    path = os.path.join(OUT, key(text) + '.mp3')
    if os.path.exists(path) and os.path.getsize(path) > 1000: return
    async with sem:
        for attempt in range(3):
            try:
                await edge_tts.Communicate(words, VOICE, rate=RATE).save(path); return
            except Exception as e:
                await asyncio.sleep(2)
        print('FAILED', text)
async def main():
    os.makedirs(OUT, exist_ok=True); sem = asyncio.Semaphore(4)
    await asyncio.gather(*(one(sem, t, w) for t, w in jobs.items()))
    print(len(jobs), 'clips')
asyncio.run(main())
