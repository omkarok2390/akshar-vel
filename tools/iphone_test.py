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
 for(let yy=0;yy<N;yy+=2){ let on=false; for(let xx=0;xx<N;xx++){ const i=(Math.floor((yy+.5)*s)*pad.width+Math.floor((xx+.5)*s))*4+3; const ink=img[i]>60;
  if(ink&&!on){fire('pointerdown',xx,yy);on=true;} else if(ink&&on){fire('pointermove',xx,yy);} else if(!ink&&on){fire('pointerup',xx,yy);on=false;} } if(on)fire('pointerup',N-1,yy); }
 document.querySelector('#tr-check').click(); return document.querySelector('#tr-result').textContent; }"""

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
            for i, name in enumerate(['learn', 'trace', 'quiz', 'prog', 'convert']):
                pg.locator(f'.bar [data-tab={name}]').tap(); pg.wait_for_timeout(300)
                pg.screenshot(path=f'{OUT}/dark-{i}-{name}.png')
            check(f'{tag}: errors', not errs, '; '.join(errs[:3])); ctx.close(); continue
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
        res = pg.evaluate(TRACE); check('full trace passes with stars', '⭐' in res, res)
        check('progress not above total after barakhadi', pg.locator('#prog').text_content().startswith('०/'), pg.locator('#prog').text_content())
        pg.locator('#tr-clear').tap(); pg.locator('#tr-check').tap()
        check('empty check asks to trace', 'आधी' in pg.locator('#tr-result').text_content())
        pg.locator('#tr-next').tap(); pg.locator('#tr-check').tap(); res = pg.evaluate(TRACE); check('trace next letter + learn', '⭐' in res, res)
        check('after pass the button moves on', pg.locator('#tr-check').text_content().startswith('पुढचं'))
        pg.locator('#tr-mode [data-m=mem]').tap(); check('memory mode hides the letter', pg.locator('#tr-modi').text_content() == '?')
        pg.evaluate("(()=>{const p=document.querySelector('#pad'),r=p.getBoundingClientRect();const f=(t,x)=>p.dispatchEvent(new PointerEvent(t,{clientX:r.left+x*r.width,clientY:r.top+r.height/2,pointerId:1,bubbles:true}));f('pointerdown',.3);f('pointermove',.6);f('pointerup',.6);})()")
        pg.locator('#tr-check').tap(); check('memory mode asks yes/no', pg.locator('#tr-self').is_visible())
        pg.locator('#tr-no').tap(); check('a no puts the letter on the practice list', pg.locator('#nudge').count() == 1 and pg.evaluate("Object.values(JSON.parse(localStorage.akv1).q).some(q=>q.k>0)"))
        pg.screenshot(path=f'{OUT}/light-3-trace.png')
        # quiz
        pg.locator('.bar [data-tab=quiz]').tap(); pg.locator('#q-modes [data-g=look]').tap()
        for i in range(10):
            pg.locator('#q-opts button').first.tap(); pg.wait_for_timeout(2400)
        check('quiz finishes', pg.locator('#q-end').is_visible(), pg.locator('#q-big').text_content())
        # endless practice: a wrong answer comes back soon, with the mixed-up letter as an option
        pg.locator('#q-practice').tap(); seen = {}; back = False
        for i in range(14):
            ans = pg.evaluate("document.querySelector('#q-ask').textContent.includes('हे') ? null : document.querySelector('#q-big').textContent")
            btns = pg.locator('#q-opts button'); opts = [btns.nth(k).get_attribute('data-o') for k in range(4)]
            big = pg.locator('#q-big').text_content()
            if big in seen: back = True
            seen[big] = 1; btns.first.tap(); pg.wait_for_timeout(2400)
        check('practice keeps going past 10 and repeats letters', back and pg.locator('#q-opts button').count() == 4)
        pg.locator('#q-stop').tap(); check('practice stops on थांबा', pg.locator('#q-end').is_visible())
        pg.locator('.bar [data-tab=prog]').tap(); pg.wait_for_timeout(300)
        check('progress lists letters that keep going wrong', pg.locator('#pg-weak .wk').count() > 0)
        check('progress map has all letters', pg.locator('#pg-map button').count() == 49)
        pg.screenshot(path=f'{OUT}/light-5-prog.png')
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
