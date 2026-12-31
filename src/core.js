// ---------------------------------------------------------------- core: no page access in here, so it can be tested on its own
const PIC_COLS = 50, PIC_ROWS = 18, LINES = 10, LINE_LEN = 40, TILE_BASE = 0xA0, TILES = 96;
const KEY = 127; // HDZero goggles show pure mid grey (127,127,127) as see-through

// ---- bytes
const fromBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// Raw deflate reader for the built-in fonts
function inflate(src, size) {
  const out = new Uint8Array(size); let o = 0, p = 0, bits = 0, n = 0;
  const need = c => { while (n < c) { bits |= src[p++] << n; n += 8; } const v = bits & ((1 << c) - 1); bits >>>= c; n -= c; return v; };
  const tree = lens => {
    const count = new Uint16Array(16), next = new Uint16Array(16), syms = new Uint16Array(lens.length);
    lens.forEach(l => count[l]++); count[0] = 0;
    for (let i = 1; i < 16; i++) next[i] = next[i - 1] + count[i - 1];
    lens.forEach((l, i) => { if (l) syms[next[l]++] = i; });
    return { count, syms };
  };
  const read = t => { let code = 0, first = 0, index = 0; for (let l = 1; l < 16; l++) { code |= need(1); const c = t.count[l]; if (code - c < first) return t.syms[index + code - first]; index += c; first = (first + c) << 1; code <<= 1; } throw Error('font data'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  let last;
  do {
    last = need(1); const type = need(2);
    if (!type) { bits = n = 0; const len = src[p] | src[p + 1] << 8; p += 4; out.set(src.subarray(p, p + len), o); p += len; o += len; continue; }
    let lit, dist;
    if (type === 1) { lit = tree([...Array(288)].map((_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)); dist = tree(Array(30).fill(5)); }
    else {
      const nl = need(5) + 257, nd = need(5) + 1, nc = need(4) + 4, cl = Array(19).fill(0);
      for (let i = 0; i < nc; i++) cl[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = need(3);
      const t = tree(cl), lens = [];
      while (lens.length < nl + nd) { const s = read(t); if (s < 16) lens.push(s); else { const v = s === 16 ? lens[lens.length - 1] : 0; let r = s === 16 ? 3 + need(2) : s === 17 ? 3 + need(3) : 11 + need(7); while (r--) lens.push(v); } }
      lit = tree(lens.slice(0, nl)); dist = tree(lens.slice(nl));
    }
    for (;;) {
      const s = read(lit); if (s < 256) { out[o++] = s; continue; } if (s === 256) break;
      let len = LB[s - 257] + need(LX[s - 257]); const d = read(dist), back = DB[d] + need(DX[d]);
      while (len--) { out[o] = out[o - back]; o++; }
    }
  } while (!last);
  return out;
}

const CRC32 = Uint32Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ (i >>> 1) : i >>> 1; return i; });
const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC32[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };

// The files in a ZIP that want(name) says yes to: [name, bytes]
function unzip(b, want) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = []; let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('This is not a ZIP file.');
  for (let i = 0, n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); i < n && p + 46 <= b.length; i++) {
    const how = v.getUint16(p + 10, true), packed = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true), len = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + len)); p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!want(name) || size > 8e6 || how && how !== 8) continue; const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = b.subarray(from, from + packed); out.push([name, how ? inflate(data, size) : data.slice()]);
  }
  return out;
}
// files: [name, bytes, packedBytes?] where packedBytes is raw deflate
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
  const w = (list) => { const b = new Uint8Array(list.reduce((a, [s]) => a + s, 0)), v = new DataView(b.buffer); let o = 0; for (const [s, x] of list) { s === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += s; } return b; };
  for (const [name, bytes, packed] of files) {
    const n = enc.encode(name), data = packed || bytes, m = packed ? 8 : 0, c = crc32(bytes), t = 0, d = 0x5A21; // fixed date
    const head = [[2, 20], [2, 0x800], [2, m], [2, t], [2, d], [4, c], [4, data.length], [4, bytes.length], [2, n.length], [2, 0]];
    parts.push(w([[4, 0x04034b50], ...head]), n, data);
    dir.push(w([[4, 0x02014b50], [2, 20], ...head, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), n);
    at += 30 + n.length + data.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0);
  const all = [...parts, ...dir, w([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]])];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let o = 0; for (const b of all) { out.set(b, o); o += b.length; } return out;
}

// ---- fonts
// HDZero: glyphs as RGB, 3 bytes a pixel, top row first
function parseBmpFont(file, W, H) {
  const v = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (file[0] !== 0x42 || file[1] !== 0x4D || v.getUint16(28, true) !== 24) throw Error('This is not a 24-bit BMP font.');
  const width = v.getInt32(18, true), height = v.getInt32(22, true), edge = width === 16 * W ? 0 : 6;
  if (width !== (W + edge) * 16 + edge || height < (H + edge) * 32 + edge) throw Error(`Expected a ${16 * W} × ${32 * H} font, this one is ${width} × ${height}.`);
  const line = (((W + edge) * 16 + edge) * 3 + 3) & ~3, data = 54 + v.getUint32(46, true), out = new Uint8Array(256 * W * H * 3);
  for (let c = 0; c < 256; c++) {
    const col = c & 15, row = 31 - (c >> 4), at = data + (row + 1) * edge * line + (col + 1) * edge * 3 + row * H * line + col * W * 3;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = at + (H - 1 - y) * line + x * 3, d = (c * H + y) * W * 3 + x * 3; out[d] = file[s + 2]; out[d + 1] = file[s + 1]; out[d + 2] = file[s]; }
  }
  return out;
}
// The goggles read 512 characters; Betaflight can only use the first 256, the rest stays see-through
function buildBmpFont(glyphs, W, H) {
  const line = 16 * W * 3, size = line * 32 * H, out = new Uint8Array(54 + size + 2), v = new DataView(out.buffer);
  out.fill(KEY, 54); out[54 + size] = out[55 + size] = 0;
  [[0, 2, 0x4D42], [2, 4, out.length], [10, 4, 54], [14, 4, 40], [18, 4, 16 * W], [22, 4, 32 * H], [26, 2, 1], [28, 2, 24], [30, 4, 0], [34, 4, size + 2], [38, 4, 2834], [42, 4, 2834], [46, 4, 0], [50, 4, 0]].forEach(([o, s, x]) => s === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true));
  for (let c = 0; c < 256; c++) {
    const at = 54 + (31 - (c >> 4)) * H * line + (c & 15) * W * 3;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (c * H + y) * W * 3 + x * 3, d = at + (H - 1 - y) * line + x * 3; out[d] = glyphs[s + 2]; out[d + 1] = glyphs[s + 1]; out[d + 2] = glyphs[s]; }
  }
  return out;
}
// Analog: 12 × 18 pixels, 2 bits each: 0 black, 1 see-through, 2 white
function parseMcm(text) {
  const l = text.trim().split(/\s+/); if (l[0] !== 'MAX7456' || l.length < 1 + 256 * 64) throw Error('This is not a Betaflight .mcm font.');
  const out = new Uint8Array(256 * 216);
  for (let c = 0; c < 256; c++) for (let b = 0; b < 54; b++) { const v = parseInt(l[1 + c * 64 + b], 2); for (let k = 0; k < 4; k++) out[c * 216 + b * 4 + k] = (v >> (6 - 2 * k)) & 3; }
  return out;
}
function buildMcm(px) {
  const l = ['MAX7456'];
  for (let c = 0; c < 256; c++) for (let b = 0; b < 64; b++) { let v = 0x55; if (b < 54) { v = 0; for (let k = 0; k < 4; k++) v = v << 2 | px[c * 216 + b * 4 + k]; } l.push(v.toString(2).padStart(8, '0')); }
  return l.join('\n');
}

// Replacing characters inside a font file. Everything else in the file stays as it is, byte for byte
// glyphs: RGB, 3 bytes a pixel, for characters first, first + 1, ...
function patchBmpFont(file, W, H, first, glyphs) {
  parseBmpFont(file, W, H); const v = new DataView(file.buffer, file.byteOffset, file.byteLength), edge = v.getInt32(18, true) === 16 * W ? 0 : 6, line = (((W + edge) * 16 + edge) * 3 + 3) & ~3, data = 54 + v.getUint32(46, true), out = file.slice();
  for (let i = 0; i < glyphs.length / (W * H * 3); i++) {
    const c = first + i, col = c & 15, row = 31 - (c >> 4), at = data + (row + 1) * edge * line + (col + 1) * edge * 3 + row * H * line + col * W * 3;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = at + (H - 1 - y) * line + x * 3, s = (i * H + y) * W * 3 + x * 3; out[d] = glyphs[s + 2]; out[d + 1] = glyphs[s + 1]; out[d + 2] = glyphs[s]; }
  }
  return out;
}
// chars: 54 bytes for each character
function patchMcm(text, first, chars) {
  parseMcm(text); let n = -1; // lines after the first one
  return text.replace(/\S+/g, l => { n++; const c = Math.floor((n - 1) / 64) - first, b = (n - 1) % 64; return n && c >= 0 && c < chars.length && b < 54 ? chars[c][b].toString(2).padStart(8, '0') : l; });
}

// ---- picture to tiles
// Groups n cells that look alike until no more than budget groups are left. feats holds dims numbers per cell
function shareTiles(n, dims, feats, budget, weight) {
  const cent = feats.slice(), size = Float64Array.from(weight), alive = new Uint8Array(n).fill(1), near = new Int32Array(n), dist = new Float64Array(n), owner = Int32Array.from({ length: n }, (_, i) => i);
  const d2 = (a, ai, b, bi) => { let s = 0; for (let k = 0, x = ai * dims, y = bi * dims; k < dims; k++) { const d = a[x + k] - b[y + k]; s += d * d; } return s; };
  const cost = (i, j) => d2(cent, i, cent, j) * size[i] * size[j] / (size[i] + size[j]);
  const find = i => { let best = Infinity, at = -1; for (let j = 0; j < n; j++) if (j !== i && alive[j]) { const c = cost(i, j); if (c < best) { best = c; at = j; } } near[i] = at; dist[i] = best; };
  for (let i = 0; i < n; i++) dist[i] = Infinity;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const c = cost(i, j); if (c < dist[i]) { dist[i] = c; near[i] = j; } if (c < dist[j]) { dist[j] = c; near[j] = i; } }
  for (let left = n; left > budget; left--) {
    let i = -1; for (let k = 0; k < n; k++) if (alive[k] && (i < 0 || dist[k] < dist[i])) i = k;
    const j = near[i], t = size[i] + size[j];
    for (let k = 0; k < dims; k++) cent[i * dims + k] = (cent[i * dims + k] * size[i] + cent[j * dims + k] * size[j]) / t;
    size[i] = t; alive[j] = 0; for (let k = 0; k < n; k++) if (owner[k] === j) owner[k] = i;
    find(i);
    for (let k = 0; k < n; k++) if (alive[k] && k !== i) { if (near[k] === i || near[k] === j) find(k); else { const c = cost(i, k); if (c < dist[k]) { dist[k] = c; near[k] = i; } } }
  }
  // Every cell picks the group it fits best, a few times over
  let error = 0;
  for (let round = 0; round < 4; round++) {
    const ids = [...new Set(owner)], sum = new Map(ids.map(i => [i, new Float32Array(dims)])), num = new Map(ids.map(i => [i, 0]));
    for (let k = 0; k < n; k++) { const m = sum.get(owner[k]); num.set(owner[k], num.get(owner[k]) + weight[k]); for (let q = 0; q < dims; q++) m[q] += feats[k * dims + q] * weight[k]; }
    for (const i of ids) { const m = sum.get(i), c = num.get(i); for (let q = 0; q < dims; q++) m[q] /= c; }
    let moved = 0; error = 0;
    for (let k = 0; k < n; k++) { let best = Infinity, at = owner[k]; for (const i of ids) { const d = d2(feats, k, sum.get(i), 0); if (d < best) { best = d; at = i; } } if (at !== owner[k]) { owner[k] = at; moved++; } error += best * weight[k]; }
    if (!moved) break;
  }
  return { owner, error: Math.sqrt(error / (weight.reduce((a, b) => a + b, 0) * dims || 1)) };
}

// px: RGBA of the whole screen (alpha is 0 or 255), W × H the size of a cell.
// Gives the tile map and, for each tile, the distinct cells that it stands for: [cell, how often it occurs]
// Cells with no more than least covered pixels count as empty, so that a stray edge does not cost a tile
// care: optional weight per cell, for the ones that must keep their shape
function makeTiles(px, cols, rows, W, H, budget, least = 0, care = null) {
  const cells = [], ids = new Map(), uniqueOf = [], uniques = [], stride = cols * W * 4, u32 = new Uint32Array(px.buffer, px.byteOffset, px.byteLength >> 2);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let h1 = 0x811c9dc5, h2 = 5381, seen = 0;
    for (let y = 0; y < H; y++) { let i = (r * H + y) * cols * W + c * W; for (let x = 0; x < W; x++, i++) { const v = u32[i] >>> 24 ? u32[i] : 0; if (v) seen++; h1 = Math.imul(h1 ^ v, 16777619); h2 = Math.imul(h2, 33) ^ v ^ (v >>> 15); } }
    if (seen <= least) continue;
    const key = h1 + ':' + h2, at = r * cols + c; let id = ids.get(key); if (id === undefined) { id = uniques.length; ids.set(key, id); uniques.push(at); } cells.push(at); uniqueOf.push(id);
  }
  const n = uniques.length, times = Array(n).fill(0); uniqueOf.forEach((u, i) => { times[u] += care ? care[cells[i]] : 1; }); let owner = Int32Array.from({ length: n }, (_, i) => i), error = 0;
  if (n > budget && budget > 0) {
    // Compare cells by a coarse copy: 6 × 9 patches of colour and coverage. The rim counts more, so that lines meet at cell edges
    const bx = 6, by = 9, dims = bx * by * 4, feats = new Float32Array(n * dims), sx = W / bx, sy = H / by, area = sx * sy;
    for (let i = 0; i < n; i++) {
      const r = uniques[i] / cols | 0, c = uniques[i] % cols, f = i * dims;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (r * H + y) * stride + (c * W + x) * 4, k = f + ((y / sy | 0) * bx + (x / sx | 0)) * 4; if (px[s + 3]) { feats[k] += px[s] - 128; feats[k + 1] += px[s + 1] - 128; feats[k + 2] += px[s + 2] - 128; feats[k + 3] += 200; } }
      for (let q = 0; q < bx * by; q++) { const x = q % bx, y = q / bx | 0, rim = (!x || !y || x === bx - 1 || y === by - 1 ? 1.35 : 1) / area; for (let k = 0; k < 4; k++) feats[f + q * 4 + k] *= rim; }
    }
    ({ owner, error } = shareTiles(n, dims, feats, budget, times));
  }
  const map = new Uint16Array(cols * rows), number = new Map(), members = [];
  if (budget > 0) cells.forEach((at, i) => { const o = owner[uniqueOf[i]]; let t = number.get(o); if (!t) { t = members.push([]); number.set(o, t); } if (uniques[uniqueOf[i]] === at) members[t - 1].push([at, times[uniqueOf[i]]]); map[at] = t; });
  return { map, members, unique: n, cells: cells.length, error };
}
// The pixels of one tile: where several cells share it, each pixel takes the colour that most of them have
function drawTile(px, cols, W, H, cells) {
  const out = new Uint8Array(W * H * 4), stride = cols * W * 4, at = cells.map(([c]) => (c / cols | 0) * H * stride + (c % cols) * W * 4), n = at.length, key = new Int32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4, off = y * stride + x * 4; let win = at[0] + off;
    if (n > 1) {
      for (let i = 0; i < n; i++) { const s = at[i] + off; key[i] = px[s + 3] ? (px[s] >> 4) << 8 | (px[s + 1] >> 4) << 4 | px[s + 2] >> 4 : -1; }
      let top = 0; for (let i = 0; i < n; i++) { let v = 0; for (let j = 0; j < n; j++) if (key[j] === key[i]) v += cells[j][1]; if (v > top) { top = v; win = at[i] + off; } }
    }
    if (px[win + 3]) { out[o] = px[win]; out[o + 1] = px[win + 1]; out[o + 2] = px[win + 2]; out[o + 3] = 255; }
  }
  return out;
}

// ---- chunky pixels: a big picture stays recognisable when its detail is reduced evenly
// Averages bx × by patches per cell and picks a small palette. Gives patch colours: [r, g, b, covered]
function patches(px, cols, rows, W, H, bx, by, colours) {
  const nx = cols * bx, ny = rows * by, sum = new Float64Array(nx * ny * 5), w = cols * W, h = rows * H;
  for (let y = 0; y < h; y++) { const q = (y * by / H | 0) * nx; for (let x = 0; x < w; x++) { const s = (y * w + x) * 4, k = (q + (x * bx / W | 0)) * 5; sum[k + 4]++; if (px[s + 3]) { sum[k] += px[s]; sum[k + 1] += px[s + 1]; sum[k + 2] += px[s + 2]; sum[k + 3]++; } } }
  const out = new Uint8Array(nx * ny * 4), list = [];
  for (let i = 0; i < nx * ny; i++) { const n = sum[i * 5 + 3]; if (n * 2 >= sum[i * 5 + 4] && n) { list.push(i); for (let k = 0; k < 3; k++) out[i * 4 + k] = sum[i * 5 + k] / n; out[i * 4 + 3] = 255; } }
  if (!list.length || !colours) return out;
  // Median cut, then a few rounds of averaging
  let boxes = [list];
  while (boxes.length < colours) {
    let pick = -1, chan = 0, most = 0;
    boxes.forEach((b, j) => { if (b.length < 2) return; for (let k = 0; k < 3; k++) { let m = 0, v = 0; for (const i of b) m += out[i * 4 + k]; m /= b.length; for (const i of b) v += (out[i * 4 + k] - m) ** 2; if (v > most) { most = v; pick = j; chan = k; } } });
    if (pick < 0) break; const b = boxes[pick].sort((p, q) => out[p * 4 + chan] - out[q * 4 + chan]); let m = 0; for (const i of b) m += out[i * 4 + chan]; m /= b.length; let cut = b.findIndex(i => out[i * 4 + chan] > m); if (cut < 1) cut = b.length >> 1; boxes.splice(pick, 1, b.slice(0, cut), b.slice(cut));
  }
  let pal = boxes.map(b => [0, 1, 2].map(k => b.reduce((a, i) => a + out[i * 4 + k], 0) / b.length));
  const near = i => { let best = Infinity, at = 0; pal.forEach((c, j) => { const d = 2 * (c[0] - out[i * 4]) ** 2 + 4 * (c[1] - out[i * 4 + 1]) ** 2 + 3 * (c[2] - out[i * 4 + 2]) ** 2; if (d < best) { best = d; at = j; } }); return at; };
  for (let r = 0; r < 6; r++) { const acc = pal.map(() => [0, 0, 0, 0]); for (const i of list) { const a = acc[near(i)]; for (let k = 0; k < 3; k++) a[k] += out[i * 4 + k]; a[3]++; } pal = pal.map((c, j) => acc[j][3] ? acc[j].slice(0, 3).map(v => v / acc[j][3]) : c); }
  const chosen = list.map(near); list.forEach((i, q) => { const c = pal[chosen[q]]; for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(c[k]); });
  return out;
}
// Paints patches back at any cell size
function paintPatches(p, cols, rows, W, H, bx, by) {
  const w = cols * W, h = rows * H, out = new Uint8Array(w * h * 4), src = new Uint32Array(p.buffer), dst = new Uint32Array(out.buffer);
  for (let y = 0; y < h; y++) { const q = (y * by / H | 0) * cols * bx; for (let x = 0; x < w; x++) dst[y * w + x] = src[q + (x * bx / W | 0)]; }
  return out;
}

// ---- one screen out of its layers
const LOOKS = { fine: [4, 6], chunky: [2, 3] };
// Black and white for analog. level is the brightness that turns white, dots gives in-between shades a pattern
function toMono(px, w, level, dots, step = 1) {
  const pattern = [-56, 24, 64, -16];
  for (let i = 0, n = px.length >> 2; i < n; i++) { const o = i * 4; if (!px[o + 3]) continue; const lum = px[o] * 0.3 + px[o + 1] * 0.59 + px[o + 2] * 0.11, x = (i % w) / step & 1, y = (i / w | 0) / step & 1; px[o] = px[o + 1] = px[o + 2] = lum + (dots ? pattern[y * 2 + x] : 0) >= level ? 255 : 0; }
}
// A black rim keeps white shapes readable against a bright sky
function outline(px, w) {
  const h = px.length / 4 / w, add = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (px[i * 4 + 3]) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, j = (Y * w + X) * 4; if (X >= 0 && X < w && Y >= 0 && Y < h && px[j + 3] && px[j] > 127) { add.push(i); break; } } }
  for (const i of add) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 0; px[i * 4 + 3] = 255; }
}
// s: { cols, rows, W, H, frame, pic, big: RGBA or null, look: smooth | fine | chunky, mono, level, dots, rim, small }
// small holds the patches of a picture that was already reduced, to repeat it at another cell size
function buildScreen(s) {
  const { cols, rows, W, H } = s, w = cols * W, out = new Uint8Array(w * rows * H * 4); let small = s.small || null, pic = s.pic;
  if (pic && s.look !== 'smooth') {
    const [bx, by] = LOOKS[s.look];
    if (!small) { small = patches(pic, cols, rows, W, H, bx, by, s.mono ? 0 : 10); if (s.mono) toMono(small, cols * bx, s.level, s.dots); }
    pic = paintPatches(small, cols, rows, W, H, bx, by);
  } else if (pic && s.mono) { pic = pic.slice(); toMono(pic, w, s.level, s.dots); }
  for (const [layer, plain] of [[s.frame, 1], [pic, 0], [s.big, 1]]) {
    if (!layer) continue; let l = layer; if (plain && s.mono) { l = layer.slice(); toMono(l, w, 128, false); }
    for (let i = 0; i < out.length; i += 4) if (l[i + 3] > 127) { out[i] = l[i]; out[i + 1] = l[i + 1]; out[i + 2] = l[i + 2]; out[i + 3] = 255; }
  }
  if (s.mono) { if (s.rim) outline(out, w); }
  else for (let i = 0; i < out.length; i += 4) if (out[i + 3] && out[i] === KEY && out[i + 1] === KEY && out[i + 2] === KEY) out[i] = out[i + 1] = out[i + 2] = KEY + 4;
  return { px: out, small };
}
// Finds the sharpest look that fits. Nearly empty cells are only given up when tiles are short
function fitScreen(s, budget) {
  const [least, more] = s.mono ? [4, 26] : [5, 26];
  // Letters matter more than the picture around them
  const care = new Uint8Array(s.cols * s.rows).fill(1); if (s.big) for (let i = 0, w = s.cols * s.W; i < s.big.length >> 2; i++) if (s.big[i * 4 + 3] > 127) care[((i / w | 0) / s.H | 0) * s.cols + ((i % w) / s.W | 0)] = 8;
  const count = look => { const b = buildScreen({ ...s, look }); return { b, look, all: makeTiles(b.px, s.cols, s.rows, s.W, s.H, 1e9, least) }; };
  const finish = ({ b, look, all }) => ({ ...b, ...(all.unique <= budget ? all : makeTiles(b.px, s.cols, s.rows, s.W, s.H, budget, more, care)), look });
  if (s.look !== 'auto') return finish(count(s.look));
  const smooth = count('smooth'), n = smooth.all.unique; if (!s.pic || n <= budget) return finish(smooth);
  if (n <= budget * 1.5) { const r = finish(smooth); if (r.error <= 5) return r; }
  return finish(count('fine'));
}

// ---- sideways letters: turn a glyph without squeezing it. px: n bytes per pixel, blank: the see-through value
function lettersBox(font, W, H, n, blank) { // rows that the letters use
  let a = H, b = 0; for (let c = 0x21; c < 0x5B; c++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!blank(font, (c * H + y) * W * n + x * n)) { a = Math.min(a, y); b = Math.max(b, y); } return (a + b + 1) / 2;
}
function turnGlyph(font, c, W, H, n, turn, middle, clear) {
  const out = new Uint8Array(W * H * n), top = Math.round(middle - W / 2), side = (H - W) / 2;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [sx, sy] = turn === 2 ? [W - 1 - x, H - 1 - y] : turn === 1 ? [y - side, top + W - 1 - x] : [W - 1 - (y - side), top + x], o = (y * W + x) * n;
    const inside = sx >= 0 && sx < W && sy >= 0 && sy < H; for (let k = 0; k < n; k++) out[o + k] = inside ? font[(c * H + sy) * W * n + sx * n + k] : clear;
  }
  return out;
}

// ---- text lines, the same way the firmware does it
const SAMPLE = { VBAT: '16.40', CELL: '4.10', CELLS: '4', RPM: 'OFF', KV: '1960', POLES: '14', THR: 'SCALE 80', MOTOR: '100', PILOT: 'PILOT', CRAFT: 'CRAFT', PID: '1', RATE: '1', VER: '2026.6.2', VTX: 'R2' };
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const CAN_SHOW = { VBAT: '0123456789.', CELL: '0123456789.', CELLS: '0123456789', RPM: 'OFN0123456789', KV: '0123456789', POLES: '0123456789', THR: 'OFSCALEIP0123456789', MOTOR: '0123456789', PILOT: LETTERS, CRAFT: LETTERS, PID: LETTERS, RATE: LETTERS, VER: '0123456789.', VTX: 'ABEFRLU12345678' };
function formatLine(text, values = SAMPLE) {
  const out = [];
  for (let i = 0; i < text.length && out.length < PIC_COLS;) {
    const end = text[i] === '{' ? text.indexOf('}', i) : -1;
    if (end < 0) { const c = text[i++].toUpperCase().charCodeAt(0); out.push(c >= 32 && c <= 95 ? c : 32); continue; }
    const name = text.slice(i + 1, end).toUpperCase(); i = end + 1;
    if (/^[0-9A-F]{2}$/.test(name)) out.push(parseInt(name, 16) || 32);
    else if (name in values) for (const c of values[name].toUpperCase()) if (out.length < PIC_COLS) out.push(c.charCodeAt(0));
  }
  return out;
}
// Characters that a set of lines can show, for sideways text
function charactersIn(lines) {
  const set = new Set();
  for (const l of lines) { for (const c of formatLine(l.text.replace(/\{(\w+)\}/g, (m, n) => /^[0-9A-F]{2}$/i.test(n) ? ' ' : ''))) set.add(c); l.text.replace(/\{(\w+)\}/g, (m, n) => { for (const c of CAN_SHOW[n.toUpperCase()] || '') set.add(c.charCodeAt(0)); }); }
  set.delete(32); return String.fromCharCode(...[...set].sort((a, b) => a - b));
}
const STEP = [[1, 0], [0, 1], [-1, 0], [0, -1]];
// The first of n cells. l.mid: x and y are the middle of the text instead of its first character
const firstCell = (at, n, step) => at - (n >> 1) + (step < 0 ? n - 1 : 0);
function lineStart(l, n, turn) { const [dx, dy] = STEP[turn]; if (!l.mid) return [l.x, l.y]; return dy ? [l.x, firstCell(l.y, n, dy)] : [turn ? firstCell(l.x, n, dx) : Math.max(0, firstCell(l.x, n, dx)), l.y]; }

// ---- commands
// Betaflight's command line takes ? for a request to complete the command and # for a comment, so both go by number
function typed(text, max) { const t = text.replace(/[?#]/g, c => c === '?' ? '{3F}' : '{23}'); return t.length <= max ? t : text.replace(/[?#]/g, ' '); }
const crc16 = (crc, bytes) => { for (const b of bytes) { crc ^= b << 8; for (let k = 0; k < 8; k++) crc = (crc & 0x8000 ? crc << 1 ^ 0x1021 : crc << 1) & 0xFFFF; } return crc; };
const ascii = s => [...s].map(c => c.charCodeAt(0));
// d: { cols, always, osd, turn (0-3), glyphs, big: {x, y, mid, scale, sym, text}, lines: [{x, y, mid, text}], map: character of each of the 50 × 18 cells, 0 for see-through }
const centred = (d, l) => l.mid && l.x === d.cols >> 1, columnByte = (d, l) => centred(d, l) ? 0xFF : l.x | (l.mid ? 0x80 : 0);
// Bit 0: the normal OSD stays on. Above it: 1 + the top row of the stick boxes
const optionsByte = d => (d.osd ? 1 : 0) | (d.big.sticks >= 0 ? d.big.sticks + 1 << 1 : 0);
function commands(d) {
  const lines = d.lines.slice(0, LINES), hex = v => v.toString(16).toUpperCase().padStart(2, '0');
  const col = l => centred(d, l) ? 'c' : (l.mid ? 'c' : '') + l.x, byte = l => columnByte(d, l), b = d.big;
  let crc = crc16(0xFFFF, [d.always ? 1 : 0, optionsByte(d), d.turn, ...ascii(d.glyphs), 0, byte(b), b.y, b.scale, b.sym, ...ascii(b.text), 0]);
  for (let i = 0; i < LINES; i++) { const l = lines[i]; crc = crc16(crc, l && l.text ? [byte(l), l.y, ...ascii(l.text), 0] : [0, 0, 0]); }
  crc = crc16(crc, d.map);
  const out = ['batch start', 'prearm reset', 'prearm show ' + (d.always ? 'always' : 'first'), 'prearm osd ' + (d.osd ? 'on' : 'off'), 'prearm turn ' + d.turn * 90];
  if (b.sticks >= 0) out.splice(4, 0, 'prearm sticks ' + b.sticks);
  if (d.glyphs) out.push('prearm glyphs ' + d.glyphs);
  out.push(`prearm big ${col(b)} ${b.y} ${b.scale} ${hex(b.sym)}`); if (b.text) out.push('prearm bigtext ' + b.text);
  lines.forEach((l, i) => l.text && out.push(`prearm text ${i} ${col(l)} ${l.y} ${l.text}`));
  for (let y = 0; y < PIC_ROWS; y++) { const row = [...d.map.slice(y * PIC_COLS, (y + 1) * PIC_COLS)], a = row.findIndex(v => v); if (a < 0) continue; let b = PIC_COLS; while (!row[b - 1]) b--; out.push(`prearm row ${y} ${a} ${row.slice(a, b).map(hex).join('')}`); }
  out.push('prearm check ' + crc.toString(16).toUpperCase().padStart(4, '0'), 'prearm on', 'save');
  return out.join('\n');
}

// ---- the design inside a firmware file
const SLOT = 'PREARM-DESIGN-1\0', DESIGN_BYTES = 1414;
// The same bytes as prearmConfig_t in prearm.h. The last two are an ID: a board that finds a new one takes the design over
function designBytes(d) {
  const out = new Uint8Array(DESIGN_BYTES), text = (at, s) => out.set(ascii(s), at), b = d.big;
  out.set([1, d.always ? 1 : 0, optionsByte(d), d.turn]); text(4, d.glyphs); out.set([columnByte(d, b), b.y, b.scale, b.sym], 53); text(57, b.text);
  d.lines.slice(0, LINES).forEach((l, i) => { if (l.text) { out.set([columnByte(d, l), l.y], 82 + i * 43); text(84 + i * 43, l.text); } });
  out.set(d.map, 512); const id = crc16(0xFFFF, out.subarray(0, 1412)) || 1; out.set([id >> 8, id & 255], 1412); return out;
}
// Gives a copy of a firmware image with the design in its slot
function bake(image, d) {
  const name = ascii(SLOT), at = []; for (let i = image.indexOf(name[0]); i >= 0; i = image.indexOf(name[0], i + 1)) if (name.every((c, k) => image[i + k] === c)) at.push(i);
  if (at.length !== 1) throw Error('This firmware has no place for a design'); const out = image.slice(); out.set(designBytes(d), at[0] + name.length); return out;
}
// Intel HEX, record by record the way the compiler's own tool writes it. parts: [address, length] of each piece of the image
function writeHex(image, parts, start) {
  const out = [], digits = [...Array(256).keys()].map(v => v.toString(16).toUpperCase().padStart(2, '0')); let from = 0, high = -1;
  const record = (type, addr, bytes) => { let sum = bytes.length + (addr >> 8) + (addr & 255) + type, s = ':' + digits[bytes.length] + digits[addr >> 8] + digits[addr & 255] + digits[type]; for (const b of bytes) { s += digits[b]; sum += b; } out.push(s + digits[-sum & 255]); };
  for (const [address, length] of parts) for (let i = 0; i < length;) {
    const addr = address + i, n = Math.min(16, length - i, 0x10000 - addr % 0x10000), top = Math.floor(addr / 0x10000); if (top !== high) { record(4, 0, [top >> 8, top & 255]); high = top; }
    record(0, addr % 0x10000, image.subarray(from, from + n)); from += n; i += n;
  }
  record(5, 0, [start / 0x1000000 | 0, start >> 16 & 255, start >> 8 & 255, start & 255]); record(1, 0, []); return out.join('\r\n') + '\r\n';
}

// ---- HDZero radio link
// The video transmitter queues whole rows in a 256 byte ring, sends 32 bytes per step and overwrites what does not fit.
// The goggles throw away rows of 64 bytes or more, which is a row with all 50 cells in use.
// It goes around all rows, starting anywhere, and then leaves out three rounds. Only after a change it goes around twice:
// (210 of its 256 bytes leave room for that) a very full screen can lose a few rows there, which come back with the next round, less than a tenth of a second later.
function linkLoad(perRow) {
  let peak = 0; const n = perRow.length, widest = Math.max(...perRow), bytes = perRow.map(v => 13 + v + Math.ceil(v / 8));
  for (let from = 0; from < n; from++) { let queue = 22; for (let i = 0; i < n; i++) { queue = Math.max(0, queue - 32) + bytes[(from + i) % n]; peak = Math.max(peak, queue); } }
  return { load: peak / 210, ok: peak <= 210 && widest <= 49, widest };
}
// ---- pictures out of the letters and symbols that every pair of goggles has
// A picture out of everything the font has. Each cell gets the character that comes closest in shape, brightness and colour.
// What a character looks like on a plain ground, in 6 × 9 patches of red, green and blue, slightly blurred like for the eye
const GROUND = [78, 104, 112];
function lookOf(rgba, W, H, bx = 6, by = 9) {
  const v = new Float32Array(bx * by * 3), n = W * H / bx / by; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, at = ((y * by / H | 0) * bx + (x * bx / W | 0)) * 3; for (let k = 0; k < 3; k++) v[at + k] += (rgba && rgba[o + 3] ? rgba[o + k] : GROUND[k]) / n; } return blur3(v, bx, by);
}
function blur3(v, bx, by) {
  const o = new Float32Array(v.length); for (let y = 0; y < by; y++) for (let x = 0; x < bx; x++) { let n = 0; const at = (y * bx + x) * 3; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= bx || Y >= by) continue; const w = (2 - Math.abs(i)) * (2 - Math.abs(j)); n += w; for (let k = 0; k < 3; k++) o[at + k] += v[(Y * bx + X) * 3 + k] * w; } for (let k = 0; k < 3; k++) o[at + k] /= n; } return o;
}
// looks: [[character, lookOf(...)]], the first one is 0 for an empty cell
function drawWithSymbols(px, cols, rows, W, H, looks) {
  const bx = 6, by = 9, m = bx * by, hist = new Uint32Array(256), out = new Uint8Array(cols * rows), lum = (r, g, b) => r * .3 + g * .59 + b * .11; let all = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 127) { hist[lum(px[i], px[i + 1], px[i + 2]) | 0]++; all++; } if (!all) return out;
  // The brightness of the picture is stretched to what characters can show
  const cut = part => { let n = 0; for (let v = 0; v < 256; v++) if ((n += hist[v]) >= all * part) return v; return 255; }, lo = cut(.03), hi = Math.max(lo + 40, cut(.97)), DARK = 34, LIGHT = 188;
  const mean = v => { let s = 0; for (let k = 0; k < m; k++) s += lum(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]); return s / m; }, means = looks.map(l => mean(l[1])), owed = new Float32Array((cols + 2) * (rows + 1));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const v = new Float32Array(m * 3), n = W * H / m; let solid = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = ((r * H + y) * cols * W + c * W + x) * 4, at = ((y * by / H | 0) * bx + (x * bx / W | 0)) * 3; if (px[o + 3] > 127) { solid++; const l = lum(px[o], px[o + 1], px[o + 2]), t = DARK + Math.min(1, Math.max(0, (l - lo) / (hi - lo))) * (LIGHT - DARK); const sat = Math.max(px[o], px[o + 1], px[o + 2]) - Math.min(px[o], px[o + 1], px[o + 2]), much = Math.min(1.2, Math.max(0, sat - 90) / 70); for (let k = 0; k < 3; k++) v[at + k] += Math.min(255, Math.max(0, t + (px[o + k] - l) * much)) / n; } else for (let k = 0; k < 3; k++) v[at + k] += GROUND[k] / n; }
    if (solid < W * H * .12) continue; const t = blur3(v, bx, by), debt = owed[r * (cols + 2) + c + 1] * solid / W / H; let best = Infinity, at = 0;
    looks.forEach(([, look], i) => { let e = 0; for (let k = 0; k < m; k++) { const a = t[k * 3] + debt - look[k * 3], b = t[k * 3 + 1] + debt - look[k * 3 + 1], d = t[k * 3 + 2] + debt - look[k * 3 + 2], l = lum(a, b, d); e += l * l + .5 * ((a - l) ** 2 + (b - l) ** 2 + (d - l) ** 2) / 3; if (e >= best) return; } best = e; at = i; });
    out[r * cols + c] = looks[at][0]; const left = Math.max(-60, Math.min(60, mean(t) + debt - means[at])) * .8, o = r * (cols + 2) + c + 1; owed[o + 1] += left * 7 / 16; owed[o + cols + 1] += left * 3 / 16; owed[o + cols + 2] += left * 5 / 16; owed[o + cols + 3] += left / 16;
  }
  return out;
}
// The same, but every cell that is mostly bright gets a block. pick(x, y) gives the character.
// Shifts the picture by up to half a cell if its shapes then line up better with the cells
function drawWithBlocks(px, cols, rows, W, H, level, pick) {
  const w = cols * W, h = rows * H, sum = new Uint32Array((w + 1) * (h + 1)); // bright pixels above and to the left
  for (let y = 0; y < h; y++) { let run = 0; for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; if (px[o + 3] > 127 && px[o] * .3 + px[o + 1] * .59 + px[o + 2] * .11 > level) run++; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + run; } }
  const at = (x, y) => sum[Math.min(h, Math.max(0, y)) * (w + 1) + Math.min(w, Math.max(0, x))]; let best = null, least = Infinity;
  for (const oy of [0, .25, -.25, .5]) for (const ox of [0, .25, -.25, .5]) {
    const on = new Uint8Array(cols * rows), X = Math.round(ox * W), Y = Math.round(oy * H); let miss = ox || oy ? .5 : 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const l = c * W + X, t = r * H + Y, f = (at(l + W, t + H) - at(l, t + H) - at(l + W, t) + at(l, t)) / (W * H); miss += Math.min(f, 1 - f); if (f > .5) on[r * cols + c] = 1; }
    if (miss < least) { least = miss; best = on; }
  }
  return best.map((v, i) => v && pick(i % cols, i / cols | 0));
}

// ---- solid bars: every Betaflight font has the parts of a progress bar
const BAR = 0x8B, BAR_LEFT = 0x8A, BAR_RIGHT = 0x8F;
// Closes both ends of every bar on a screen, where the next cell is free
function closeBars(map, cols) { return map.map((c, i) => c ? c : i % cols && map[i - 1] === BAR ? BAR_RIGHT : i % cols < cols - 1 && map[i + 1] === BAR ? BAR_LEFT : 0); }

// ---- block letters, five cells high, each built from many small ones
const BLOCK = {};
for (const r of ('A.XX.X..XXXXXX..XX..X BXXX.X..XXXX.X..XXXX. C.XXXX...X...X....XXX DXXX.X..XX..XX..XXXX. EXXXXX...XXX.X...XXXX FXXXXX...XXX.X...X... G.XXXX...X.XXX..X.XXX HX..XX..XXXXXX..XX..X IXXX.X..X..X.XXX J..XX...X...XX..X.XX. KX..XX.X.XX..X.X.X..X LX...X...X...X...XXXX MX...XXX.XXX.X.XX...XX...X NX..XXX.XX.XXX..XX..X O.XX.X..XX..XX..X.XX. PXXX.X..XXXX.X...X... Q.XX.X..XX..XX.XX.XXX RXXX.X..XXXX.X.X.X..X S.XXXX....XX....XXXX. TXXXXX..X....X....X....X.. UX..XX..XX..XX..X.XX. VX...XX...XX...X.X.X...X.. WX...XX...XX.X.XXX.XXX...X XX...X.X.X...X...X.X.X...X YX...X.X.X...X....X....X.. ZXXXX...X.XX.X...XXXX '
  + '0XXXXX..XX..XX..XXXXX 1.X.XX..X..X.XXX 2XXX....X.XX.X...XXXX 3XXX....X.XX....XXXX. 4X..XX..XXXXX...X...X 5XXXXX...XXX....XXXX. 6.XX.X...XXX.X..X.XX. 7XXXX...X..X..X...X.. 8.XX.X..X.XX.X..X.XX. 9.XX.X..X.XXX...X.XX. -......XXX...... !XXX.X ?XXX....X.XX......X.. +....X.XXX.X.... /..X..X.X.X..X.. &.X..X.X..X..X.X..X.X ').split(' ')) if (r) BLOCK[r[0]] = r.slice(1);
BLOCK['.'] = '....X'; BLOCK[':'] = '.X.X.'; BLOCK["'"] = 'XX...'; BLOCK[' '] = '..........'; BLOCK['8'] = '.XX.X..X.XX.X..X.XX.';
// The firmware draws the big text itself, so that it can follow a name or a voltage. Same rules as in osd_prearm.c.
// big: { x, y, mid, scale (1 or 2), sym (0: each letter is made of itself), text }. Gives { left, width, scale, cells: [x, y, character] }
function bigText(big, cols, rows, values) {
  let codes = formatLine(big.text, values).slice(0, 40), width = -1; const shape = c => c >= 0x20 && c <= 0x5A ? BLOCK[String.fromCharCode(c)] : undefined;
  for (const c of codes) if (shape(c)) width += shape(c).length / 5 + 1;
  const space = cols - 2 - (big.sym === BAR ? 2 : 0), scale = big.scale > 1 && width * 2 <= space ? 2 : width <= space ? 1 : 0, cells = [];
  if (scale) width *= scale; else { width = Math.min(codes.length, cols - 2); codes = codes.slice(0, width); } // too long: ordinary letters, halfway down
  const left = big.mid ? firstCell(big.x, Math.max(0, width), 1) : big.x, put = (x, y, c) => { if (x >= 0 && x < cols && big.y + y < rows) cells.push([x, big.y + y, c]); };
  if (!scale) codes.forEach((c, i) => c !== 32 && put(left + i, 2, c));
  else for (let r = 0; r < 5; r++) {
    const on = new Uint8Array(cols); let x = left;
    for (const c of codes) { const p = shape(c), w = p?.length / 5; if (!p) continue; for (let j = 0; j < w * scale; j++, x++) if (p[r * w + (j / scale | 0)] === 'X' && x >= 0 && x < cols) on[x] = big.sym || c; x += scale; }
    (big.sym === BAR ? closeBars(on, cols) : on).forEach((c, i) => c && put(i, r, c));
  }
  return { left, width: Math.max(0, width), scale, cells };
}

// ---- a finished screen: which character sits in each cell
// base: characters of the picture. The big text and the text lines go on top; blanks in a line leave the picture alone
// Boxes with the two sticks, as addSticks in osd_prearm.c draws them. y: top row. In the preview both are in the middle, the throttle is down
function stickCells(cols, y) {
  const out = []; for (const [left, dot] of [[(cols >> 1) - 11, [3, 3, 0x0A]], [(cols >> 1) + 4, [3, 2, 0x09]]]) for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) {
    const side = c % 6 === 0, edge = r % 4 === 0, v = c === dot[0] && r === dot[1] ? dot[2] : side ? edge ? 0x2B : 0x16 : edge ? 0x17 : 0; if (v) out.push([left + c, y + r, v]);
  }
  return out;
}
function screenCodes(base, cols, rows, lines, turn, glyphs, values, big) {
  const out = base.slice(); if (big) for (const [x, y, c] of [...bigText(big, cols, rows, values).cells, ...big.sticks >= 0 ? stickCells(cols, big.sticks) : []]) if (y < rows) out[y * cols + x] = c;
  for (const l of lines) { const codes = formatLine(l.text, values), [x0, y0] = lineStart(l, codes.length, turn); codes.forEach((c, i) => { const x = x0 + STEP[turn][0] * i, y = y0 + STEP[turn][1] * i; if (c === 32 || x < 0 || y < 0 || x >= cols || y >= rows) return; const g = turn ? glyphs.indexOf(String.fromCharCode(c)) : 0; if (g >= 0) out[y * cols + x] = turn ? 0xFF - g : c; }); }
  return out;
}
const perRow = (codes, cols, rows) => Array.from({ length: rows }, (_, y) => { let n = 0; for (let x = 0; x < cols; x++) if (codes[y * cols + x]) n++; return n; });

if (typeof module !== 'undefined') module.exports = { PIC_COLS, PIC_ROWS, LINES, LINE_LEN, TILE_BASE, TILES, KEY, fromBase64, inflate, crc32, zip, unzip, parseBmpFont, buildBmpFont, parseMcm, buildMcm, shareTiles, makeTiles, drawTile, patches, paintPatches, toMono, buildScreen, fitScreen, lettersBox, turnGlyph, SAMPLE, formatLine, charactersIn, STEP, commands, linkLoad, screenCodes, perRow, lookOf, drawWithSymbols, drawWithBlocks, BAR, closeBars, BLOCK, bigText, lineStart, typed, patchBmpFont, patchMcm, designBytes, bake, writeHex };
