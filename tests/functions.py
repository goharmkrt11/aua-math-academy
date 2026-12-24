"""Run with python tests/functions.py (Playwright and Chromium)."""
import json
import re
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
server = ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=Path(__file__).resolve().parents[1]))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
legacy = dict(done={"old": True}, practice={}, daily={}, custom=[], notes=["test"],
              exams=[], answers={"0": dict(value="8", ok=True, first=False)})
expected = [
    [-2,'AD','C',len(range(1,9)),sum(x*x+y*y<10 for x in range(-4,5) for y in range(-4,5)),'BCD',8],
    ['-1/2','3(x+1)-2',-4,9,'DE',9,-18],
    ['B','3/2','B',-1,sum(16%d==0 for d in range(-16,17) if d),4,2],
    [7,3,3,sum(abs(x-1)+abs(x+3)<=6 for x in range(-10,11)),4,'C',2],
    [-3,2,5,2,'BC',8,1],
    [-9,'AC','1/2',4,0,-3,3],
    [1,'ABCD',2,'CD',3,4,2],
    ['2*(3-x)-1','AC','BC','ABD',-7,67,'BD'],
    ['(x-6)/2','BD',-2,'CD','31/8',9,'AC'],
    [-7,-20,'-2(x+x)',3*2**8-1,110,13,-4]
]


def check_legacy(bank):
    assert len(bank)==60
    for i, item in enumerate(bank):
        nums = list(map(int,re.findall('[0-9]+',item['q'])))
        if i < 5:
            a,b,x = nums
            answer = a*x-b
        elif i < 15:
            b,c = nums
            answer = c-b*b/4
        elif i < 35:
            a,b,_,n = nums
            answer = sum(x==b or (x-a)/(x-b)<0 for x in range(n+1))
        elif i < 50:
            a,_,b,_,x = nums
            def f(t):
                return t*t-a if t<0 else b-t
            answer = f(f(x))
        else:
            a,_,b,_,n = nums
            answer = sum(x>=a and x-a!=b*b for x in range(n+1))
        assert answer==int(item['a']), (i,item)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
    page = browser.new_page()
    errors = []
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(url)
    page.evaluate("data=>localStorage.setItem('auaPlanner', JSON.stringify(data))",legacy)
    page.reload()
    check_legacy(page.evaluate("bank"))
    for i,value in enumerate(sum(expected,[])):
        assert page.evaluate('([i,v])=>matches(questions[i],v)',[i,str(value)]), i
    assert page.evaluate("""() => questions.length===70 && questions.every(q=>
        q.solution && q.hint && !matches(q,'') && !matches(q,'9999')) &&
        ['x*x','1/0','x+','3..2','alert(1)',''].every(v=>affine(v)===null)""")
    for width in [320,390,1280]:
        page.set_viewport_size(dict(width=width,height=800))
        for tab in range(7):
            page.locator('#nav button').nth(tab).click()
            assert page.locator('#view').inner_text()
        for i in range(10):
            page.locator('select[aria-label="Դաս"]').select_option(str(i))
            page.locator('.fx summary').first.click()
            page.locator('#family').select_option('2')
            assert page.locator('#plot').get_attribute('points')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,i)
    page.evaluate('current=0;render()')
    for value in ['1','-2']:
        page.fill('#item0 input',value)
        page.click('#item0 button')
    assert page.evaluate('progress().practice[0].ok && !progress().practice[0].first')
    page.evaluate('current=7;render()')
    page.fill('#item49 input','5-2*x')
    page.click('#item49 button')
    assert page.evaluate('progress().practice[49].ok')
    page.check("#item50 input[value=A]")
    page.click("#item50 button")
    assert not page.evaluate("progress().practice[50].ok")
    page.check("#item50 input[value=C]")
    page.click("#item50 button")
    assert page.evaluate("progress().practice[50].ok")
    page.evaluate("current=0;render()")
    page.check("#item2 input[value=C]")
    page.click("#item2 button")
    assert page.evaluate("progress().practice[2].ok")
    page.set_viewport_size(dict(width=320,height=680))
    page.click('button[onclick="startTest()"]')
    page.fill('#item6 input','8')
    page.check('#item55 input[value=B]')
    page.check('#item55 input[value=D]')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.reload()
    page.evaluate('go(6)')
    assert page.input_value('#item6 input')=='8'
    page.evaluate('progress().active.end=Date.now()-1')
    page.wait_for_selector('#item55 input:disabled')
    assert page.evaluate('progress().tests[0].score')==2
    with page.expect_download() as download:
        page.evaluate('backup()')
    path=download.value.path()
    data=json.loads(path.read_text())
    assert all(data[k]==v for k,v in legacy.items())
    page.evaluate('s.notes=[]')
    page.evaluate("""async text=>await restore({target:{files:[new File([text],'test.json')]}})""",path.read_text())
    assert page.evaluate('s')==data
    assert not errors,errors
    print('60 legacy, 70 v3, navigation, layout, graph, grading, expiry, export/import passed')
    browser.close()
