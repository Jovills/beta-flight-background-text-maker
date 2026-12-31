"""Puts the files in src together into one page, index.html, that also opens straight from a folder."""
import pathlib, re
R = pathlib.Path(__file__).parent; S = R / 'src'; read = lambda n: (S / n).read_text(encoding='utf-8')
page = read('index.html')
def put(old, new):
    global page
    assert page.count(old) == 1, old; page = page.replace(old, new)
put('<link rel="stylesheet" href="lettering.css">', '<style>\n' + read('lettering.css') + '</style>')
worker = read('worker.js').replace("importScripts('core.js');\n", ''); assert 'importScripts' not in worker
put('<script src="core.js" id="core.js"></script>', '<script type="application/json" id="fonts.json">' + read('fonts.json').strip() + '</script>\n<script type="application/json" id="options.json">' + read('options.json').strip() + '</script>\n<script id="core.js">\n' + read('core.js') + '</script>\n<script type="text/plain" id="worker.js">\n' + worker + '</script>')
for n in ('art.js', 'cable.js', 'page.js'): put(f'<script src="{n}"></script>', '<script>\n' + read(n) + '</script>')
(R / 'index.html').write_text(page, encoding='utf-8'); print('index.html', len(page), 'characters')
