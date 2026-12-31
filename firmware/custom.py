"""Builds one firmware with the options that somebody chose on the page.

  custom.py read <order.json>                  the request in $BODY, checked against src/options.json
  custom.py build <order.json> <betaflight> <out>   <id>.bin and <id>.json, or only <id>.json with the reason
"""
import hashlib, json, os, pathlib, re, subprocess, sys
import boards

KNOWN = json.loads((pathlib.Path(__file__).resolve().parent.parent / 'src' / 'options.json').read_text())
DEFINE = re.compile(r'[A-Za-z_][A-Za-z0-9_]{0,63}(=-?[A-Za-z0-9_.]{1,32})?')
# What Betaflight's own cloud build adds to a choice
ALSO = {'USE_GPS': 'USE_GPS_PLUS_CODES', 'USE_SERIALRX_CRSF': 'USE_TELEMETRY USE_TELEMETRY_CRSF', 'USE_SERIALRX_GHST': 'USE_TELEMETRY USE_TELEMETRY_GHST', 'USE_EMFAT_TOOLS': 'USE_EMFAT_AUTORUN USE_EMFAT_ICON'}

def read(body):
    """Everything in the request can come from anyone, so only what is on the list gets through"""
    found = re.search(r'```json\s*(\{.{1,6000}?\})\s*```', body, re.S)
    if not found: raise ValueError('The request has no build settings in it.')
    try: o = json.loads(found[1])
    except ValueError: raise ValueError('The build settings are damaged.')
    texts = lambda v, most: isinstance(v, list) and len(v) <= most and all(isinstance(x, str) for x in v)
    version = next((v for v in KNOWN['versions'] if v['name'] == o.get('version')), None)
    if not version: raise ValueError('There is no text screen for this Betaflight version.')
    if not isinstance(o.get('board'), str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,40}', o['board']): raise ValueError('The name of the flight controller is not right.')
    allowed = {x for k in ('radio', 'telemetry', 'osd', 'motor', 'options') for r in KNOWN[k] if len(r) < 3 or version['name'] in r[2] for x in r[1].split()}
    if not texts(o.get('options'), 60) or set(o['options']) - allowed: raise ValueError('There is an unknown option in the request.')
    if not {'USE_OSD_HD', 'USE_OSD_SD'} & set(o['options']): raise ValueError('The text screen needs an OSD type.')
    if not texts(o.get('defines'), 20) or not all(DEFINE.fullmatch(x) for x in o['defines']): raise ValueError('A custom define can only look like NAME or NAME=VALUE.')
    order = dict(version=version['name'], board=o['board'], options=sorted(set(o['options'])), defines=sorted(set(o['defines'])))
    order['id'] = hashlib.sha256('|'.join([str(KNOWN['build']), order['version'], order['board'], ' '.join(order['options']), ' '.join(order['defines'])]).encode()).hexdigest()[:20]
    return order

def flags(order):
    out = ['CLOUD_BUILD', 'USE_OSD', 'USE_SPEC_PREARM_SCREEN', *order['options']] # the text screen takes the place of the pre-arm screen
    for x in order['options']: out += ALSO.get(x, '').split()
    if any(x.startswith('USE_SERIALRX_') for x in out): out.append('USE_SERIALRX')
    if any(x.startswith('USE_TELEMETRY_') for x in out): out.append('USE_TELEMETRY')
    return list(dict.fromkeys(out + order['defines']))

def build(order, bf, out):
    out.mkdir(parents=True, exist_ok=True); about = {k: order[k] for k in ('version', 'options', 'defines')}
    try:
        b = next((b for b in boards.boards(bf) if b['target'] == order['board']), None)
        if not b: raise ValueError('This version of Betaflight does not have this flight controller.')
        r = subprocess.run(['make', 'CONFIG=' + b['target'], 'OPTIONS=' + ' '.join(flags(order)), '-j4'], cwd=bf, capture_output=True, text=True); log = r.stdout + r.stderr
        print(log[-6000:])
        if r.returncode:
            if re.search(r'will not fit in region|overflowed by', log): raise ValueError('This is too much for the memory of this flight controller. Switch off some options.')
            why = re.search(r'(?:error: |#error )(.{1,160})', log); raise ValueError('Betaflight could not be built with these settings' + (': ' + why[1].strip().strip('"') if why else '.'))
        print('ok', boards.pack(bf, b | about, out, order['id']))
    except ValueError as e: (out / (order['id'] + '.json')).write_text(json.dumps(dict(target=order['board'], error=str(e)) | about)); print('FAIL', e)

if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'read':
        try: order = read(os.environ['BODY'])
        except ValueError as e: print(e); sys.exit(1)
        pathlib.Path(a[2]).write_text(json.dumps(order)); print(order['id'])
    else: build(json.loads(pathlib.Path(a[2]).read_text()), pathlib.Path(a[3]).resolve(), pathlib.Path(a[4]).resolve())
