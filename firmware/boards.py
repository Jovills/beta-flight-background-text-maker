"""Builds the firmware for every board and packs it for the page.

  boards.py build <betaflight> <out> <shard> <shards>   part of the boards, for machines side by side
  boards.py index <out>                                 index.json of everything that was built
"""
import json, pathlib, re, shutil, subprocess, sys, zlib

SLOT = b'PREARM-DESIGN-1\0'
# Their files carry a checksum or are not .hex files, so a design cannot be put into them afterwards
SKIP = {'SITL', 'STM32H750', 'STM32H730', 'STM32N657', 'RP2350A', 'RP2350B', 'UM3241F'}
NODE = "const c=require(process.argv[1]),fs=require('fs'),m=JSON.parse(process.argv[2]);process.stdout.write(c.writeHex(c.inflate(new Uint8Array(fs.readFileSync(process.argv[3])),m.size),m.parts,m.start))"
CORE = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'core.js'

def defined(text, name):
    m = re.search(r'#define\s+' + name + r'\s+(\S+)', text)
    return m[1] if m else ''

def boards(bf):
    makers = dict(re.findall(r'^\|(\w{4})\|([^|]+)\|', (bf / 'src/config/Manufacturers.md').read_text(), re.M))
    for f in sorted(bf.glob('src/config/configs/**/config.h'), key=lambda f: f.parent.name):
        text = f.read_text(errors='replace'); mcu = defined(text, 'FC_TARGET_MCU')
        if mcu not in SKIP:
            yield dict(target=f.parent.name, board=defined(text, 'BOARD_NAME'), maker=re.sub("^'.*", '', makers.get(defined(text, 'MANUFACTURER_ID'), '').strip()), mcu=mcu)

def parse(text):
    parts, data, high, start, last = [], bytearray(), 0, None, 16
    for line in text.split('\r\n')[:-1]:
        b = bytes.fromhex(line[1:]); assert line[0] == ':' and sum(b) & 255 == 0 and b[0] == len(b) - 5
        n, at, kind, d = b[0], b[1] << 8 | b[2], b[3], b[4:-1]
        if kind == 4: high = int.from_bytes(d, 'big') << 16
        elif kind == 5: start = int.from_bytes(d, 'big')
        elif kind == 0:
            at |= high
            if parts and sum(parts[-1]) == at and (last == 16 or at % 65536 == 0): parts[-1][1] += n
            else: parts.append([at, n])
            data += d; last = n
        else: assert kind == 1
    return parts, bytes(data), start

def pack(bf, b, out, name):
    """The .hex that was just built, as <name>.bin and <name>.json for the page"""
    f, = (bf / 'obj').glob('*.hex'); raw = f.read_bytes().decode()
    parts, data, start = parse(raw); assert data.count(SLOT) == 1, 'no place for a design'
    c = zlib.compressobj(9, zlib.DEFLATED, -15); packed = c.compress(data) + c.flush(); (out / (name + '.bin')).write_bytes(packed)
    b |= dict(start=start, parts=parts, size=len(data), crc=zlib.crc32(data))
    back = subprocess.run(['node', '-e', NODE, str(CORE), json.dumps(b), str(out / (name + '.bin'))], capture_output=True, check=True).stdout.decode()
    assert back == raw, 'the page would write another file'
    (out / (name + '.json')).write_text(json.dumps(b)); return len(data)

def build(bf, out, shard, shards):
    out.mkdir(parents=True, exist_ok=True); failed = []
    for b in list(boards(bf))[shard::shards]:
        t = b['target']
        for options in ('USE_RACE_PRO USE_LED_STRIP', 'USE_RACE_PRO'): # small chips may have no room for LEDs
            shutil.rmtree(bf / 'obj', ignore_errors=True)
            r = subprocess.run(['make', 'CONFIG=' + t, 'OPTIONS=' + options, '-j4'], cwd=bf, capture_output=True, text=True)
            if r.returncode == 0: break
        try:
            assert r.returncode == 0, (r.stdout + r.stderr)[-400:]
            b['leds'] = 'LED' in options; print('ok  ', t, pack(bf, b, out, t), options, flush=True)
        except Exception as e:
            (out / (t + '.bin')).unlink(missing_ok=True); failed.append(t); print('FAIL', t, str(e)[-400:], flush=True)
    print(len(failed), 'failed:', *failed)

def index(out):
    rows = [json.loads(f.read_text()) for f in sorted(out.glob('*.json')) if f.name != 'index.json']
    assert rows; (out / 'index.json').write_text('[\n' + ',\n'.join(json.dumps(r) for r in rows) + '\n]\n'); print(len(rows), 'boards')
    for f in out.glob('*.json'):
        if f.name != 'index.json': f.unlink()

if __name__ == '__main__':
    a = sys.argv
    if a[1] == 'build': build(pathlib.Path(a[2]).resolve(), pathlib.Path(a[3]).resolve(), int(a[4]), int(a[5]))
    else: index(pathlib.Path(a[2]))
