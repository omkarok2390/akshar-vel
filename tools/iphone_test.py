# Full test of अक्षरवेल on the iPhone engine (WebKit, iPhone 12 size). Usage: python iphone_test.py URL OUTDIR
import sys, json, os
from playwright.sync_api import sync_playwright
URL, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
fails, notes = [], []
def check(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{extra}]' if extra else ''))
    if not ok: fails.append(name)

TRACE = r"""
() => { const pad=document.querySelector('#pad'); const r=pad.getBoundingClientRect(); const N=70; const pc=pad.getContext('2d');
 const img=pc.getImageData(0,0,pad.width,pad.height).data; const s=pad.width/N;
 const fire=(t,px,py)=>pad.dispatchEvent(new PointerEvent(t,{clientX:r.left+(px+.5)*r.width/N,clientY:r.top+(py+.5)*r.height/N,pointerId:1,bubbles:true}));
 for(let yy=0;yy<N;yy+=2){ let on=false; for(let xx=0;xx<N;xx++){ const i=(Math.floor((yy+.5)*s)*pad.width+Math.floor((xx+.5)*s))*4+3; const ink=img[i]>20;
  if(ink&&!on){fire('pointerdown',xx,yy);on=true;} else if(ink&&on){fire('pointermove',xx,yy);} else if(!ink&&on){fire('pointerup',xx,yy);on=false;} } if(on)fire('pointerup',N-1,yy); }
 document.querySelector('#tr-check').click(); return document.querySelector('#tr-result').textContent; }"""

LTRACE = TRACE.replace("'#pad'", "'#lpad'").replace("document.querySelector('#tr-check').click(); return document.querySelector('#tr-result').textContent;", "document.querySelector('#ls-c').click(); return document.querySelector('#ls-res').textContent;")

with sync_playwright() as p:
    ENG = os.environ.get('ENG', 'webkit')
    b = p.chromium.launch(executable_path='/usr/bin/chromium-browser') if ENG == 'chromium' else p.webkit.launch()
    DEV = 'Pixel 5' if ENG == 'chromium' else 'iPhone 12'
    for scheme in ['light', 'dark']:
        ctx = b.new_context(**p.devices[DEV], color_scheme=scheme, accept_downloads=True)
        pg = ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto(URL); pg.wait_for_timeout(1200)
        tag = scheme
        sw = pg.evaluate('document.documentElement.scrollWidth'); check(f'{tag}: no sideways scroll (width {sw})', sw <= 390)
        check(f'{tag}: Modi font loads', pg.evaluate("document.fonts.check('40px Modi','\\ud805\\ude00')"))
        check(f'{tag}: 13 vowel cells', pg.locator('#grid .cell').count() == 13)
        pg.screenshot(path=f'{OUT}/{tag}-1-learn.png')
        if scheme == 'dark':
            for i, name in enumerate(['path', 'learn', 'trace', 'quiz', 'convert']):
                pg.locator(f'.bar [data-tab={name}]').tap(); pg.wait_for_timeout(300)
                pg.screenshot(path=f'{OUT}/dark-{i}-{name}.png')
            check(f'{tag}: errors', not errs, '; '.join(errs[:3])); ctx.close(); continue
        # धडे: the learning path opens first
        check('path tab is the first screen', pg.locator('#tab-path').is_visible())
        check('65 path steps', pg.locator('#pa-units .node').count() == 65)
        check('only the first step is open', pg.locator('#pa-units .node.cur').count() == 1 and pg.locator('#pa-units .node.lock').count() == 64)
        pg.locator('#pa-units .node.lock').first.tap(); pg.wait_for_timeout(200)
        check('locked step says finish the earlier one', '🔒' in (pg.locator('#flash').text_content() or ''))
        pg.screenshot(path=f'{OUT}/light-0-path.png')
        pg.locator('#pa-go').tap(); pg.wait_for_timeout(300)
        check('lesson opens with अ', pg.locator('#lesson').is_visible() and pg.locator('#ls-sdeva').text_content() == 'अ')
        pg.screenshot(path=f'{OUT}/light-0b-intro.png')
        pg.locator('#ls-c').tap(); pg.wait_for_timeout(300)
        res = pg.evaluate(LTRACE); check('lesson trace 1 passes', '✅' in res, res); pg.wait_for_timeout(1100)
        res = pg.evaluate(LTRACE); check('lesson trace 2 passes', '✅' in res, res); pg.wait_for_timeout(1100)
        check('dots step', 'ठिपक्यां' in pg.locator('#ls-title').text_content())
        pg.screenshot(path=f'{OUT}/light-0c-dots.png')
        res = pg.evaluate(LTRACE); check('dots step passes', '✅' in res, res); pg.wait_for_timeout(1100)
        check('memory step has a blank slate', 'आठवून' in pg.locator('#ls-title').text_content())
        pg.locator('#ls-c').tap(); check('memory: empty check asks to write', 'आधी' in pg.locator('#ls-res').text_content())
        pg.locator('#ls-b').tap(); pg.wait_for_timeout(100)
        res = pg.evaluate(LTRACE); check('memory with help passes', '✅' in res, res); pg.wait_for_timeout(1100)
        for i in range(2):
            pg.locator('#ls-opts button[data-o="अ"]').tap(); pg.wait_for_timeout(1000)
        check('lesson done screen', 'शाब्बास' in pg.locator('#ls-title').text_content(), pg.locator('#ls-title').text_content())
        pg.screenshot(path=f'{OUT}/light-0d-done.png')
        pg.locator('#ls-c').tap(); pg.wait_for_timeout(300)
        check('next lesson button opens आ', pg.locator('#ls-sdeva').text_content() == 'आ')
        pg.go_back(); pg.wait_for_timeout(300)
        check('back button closes the lesson, stays in app', pg.locator('#lesson').is_hidden() and pg.url.startswith(URL))
        check('path shows 1 step done', pg.locator('#pa-done').text_content() == '१/६५', pg.locator('#pa-done').text_content())
        pg.locator('.bar [data-tab=learn]').tap(); pg.wait_for_timeout(200)
        # learn: consonants + barakhadi + sheet
        pg.locator('.seg [data-set=consonants]').tap(); check('consonant cells 36', pg.locator('#grid .cell').count() == 36)
        pg.locator('.seg [data-set=barakhadi]').tap(); pg.locator('#bk-pick button', has_text='म').first.tap()
        check('barakhadi of म has 12', pg.locator('#grid .cell').count() == 12, pg.locator('#grid .cell .d').first.text_content())
        pg.locator('.seg [data-set=vowels]').tap()
        check('barakhadi picker hidden after going back to स्वर', not pg.locator('#bk-pick').is_visible())
        pg.locator('.seg [data-set=consonants]').tap()
        check('barakhadi picker hidden on व्यंजन', not pg.locator('#bk-pick').is_visible())
        pg.locator('.seg [data-set=barakhadi]').tap()
        check('barakhadi picker shown again', pg.locator('#bk-pick').is_visible())
        check('zoom off in viewport', 'user-scalable=no' in pg.get_attribute('meta[name=viewport]', 'content'))
        pg.locator('#grid .cell').nth(1).tap(); pg.wait_for_timeout(200)
        check('sheet opens for मा', pg.locator('#sh-deva').text_content() == 'मा')
        pg.screenshot(path=f'{OUT}/light-2-sheet.png')
        pg.locator('#sh-say').tap(); pg.wait_for_timeout(1000)
        reqs = pg.evaluate("performance.getEntriesByType('resource').map(e => e.name).filter(n => n.includes('/audio/'))")
        check('ऐका fetches the Marathi clip for मा', any(u.endswith('/audio/092e-093e.mp3') for u in reqs), str(reqs[-2:]))
        pg.go_back(); pg.wait_for_timeout(300)
        check('back button closes the card, stays in app', pg.locator('#sheet').is_hidden() and pg.url.startswith(URL))
        pg.locator('#grid .cell').nth(1).tap(); pg.wait_for_timeout(200)
        sel = pg.evaluate("[getComputedStyle(document.body).webkitUserSelect || getComputedStyle(document.body).userSelect, getComputedStyle(document.querySelector('#cv-in')).webkitUserSelect || getComputedStyle(document.querySelector('#cv-in')).userSelect]")
        check('press-and-hold cannot select page text, input boxes can', sel[0] == 'none' and sel[1] != 'none', str(sel))
        pg.locator('#sh-trace').tap(); pg.wait_for_timeout(400)
        check('trace tab shows मा', pg.locator('#tr-deva').text_content() == 'मा')
        res = pg.evaluate(TRACE); check('full trace passes', '✅' in res, res)
        check('progress not above total after barakhadi', pg.locator('#prog').text_content().startswith('शिकलेली अक्षरं १/'), pg.locator('#prog').text_content())
        pg.locator('#tr-clear').tap(); pg.locator('#tr-check').tap()
        check('empty check asks to trace', 'आधी' in pg.locator('#tr-result').text_content())
        pg.locator('#tr-next').tap(); res = pg.evaluate(TRACE); check('trace next letter + learn', '✅' in res, res)
        pg.screenshot(path=f'{OUT}/light-3-trace.png')
        # quiz
        pg.locator('.bar [data-tab=quiz]').tap(); pg.locator('#q-start').tap()
        for i in range(10):
            pg.locator('#q-opts button').first.tap(); pg.wait_for_timeout(1500)
        check('quiz finishes', '१०' in pg.locator('#q-big').text_content(), pg.locator('#q-big').text_content())
        check('streak is 1', pg.locator('#st-streak').text_content() == '१')
        pg.screenshot(path=f'{OUT}/light-4-quiz.png')
        # convert
        pg.locator('.bar [data-tab=convert]').tap(); pg.locator('#cv-in').fill('ओंकार')
        out = pg.locator('#cv-out').text_content(); check('convert to Modi', [hex(ord(c)) for c in out] == ['0x1160c', '0x1163d', '0x1160e', '0x11630', '0x11628'], out)
        pg.locator('#cv-in').fill(out); check('convert back', pg.locator('#cv-out').text_content() == 'ओंकार')
        pg.locator('#cv-img').tap(); pg.wait_for_timeout(500); check('name image shown', pg.locator('#img-card').is_visible())
        before = pg.evaluate("document.querySelector('#share-cv').toDataURL().length")
        pg.locator('#cv-in').fill('शिवाजी'); pg.wait_for_timeout(300)
        after = pg.evaluate("document.querySelector('#share-cv').toDataURL().length")
        check('picture follows the new name (no stale share)', before != after)
        pg.locator('#cv-in').fill(''); pg.wait_for_timeout(200)
        check('empty name hides the picture', pg.locator('#img-card').is_hidden())
        pg.locator('#cv-copy').tap(); check('copy with nothing says write first', 'आधी' in pg.locator('#cv-copy').text_content())
        pg.locator('#cv-in').fill('ओंकार'); pg.locator('#cv-img').tap(); pg.wait_for_timeout(400)
        with pg.expect_download() as d: pg.locator('#img-share').tap()
        check('name image downloads (no share sheet in test)', d.value.suggested_filename == 'modi-nav.png')
        pg.screenshot(path=f'{OUT}/light-5-convert.png', full_page=True)
        check(f'{tag}: errors', not errs, '; '.join(errs[:3]))
        ctx.close()
    b.close()
print('\nFAILED:', fails if fails else 'none')
