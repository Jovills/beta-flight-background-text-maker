{
const $ = id => document.getElementById(id), clone = o => JSON.parse(JSON.stringify(o)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const root = document.documentElement, STORE = 'bf-text-maker-1', BOARD = 'bf-text-maker-board';

// par: width of an OSD pixel compared with its height, once the goggles have stretched the picture to 4:3. tall: height of the big text, alone and beside a picture
const SYSTEMS = {
  hdz: { cols: 50, rows: 18, W: 24, H: 36, view: [1280, 720], at: [40, 36], zoom: 1, ratio: 16 / 9, par: 1, mono: false, tall: [5, 4] },
  pal: { cols: 30, rows: 16, W: 12, H: 18, view: [1080, 864], at: [0, 0], zoom: 3, ratio: 4 / 3, par: 16 / 15, mono: true, tall: [4, 2.6] },
  ntsc: { cols: 30, rows: 13, W: 12, H: 18, view: [1080, 702], at: [0, 0], zoom: 3, ratio: 4 / 3, par: 13 / 15, mono: true, tall: [3.6, 2.4] },
};
// Readings that can be switched on: name, line on the screen, shorter line for analog
const INFO = {
  PILOT: ['Pilot name', '{PILOT}'], VTX: ['Video channel', 'CHANNEL {VTX}'], THR: ['Throttle limit', 'THR LIMIT {THR}', 'THR {THR}'], MOTOR: ['Motor limit', 'MOTOR LIMIT {MOTOR}', 'MOTOR {MOTOR}'], RPM: ['RPM limit', 'RPM LIMIT {RPM}', 'RPM {RPM}'],
  KV: ['Motor KV and poles', '{KV} KV {POLES} POLES', '{KV}KV {POLES}P'], CELL: ['Voltage per cell', '{CELL}V PER CELL', '{CELL}V CELL'], VBAT: ['Battery voltage', '{90}{VBAT}V'], PID: ['Profiles', 'PID {PID} RATES {RATE}', 'PID {PID} RATE {RATE}'], VER: ['Betaflight version', 'BETAFLIGHT {VER}', 'BF {VER}'],
};
// What the drone can build with: characters that every Betaflight font has
const BRICKS = [['8B', 'Solid bars'], ['90', 'Batteries'], ['97', 'Skulls'], ['9C', 'Drones'], ['68', 'Arrows'], ['23', 'Hash signs']];
const RAILS = [['', 'No frame'], ['8B', 'Solid bars'], ['3D', 'Speed lines'], ['2F', 'Stripes'], ['64', 'Arrows'], ['9C', 'Drones'], ['90', 'Batteries'], ['97', 'Skulls']];
// sym and rail are for everyone, the lettering, colours and kind for full colour and analog
const PRESETS = [
  { id: 'race', name: 'Race day', sym: '8B', rail: '3D', info: ['THR', 'MOTOR', 'RPM', 'VBAT'], font: 'Russo One', fill: '#ffffff', edge: '#10201e', kind: 'check', a: '#ffffff', b: '#10201e' },
  { id: 'club', name: 'Line art', sym: '--', rail: '', info: [], art: 'bot', sticks: true, font: 'small', fill: '#ffffff', edge: '#10201e', kind: 'none', a: '#ffffff', b: '#10201e' },
  { id: 'power', name: 'Power', sym: '90', rail: '90', info: ['CELL', 'VBAT'], font: 'Black Ops One', fill: '#7dff5a', edge: '#0c2a10', kind: 'hazard', a: '#7dff5a', b: '#0c2a10' },
  { id: 'skulls', name: 'Skulls', sym: '97', rail: '97', info: ['VBAT'], font: 'Permanent Marker', fill: '#ff4a38', edge: '#1c0906', kind: 'hazard', a: '#ff4a38', b: '#1c0906' },
  { id: 'swarm', name: 'Swarm', sym: '9C', rail: '64', info: ['VTX', 'VBAT'], font: 'Racing Sans One', fill: '#ffd21f', edge: '#221a02', kind: 'speed', a: '#ffd21f', b: '#221a02' },
  { id: 'letters', name: 'Letters', sym: '00', rail: '2F', info: ['VBAT'], font: 'Press Start 2P', fill: '#ffffff', edge: '#10201e', kind: 'speed', a: '#ffffff', b: '#10201e' },
  { id: 'volts', name: 'Big battery', from: 'VBAT', sym: '8B', rail: '8B', info: ['CELL', 'THR'], font: 'blocks', fill: '#ffffff', edge: '#10201e', kind: 'speed', a: '#7dff5a', b: '#0c2a10' },
  { id: 'check', name: 'Tech check', sym: '8B', slim: true, rail: '', info: ['THR', 'MOTOR', 'RPM', 'KV', 'VBAT', 'VER'], font: 'Russo One', fill: '#ffffff', edge: '#10201e', kind: 'none', a: '#ffffff', b: '#10201e' },
  { id: 'clean', name: 'Clean', sym: '8B', rail: '', info: [], font: 'Bungee', fill: '#ffffff', edge: '#10201e', kind: 'none', a: '#ffffff', b: '#10201e' },
];
const code = s => parseInt(s, 16) || 0;
const images = {}; // id: { url, c (canvas) }

// ---- the design. lines: { id: T for typed text, NAME, or a reading, text, x, y, mid: x is the middle, moved: placed by hand }
let state, sel = null, result = null, fonts = null, sys = SYSTEMS.hdz, crowded = false;
const newPicture = id => ({ id, x: sys.cols / 2, y: sys.rows / 2, w: 10, angle: 0, flip: false, look: 'auto', cut: false, invert: false, light: 0, punch: 0, level: 128, dots: false, rim: true, sym: 'match', word: '', moved: false });
function start0(video = 'hdz', reach = 'all') {
  sys = SYSTEMS[video]; state = { v: 1, video, reach, preset: '', font: 'betaflight', always: false, osd: false, turn: 0, paint: '', sticks: { on: false, y: 12 }, frame: { sym: '', kind: 'none', a: '#ffffff', b: '#10201e' }, pic: null, big: { text: 'RACE', from: '', sym: '8B', wide: true, narrow: false, font: 'Russo One', fill: '#ffffff', edge: '#10201e', grow: 1, angle: 0, x: sys.cols / 2, y: 5, h: 5, moved: false }, lines: [{ id: 'T', text: 'TYPE ANYTHING YOU LIKE', x: 0, y: 0, mid: true }] };
  dress(PRESETS[0]); arrange();
}
// A real picture, lettering and sideways text need a font of your own. Analog always has that: the drone draws it into the video
const full = () => sys.mono || state.reach === 'mine', turnNow = () => full() ? state.turn : 0, frameOn = () => full() ? state.frame.kind !== 'none' : !!state.frame.sym;
// The big text can also be an ordinary line of small letters
const plain = () => full() ? state.big.font === 'small' : state.big.sym === '--';
const nameText = () => state.big.from === 'CRAFT' ? '{CRAFT}' : state.big.from === 'VBAT' ? '{VBAT}V' : state.big.text.trim();
const bigShown = () => plain() ? '' : state.big.from === 'CRAFT' ? '{CRAFT}' : state.big.from === 'VBAT' ? '{VBAT}V' : state.big.text.trim();
// Block letters: the drone draws them itself, so they can follow a reading. Otherwise the big text is part of the picture
const live = () => !full() || plain() || state.big.font === 'blocks' || /\{\w+\}/.test(bigShown());
const bigNow = () => ({ x: clamp(Math.round(state.big.x), 0, sys.cols - 1), y: clamp(Math.round(state.big.y - 2.5), 0, sys.rows - 5), mid: true, scale: state.big.wide && !state.big.narrow ? 2 : 1, sym: code(state.big.sym), text: live() ? typed(tidy(bigShown()).slice(0, 24), 24) : '', sticks: state.sticks.on ? state.sticks.y : -1 });
const linesNow = () => state.lines.map(l => ({ ...l, text: typed(l.text.trim(), LINE_LEN) })).filter(l => l.text).slice(0, LINES);
const lengthOf = l => formatLine(typed(l.text.trim(), LINE_LEN)).length;
const glyphs = () => turnNow() ? charactersIn(state.lines).slice(0, 48) : '', budget = () => TILES - glyphs().length;
const tidy = t => t.replace(/[^\x20-\x7E]/g, '');

const infoLine = id => ({ id, text: (sys.mono && INFO[id][2]) || INFO[id][1], x: 0, y: 0, mid: true });
const isInfo = l => l.id in INFO;
// Keeps the lines in order: the name, what was typed, then the readings. ids: the readings to show
function setLines({ rows, ids }) {
  const old = state.lines, typedOld = old.filter(l => l.id === 'T'), b = state.big, name = plain() ? nameText() : b.from === 'VBAT' && b.text.trim();
  state.lines = [
    ...name ? [{ x: 0, y: 0, mid: true, ...old.find(l => l.id === 'NAME'), id: 'NAME', text: tidy(name) }] : [],
    ...rows ? rows.slice(0, LINES).map((t, i) => ({ x: 0, y: 0, mid: true, ...typedOld[i], id: 'T', text: tidy(t).slice(0, LINE_LEN) })) : typedOld,
    ...ids ? Object.keys(INFO).filter(id => ids.includes(id)).map(id => old.find(l => l.id === id) || infoLine(id)) : old.filter(isInfo),
  ];
}
// Pixel art is a picture that comes with the page. For everyone, the drone shows its characters one by one
const artOf = p => p && p.id.startsWith('art-') ? ART[p.id.slice(4)] : null, artNow = () => { const a = artOf(state.pic); return full() && !a?.line ? null : a; };
function dress(p) {
  const { big } = state; state.preset = p.id; Object.assign(big, { sym: p.sym, wide: !p.slim, from: p.from || (big.from === 'CRAFT' ? 'CRAFT' : ''), font: p.font, fill: p.fill, edge: p.edge, grow: 1, angle: 0 });
  state.frame = { sym: p.rail, kind: p.kind, a: p.a, b: p.b }; state.turn = 0; state.sticks.on = !!p.sticks && sys.rows > 13;
  // A preset can bring pixel art along. It leaves with the preset, unless it was picked by hand
  if (p.art && (!state.pic || artOf(state.pic) && !artOf(state.pic).line)) state.pic = { ...newPicture('art-' + p.art), sym: 'art', loan: true }; else if (!p.art && state.pic?.loan) state.pic = null;
  unmove(); setLines({ ids: artOf(state.pic) ? [] : p.info });
}
const unmove = () => { state.big.moved = false; state.lines.forEach(l => { l.moved = false; }); if (state.pic) state.pic.moved = false; }, anyMoved = () => state.big.moved || state.lines.some(l => l.moved) || !!state.pic?.moved;

// Width of real lettering in cells, for every row of height
const ruler = document.createElement('canvas').getContext('2d');
const spread = () => { ruler.font = `100px "${state.big.font}", Impact, sans-serif`; return (ruler.measureText(state.big.text.trim()).width + 17) / 100 * sys.H / sys.W / sys.par; };
// Puts everything in its place that was not moved by hand
function arrange() {
  const { cols, rows, tall } = sys, b = state.big, edge = frameOn() ? 1 : 0, shown = !!bigShown(), blocks = live(), art = !!state.pic && !state.pic.moved && artOf(state.pic), beside = !art && !!state.pic && !state.pic.moved;
  while (state.lines.length && state.lines.at(-1).id === 'T' && !state.lines.at(-1).text && state.lines.filter(l => l.id === 'T').length > 1 && document.activeElement !== $('small')) state.lines.pop();
  const free = turnNow() ? [] : state.lines.filter(l => !l.moved), widest = Math.max(0, ...free.map(lengthOf)), room = Math.floor(cols * .46), side = beside && widest <= room;
  // The big text joins the column next to the picture if it is narrow enough. Otherwise it goes on top
  const slim = shown && blocks ? bigText({ ...bigNow(), scale: 1 }, cols, rows).width + 2 : 0; b.narrow = side && slim <= room;
  if (shown && !blocks && !b.moved) b.h = Math.max(.8, Math.min(tall[side ? 1 : 0] * b.grow, (side ? room : cols - 2) / spread())); else if (!blocks && b.moved) b.h = clamp(b.h, .8, 9);
  const inside = b.narrow || !blocks, column = Math.max(widest, !shown || b.moved || !inside ? 0 : blocks ? slim : Math.min(room, b.h * spread())), mid = side ? clamp(cols - 1 - Math.ceil(column / 2), cols >> 1, Math.round(cols * .8)) : cols >> 1;
  // From top to bottom. As small letters, the name goes above the pixel art and the other text below it
  const line = l => { l.mid = true; l.x = mid; l.y = Math.min(y++, rows - 1); }, texts = list => ({ n: list.length, put: () => list.forEach(line) }), typedOnes = free.filter(l => !isInfo(l)), names = art && plain() ? typedOnes.filter(l => l.id === 'NAME') : [];
  const parts = [{ n: shown && !b.moved ? blocks ? 5 : Math.ceil(b.h) : 0, put: n => { b.x = side && inside ? mid : cols / 2; b.y = y + n / 2; y += n; } }, texts(names.length ? names : typedOnes), { n: art ? art.line || !sys.mono ? art.rows.length : 7 : 0, put: n => { const p = state.pic, w = art.rows[0].length; if (full() && !art.line) n = clamp(n + space - need, 3, n); p.w = full() && !art.line ? n * w / art.rows.length * sys.H / sys.W / sys.par / 1.5 : w; p.x = cols / 2; p.y = y + n / 2; y += n; } }, texts(names.length ? typedOnes.filter(l => l.id !== 'NAME') : []), texts(free.filter(isInfo)), { n: state.sticks.on ? 5 : 0, put: n => { state.sticks.y = clamp(y, 0, rows - n); y += n; } }].filter(p => p.n);
  const need = parts.reduce((a, p) => a + p.n, 0), space = rows - 2 * edge; let gaps = clamp(space - need, 0, parts.length - 1), y = edge + Math.max(0, Math.floor((space - need - gaps) / 2)); for (const p of parts) { p.put(p.n); if (gaps > 0) { gaps--; y++; } }
  // Too much for the radio link: first narrower letters, then no frame
  state.frame.off = false; if (artNow()) { const fits = () => linkLoad(perRow(screenCodes(lettersOnly().base, cols, rows, linesNow(), 0, '', undefined, bigNow()), cols, rows)).ok; if (!fits()) b.narrow = true; if (!fits()) state.frame.off = true; }
  crowded = need > space && !(art && full() && !art.line); if (beside) fitPicture();
}
// Gives the picture the largest free place
function fitPicture() {
  const p = state.pic, im = images[p.id]; if (!im?.c) return; const c = cutOut(im, p.cut), wide = c.width / c.height * sys.H / sys.W / sys.par; // cells of width per row of height
  let [l, t, r, b] = freeSpace(); if (r - l < 8 || b - t < 5) [l, t, r, b] = [1, 1, sys.cols - 1, sys.rows - 1];
  p.w = clamp(Math.floor(Math.min(r - l - .5, (b - t - .3) * wide) * 4) / 4, 3, sys.cols); p.x = (l + r) / 2; p.y = (t + b) / 2; if (!sys.mono && !fitsScreen(p.w)) p.w = Math.min(p.w, largest(fitsScreen));
}

// ---- picture handling
const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const pen = c => c.getContext('2d', { willReadFrequently: true });
async function ready(id) {
  const im = images[id]; if (!im || im.c) return im; const el = new Image(); el.src = im.url; await el.decode();
  const k = Math.min(1, 1128 / Math.max(el.naturalWidth, el.naturalHeight)); im.c = newCanvas(el.naturalWidth * k, el.naturalHeight * k); pen(im.c).drawImage(el, 0, 0, im.c.width, im.c.height); return im;
}
// Removes a plain background, starting from the edges, then trims what is empty
function cutOut(im, cut) {
  const key = cut ? 'cutC' : 'fullC'; if (im[key]) return im[key];
  const { width: w, height: h } = im.c, d = pen(im.c).getImageData(0, 0, w, h), p = d.data;
  if (cut) {
    const corner = [0, w - 1, (h - 1) * w, h * w - 1].map(i => [p[i * 4], p[i * 4 + 1], p[i * 4 + 2], p[i * 4 + 3]]).filter(c => c[3] > 200), seen = new Uint8Array(w * h), todo = [];
    const like = i => corner.some(c => Math.max(Math.abs(c[0] - p[i * 4]), Math.abs(c[1] - p[i * 4 + 1]), Math.abs(c[2] - p[i * 4 + 2])) < 42);
    const visit = i => { if (!seen[i] && p[i * 4 + 3] && like(i)) { seen[i] = 1; todo.push(i); } };
    for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); } for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
    while (todo.length) { const i = todo.pop(), x = i % w; p[i * 4 + 3] = 0; if (x) visit(i - 1); if (x < w - 1) visit(i + 1); if (i >= w) visit(i - w); if (i < w * (h - 1)) visit(i + w); }
  }
  let a = w, b = -1, t = h, u = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3] > 40) { a = Math.min(a, x); b = Math.max(b, x); t = Math.min(t, y); u = Math.max(u, y); }
  if (b < 0) return im[key] = im.c; // nothing left: show it as it was
  const c = newCanvas(b - a + 1, u - t + 1); pen(c).putImageData(d, -a, -t); return im[key] = c;
}

// Is the edge of a picture one plain colour? Is it a dark logo? Which brightness splits it best into black and white (Otsu)?
function study(im) {
  const { width: w, height: h } = im.c, p = pen(im.c).getImageData(0, 0, w, h).data, edge = []; for (let x = 0; x < w; x += 2) edge.push(x, (h - 1) * w + x); for (let y = 0; y < h; y += 2) edge.push(y * w, y * w + w - 1);
  const c = [0, 1, 2].map(k => { const v = edge.map(i => p[i * 4 + k]).sort((a, b) => a - b); return v[v.length >> 1]; }), plain = edge.filter(i => p[i * 4 + 3] > 200 && c.every((v, k) => Math.abs(v - p[i * 4 + k]) < 34)).length / edge.length > .93;
  const hist = new Float64Array(256); let all = 0, sum = 0; for (let i = 0; i < p.length; i += 16) { if (p[i + 3] < 128 || plain && c.every((v, k) => Math.abs(v - p[i + k]) < 34)) continue; const l = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11 | 0; hist[l]++; all++; sum += l; }
  let gone = 0; for (let i = 3; i < p.length; i += 16) if (p[i] < 128) gone++;
  let best = -1, level = 128, n = 0, s = 0; for (let t = 0; t < 255; t++) { n += hist[t]; s += t * hist[t]; if (!n || n === all) continue; const v = n * (all - n) * (s / n - (sum - s) / (all - n)) ** 2; if (v > best) { best = v; level = t + 1; } }
  return { plain, level: clamp(level, 40, 215), dark: sum / (all || 1) < 95 && (plain || gone * 64 > p.length * 2) };
}

// ---- layers: RGBA of the whole screen at a given cell size
const cache = {};
let bigBox = [0, 0];
const draw = {
  frame(g, W, H) {
    const { kind } = state.frame, [a, b] = sys.mono ? ['#fff', '#000'] : [state.frame.a, state.frame.b], n = Math.min(sys.cols, 48); if (kind === 'none') return false;
    g.translate((sys.cols - n) / 2 * W, 0); // the goggles drop rows that use all 50 columns
    for (const row of [0, sys.rows - 1]) {
      const y0 = row * H; g.fillStyle = b; g.fillRect(0, y0, n * W, H); g.fillStyle = a; g.save(); g.beginPath(); g.rect(0, y0, n * W, H); g.clip();
      if (kind === 'check') for (let i = 0; i < n * 2; i++) for (let j = 0; j < 3; j++) { if (i + j & 1) g.fillRect(i * W / 2, y0 + j * H / 3, W / 2, H / 3); }
      if (kind === 'hazard') for (let k = -1; k <= n; k++) { g.beginPath(); g.moveTo(k * W, y0 + H); g.lineTo((k + .5) * W, y0 + H); g.lineTo((k + 1.5) * W, y0); g.lineTo((k + 1) * W, y0); g.fill(); }
      if (kind === 'speed') for (const [y, t] of [[1, 3], [6, 2], [10, 1]]) g.fillRect(0, y0 + y * H / 12, n * W, t * H / 12);
      g.restore();
    }
  },
  pic(g, W, H) {
    if (artNow()) return false; // made of letters
    const p = state.pic, im = p && images[p.id]; if (!im?.c) return false;
    const c = cutOut(im, p.cut), w = p.w * W * sys.par;
    g.translate(p.x * W, p.y * H); g.scale(1 / sys.par, 1); g.rotate(p.angle * Math.PI / 180); if (p.flip) g.scale(-1, 1);
    g.imageSmoothingQuality = 'high'; g.drawImage(c, -w / 2, -w / 2 * c.height / c.width, w, w * c.height / c.width);
  },
  big(g, W, H) {
    const b = state.big, text = b.text.trim(), [fill, edge] = sys.mono ? ['#fff', '#000'] : [b.fill, b.edge]; if (live() || !text) return false; const size = b.h * H;
    g.translate(b.x * W, b.y * H); g.scale(1 / sys.par, 1); g.rotate(b.angle * Math.PI / 180);
    g.font = `${size}px "${b.font}", Impact, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size * .17;
    const m = g.measureText(text), mid = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; bigBox = [(m.width + g.lineWidth) / H, (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + g.lineWidth) / H];
    g.strokeStyle = edge; g.strokeText(text, 0, mid); g.fillStyle = fill; g.fillText(text, 0, mid);
  },
};
function layer(kind, W, H) {
  const key = JSON.stringify([state[kind], state.video, state.reach]), slot = kind + W; if (cache[slot]?.key === key) return cache[slot].px;
  const c = newCanvas(sys.cols * W, sys.rows * H), g = pen(c); let px = null;
  if (draw[kind](g, W, H) !== false) {
    px = g.getImageData(0, 0, c.width, c.height).data;
    if (kind === 'pic') { const { light, punch, invert } = state.pic; if (light || punch || invert) { const k = punch > 0 ? 1 + punch / 40 : 1 + punch / 110, t = new Uint8ClampedArray(256).map((_, i) => ((invert ? 255 - i : i) - 128) * k + 128 + light * 1.2); for (let i = 0; i < px.length; i += 4) { px[i] = t[px[i]]; px[i + 1] = t[px[i + 1]]; px[i + 2] = t[px[i + 2]]; } } }
  }
  cache[slot] = { key, px }; return px;
}
const spec = (W = sys.W, H = sys.H, extra) => ({ cols: sys.cols, rows: sys.rows, W, H, frame: layer('frame', W, H), pic: layer('pic', W, H), big: layer('big', W, H), look: state.pic?.look || 'smooth', mono: sys.mono, level: state.pic?.level ?? 128, dots: !!state.pic?.dots, rim: state.pic?.rim ?? true, ...extra });

// ---- the worker, or the page itself if there is none
let worker = null, nextId = 1; const waiting = new Map();
try {
  const one = $('worker.js'), w = new Worker(one ? URL.createObjectURL(new Blob([$('core.js').textContent, '\n', one.textContent], { type: 'text/javascript' })) : 'worker.js');
  w.onmessage = ({ data }) => { if (data.id === 0) worker = w; else { waiting.get(data.id)?.(data.out); waiting.delete(data.id); } }; w.onerror = e => { e.preventDefault?.(); worker = null; }; w.postMessage({ id: 0, op: 'hello' });
} catch { /* the page does the work */ }
function ask(op, data) {
  if (worker) return new Promise(ok => { waiting.set(nextId, ok); worker.postMessage({ id: nextId++, op, ...data }); });
  const tiles = (b, m) => m.map(c => drawTile(b.px, data.s.cols, data.s.W, data.s.H, c));
  return new Promise(ok => setTimeout(() => { if (op === 'draw') return ok(tiles(buildScreen(data.s), data.members)); const r = fitScreen(data.s, data.budget); ok({ ...r, px: null, tiles: tiles(r, r.members) }); }));
}
// Data files are part of the page if it is one single file
const load1 = async name => { const e = $(name); return e ? JSON.parse(e.textContent) : (await fetch(name)).json(); };

// ---- letters as RGBA, kept per system and font
const letterSets = {}, mine = {}; // mine: the imported font. mono, hd and fhd are the pixels of all 256 characters
const slotOf = kind => { const f = kind === 'mono' || full() ? state.font : 'betaflight'; return `${kind}-${f === 'own' && !mine[kind] && !mine.mono ? 'betaflight' : f}`; };
const monoRaw = f => { const b = inflate(fromBase64(fonts.mcm[f]), 160 * 54), raw = new Uint8Array(160 * 216); for (let i = 0; i < b.length; i++) for (let k = 0; k < 4; k++) raw[i * 4 + k] = b[i] >> (6 - 2 * k) & 3; return raw; };
function letters(kind = sys.mono ? 'mono' : 'hd') { // { W, H, n, raw, clear }
  let slot = slotOf(kind); if (kind === 'mono' && slot === 'mono-own' && !mine.mono) slot = 'mono-betaflight'; if (letterSets[slot]) return letterSets[slot];
  const f = slot.slice(kind.length + 1); let set;
  if (kind === 'mono') set = { W: 12, H: 18, n: 1, raw: f === 'own' ? mine.mono.subarray(0, 160 * 216) : monoRaw(f), clear: 1, blank: (f, i) => f[i] & 1 };
  else {
    const [W, H] = kind === 'hd' ? [24, 36] : [36, 54], n = W * H * 3; let raw = f === 'own' && mine[kind] ? mine[kind].subarray(0, 160 * n) : inflate(fromBase64(fonts[kind]), 160 * n);
    if (f !== 'betaflight' && !(f === 'own' && mine[kind])) { // letters of an analog font, two or three times as big. The coloured symbols stay
      const from = f === 'own' ? mine.mono : monoRaw(f), z = W / 12; for (let c = 0x20; c < 0x60; c++) if (c !== 0x24) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = from[c * 216 + (y / z | 0) * 12 + (x / z | 0)]; raw.fill(v & 1 ? KEY : v * 127.5, c * n + (y * W + x) * 3, c * n + (y * W + x) * 3 + 3); }
    }
    set = { W, H, n: 3, raw, clear: KEY, blank: (f, i) => f[i] === KEY && f[i + 1] === KEY && f[i + 2] === KEY };
  }
  set.middle = lettersBox(set.raw, set.W, set.H, set.n, set.blank); set.seen = new Map(); return letterSets[slot] = set;
}
const letterRaw = (set, code, turn) => turn ? turnGlyph(set.raw, code, set.W, set.H, set.n, turn, set.middle, set.clear) : set.raw.subarray(code * set.W * set.H * set.n, (code + 1) * set.W * set.H * set.n);
function letterRGBA(set, code, turn) {
  const key = turn + ':' + code; if (set.seen.has(key)) return set.seen.get(key);
  const r = letterRaw(set, code, turn), out = new Uint8Array(set.W * set.H * 4);
  for (let i = 0; i < set.W * set.H; i++) if (set.n === 1) { if (!(r[i] & 1)) { out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = r[i] ? 255 : 0; out[i * 4 + 3] = 255; } } else if (!set.blank(r, i * 3)) { out[i * 4] = r[i * 3]; out[i * 4 + 1] = r[i * 3 + 1]; out[i * 4 + 2] = r[i * 3 + 2]; out[i * 4 + 3] = 255; }
  set.seen.set(key, out); return out;
}

// ---- what the camera would show
const scenes = {};
function scene(mono) {
  if (scenes[mono]) return scenes[mono];
  const [w, h] = mono ? [960, 720] : [1280, 720], c = newCanvas(w, h), g = c.getContext('2d'); g.save(); g.translate(w / 2, h / 2); g.rotate(-.045); g.scale(1.12, 1.12); g.translate(-w / 2, -h / 2);
  const fade = (y0, y1, a, b) => { const f = g.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, a); f.addColorStop(1, b); return f; };
  g.fillStyle = fade(0, 400, '#2f87c9', '#cbe9f4'); g.fillRect(-80, -80, w + 160, 520);
  g.fillStyle = '#ffffffd9'; for (const [x, y, r] of [[.12, 120, 34], [.16, 104, 46], [.21, 122, 32], [.7, 70, 30], [.745, 56, 42], [.79, 74, 28], [.93, 190, 26], [.96, 182, 32]]) { g.beginPath(); g.ellipse(x * w, y, r * 1.7, r * .72, 0, 0, 7); g.fill(); }
  g.fillStyle = '#8fb6c4'; g.beginPath(); g.moveTo(-80, 430); for (let i = 0; i <= 12; i++) g.quadraticCurveTo((i - .5) / 12 * w, 330 + (i * 37 % 60), i / 12 * w + 20, 368 + (i * 53 % 34)); g.lineTo(w + 80, 430); g.fill();
  g.fillStyle = '#2f6b45'; for (let i = -2; i < 46; i++) { g.beginPath(); g.ellipse(i / 44 * w, 414, 26, 22 + (i * 29 % 23), 0, 0, 7); g.fill(); }
  g.fillStyle = fade(410, 760, '#7fb84e', '#3f8a35'); g.fillRect(-80, 412, w + 160, 420);
  g.fillStyle = '#ffffff1c'; for (let i = -9; i < 10; i += 2) { g.beginPath(); g.moveTo(w / 2 + i * 26, 412); g.lineTo(w / 2 + (i + 1) * 26, 412); g.lineTo(w / 2 + (i + 1) * 260, 830); g.lineTo(w / 2 + i * 260, 830); g.fill(); }
  const gate = (x, y, s, col) => { g.fillStyle = '#0003'; g.beginPath(); g.ellipse(x, y + 2, s * .8, s * .07, 0, 0, 7); g.fill(); g.lineWidth = s * .15; g.strokeStyle = col; g.lineJoin = 'miter'; g.strokeRect(x - s * .62, y - s * 1.28, s * 1.24, s * 1.28); g.strokeStyle = '#fff'; g.lineWidth = s * .035; g.setLineDash([s * .16, s * .12]); g.strokeRect(x - s * .62, y - s * 1.28, s * 1.24, s * 1.28); g.setLineDash([]); };
  gate(w * .33, 452, 44, '#ffd21f'); gate(w * .8, 640, 190, '#f0472a');
  g.strokeStyle = '#444'; g.lineWidth = 6; g.beginPath(); g.moveTo(w * .1, 600); g.lineTo(w * .1, 330); g.stroke(); g.fillStyle = '#12b3a4'; g.beginPath(); g.moveTo(w * .1, 330); g.quadraticCurveTo(w * .19, 350, w * .16, 420); g.quadraticCurveTo(w * .14, 500, w * .1, 540); g.fill();
  g.restore();
  if (mono) { g.fillStyle = '#7f8c8a40'; g.fillRect(0, 0, w, h); g.fillStyle = '#00000022'; for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 2); let r = 7; g.fillStyle = '#ffffff30'; for (let i = 0; i < 900; i++) { r = r * 16807 % 2147483647; const x = r % w; r = r * 16807 % 2147483647; g.fillRect(x, r % h, 9, 1.5); } }
  return scenes[mono] = c;
}

// ---- drawing the view
const view = $('view'), vg = view.getContext('2d');
let sheet = null;
const codesNow = () => screenCodes(result?.base || new Uint8Array(sys.cols * sys.rows), sys.cols, sys.rows, linesNow(), turnNow(), glyphs(), undefined, bigNow());
function boxes() { // [left, top, right, bottom] in cells
  const around = (x, y, wu, hu, angle) => { const a = angle * Math.PI / 180, bw = Math.abs(wu * Math.cos(a)) + Math.abs(hu * Math.sin(a)), bh = Math.abs(wu * Math.sin(a)) + Math.abs(hu * Math.cos(a)), hx = bw / sys.par / sys.W / 2, hy = bh / sys.H / 2; return [x - hx, y - hy, x + hx, y + hy]; };
  const out = { lines: state.lines.map(l => { const n = lengthOf(l); if (!n) return null; const [dx, dy] = STEP[turnNow()], [x0, y0] = lineStart(l, n, turnNow()), x = x0 + dx * (n - 1), y = y0 + dy * (n - 1); return [Math.min(x0, x), Math.min(y0, y), Math.max(x0, x) + 1, Math.max(y0, y) + 1]; }) }, p = state.pic, im = p && images[p.id];
  if (im?.c) { const c = cutOut(im, p.cut), w = p.w * sys.W * sys.par; out.pic = around(p.x, p.y, w, w * c.height / c.width, p.angle); }
  if (live()) { const b = bigNow(), { cells } = bigText(b, sys.cols, sys.rows); if (cells.length) out.big = [Math.min(...cells.map(c => c[0])), b.y, Math.max(...cells.map(c => c[0])) + 1, b.y + 5]; } else if (state.big.text.trim()) out.big = around(state.big.x, state.big.y, bigBox[0] * sys.H, bigBox[1] * sys.H, state.big.angle);
  return out;
}
const boxOf = (b, s) => typeof s === 'number' ? b.lines[s] : b[s];
function paint() {
  const [vw, vh] = sys.view; if (view.width !== vw || view.height !== vh) { view.width = vw; view.height = vh; } root.style.setProperty('--ratio', sys.ratio);
  vg.imageSmoothingEnabled = true; vg.drawImage(scene(sys.mono), 0, 0, vw, vh);
  if (!fonts) return;
  const { cols, rows, W, H } = sys, w = cols * W, h = rows * H, codes = codesNow(), set = letters(), g = glyphs();
  if (!sheet || sheet.width !== w || sheet.height !== h) sheet = newCanvas(w, h);
  const im = new ImageData(w, h), out = im.data;
  codes.forEach((code, i) => {
    if (!code || code === 32) return; const t = code - TILE_BASE, px = t < 0 ? letterRGBA(set, code, 0) : t < (result?.tiles.length || 0) ? result.tiles[t] : g ? letterRGBA(set, g.charCodeAt(0xFF - code), turnNow()) : null;
    if (!px) return; const x0 = i % cols * W, y0 = (i / cols | 0) * H; for (let y = 0; y < H; y++) out.set(px.subarray(y * W * 4, (y + 1) * W * 4), ((y0 + y) * w + x0) * 4);
  });
  sheet.getContext('2d').putImageData(im, 0, 0);
  vg.imageSmoothingEnabled = !sys.mono; vg.drawImage(sheet, sys.at[0], sys.at[1], w * sys.zoom, h * sys.zoom);
  const b = sel === null ? null : boxOf(boxes(), sel);
  if (b) { const [x0, y0, x1, y1] = toView(b); vg.lineWidth = 3; vg.strokeStyle = '#fff'; vg.strokeRect(x0, y0, x1 - x0, y1 - y0); vg.setLineDash([10, 8]); vg.strokeStyle = '#d8381a'; vg.strokeRect(x0, y0, x1 - x0, y1 - y0); vg.setLineDash([]); if (sel === 'pic' && !artNow() || sel === 'big' && !live()) { vg.fillStyle = '#d8381a'; vg.fillRect(x1 - 13, y1 - 13, 26, 26); vg.strokeStyle = '#fff'; vg.strokeRect(x1 - 13, y1 - 13, 26, 26); } }
  paintHand();
}
const toView = b => b.map((v, i) => sys.at[i & 1] + v * (i & 1 ? sys.H : sys.W) * sys.zoom);

// ---- the screen that everybody can see: nothing but standard letters and symbols
// Everything in the font that can be seen
const SYMBOLS = [...Array(0x9F).keys()].map(i => i + 1).filter(c => ![0x12, 0x20, 0x72, 0x74, 0x79].includes(c));
const UNITS = [0x06, 0x07, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x1E, 0x1F, 0x24, 0x71, 0x73, 0x7A, 0x7B, 0x7D, 0x7E, 0x7F, 0x99, 0x9A, 0x9D, 0x9E, 0x9F]; // with letters in them, so they look odd in a picture
let inks = null, matched = {};
function lettersOnly() {
  const { cols, rows, W, H } = sys, base = new Uint8Array(cols * rows), rail = state.frame.off ? 0 : code(state.frame.sym), p = state.pic, art = artNow(), px = !art && layer('pic', W, H);
  if (rail) for (const y of [0, rows - 1]) base.fill(rail, y * cols + (rail === BAR ? 2 : 1), (y + 1) * cols - (rail === BAR ? 2 : 1));
  if (px) {
    const word = p.sym === 'word' && tidy(p.word).toUpperCase().replace(/ /g, '') || '@';
    if (p.sym === 'match') inks ||= [[0, lookOf(null, W, H)], ...SYMBOLS.filter(c => !UNITS.includes(c)).map(c => [c, lookOf(letterRGBA(letters('hd'), c, 0), W, H)])];
    const map = p.sym === 'match' ? (matched.key === JSON.stringify(p) ? matched : matched = { key: JSON.stringify(p), map: drawWithSymbols(px, cols, rows, W, H, inks) }).map : drawWithBlocks(px, cols, rows, W, H, p.level, (x, y) => p.sym === 'word' ? word.charCodeAt((x + y) % word.length) : code(p.sym));
    (p.sym === '8B' ? closeBars(map, cols) : map).forEach((c, i) => { if (c) base[i] = c; });
  }
  if (art) drawArt(base, art);
  return { base: addPaint(rail === BAR ? closeBars(base, cols) : base), tiles: [], members: [], unique: 0, look: 'letters' };
}
// The drawing: two hex digits for each of 50 × 18 cells. 00: nothing drawn here, 20: erased, whatever is below
const paintMap = () => { const m = new Uint8Array(PIC_COLS * PIC_ROWS); for (let i = 0; i < state.paint.length / 2; i++) m[i] = parseInt(state.paint.substr(i * 2, 2), 16); return m; };
const savePaint = m => { state.paint = m.some(v => v) ? [...m].map(v => v.toString(16).padStart(2, '0')).join('') : ''; };
function addPaint(base) {
  if (!state.paint) return base; const { cols, rows } = sys, m = paintMap(), own = new Uint8Array(cols * rows); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) own[y * cols + x] = m[y * PIC_COLS + x];
  const ends = closeBars(own.map(v => v === 32 ? 0 : v), cols); // a bar gets a neat end where the next cell is empty
  return own.map((v, i) => v === 32 ? ends[i] : v || base[i] || ends[i]);
}
function drawArt(base, art) {
  const { cols, rows } = sys, p = state.pic;
  { // drawn cell by cell, so it stays exactly as it was made
    const cells = artCells(art, p.sym === 'art' ? 0 : code(p.sym)), x0 = Math.round(p.x - cells[0].length / 2), y0 = Math.round(p.y - cells.length / 2), map = new Uint8Array(cols * rows);
    cells.forEach((r, y) => r.forEach((c, x) => { const X = x0 + x, Y = y0 + y; if (c && X >= 0 && Y >= 0 && X < cols && Y < rows) map[Y * cols + X] = c; })); closeBars(map, cols).forEach((c, i) => { if (c) base[i] = c; });
  }
}

// ---- presets, each drawn with the text of the moment
const small = {};
function smallLetters() { // all characters on one sheet
  const key = slotOf(sys.mono ? 'mono' : 'hd'); if (small[key]) return small[key]; const set = letters(), c = newCanvas(16 * set.W, 10 * set.H), g = c.getContext('2d');
  for (let i = 1; i < 160; i++) g.putImageData(new ImageData(new Uint8ClampedArray(letterRGBA(set, i, 0)), set.W, set.H), i % 16 * set.W, (i / 16 | 0) * set.H); return small[key] = c;
}
function drawLooks() {
  if (!fonts) return; const keep = state, box = bigBox, full0 = crowded;
  PRESETS.forEach((p, n) => {
    const b = $('looks').children[n], c = b.firstChild, w = c.width = 320, h = c.height = Math.round(320 / sys.ratio), g = c.getContext('2d'), k = w / sys.view[0]; b.setAttribute('aria-pressed', keep.preset === p.id);
    state = clone({ ...keep, pic: artOf(keep.pic) ? keep.pic : null }); dress(p); arrange(); g.drawImage(scene(sys.mono), 0, 0, w, h); g.translate(sys.at[0] * k, sys.at[1] * k);
    const { cols, rows } = sys, W = sys.W * k * sys.zoom, H = sys.H * k * sys.zoom, all = smallLetters(), cw = sys.W, ch = sys.H; if (full()) for (const kind of ['frame', ...state.pic ? ['pic'] : [], 'big']) { g.save(); draw[kind](g, W, H); g.restore(); }
    screenCodes(full() ? (() => { const e = new Uint8Array(cols * rows); if (artNow()) drawArt(e, artNow()); return addPaint(e); })() : lettersOnly().base, cols, rows, linesNow(), 0, '', undefined, bigNow()).forEach((v, i) => { if (v && v !== 32 && v < 160) g.drawImage(all, v % 16 * cw, (v / 16 | 0) * ch, cw, ch, i % cols * W, (i / cols | 0) * H, W, H); });
  });
  state = keep; bigBox = box; crowded = full0;
}

// ---- keeping everything up to date
let running = false, again = false, idle = [];
const settled = () => running ? new Promise(ok => idle.push(ok)) : Promise.resolve();
async function refresh() {
  if (!fonts) return; if (running) { again = true; return; } running = true; root.dataset.busy = '1';
  try {
    if (!full()) result = lettersOnly();
    else { const asked = state.video + state.reach, r = await ask('fit', { s: spec(), budget: budget() }); if (asked === state.video + state.reach) { result = { ...r, base: Uint8Array.from(r.map, t => t && TILE_BASE + t - 1) }; if (artNow()) drawArt(result.base, artNow()); result.base = addPaint(result.base); } else again = true; }
  } finally { running = false; }
  if (again) { again = false; paint(); return refresh(); }
  paint(); report(); drawLooks(); delete root.dataset.busy; idle.splice(0).forEach(ok => ok());
}
let blocked = ''; // why there is no file to be had
function report() {
  const load = linkLoad(perRow(codesNow(), sys.cols, sys.rows)), max = budget(), many = full() && result.unique > max; root.dataset.load = Math.round(load.load * 100); root.dataset.tiles = `${result.tiles.length} ${result.unique} ${max} ${result.look}`;
  blocked = sys.mono || load.ok ? '' : load.widest > 49 ? 'One row uses the whole width. The goggles leave such rows out, so make something narrower.' : state.paint ? 'This is too much for the video transmitter. Erase some of it, or make the picture smaller.' : artNow() ? 'This is too much for the video transmitter. Use a shorter name or fewer lines.' : 'This is too much for the video transmitter. Make the picture smaller.';
  $('warn').textContent = blocked; $('note').textContent = blocked ? '' : many ? 'There is more detail than the font can hold, so the picture is simplified.' : sys.mono ? 'Everyone who watches your video sees this.' : full() ? 'Everyone sees the small text. Only goggles with your font see the rest.' : 'Everyone on HDZero sees this.' + (artNow() && state.frame.off && state.frame.sym ? ' The frame is left out, there is no room for it on the radio link.' : '');
  $('get').disabled = $('makeGet').disabled = $('write').disabled = $('copy').disabled = !!blocked; $('cmds').value = blocked ? '' : commands(design()); $('copyState').textContent = '';
}
function design() {
  const map = new Uint8Array(PIC_COLS * PIC_ROWS); result.base.forEach((c, i) => { map[(i / sys.cols | 0) * PIC_COLS + i % sys.cols] = c; });
  return { cols: sys.cols, always: state.always, osd: state.osd, turn: turnNow(), glyphs: glyphs(), big: bigNow(), lines: linesNow(), map };
}

// ---- font files
// The whole analog font: letters, the pieces of the picture and turned letters. One number a pixel: 0 black, 1 see-through, 2 white
function monoFont() {
  const set = letters('mono'), px = state.font === 'own' && mine.mono ? mine.mono.slice() : new Uint8Array(256 * 216).fill(1); px.set(set.raw);
  result.tiles.forEach((t, i) => { for (let k = 0; k < 216; k++) px[(TILE_BASE + i) * 216 + k] = !t[k * 4 + 3] ? 1 : t[k * 4] > 127 ? 2 : 0; }); [...glyphs()].forEach((ch, i) => px.set(letterRaw(set, ch.charCodeAt(0), turnNow()), (0xFF - i) * 216)); return px;
}
// What has to go into the OSD chip for this design. The letters only if they are not Betaflight's own, or if this page has changed them before
const CHIP = 'bf-text-maker-chip';
function chipChars() {
  const px = monoFont(), old = readStore(CHIP), list = []; if (slotOf('mono') !== 'mono-betaflight' || old && old !== 'betaflight') for (let c = 1; c < 160; c++) list.push(c); result.tiles.forEach((_, i) => list.push(TILE_BASE + i)); [...glyphs()].forEach((_, i) => list.push(0xFF - i));
  return [...new Set(list)].map(c => { const b = new Uint8Array(54); for (let i = 0; i < 216; i++) b[i >> 2] |= px[c * 216 + i] << (6 - 2 * (i & 3)); return [c, b]; });
}
async function fontFiles() {
  const g = glyphs(), turned = (set, put) => [...g].forEach((ch, i) => put(0xFF - i, letterRaw(set, ch.charCodeAt(0), turnNow())));
  if (sys.mono) return [['background.mcm', new TextEncoder().encode(buildMcm(monoFont()))]];
  const files = [];
  for (const [kind, W, H, name] of [['hd', 24, 36, 'BTFL_000.bmp'], ['fhd', 36, 54, 'BTFL_FHD_000.bmp']]) {
    const set = letters(kind), all = state.font === 'own' && mine[kind] ? mine[kind].slice() : new Uint8Array(256 * W * H * 3).fill(KEY); all.set(set.raw);
    const tiles = kind === 'hd' ? result.tiles : await ask('draw', { s: spec(W, H, { look: result.look, small: result.small }), members: result.members });
    tiles.forEach((t, i) => { const at = (TILE_BASE + i) * W * H * 3; all.fill(KEY, at, at + W * H * 3); for (let k = 0; k < W * H; k++) if (t[k * 4 + 3]) { all[at + k * 3] = t[k * 4]; all[at + k * 3 + 1] = t[k * 4 + 1]; all[at + k * 3 + 2] = t[k * 4 + 2]; } }); turned(set, (c, r) => all.set(r, c * W * H * 3));
    files.push(['resource/OSD/FC/' + name, buildBmpFont(all, W, H)]);
  }
  return files;
}
const needsFont = () => full() && (result.tiles.length > 0 || glyphs().length > 0 || !(sys.mono ? ['mono'] : ['hd', 'fhd']).every(k => slotOf(k).endsWith('-betaflight')));
const pack = async b => { try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch { return null; } };

// ---- saving files. Inside Claude only some kinds of file can be saved, so a firmware file goes into a ZIP there
const hosted = !!window.claude?.use; let downloads = null; window.claude?.use?.('downloads').then(d => { downloads = d; }, () => {});
async function saveFile(filename, data) {
  if (hosted) { if (!downloads) throw { code: 'unavailable' }; await downloads.save({ filename, data }); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
}
const whyNot = e => e instanceof TypeError || e?.message === 'offline' ? 'Could not get the firmware. Check your internet connection and try again.' : e?.message === 'damaged' ? 'The firmware did not arrive in one piece. Try again in a few minutes.' : e?.code === 'declined' ? 'Not saved.' : hosted ? 'Saving is not possible in this view. Open the page from GitHub or as a file on your computer.' : 'Something went wrong while making the file. Reload the page and try again.';
const sayIn = id => (text, k = '') => { const s = $(id); s.textContent = text; s.dataset.k = k; }, say = sayIn('state'), sayText = say;
// Two kinds of firmware lie next to the source on GitHub: one that is ready for every board, on the branch "firmware" (index.json has
// the names and what is in each file), and the ones that somebody asked for with their own options, on the branch "builds"
const REPO = 'Jovills/beta-flight-background-text-maker', RAW = `https://raw.githubusercontent.com/${REPO}/`, FROM = RAW + 'firmware/', READY = '2026.6.2', MAKE = 'bf-text-maker-build'; let boards = null, menu = null;
let make = { own: false, version: '', radio: '', telemetry: '', osd: '', motor: '', on: [], defines: '' };
async function getBoards() {
  if (boards) return boards; const r = await fetch(FROM + 'index.json'); if (!r.ok) throw Error('offline'); const list = await r.json(), known = new Set(list.map(b => b.target));
  for (const v of menu?.versions || []) for (const b of v.more) if (!known.has(b.target)) { known.add(b.target); list.push({ ...b, only: v.name }); }
  boards = list.sort((a, b) => a.target < b.target ? -1 : 1);
  $('boardList').replaceChildren(...boards.map(b => Object.assign(document.createElement('option'), { value: b.target, label: [b.maker, b.mcu].filter(Boolean).join(', ') }))); return boards;
}
const findBoard = async name => { const n = name.trim().toUpperCase(), all = await getBoards(); return all.find(b => b.target.toUpperCase() === n) || all.find(b => b.board.toUpperCase() === n); };
async function getImage(b, from) {
  const r = await fetch(from + '.bin'); if (!r.ok) throw Error('offline'); const image = inflate(new Uint8Array(await r.arrayBuffer()), b.size); if (crc32(image) !== b.crc) throw Error('damaged'); return image;
}

// ---- firmware with your own options. The same list, options.json, tells the build machine what may be asked for
const rowsOf = k => menu[k].filter(o => !o[2] || o[2].includes(make.version)), choice = k => rowsOf(k).find(o => o[1] === make[k]) || rowsOf(k)[0], ownTelemetry = () => menu.ownTelemetry.includes(make.radio);
const defineList = () => make.defines.split(/[\s,;]+/).map(t => t.replace(/^-D/, '')).filter(Boolean), okDefine = t => /^[A-Za-z_][A-Za-z0-9_]{0,63}(=-?[A-Za-z0-9_.]{1,32})?$/.test(t);
const onNow = () => rowsOf('options').map(o => o[1]).filter(o => make.on.includes(o));
function makeProblem() { // the first thing that stands in the way of this build
  if (!make.own) return ''; const osd = make.osd.split(' '), odd = defineList().find(t => !okDefine(t)), on = onNow();
  return sys.mono && !osd.includes('USE_OSD_SD') ? 'Your screen is for analog video. Choose an OSD type with analog in it.' : !sys.mono && !osd.includes('USE_OSD_HD') ? 'Your screen is for HDZero. Choose an OSD type with digital in it.' : odd ? `“${odd.slice(0, 30)}” is not a custom define. Write NAME or NAME=VALUE, with a space between two of them.` : defineList().length > 20 ? 'That is more than 20 custom defines.' : on.includes('USE_POSITION_HOLD') && !on.includes('USE_GPS') && !on.includes('USE_OPTICALFLOW') ? 'Position hold needs GPS or Optical flow.' : on.includes('USE_FLIGHT_PLAN') && !on.includes('USE_GPS') ? 'Flight plan needs GPS.' : make.version === '2026.12.2' && on.includes('USE_RANGEFINDER') && !on.includes('USE_OPTICALFLOW') ? 'In Betaflight 2026.12.2, Range finder only works together with Optical flow. Switch on both.' : '';
}
async function orderFor(board) {
  const options = [...new Set([make.radio, ownTelemetry() ? '' : make.telemetry, ...make.osd.split(' '), make.motor, ...onNow()].filter(Boolean))].sort(), defines = [...new Set(defineList())].sort();
  const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode([menu.build, make.version, board, options.join(' '), defines.join(' ')].join('|')));
  return { id: [...new Uint8Array(sum)].map(v => v.toString(16).padStart(2, '0')).join('').slice(0, 20), version: make.version, board, options, defines };
}
// null: not built yet. The address changes each time, or an old "not there" would be kept for minutes
async function lookUp(o) {
  const r = await fetch(`${RAW}builds/${o.id}.json?${Date.now()}`, { cache: 'no-store' }); if (r.status === 404) return null; if (!r.ok) throw Error('offline'); const b = await r.json();
  if (b.target !== o.board || b.version !== o.version || String(b.options) !== String(o.options) || String(b.defines) !== String(o.defines)) throw Error('damaged'); return b;
}
const requestLink = o => `https://github.com/${REPO}/issues/new?` + new URLSearchParams({ title: `Build firmware: ${o.board}, Betaflight ${o.version}`, body: `Press the green button below. GitHub then builds this firmware and closes the request by itself, usually within 2 minutes.\n\n\`\`\`json\n${JSON.stringify({ version: o.version, board: o.board, options: o.options, defines: o.defines })}\n\`\`\`\n` });
let watched = null; // the build that the page is looking out for
const stopWaiting = () => { if (watched) { clearTimeout(watched.t); watched = null; } $('order').hidden = true; };
function waitFor(o) {
  stopWaiting(); const w = watched = { o, since: 0, t: 0 }; $('orderLink').href = requestLink(o); $('orderText').textContent = `${o.board} with Betaflight ${o.version} and exactly these options has not been built before, so GitHub has to build it first.`; $('order').hidden = false; $('orderState').textContent = ''; $('orderState').dataset.k = ''; panel(true); $('order').scrollIntoView({ block: 'nearest' });
  $('orderLink').onclick = () => { if (w !== watched) return; w.since ||= Date.now(); clearTimeout(w.t); w.t = setTimeout(look, 4000); tell(); };
  const tell = () => { const m = (Date.now() - w.since) / 60000; $('orderState').textContent = m < 12 ? `Waiting for GitHub${m >= 1 ? `, ${Math.floor(m)} min` : ''}. You can leave this page open and go on designing.` : 'This takes longer than usual. Look at your request on GitHub: it says there if something went wrong.'; };
  const look = async () => {
    if (w !== watched) return; let r = null; try { r = await lookUp(o); } catch { /* no connection for a moment */ } if (w !== watched) return;
    if (!r) { tell(); w.t = setTimeout(look, Date.now() - w.since < 12 * 60000 ? 8000 : 60000); return; }
    stopWaiting(); if (r.error) { panel(true); showMake(r.error); say(r.error, 'err'); } else getFile();
  };
}
async function getFile() {
  if (!$('board').value.trim()) { $('board').focus(); return say(usb ? 'Type the name of your flight controller first, or press Read from drone.' : 'Type the name of your flight controller first.', 'err'); }
  const b = $('get'); b.disabled = true; say('Getting the firmware…');
  try {
    const own = make.own, found = await findBoard($('board').value); if (!found) { $('board').focus(); return say('There is no flight controller with that name. Pick one from the list.', 'err'); }
    const board = found.target; let r = found, from = FROM + board, version = READY;
    if (!own && found.only) { panel(true); return say(`Betaflight ${READY} does not know this flight controller yet. Choose My own build with ${found.only}.`, 'err'); }
    if (own) {
      const bad = makeProblem() || (menu.versions.find(v => v.name === make.version).missing.includes(board) || found.only && found.only !== make.version ? `Betaflight ${make.version} does not have this flight controller. Choose another version.` : ''); if (bad) { panel(true); showMake(bad); return say(bad, 'err'); }
      const o = await orderFor(board); r = await lookUp(o); version = o.version; from = RAW + 'builds/' + o.id;
      if (!r) { say('This build has to be made first.'); return waitFor(o); } if (r.error) { panel(true); showMake(r.error); return say(r.error, 'err'); }
    }
    const image = await getImage(r, from); say('Putting your design in…'); await settled();
    const hex = writeHex(bake(image, design()), r.parts, r.start), name = `betaflight_${version}_${r.mcu}_${board}_${own ? 'own_' : ''}${nameText().replace(/[^A-Za-z0-9-]+/g, ' ').trim().replace(/ /g, '-') || 'text'}`, files = [[name + '.hex', new TextEncoder().encode(hex)], ...needsFont() ? await fontFiles() : []]; let file = name + '.hex', data = files[0][1];
    if (hosted || files.length > 1) { for (const f of files) { const p = await pack(f[1]); if (p) f.push(p); } file = name + '.zip'; data = zip(files); }
    await saveFile(file, data); stopWaiting(); panel(false); say(`Saved ${file}`, 'ok'); $('howFile').textContent = file.endsWith('zip') ? `Your file is ${file}. Unzip it first.` : `Your file is ${file}.`; $('howVersion').textContent = version; how(true);
  } catch (e) { say(whyNot(e), 'err'); } finally { b.disabled = !!blocked; }
}
$('get').onclick = $('makeGet').onclick = getFile;
const panel = on => { $('make').hidden = !on; if (on) { how(false); showMake(); } };
const option = (v, t) => Object.assign(document.createElement('option'), { value: v, textContent: t });
function showMake(problem = makeProblem()) {
  if (!menu) return; document.querySelectorAll('[name=own]').forEach(e => { e.checked = e.value === (make.own ? '1' : '0'); }); $('ownBuild').hidden = !make.own; $('readyBuild').hidden = make.own;
  for (const k of ['version', 'radio', 'telemetry', 'osd', 'motor']) { const rows = k === 'version' ? menu.versions.map(v => [v.name + (v.note ? `, ${v.note}` : ''), v.name]) : rowsOf(k), e = $('m-' + k); if (k !== 'version' && !rows.some(o => o[1] === make[k])) make[k] = rows[0][1]; e.replaceChildren(...rows.map(o => option(o[1], o[0]))); e.value = make[k]; }
  $('m-telemetry').disabled = ownTelemetry(); if (ownTelemetry()) { $('m-telemetry').replaceChildren(option('', 'Comes with the radio')); }
  $('m-options').replaceChildren(...rowsOf('options').map(([name, id]) => { const l = Object.assign(document.createElement('label'), { className: 'tick' }), c = Object.assign(document.createElement('input'), { type: 'checkbox', checked: make.on.includes(id) }); c.dataset.option = id; l.append(c, name); return l; }));
  if ($('m-defines').value !== make.defines) $('m-defines').value = make.defines; $('makeWarn').textContent = problem;
  $('makeBtn').textContent = make.own ? ['Firmware: ' + make.version, make.on.includes('USE_RACE_PRO') && 'Race Pro', choice('osd')[0].toLowerCase() + ' OSD'].filter(Boolean).join(', ') : `Firmware: ${READY}, Race Pro`; SAMPLE.VER = make.own ? make.version : READY;
}
const newMake = () => { stopWaiting(); say(''); writeStore(MAKE, make); showMake(); paint(); };
document.querySelectorAll('[name=own]').forEach(e => { e.onchange = () => { make.own = e.value === '1'; newMake(); }; });
for (const k of ['version', 'radio', 'telemetry', 'osd', 'motor']) $('m-' + k).onchange = e => { make[k] = e.target.value; newMake(); };
$('m-options').onchange = e => { const id = e.target.dataset.option; make.on = make.on.filter(o => o !== id); if (e.target.checked) make.on.push(id); newMake(); $('m-options').querySelector(`[data-option=${id}]`).focus(); };
$('m-defines').oninput = e => { make.defines = e.target.value.slice(0, 1500); stopWaiting(); $('makeWarn').textContent = makeProblem(); writeStore(MAKE, make); };
$('makeBtn').onclick = () => panel($('make').hidden); $('makeClose').onclick = () => { panel(false); $('makeBtn').focus(); };
function startMake() { // what was chosen last time, as far as it still exists
  const k = readStore(MAKE) || {}, first = { version: menu.versions[0].name, radio: menu.radio[0][1], telemetry: '', osd: sys.mono ? 'USE_OSD_SD' : 'USE_OSD_HD', motor: menu.motor[0][1] }; make = { own: k.own === true, on: Array.isArray(k.on) ? k.on.filter(o => menu.options.some(m => m[1] === o)) : [...menu.on], defines: typeof k.defines === 'string' ? k.defines.slice(0, 1500) : '' };
  for (const n in first) { const rows = n === 'version' ? menu.versions.map(v => ['', v.name]) : menu[n]; make[n] = rows.some(o => o[1] === k[n]) ? k[n] : first[n]; } showMake();
}

const how = on => { $('how').hidden = !on; if (on) { $('make').hidden = true; $('how').scrollTop = 0; $('howClose').focus(); } };
$('howBtn').onclick = () => how(true); $('howClose').onclick = () => { how(false); $('howBtn').focus(); }; document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('how').hidden) how(false); else if (!$('make').hidden) panel(false); } });

// ---- the USB cable
let usb = 'serial' in navigator; try { if (document.featurePolicy?.allowsFeature('serial') === false) usb = false; } catch { /* then it is allowed */ }
const TROUBLE = { busy: 'The port is in use. Close Betaflight Configurator and try again.', silent: 'The drone did not answer. Close Betaflight Configurator, check the cable and try again.', unplugged: 'The connection was lost. Nothing was saved.', notbf: 'This is not a drone with Betaflight.', noanalog: 'This drone is not set up for analog video, so it has no font to write to. For HDZero, choose HDZero at the top: that font is on the goggles.', nochip: 'The OSD chip did not take it. Plug in the battery too, then try again.', refused: 'The drone refused a line, so nothing was saved. Try again.', sticks: 'This drone has an older version of the firmware, without moving sticks. Nothing was saved. Get the firmware file and flash it once, or switch off Moving sticks.', firmware: 'This drone does not have the text maker firmware yet. Get the firmware file and flash it once. After that you can write new text from here.' };
async function overCable(job, say = sayText) { let port; try { port = await navigator.serial.requestPort(); } catch { return say(''); } root.dataset.cable = '1'; $('write').disabled = true; try { await job(port); } catch (e) { say(TROUBLE[e.message] || 'The cable did not work. Unplug it, plug it in again and retry.', 'err'); } finally { delete root.dataset.cable; $('write').disabled = !!blocked; } }
$('write').onclick = () => overCable(async port => {
  await settled(); say('Writing…'); const chip = sys.mono && needsFont();
  if (chip) { await writeFont(port, chipChars(), (part, n) => say(`Writing the picture to ${n}… ${Math.round(part * 100)}%`)); writeStore(CHIP, slotOf('mono').slice(5)); }
  let name; try { name = await writeDesign(port, $('cmds').value, (part, n) => say(`Writing${n && ' to ' + n}… ${Math.round(part * 100)}%`)); } catch (e) { if (!chip) throw e; return say((TROUBLE[e.message] || TROUBLE.unplugged).replace(/,? ?(so )?nothing was saved/i, m => m.startsWith(',') ? ', so the text was not saved' : ' The text was not saved') + ' The picture is already in the OSD chip.', 'err'); }
  const to = `Written${name && ' to ' + name}. The drone`; say(needsFont() && !chip ? to + ' restarts. The picture also needs the new font: get the firmware file, it is in the ZIP.' : to + ' restarts and shows it.', 'ok');
});
// The exact name from Betaflight, with its maker, so that it is clear what the file is for
async function showBoard() { const t = $('board').value, b = t.trim() && await findBoard(t).catch(() => null), p = $('boardInfo'); if ($('board').value !== t) return; p.hidden = !b; if (b) p.textContent = `${b.target}${b.maker && ' by ' + b.maker}, ${b.mcu}${b.board !== b.target ? `. The drone calls itself ${b.board}` : ''}`; }
// While typing, never when leaving the field: the button must not move under a click
$('board').addEventListener('input', () => { say(''); showBoard(); });
$('board').onchange = () => { writeStore(BOARD, $('board').value.trim()); };
$('ask').onclick = () => overCable(async port => {
  say('Asking the drone…'); const name = await readBoard(port); if (!name) return say('The drone did not say which board it is.', 'err'); let b; try { b = await findBoard(name); } catch (e) { return say(whyNot(e), 'err'); }
  if (!b) return say(`This drone has a ${name}. There is no firmware for it here.`, 'err'); $('board').value = b.target; showBoard(); writeStore(BOARD, b.target); say(`This drone has a ${b.target}.`, 'ok');
});

// ---- store, undo
const readStore = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const writeStore = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked: the page works without it */ } };
const bundle = () => ({ format: 'betaflight-text-maker', state, image: state.pic ? { id: state.pic.id, url: images[state.pic.id]?.url } : null });
let past = [], future = [], now = '';
function commit() { const s = JSON.stringify(state); if (s === now) return; if (now) past.push(now); if (past.length > 150) past.shift(); now = s; future = []; buttons(); clearTimeout(commit.t); commit.t = setTimeout(() => writeStore(STORE, bundle()), 400); }
const buttons = () => { $('undo').disabled = !past.length; $('redo').disabled = !future.length; };
async function jump(from, to) { if (!from.length) return; to.push(now); now = from.pop(); state = JSON.parse(now); sel = null; await adopt(); buttons(); writeStore(STORE, bundle()); }
async function adopt() { if (sys !== SYSTEMS[state.video]) { sys = SYSTEMS[state.video]; result = null; } if (state.pic) await ready(state.pic.id); sync(); paint(); await refresh(); }
const changed = (save = true) => { paint(); refresh(); if (save) { clearTimeout(changed.t); changed.t = setTimeout(commit, 350); } };
const redo = save => { arrange(); sync(); changed(save); }; // after a change that others have to make room for
// Keeps what is known and fills in the rest, so that older designs still open
function mend(s) {
  if (!s || !SYSTEMS[s.video] || !Array.isArray(s.lines) || !s.big) return null; const keep = [state, sys]; start0(s.video, s.reach === 'mine' ? 'mine' : 'all'); const d = state, num = (v, a, b, f) => Number.isFinite(+v) ? clamp(+v, a, b) : f, has = (list, v) => list.some(o => o[0] === v);
  const o = { ...d, ...s, reach: d.reach, turn: num(s.turn, 0, 3, 0) | 0, paint: /^([0-9a-f]{2}){900}$/.test(s.paint) ? s.paint : '', sticks: { on: !!s.sticks?.on, y: num(s.sticks?.y, 0, sys.rows - 5, 0) | 0 }, frame: { ...d.frame, ...s.frame }, big: { ...d.big, ...s.big, text: String(s.big.text ?? '').slice(0, 24) }, pic: s.pic ? { ...newPicture(String(s.pic.id)), ...s.pic, word: tidy(String(s.pic.word || '')).slice(0, 16) } : null };
  if (!has(LETTERS, o.font) && o.font !== 'own') o.font = 'betaflight'; if (!has(RAILS, o.frame.sym)) o.frame.sym = ''; if (!has([...BRICKS, ['00'], ['--']], o.big.sym)) o.big.sym = '8B'; if (!['', 'CRAFT', 'VBAT'].includes(o.big.from)) o.big.from = '';
  o.lines = s.lines.slice(0, 24).map(l => ({ id: l.id in INFO || l.id === 'NAME' ? l.id : 'T', text: tidy(String(l.text ?? '')).slice(0, LINE_LEN), x: num(l.x, 0, sys.cols - 1, 0) | 0, y: num(l.y, 0, sys.rows - 1, 0) | 0, mid: !!l.mid, moved: !!l.moved })); [state, sys] = keep; return o;
}

// ---- controls
const get = k => k.split('.').reduce((o, p) => o?.[p], state), put = (k, v) => { const p = k.split('.'), last = p.pop(); p.reduce((o, q) => o[q], state)[last] = v; };
function sync() {
  document.querySelectorAll('[data-k]').forEach(e => { const v = get(e.dataset.k); if (v === undefined || v === null) return; if (e.type === 'checkbox') e.checked = v; else if (e.value !== String(v)) e.value = v; });
  for (const [n, v] of [['video', state.video], ['from', state.big.from], ['turn', String(state.turn)], ['always', state.always ? '1' : '0'], ['reach', state.reach]]) document.querySelectorAll(`[name=${n}]`).forEach(r => { r.checked = r.value === v; });
  const on = { mono: sys.mono, hdz: !sys.mono, pic: !!state.pic && !artOf(state.pic), art: !!artOf(state.pic) && !artOf(state.pic).line, anyart: !!artOf(state.pic), full: full(), all: !full(), mine: !sys.mono && full(), blocks: live(), drawn: !live(), tint: full() && !sys.mono, word: !full() && state.pic?.sym === 'word', usb, nousb: !usb }; document.querySelectorAll('[data-if]').forEach(e => { e.hidden = !e.dataset.if.split(' ').every(k => on[k]); });
  const rows = state.lines.filter(l => l.id === 'T').map(l => l.text), t = rows.join('\n'), box = $('small'); if (box.value !== t) box.value = t; box.rows = clamp(rows.length, 2, 6);
  document.querySelectorAll('[data-info]').forEach(e => { e.checked = state.lines.some(l => l.id === e.dataset.info); });
  document.querySelectorAll('[data-art]').forEach(e => e.setAttribute('aria-pressed', state.pic?.id === 'art-' + e.dataset.art || !e.dataset.art && !artOf(state.pic)));
  $('i-sticks').checked = state.sticks.on;
  $('b-text').disabled = state.big.from === 'CRAFT'; $('p-w').max = sys.cols; $('o-angle').textContent = state.pic ? state.pic.angle + '°' : ''; $('o-bangle').textContent = state.big.angle + '°'; $('tidy').hidden = !anyMoved(); $('pickBtn').textContent = state.pic ? 'Import another picture' : 'Import a picture';
  const shown = bigText(bigNow(), sys.cols, sys.rows), odd = live() && !plain() && !state.big.from && [...state.big.text.replace(/\{\w*\}/g, '').toUpperCase()].filter(c => !BLOCK[c]), note1 = state.big.from === 'CRAFT' ? 'Follows the aircraft name in Betaflight Configurator, under Configuration. Change it there, and everyone sees the new one.' : state.big.from === 'VBAT' && !plain() ? 'The drone fills in the number. Your text moves to the small text.' : live() && !plain() && state.big.text.trim() && !shown.scale ? `Too long for big letters. About ${sys.mono ? 5 : 9} fit.` : odd?.length ? `There is no big letter for ${[...new Set(odd)].join(' ')}` : '';
  $('bigNote').textContent = note1; $('bigNote').hidden = !note1; const many = state.lines.filter(l => l.text.trim()).length; $('lineNote').hidden = many <= LINES && !crowded; $('lineNote').textContent = many > LINES ? `The drone can show ${LINES} lines. The last ones are left out.` : 'There is no room for all lines on this screen.';
  drawLines();
}
function drawLines() {
  const box = $('lines');
  while (box.children.length > state.lines.length) box.lastChild.remove();
  while (box.children.length < state.lines.length) {
    const i = box.children.length, d = document.createElement('div'); d.className = 'line';
    d.innerHTML = `<div class="row" style="flex-wrap:nowrap"><input type="text" id="t${i}-text" maxlength="${LINE_LEN}" aria-label="Line ${i + 1}" spellcheck="false" autocomplete="off"><button class="x" aria-label="Remove line ${i + 1}" title="Remove">&times;</button></div><div class="row"><label class="tick">Column <input type="number" id="t${i}-x" min="0"></label><label class="tick">Row <input type="number" id="t${i}-y" min="0"></label><label class="tick"><input type="checkbox" id="t${i}-mid">Centred</label></div>`; box.append(d);
    d.addEventListener('focusin', () => { if (sel !== i) { sel = i; mark(); paint(); } });
    d.addEventListener('input', e => { const l = state.lines[i], t = e.target; if (t.type === 'checkbox') { l.moved = true; anchor(l, t.checked); return redo(); } if (t.type === 'text') { l.text = tidy(t.value); return redo(); } l.moved = true; l[t.id.slice(-1)] = clamp(t.value | 0, 0, (t.id.endsWith('x') ? sys.cols : sys.rows) - 1); redo(); });
    d.querySelector('button').addEventListener('click', () => { state.lines.splice(i, 1); state.preset = ''; sel = null; redo(); });
  }
  state.lines.forEach((l, i) => { const [t, x, y, m] = box.children[i].querySelectorAll('input'); m.checked = l.mid; if (t.value !== l.text) t.value = l.text; t.disabled = l.id === 'NAME'; if (document.activeElement !== x) x.value = l.x; if (document.activeElement !== y) y.value = l.y; x.max = sys.cols - 1; y.max = sys.rows - 1; }); mark();
}
// Centred: to the middle of the screen, and it stays centred whatever it says. Off: the line stays where it is
function anchor(l, on) { const turn = turnNow(), n = lengthOf(l); if (on) { l.mid = true; if (turn & 1) l.y = sys.rows >> 1; else l.x = sys.cols >> 1; } else { const [x, y] = lineStart(l, n, turn); l.mid = false; l.x = clamp(x, 0, sys.cols - 1); l.y = clamp(y, 0, sys.rows - 1); } }
const mark = () => [...$('lines').children].forEach((d, i) => d.classList.toggle('on', sel === i));

const STYLE = /^(big\.(sym|wide|font|fill|edge|grow|angle)|frame\.)/;
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset?.k; if (!k || k.startsWith('pic.') && !state.pic) return; if (k === 'pic.word') t.value = tidy(t.value); put(k, t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value);
  if (k === 'pic.w') state.pic.moved = true; if (STYLE.test(k)) state.preset = ''; if (k === 'big.grow' && state.big.moved) state.big.h = sys.tall[0] * state.big.grow; if (k.startsWith('big.')) setLines({}); if (k === 'big.font' && !live()) document.fonts?.load(`40px "${t.value}"`).then(() => { delete cache['big' + sys.W]; redo(false); }, () => {});
  if (k.startsWith('big.') || k.startsWith('frame.') || /^pic\.(cut|sym|angle|level|invert)$/.test(k)) redo(); else { sync(); changed(); }
});
$('small').addEventListener('input', e => { const v = e.target.value; setLines({ rows: v ? v.split('\n') : [] }); redo(); }); $('small').addEventListener('blur', () => redo());
$('chips').innerHTML = Object.entries(INFO).map(([id, [name]]) => `<label class="chip"><input type="checkbox" data-info="${id}" id="i-${id}">${name}</label>`).join('') + '<label class="chip"><input type="checkbox" id="i-sticks">Moving sticks</label>';
$('chips').addEventListener('change', () => { state.sticks.on = $('i-sticks').checked; setLines({ ids: [...document.querySelectorAll('[data-info]:checked')].map(e => e.dataset.info) }); state.preset = ''; redo(); });
document.addEventListener('change', async e => {
  const { name, value } = e.target; if (name === 'from') { state.big.from = value; state.preset = ''; setLines({}); } else if (name === 'turn') turnText(+value); else if (name === 'always') state.always = value === '1'; else if (name === 'reach' || name === 'video') return switchTo(name, value); else return;
  redo();
});
// Turns the block of text lines around the middle of the screen
function turnText(to) {
  const a = (to - state.turn) * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), w = sys.W * sys.par, [dx, dy] = STEP[state.turn];
  for (const l of state.lines) {
    const n = Math.max(0, lengthOf(l) - 1), [x0, y0] = lineStart(l, n + 1, state.turn), X = (x0 + .5 + dx * n / 2 - sys.cols / 2) * w, Y = (y0 + .5 + dy * n / 2 - sys.rows / 2) * sys.H, x = sys.cols / 2 + (X * c - Y * s) / w, y = sys.rows / 2 + (X * s + Y * c) / sys.H;
    l.mid = l.moved = true; l.x = clamp(to & 1 ? Math.floor(x + .01) : Math.round(x), 0, sys.cols - 1); l.y = clamp(to & 1 ? Math.round(y) : Math.floor(y + .01), 0, sys.rows - 1);
  }
  state.turn = to;
}
async function switchTo(what, value) {
  $('fontNote').textContent = '';
  if (state[what] === value) return; state[what] = value; sys = SYSTEMS[state.video]; const need = sys.mono ? 'USE_OSD_SD' : 'USE_OSD_HD'; if (!make.osd.includes(need)) { make.osd = need; stopWaiting(); writeStore(MAKE, make); showMake(); } state.turn = 0; unmove(); state.lines = state.lines.map(l => isInfo(l) ? infoLine(l.id) : l); if (state.pic && !artOf(state.pic) && what === 'reach') state.pic.invert = !full() && study(images[state.pic.id]).dark;
  sel = null; result = null; if (!live()) await document.fonts?.load(`40px "${state.big.font}"`).catch(() => {}); arrange(); await adopt(); commit();
}
$('looks').innerHTML = PRESETS.map(p => `<button id="look-${p.id}"><canvas width="320" height="180"></canvas>${p.name}</button>`).join('');
PRESETS.forEach((p, i) => { $('looks').children[i].onclick = async () => { dress(p); sel = null; if (!live()) await document.fonts?.load(`40px "${p.font}"`).catch(() => {}); redo(); }; });

// ---- finding a size
function trySize(w) { state.pic.w = w; return makeTiles(buildScreen({ ...spec(), look: 'smooth' }).px, sys.cols, sys.rows, sys.W, sys.H, 1e9, sys.mono ? 4 : 5); }
function largest(ok) { let lo = 12, hi = sys.cols * 4; const keep = state.pic.w; if (!ok(lo / 4)) { state.pic.w = keep; return lo / 4; } while (hi - lo > 1) { const mid = lo + hi >> 1; if (ok(mid / 4)) lo = mid; else hi = mid; } return lo / 4; }
function fitsScreen(w) {
  state.pic.w = w; const r = full() && trySize(w), b = boxes().pic, edge = frameOn() ? 1 : 0; if (b[0] < -.01 || b[2] > sys.cols + .01 || b[1] < edge - .01 || b[3] > sys.rows - edge + .01) return false; if (sys.mono) return true;
  return linkLoad(perRow(screenCodes(full() ? Uint8Array.from(r.map, v => v ? 1 : 0) : lettersOnly().base, sys.cols, sys.rows, linesNow(), turnNow(), glyphs(), undefined, bigNow()), sys.cols, sys.rows)).ok;
}
$('sharpest').onclick = () => { const most = largest(fitsScreen); state.pic.w = Math.min(most, largest(w => trySize(w).unique <= budget())); state.pic.moved = true; sel = 'pic'; sync(); changed(); };

// ---- bringing pictures in
const HINT = $('drop').querySelector('.hint').textContent;
async function importPicture(file) {
  const box = $('drop').querySelector('.hint'), url0 = URL.createObjectURL(file), el = new Image(); el.src = url0;
  try { await el.decode(); } catch { box.textContent = 'This browser can\'t open that file as a picture. Try a PNG or JPG.'; return; }
  const w0 = el.naturalWidth || 600, h0 = el.naturalHeight || 600, k = Math.min(1, 900 / Math.max(w0, h0)), c = newCanvas(w0 * k, h0 * k); pen(c).drawImage(el, 0, 0, c.width, c.height); URL.revokeObjectURL(url0);
  let url = c.toDataURL('image/png'); if (url.length > 1.4e6) { const s = c.toDataURL('image/webp', .9); if (s.length < url.length) url = s; }
  const id = 'own-' + crc32(new TextEncoder().encode(url)); images[id] = { url, c }; box.textContent = HINT; await usePicture(id);
}
async function usePicture(id) { await ready(id); const { plain, level, dark } = study(images[id]); state.pic = { ...newPicture(id), level, cut: plain, invert: dark && !full() }; sel = 'pic'; redo(); }
// The largest free rectangle: [left, top, right, bottom] in cells
function freeSpace() {
  const { cols, rows } = sys, busy = new Uint8Array(cols * rows), b = boxes(); if (frameOn()) { busy.fill(1, 0, cols); busy.fill(1, cols * (rows - 1)); }
  for (const r of [b.big, ...b.lines]) if (r) for (let y = Math.max(0, Math.floor(r[1] + .2)); y < Math.min(rows, r[3] - .2); y++) for (let x = Math.max(0, Math.floor(r[0]) - 1); x < Math.min(cols, r[2] + 1); x++) busy[y * cols + x] = 1;
  const up = new Array(cols).fill(0); let best = [0, 0, 0, 0], most = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) up[x] = busy[y * cols + x] ? 0 : up[x] + 1, x === cols - 1 && up.forEach((_, l) => { let h = 99; for (let r = l; r < cols && up[r]; r++) { h = Math.min(h, up[r]); const w = r - l + 1, area = Math.min(w, h * 2.4) * Math.min(h, w / .9); if (area > most) { most = area; best = [l, y - h + 1, r + 1, y + 1]; } } });
  return best;
}
$('pickBtn').onclick = () => $('pickFile').click(); $('pickFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importPicture(f); };
// ---- pixel art to pick from
for (const [id, art] of Object.entries(ART)) { // a real picture of it, for full colour and analog
  const c = newCanvas(art.rows[0].length * 8, art.rows.length * 12), g = pen(c); art.rows.forEach((r, y) => [...r].forEach((k, x) => { if (k === ' ') return; const [, colour] = art.keys[k] || []; g.fillStyle = colour || '#fff'; if (!art.line) return g.fillRect(x * 8, y * 12, 8, 12); g.font = 'bold 13px monospace'; g.textAlign = 'center'; g.fillText(k, x * 8 + 4, y * 12 + 10); })); images['art-' + id] = { url: '', c };
}
for (const [box, line] of [['arts', true], ['arts2', false]]) $(box).innerHTML = Object.entries(ART).filter(([, a]) => !!a.line === line).map(([id, a]) => `<button data-art="${id}"><span></span>${a.name}</button>`).join('');
document.querySelectorAll('[data-art]').forEach(e => {
  const id = e.dataset.art; if (id) { const from = images['art-' + id].c, c = newCanvas(from.width, from.height); c.getContext('2d').drawImage(from, 0, 0); e.firstChild.replaceWith(c); }
  e.onclick = () => { const was = artOf(state.pic); if (!id) { if (!was) return; state.pic = null; const p = PRESETS.find(p => p.id === state.preset); if (p) setLines({ ids: p.info }); } else { state.pic = { ...newPicture('art-' + id), sym: 'art' }; if (!was) setLines({ ids: [] }); } sel = null; redo(); };
});
$('real').onclick = () => { $('r-mine').checked = true; switchTo('reach', 'mine'); };
$('noPic').onclick = () => { state.pic = null; if (sel === 'pic') sel = null; redo(); };
for (const n of ['dragover', 'dragleave', 'drop']) document.addEventListener(n, e => { if (!e.dataTransfer?.types.includes('Files')) return; e.preventDefault(); $('drop').classList.toggle('over', n === 'dragover'); const f = n === 'drop' && e.dataTransfer.files[0]; if (f && logoMode()) takeFiles([...e.dataTransfer.files]); else if (f && /\.mcm$|\.zip$|^btfl_.*\.bmp$/i.test(f.name)) importFont([...e.dataTransfer.files]); else if (f) /json/.test(f.type) || f.name.endsWith('.json') ? openDesign(f) : importPicture(f); });
document.addEventListener('paste', e => { const f = [...e.clipboardData?.files || []].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); logoMode() ? takeLogo(f) : importPicture(f); } });

// ---- clicking and moving things in the view
const cellAt = e => { const r = view.getBoundingClientRect(); return [((e.clientX - r.left) / r.width * sys.view[0] - sys.at[0]) / sys.zoom / sys.W, ((e.clientY - r.top) / r.height * sys.view[1] - sys.at[1]) / sys.zoom / sys.H]; };
let grab = null;
view.addEventListener('pointerdown', e => {
  const [x, y] = cellAt(e), b = boxes(), pad = e.pointerType === 'touch' ? .8 : .25, inside = r => r && x > r[0] - pad && x < r[2] + pad && y > r[1] - pad && y < r[3] + pad, cur = typeof sel === 'string' && (sel === 'pic' ? !artNow() : !live()) && b[sel];
  if (cur && Math.abs(x - cur[2]) < 1.3 && Math.abs(y - cur[3]) < 1.1) grab = { size: true, k: sel === 'pic' ? state.pic.w : state.big.h, far: cur[2] - (cur[0] + cur[2]) / 2 };
  else { let hit = null; for (let i = b.lines.length - 1; i >= 0; i--) if (inside(b.lines[i])) { hit = i; break; } if (hit === null) hit = inside(b.big) ? 'big' : inside(b.pic) ? 'pic' : null; sel = hit; if (hit !== null) { const o = typeof hit === 'number' ? state.lines[hit] : state[hit]; grab = { x, y, ox: o.x, oy: o.y, o }; } }
  if (grab) { view.setPointerCapture(e.pointerId); view.classList.add('held'); } mark(); paint();
});
view.addEventListener('pointermove', e => {
  if (!grab) return; const [x, y] = cellAt(e);
  if (grab.size) { const o = state[sel], k = Math.max(.1, (x - o.x) / grab.far) * grab.k; o.moved = grab.used = true; if (sel === 'pic') o.w = clamp(Math.round(k * 4) / 4, 3, sys.cols); else { o.h = clamp(Math.round(k * 10) / 10, .8, 9); o.grow = clamp(o.h / sys.tall[0], .4, 1.8); } }
  // Whole cells: the pieces stay the same, so moving needs no new font
  else { const nx = grab.ox + Math.round(x - grab.x), ny = grab.oy + Math.round(y - grab.y), line = typeof sel === 'number'; if (nx === grab.o.x && ny === grab.o.y) return; grab.used = grab.o.moved = true; grab.o.x = line ? clamp(nx, 0, sys.cols - 1) : clamp(nx, -5, sys.cols + 5); grab.o.y = line ? clamp(ny, 0, sys.rows - 1) : clamp(ny, -5, sys.rows + 5); }
  sync(); changed(false);
});
// A click without moving goes to the field where that text is typed
function goTo() {
  const l = state.lines[sel]; if (sel === 'big' || l?.id === 'NAME') { if (!$('b-text').disabled) { $('b-text').focus(); $('b-text').select(); } }
  else if (l?.id === 'T') { const rows = state.lines.filter(o => o.id === 'T'), at = rows.slice(0, rows.indexOf(l)).reduce((a, o) => a + o.text.length + 1, 0); $('small').focus(); $('small').setSelectionRange(at, at + l.text.length); }
}
const letGo = e => { if (!grab) return; const moved = grab.used; grab = null; view.classList.remove('held'); if (moved) commit(); else if (e.type === 'pointerup') goTo(); }; view.addEventListener('pointerup', letGo); view.addEventListener('pointercancel', letGo);
view.addEventListener('keydown', e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (sel === null) return; const line = typeof sel === 'number';
  if (e.key === 'Enter') { e.preventDefault(); return goTo(); }
  if (e.key === 'Delete' || e.key === 'Backspace') { if (line) state.lines.splice(sel, 1); else if (sel === 'big') { state.big.text = ''; state.big.from = ''; } else state.pic = null; sel = null; e.preventDefault(); return redo(); }
  if (!d) return; const o = line ? state.lines[sel] : state[sel], k = !line && e.shiftKey ? .125 : 1; o.moved = true; o.x += d[0] * k; o.y += d[1] * k; if (line) { o.x = clamp(o.x, 0, sys.cols - 1); o.y = clamp(o.y, 0, sys.rows - 1); } e.preventDefault(); sync(); changed();
});

// ---- buttons
$('tidy').onclick = () => { state.turn = 0; unmove(); redo(); }; $('undo').onclick = () => jump(past, future); $('redo').onclick = () => jump(future, past);
document.addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || /^(text|number|textarea)$/.test(e.target.type)) return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'y') { e.preventDefault(); k === 'y' || e.shiftKey ? jump(future, past) : jump(past, future); } });
$('fresh').onclick = async () => { start0(state.video, state.reach); sel = null; await adopt(); commit(); };
const options = list => list.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
$('b-sym').innerHTML = options([...BRICKS, ['00', 'Themselves'], ['--', 'Small letters']]); $('f-sym').innerHTML = options(RAILS); $('a-sym').innerHTML = options([['art', 'Mixed symbols'], ...BRICKS]); $('p-sym').innerHTML = options([['match', 'All symbols, closest look'], ...BRICKS, ['word', 'A word']]);
const LETTERS = [['betaflight', 'Betaflight'], ['default', 'Default'], ['bold', 'Bold'], ['large', 'Large'], ['extra_large', 'Large Extra'], ['digital', 'Digital'], ['clarity', 'Clarity'], ['vision', 'Vision'], ['impact', 'Impact'], ['impact_mini', 'Impact Mini']], OWNFONT = 'bf-text-maker-font';
const fontChoices = () => { $('s-font').innerHTML = options(LETTERS); if (mine.name) $('s-font').append(option('own', 'Imported: ' + mine.name)); $('s-font').value = state.font; };
// Imports .mcm (analog), .bmp (HDZero) or a ZIP with them, as OSD Lab, OSD Fonts and Betaflight Configurator make them
async function importFont(files) {
  const note = (t, k = 'ok') => { $('fontNote').textContent = t; $('fontNote').dataset.k = k; }, isFont = n => /\.(mcm|bmp)$/i.test(n) && !/(^|\/)(\.|__MACOSX)/.test(n), got = {}; let name = '';
  try {
    let list = []; for (const f of files) { const b = new Uint8Array(await f.arrayBuffer()); if (/\.zip$/i.test(f.name)) { list.push(...unzip(b, isFont)); name ||= f.name; } else list.push([f.name, b]); }
    if (list.some(([n]) => /(^|\/)btfl_[^/]*\.bmp$/i.test(n))) list = list.filter(([n]) => !/\.bmp$/i.test(n) || /(^|\/)btfl_/i.test(n)); // not the fonts for INAV and others
    for (const [n, b] of list) { if (/\.mcm$/i.test(n)) got.mono = parseMcm(new TextDecoder().decode(b)); else for (const [k, w, h] of [['hd', 24, 36], ['fhd', 36, 54]]) try { const px = parseBmpFont(b, w, h); got[k] ||= px; break; } catch { /* the other size */ } if (Object.keys(got).length) name ||= n; }
  } catch { /* said below */ }
  if (!got.mono && !got.hd && !got.fhd) return note('That is not a Betaflight font. Import an .mcm file, BTFL_000.bmp, or the ZIP that OSD Lab makes.', 'err');
  if (sys.mono && !got.mono) return note('This font is for HDZero. Choose HDZero at the top and import it again, or get the analog .mcm file.', 'err');
  const wasAll = !full(); useFont({ ...got, name: name.split('/').pop().replace(/\.\w+$/, '').slice(0, 30) }); state.font = 'own'; if (wasAll) { $('r-mine').checked = true; await switchTo('reach', 'mine'); } fontChoices(); changed();
  note(sys.mono ? 'Imported. Write to drone puts it into the OSD chip, so your normal OSD gets these letters too.' : (wasAll ? 'Other letters only show in goggles that have the font, so this is now for your goggles only. ' : 'Imported. ') + (got.hd && got.fhd || got.mono ? 'The font comes with the firmware file, for the SD card.' : `Only the ${got.hd ? 'small' : 'large'} size was in there. The other one keeps the standard letters.`)); keepFont();
}
function useFont(f) { for (const k of ['mono', 'hd', 'fhd', 'name']) { delete mine[k]; if (f[k]) mine[k] = f[k]; } for (const k of ['mono', 'hd', 'fhd']) { delete letterSets[k + '-own']; delete small[k + '-own']; } }
const FONTSIZE = { mono: 256 * 216, hd: 256 * 24 * 36 * 3, fhd: 256 * 36 * 54 * 3 };
async function packFont() { if (!mine.name) return null; const o = { name: mine.name }; for (const k in FONTSIZE) if (mine[k]) { const p = await pack(mine[k]); if (!p) return null; let t = ''; for (let i = 0; i < p.length; i += 32768) t += String.fromCharCode(...p.subarray(i, i + 32768)); o[k] = btoa(t); } return o; }
const keepFont = async () => writeStore(OWNFONT, await packFont());
function takeKept(o) { if (!o || typeof o.name !== 'string') return; const f = { name: o.name.slice(0, 30) }; try { for (const k in FONTSIZE) if (typeof o[k] === 'string') f[k] = inflate(fromBase64(o[k]), FONTSIZE[k]); } catch { return; } if (f.mono || f.hd || f.fhd) { useFont(f); fontChoices(); } }
$('fontPick').onclick = () => $('fontFile').click(); $('fontFile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) importFont(f); };

$('copy').onclick = async () => { const s = $('copyState'); await settled(); if ($('copy').disabled) return; try { await navigator.clipboard.writeText($('cmds').value); s.textContent = 'Copied.'; } catch { $('cmds').select(); s.textContent = 'Press Ctrl+C to copy the marked text.'; } };
$('saveDesign').onclick = async () => { try { await saveFile('my-background-text.json', JSON.stringify({ ...bundle(), ...state.font === 'own' && { font: await packFont() } })); } catch (e) { say(whyNot(e), 'err'); } };
$('openBtn').onclick = () => $('openFile').click(); $('openFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) openDesign(f); };
async function openDesign(file) { try { await load(JSON.parse(await file.text())); commit(); } catch { say('That file is not a design saved from this page.', 'err'); } }
async function load(b) { const s = mend(b?.state); if (!s) throw Error(); if (b.font) { takeKept(b.font); keepFont(); } if (!b.image?.id?.startsWith?.('art-') && b.image?.url?.startsWith('data:image/')) images[b.image.id] = { url: b.image.url }; if (s.pic && !images[s.pic.id]) s.pic = null; state = s; sel = null; await adopt(); }

// ---- drawing by hand, one symbol per cell
const TOOLS = [['pen', 'Pencil'], ['rub', 'Eraser'], ['line', 'Line'], ['box', 'Box'], ['fill', 'Fill'], ['text', 'Text'], ['pick', 'Pick up']];
const GROUPS = [['Solid', [0x8B, 0x8D, 0x8E, 0x90, 0x91, 0x92, 0x93, 0x94, 0x95, 0x96, 0x9B, 0x40, 0x23]], ['Pictures', [0x97, 0x9C, 0x04, 0x05, 0x11, 0x01, 0x7B, 0x70, 0x71, 0x7A, 0x89, 0x98, 0x1E, 0x1F, 0x10]], ['Lines', [0x2D, 0x5F, 0x17, 0x7C, 0x16, 0x1D, 0x1C, 0x0B, 0x2B, 0x2F, 0x5C, 0x28, 0x29, 0x5B, 0x5D, 0x3D, 0x13, 0x73, 0x7F]], ['Arrows', [0x68, 0x67, 0x66, 0x65, 0x64, 0x63, 0x62, 0x61, 0x60, 0x6F, 0x6E, 0x6D, 0x6C, 0x6B, 0x6A, 0x69, 0x02, 0x03, 0x75, 0x76, 0x77, 0x78, 0x14, 0x15]], ['Dots', [0x2E, 0x3A, 0x08, 0x09, 0x0A, 0x80, 0x82, 0x84, 0x86, 0x88, 0x2A, 0x27, 0x22, 0x2C, 0x3B]]];
GROUPS.push(['Letters and the rest', SYMBOLS.filter(c => !GROUPS.some(g => g[1].includes(c)))]);
const hand = { on: false, tool: 'pen', sym: 0x97, from: null, last: null, at: null, before: null, cursor: null };
function handOn(on) { hand.on = on; hand.cursor = hand.from = hand.at = null; root.dataset.draw = on ? '1' : ''; $('drawBtn').setAttribute('aria-pressed', on); $('drawBtn').textContent = on ? 'Done drawing' : 'Draw'; if (on) { sel = null; palette(); } paint(); }
function palette() {
  if (!fonts) return; const set = letters(), box = $('symbols'); box.replaceChildren(...GROUPS.map(([name, codes]) => {
    const g = document.createElement('div'), row = document.createElement('div'); g.className = 'syms'; g.append(Object.assign(document.createElement('span'), { className: 'lab', textContent: name }), row);
    for (const c of codes) { const b = document.createElement('button'), k = newCanvas(set.W, set.H); k.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(letterRGBA(set, c, 0)), set.W, set.H), 0, 0); b.append(k); b.dataset.sym = c; b.id = 'sym-' + c.toString(16).padStart(2, '0'); b.setAttribute('aria-label', 'Symbol ' + (c > 32 && c < 96 ? String.fromCharCode(c) : c)); b.onclick = () => { hand.sym = c; if (['rub', 'text', 'pick'].includes(hand.tool)) hand.tool = 'pen'; handMark(); }; row.append(b); } return g;
  })); handMark();
}
const handMark = () => { document.querySelectorAll('[data-sym]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.sym === hand.sym)); document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === hand.tool)); };
// Cells on the way from a to b, and around a box
function cellsOf(a, b, tool) {
  const out = []; if (tool === 'box') { const [x0, x1] = [a[0], b[0]].sort((p, q) => p - q), [y0, y1] = [a[1], b[1]].sort((p, q) => p - q); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || y === y0 || y === y1) out.push([x, y]); return out; }
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) || 1; for (let i = 0; i <= n; i++) out.push([Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n)]); return out;
}
// Text and the big letters lie on top of everything. Where the pencil or eraser meets them, they become part of the drawing. Readings that the drone fills in just go
function takeOver(m, cells) {
  const hit = new Set(cells.map(([x, y]) => y * sys.cols + x)), put = (x, y, c) => { if (c !== 32 && x >= 0 && y >= 0 && x < sys.cols && y < sys.rows) m[y * PIC_COLS + x] = c; }; let changed = false;
  if (live() && bigShown()) { const b = bigText(bigNow(), sys.cols, sys.rows).cells; if (b.some(([x, y]) => hit.has(y * sys.cols + x))) { if (!/\{/.test(bigShown())) b.forEach(c => put(...c)); state.big.text = ''; state.big.from = ''; changed = true; } }
  if (!turnNow()) state.lines = state.lines.filter(l => { const codes = formatLine(typed(l.text.trim(), LINE_LEN)), [x0, y0] = lineStart(l, codes.length, 0); if (!codes.some((c, i) => c !== 32 && hit.has(y0 * sys.cols + x0 + i))) return true; if (!/\{/.test(l.text)) codes.forEach((c, i) => put(x0 + i, y0, c)); if (l.id === 'NAME') state.big.text = ''; changed = true; return false; });
  if (state.sticks.on && stickCells(sys.cols, state.sticks.y).some(([x, y]) => hit.has(y * sys.cols + x))) { state.sticks.on = false; changed = true; } if (changed) { state.big.moved = true; state.lines.forEach(l => { l.moved = true; }); if (state.pic) state.pic.moved = true; } return changed;
}
function putCells(cells, sym) { cells = cells.filter(([x, y]) => x >= 0 && y >= 0 && x < sys.cols && y < sys.rows); if (!cells.length) return; const m = paintMap(), more = takeOver(m, cells); for (const [x, y] of cells) m[y * PIC_COLS + x] = sym; savePaint(m); if (more) sync(); changed(false); }
function floodFill(x, y) { const { cols, rows } = sys, codes = codesNow(), like = codes[y * cols + x], seen = new Uint8Array(cols * rows), todo = [[x, y]], out = []; while (todo.length) { const [a, b] = todo.pop(), i = b * cols + a; if (a < 0 || b < 0 || a >= cols || b >= rows || seen[i] || codes[i] !== like) continue; seen[i] = 1; out.push([a, b]); todo.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } return out; }
const handCell = e => cellAt(e).map(Math.floor), onScreen = ([x, y]) => x >= 0 && y >= 0 && x < sys.cols && y < sys.rows;
view.addEventListener('pointerdown', e => {
  if (!hand.on) return; e.stopImmediatePropagation(); e.preventDefault(); view.focus({ preventScroll: true }); const c = handCell(e), tool = e.altKey || e.button === 2 ? 'pick' : hand.tool; if (!onScreen(c)) return;
  if (tool === 'pick') { const v = codesNow()[c[1] * sys.cols + c[0]]; if (v && v < 160) { hand.sym = v; hand.tool = 'pen'; handMark(); $('sym-' + v.toString(16).padStart(2, '0'))?.scrollIntoView({ block: 'nearest' }); } return; }
  if (tool === 'text') { hand.cursor = c; hand.start = c[0]; return paint(); } if (tool === 'fill') { putCells(floodFill(...c), hand.sym); return commit(); }
  view.setPointerCapture(e.pointerId); hand.from = hand.last = hand.at = c; hand.before = JSON.stringify(state); hand.busy = tool; putCells([c], tool === 'rub' ? 32 : hand.sym);
}, true);
view.addEventListener('pointermove', e => {
  if (!hand.on) return; e.stopImmediatePropagation(); const c = handCell(e); if (hand.at && c[0] === hand.at[0] && c[1] === hand.at[1]) return; hand.at = c; if (!hand.from) return paint();
  if (hand.busy === 'line' || hand.busy === 'box') { state = JSON.parse(hand.before); putCells(cellsOf(hand.from, c, hand.busy), hand.sym); sync(); } else { putCells(cellsOf(hand.last, c, 'line'), hand.busy === 'rub' ? 32 : hand.sym); hand.last = c; }
}, true);
for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, e => { if (!hand.on) return; e.stopImmediatePropagation(); if (hand.from) { hand.from = null; sync(); commit(); } }, true);
view.addEventListener('pointerleave', () => { if (hand.on && !hand.from) { hand.at = null; paint(); } }); view.addEventListener('contextmenu', e => { if (hand.on) e.preventDefault(); });
view.addEventListener('keydown', e => {
  if (!hand.on) return; const c = hand.cursor; if (!c || e.ctrlKey || e.metaKey) return; e.stopImmediatePropagation(); const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  const step = (x, y) => { hand.cursor = [clamp(x, 0, sys.cols - 1), clamp(y, 0, sys.rows - 1)]; paint(); }; if (go) step(c[0] + go[0], c[1] + go[1]); else if (e.key === 'Enter') step(hand.start, c[1] + 1); else if (e.key === 'Backspace') { const x = Math.max(0, c[0] - 1); putCells([[x, c[1]]], 32); step(x, c[1]); commit(); }
  else if (e.key.length === 1 && e.key >= ' ' && e.key <= '~') { putCells([c], e.key.toUpperCase().charCodeAt(0)); step(c[0] + 1, c[1]); commit(); } else return; e.preventDefault();
}, true);
// The grid and what the next click would do
function paintHand() {
  if (!hand.on) return; const { cols, rows, W, H, zoom, at, view: size } = sys, w = W * zoom, h = H * zoom; vg.save(); vg.setTransform(1, 0, 0, 1, 0, 0); vg.translate(...at); vg.strokeStyle = '#ffffff38'; vg.lineWidth = 1; vg.beginPath(); for (let x = 0; x <= cols; x++) { vg.moveTo(x * w, 0); vg.lineTo(x * w, rows * h); } for (let y = 0; y <= rows; y++) { vg.moveTo(0, y * h); vg.lineTo(cols * w, y * h); } vg.stroke();
  const c = hand.tool === 'text' ? hand.cursor : hand.at; if (c && onScreen(c)) { vg.strokeStyle = '#fff'; vg.lineWidth = 3; vg.strokeRect(c[0] * w, c[1] * h, w, h); vg.strokeStyle = '#000'; vg.lineWidth = 1; vg.strokeRect(c[0] * w - 2, c[1] * h - 2, w + 4, h + 4); } vg.restore();
}
$('tools').innerHTML = TOOLS.map(([id, n]) => `<button data-tool="${id}">${n}</button>`).join('') + '<button id="wipe">Clear drawing</button><button id="empty">Empty screen</button>';
document.querySelectorAll('[data-tool]').forEach(b => { b.onclick = () => { hand.tool = b.dataset.tool; hand.cursor = null; handMark(); paint(); if (hand.tool === 'text') view.focus(); }; });
$('drawBtn').onclick = () => handOn(!hand.on); $('wipe').onclick = () => { state.paint = ''; redo(); };
$('empty').onclick = () => { state.paint = ''; state.pic = null; state.big.text = ''; state.big.from = ''; state.lines = []; state.sticks.on = false; state.frame.sym = ''; state.frame.kind = 'none'; state.preset = ''; redo(); };

// ---- the Betaflight logo: characters 160 to 255 of the font, 24 wide and 4 high. Ordinary Betaflight shows them at start-up
const LOGO = 160, logoMode = () => root.dataset.mode === 'logo', lsay = sayIn('l-state'), ownFont = {}; // hd, fhd: file as bytes, mono: text
const logo = { kind: 'hdz', im: null, zoom: 100, x: 0, y: 0, cut: false, invert: false, level: 128, dots: false };
const CELL = { hd: [24, 36], fhd: [36, 54], mono: [12, 18] }, PLACE = { hdz: { cols: 50, rows: 18, view: [1280, 720], at: [40, 36], zoom: 1 }, mono: { cols: 30, rows: 16, view: [1080, 864], at: [0, 0], zoom: 3 } };
const FILES = { hd: 'BTFL_000.bmp', fhd: 'BTFL_FHD_000.bmp' };
// The logo as RGBA, or null if there is no picture. The size is relative to filling the whole field
function logoPixels(kind) {
  if (!logo.im) return null; const [W, H] = CELL[kind], w = 24 * W, h = 4 * H, wide = kind === 'mono' ? 16 / 15 : 1, pic = cutOut(logo.im, logo.cut), k = Math.min(w * wide / pic.width, h / pic.height) * logo.zoom / 100, c = newCanvas(w, h), g = pen(c);
  g.imageSmoothingQuality = 'high'; g.translate(w / 2 + logo.x * W, h / 2 + logo.y * H); g.scale(k / wide, k); g.drawImage(pic, -pic.width / 2, -pic.height / 2); const im = g.getImageData(0, 0, w, h), p = im.data;
  for (let i = 0; i < p.length; i += 4) { p[i + 3] = p[i + 3] > 127 ? 255 : 0; if (logo.invert) for (const o of [0, 1, 2]) p[i + o] = 255 - p[i + o]; if (p[i] === KEY && p[i + 1] === KEY && p[i + 2] === KEY) p[i + 1] = KEY + 1; } // that grey means see-through
  if (kind === 'mono') { toMono(p, w, logo.level, logo.dots); outline(p, w); } return im;
}
// Cut into characters, HDZero: RGB in one piece, analog: 54 bytes each
function logoChars(kind) {
  const [W, H] = CELL[kind], p = logoPixels(kind).data, w = 24 * W, mono = kind === 'mono', out = mono ? [] : new Uint8Array(96 * W * H * 3).fill(KEY);
  for (let c = 0; c < 96; c++) { const x0 = c % 24 * W, y0 = (c / 24 | 0) * H, b = new Uint8Array(54); for (let i = 0; i < W * H; i++) { const s = ((y0 + (i / W | 0)) * w + x0 + i % W) * 4; if (mono) b[i >> 2] |= (!p[s + 3] ? 1 : p[s] > 127 ? 2 : 0) << (6 - 2 * (i & 3)); else if (p[s + 3]) out.set(p.subarray(s, s + 3), (c * W * H + i) * 3); } if (mono) out.push(b); }
  return out;
}
// The letters of the font that is in use, as RGBA
function logoFont(kind) {
  const key = kind + 'Seen'; if (!ownFont[kind]) { const old = state.font; state.font = 'betaflight'; const set = letters(kind); state.font = old; return c => c < LOGO ? letterRGBA(set, c, 0) : null; }
  const raw = ownFont[key] ||= kind === 'mono' ? parseMcm(ownFont.mono) : parseBmpFont(ownFont[kind], ...CELL[kind]), [W, H] = CELL[kind], n = W * H;
  return c => { const out = new Uint8Array(n * 4); for (let i = 0; i < n; i++) if (kind === 'mono') { const v = raw[c * n + i]; if (!(v & 1)) out.set([v * 127.5, v * 127.5, v * 127.5, 255], i * 4); } else { const s = (c * n + i) * 3; if (raw[s] !== KEY || raw[s + 1] !== KEY || raw[s + 2] !== KEY) { out.set(raw.subarray(s, s + 3), i * 4); out[i * 4 + 3] = 255; } } return out; };
}
const lv = $('lview'), lsheet = newCanvas(1, 1);
function paintLogo() {
  if (!logoMode() || !fonts) return; const mono = logo.kind === 'mono', p = PLACE[logo.kind], shown = mono ? 'mono' : 'hd', [W, H] = CELL[shown], g = lv.getContext('2d'), glyph = logoFont(shown); [lv.width, lv.height] = p.view; lv.style.setProperty('--ratio', mono ? 4 / 3 : 16 / 9);
  g.drawImage(scene(mono), 0, 0, ...p.view); lsheet.width = p.cols * W; lsheet.height = p.rows * H; const s = lsheet.getContext('2d'), put = (c, x, y) => { const r = glyph(c); if (r) s.putImageData(new ImageData(new Uint8ClampedArray(r), W, H), x * W, y * H); };
  const mx = p.cols >> 1, my = p.rows >> 1, im = logoPixels(shown), text = (t, x, y) => [...t].forEach((c, i) => c !== ' ' && put(c.charCodeAt(0), x + i, y));
  if (im) s.putImageData(im, (mx - 12) * W, (my - 5) * H); else for (let i = 0; i < 96; i++) put(LOGO + i, mx - 12 + i % 24, my - 5 + (i / 24 | 0));
  text('V2026.6.2', mx + 2, my); text('MENU:THR MID', mx - 8, my + 2); text('+ YAW LEFT', mx - 4, my + 3); text('+ PITCH UP', mx - 4, my + 4);
  g.imageSmoothingEnabled = !mono; const z = p.zoom; g.drawImage(lsheet, ...p.at, lsheet.width * z, lsheet.height * z);
  const box = [p.at[0] + (mx - 12) * W * z, p.at[1] + (my - 5) * H * z, 24 * W * z, 4 * H * z]; if (!im) { g.setLineDash([14, 10]); g.lineWidth = 3; g.strokeStyle = '#fff'; g.strokeRect(...box); if (!ownFont[shown]) { g.fillStyle = '#fff'; g.font = '600 34px system-ui, sans-serif'; g.textAlign = 'center'; g.shadowColor = '#000'; g.shadowBlur = 8; g.fillText('Your logo goes here', box[0] + box[2] / 2, box[1] + box[3] / 2 + 12); g.shadowBlur = 0; } g.setLineDash([]); }
}
function syncLogo() {
  const mono = logo.kind === 'mono', own = mono ? ownFont.mono : ownFont.hd || ownFont.fhd; $('lset').hidden = !logo.im; $('l-levelBox').hidden = $('l-dotsBox').hidden = !mono; $('lpick').textContent = logo.im ? 'Import another picture' : 'Import a picture';
  for (const k of ['zoom', 'level']) $('l-' + k).value = logo[k]; for (const k of ['cut', 'invert', 'dots']) $('l-' + k).checked = logo[k]; $('l-write').hidden = !mono || !usb; $('l-get').classList.toggle('primary', $('l-write').hidden); $('l-stock').hidden = !own; $('l-fontFile').accept = mono ? '.mcm' : '.bmp';
  $('l-fontHint').textContent = mono ? (usb ? 'Write logo to drone changes only the logo. The letters on your drone stay the way they are, so you don\'t need to import anything. ' : '') + 'For a font file, import the .mcm font you use, or the standard Betaflight font is taken.' : 'HDZero keeps the font on the SD card of the goggles, not on the drone. If you have your own, import it from resource/OSD/FC on that card. Only the logo in it changes. Otherwise the standard font is taken.';
  $('l-fontState').textContent = !own ? '' : mono ? 'Using your own font.' : ownFont.hd && ownFont.fhd ? 'Using your own font, both sizes.' : `Using your own ${ownFont.hd ? FILES.hd : FILES.fhd}. The other size comes from the standard font.`; $('l-fontState').dataset.k = 'ok';
  $('l-how').textContent = mono ? 'Then restart the drone. With the font file: Configurator, OSD tab, Font Manager, Open Font File, Upload Font.' : 'Unzip it onto the top level of the SD card, then restart the goggles. Only goggles with this font show your logo.';
  $('l-note').textContent = !logo.im ? '' : 'Drag the logo to move it. It shows with ordinary Betaflight, no flashing needed. My own text screen takes its place if that is switched on.'; paintLogo();
}
async function takeLogo(file) {
  const el = new Image(), url = URL.createObjectURL(file); el.src = url; try { await el.decode(); } catch { $('lhint').textContent = 'This browser can\'t open that file as a picture. Try a PNG or JPG.'; return; }
  const w = el.naturalWidth || 600, h = el.naturalHeight || 600, k = Math.min(1, 1128 / Math.max(w, h)), c = newCanvas(w * k, h * k); pen(c).drawImage(el, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
  logo.im = { c }; const { plain, level } = study(logo.im); Object.assign(logo, { zoom: 100, x: 0, y: 0, cut: plain, invert: false, level }); $('lhint').textContent = 'Or drop or paste one here.'; lsay(''); syncLogo();
}
async function takeFonts(files) {
  try {
    for (const f of files) {
      if (/\.mcm$/i.test(f.name)) { const t = await f.text(); parseMcm(t); ownFont.mono = t; delete ownFont.monoSeen; logo.kind = 'mono'; continue; }
      const b = new Uint8Array(await f.arrayBuffer()); let kind = null, why; for (const k of ['hd', 'fhd']) try { parseBmpFont(b, ...CELL[k]); kind = k; break; } catch (e) { why = e; } if (!kind) throw why; ownFont[kind] = b; delete ownFont[kind + 'Seen']; logo.kind = 'hdz';
    }
    $('lk-' + logo.kind).checked = true; syncLogo();
  } catch { syncLogo(); $('l-fontState').textContent = 'That is not a Betaflight font. HDZero fonts are called BTFL_000.bmp and BTFL_FHD_000.bmp, analog fonts end in .mcm.'; $('l-fontState').dataset.k = 'err'; }
}
const takeFiles = files => { const font = files.filter(f => /\.mcm$|^btfl_.*\.bmp$/i.test(f.name)); if (font.length) takeFonts(font); else if (files[0]) takeLogo(files[0]); };
document.querySelectorAll('[name=mode]').forEach(r => r.addEventListener('change', () => { root.dataset.mode = r.value; if (hand.on) handOn(false); if (logoMode()) syncLogo(); }));
document.querySelectorAll('[name=lkind]').forEach(r => r.addEventListener('change', () => { logo.kind = r.value; lsay(''); syncLogo(); }));
$('lpick').onclick = () => $('lfile').click(); $('lfile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) takeLogo(f); };
$('l-import').onclick = () => $('l-fontFile').click(); $('l-fontFile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) takeFonts(f); };
$('l-stock').onclick = () => { for (const k of logo.kind === 'mono' ? ['mono'] : ['hd', 'fhd']) { delete ownFont[k]; delete ownFont[k + 'Seen']; } syncLogo(); };
for (const k of ['zoom', 'level', 'cut', 'invert', 'dots']) $('l-' + k).addEventListener('input', e => { logo[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; paintLogo(); });
$('l-centre').onclick = () => { logo.x = logo.y = 0; paintLogo(); };
let pull = null; lv.addEventListener('pointerdown', e => { if (logo.im) { pull = { x: e.clientX, y: e.clientY, lx: logo.x, ly: logo.y }; lv.setPointerCapture(e.pointerId); } });
lv.addEventListener('pointermove', e => { if (!pull) return; const p = PLACE[logo.kind], [W, H] = CELL[logo.kind === 'mono' ? 'mono' : 'hd'], k = p.view[0] / lv.getBoundingClientRect().width / p.zoom; logo.x = clamp(pull.lx + (e.clientX - pull.x) * k / W, -24, 24); logo.y = clamp(pull.ly + (e.clientY - pull.y) * k / H, -4, 4); paintLogo(); });
for (const n of ['pointerup', 'pointercancel']) lv.addEventListener(n, () => { pull = null; });
const needPicture = () => { if (logo.im) return false; lsay('Import a picture for your logo first.', 'err'); return true; };
$('l-get').onclick = async () => {
  if (needPicture()) return; const b = $('l-get'); b.disabled = true; lsay('Making the font…'); await new Promise(ok => setTimeout(ok, 20));
  try {
    if (logo.kind === 'mono') { let t = ownFont.mono; if (!t) { const px = new Uint8Array(256 * 216).fill(1), old = state.font; state.font = 'betaflight'; px.set(letters('mono').raw); state.font = old; t = buildMcm(px); } const data = new TextEncoder().encode(patchMcm(t, LOGO, logoChars('mono'))); await saveFile('my-logo.mcm', data); lsay('Saved my-logo.mcm', 'ok'); }
    else {
      const files = []; for (const k of ['hd', 'fhd']) { const [W, H] = CELL[k]; let f = ownFont[k]; if (!f) { const all = new Uint8Array(256 * W * H * 3).fill(KEY); all.set(letters(k).raw); f = buildBmpFont(all, W, H); } const data = patchBmpFont(f, W, H, LOGO, logoChars(k)), p = await pack(data); files.push(['resource/OSD/FC/' + FILES[k], data, ...p ? [p] : []]); }
      await saveFile('my-logo-font.zip', zip(files)); lsay('Saved my-logo-font.zip', 'ok');
    }
  } catch (e) { lsay(whyNot(e), 'err'); } finally { b.disabled = false; }
};
$('l-write').onclick = () => { if (needPicture()) return; overCable(async port => { $('l-write').disabled = true; try { const name = await writeFont(port, logoChars('mono').map((c, i) => [LOGO + i, c]), (part, n) => lsay(`Writing the logo to ${n}… ${Math.round(part * 100)}%`)); lsay(`Your logo is on ${name}. Unplug the drone and plug it in again to see it.`, 'ok'); } finally { $('l-write').disabled = false; } }, lsay); };

// ---- start
start0(); window.claude?.hot?.snapshot?.(() => bundle());
const start = async kept => {
  menu = await load1('options.json'); startMake(); fontChoices();
  const b = readStore(BOARD); if (typeof b === 'string') $('board').value = b; getBoards().then(showBoard).catch(() => { /* asked again when the file is wanted */ }); sync(); paint();
  const [f] = await Promise.all([load1('fonts.json'), ...PRESETS.filter(p => !['blocks', 'small'].includes(p.font)).map(p => document.fonts?.load(`40px "${p.font}"`).catch(() => {}))]); fonts = f; takeKept(readStore(OWNFONT));
  try { await load(kept?.state ? kept : readStore(STORE)); } catch { start0(); await adopt(); }
  now = JSON.stringify(state); buttons(); root.dataset.ready = '1';
};
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
