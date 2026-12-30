// Talks to a drone over USB the way the CLI tab of Betaflight Configurator does. port: from navigator.serial.requestPort()
async function openCli(port) {
  try { await port.open({ baudRate: 115200 }); } catch { throw Error('busy'); }
  const reader = port.readable.getReader(), writer = port.writable.getWriter(), dec = new TextDecoder('latin1'), enc = new TextEncoder();
  let got = '', gone = false, wake = () => {};
  const reading = (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) break; got += dec.decode(value); wake(); } } catch { /* unplugged, or the drone restarts */ } gone = true; wake(); })();
  const news = ms => new Promise(ok => { const t = setTimeout(() => ok(false), ms); wake = () => { clearTimeout(t); ok(true); }; });
  // An answer ends with the prompt, a # at the start of a line, and then silence. Comments start the same way
  const prompt = async ms => { const end = Date.now() + ms; for (;;) { if (/\n# $/.test(got) && !await news(40)) return true; if (gone) throw Error('unplugged'); const left = end - Date.now(); if (left <= 0) return false; if (!/\n# $/.test(got)) await news(left); } };
  const send = text => writer.write(enc.encode(text));
  const ask = async (line, ms = 3000) => { got = ''; await send(line + '\n'); if (!await prompt(ms)) throw Error('silent'); return got; };
  const close = async () => { try { await reader.cancel(); } catch { /* already gone */ } await reading; try { reader.releaseLock(); writer.releaseLock(); await port.close(); } catch { /* already gone */ } };
  try { await send('#'); if (!await prompt(1500)) { await send('\n'); if (!await prompt(1500)) throw Error('silent'); } } catch (e) { await close(); throw e; }
  // Leaving restarts the drone. Without saving first, nothing has changed
  return { ask, end: async last => { try { await send(last + '\n'); await news(600); } catch { /* it restarts at once */ } await close(); } };
}
// The name as Betaflight Configurator shows it, and the plain board name
const boardOf = text => { const g = k => (text.match(new RegExp(k + ': ([^\\s,]+)')) || [])[1] || ''; const board = g('board_name'), maker = g('manufacturer_id'); return { board, full: maker && board ? maker + '/' + board : board }; };
async function readBoard(port) {
  const cli = await openCli(port); let text = ''; try { text = await cli.ask('version'); } finally { await cli.end('exit'); }
  return boardOf(text).board;
}
// commands: as the page shows them. Saves only if the drone accepted every line
async function writeDesign(port, commands, step = () => {}) {
  let name = ''; const cli = await openCli(port), lines = commands.split('\n').filter(l => l !== 'save'); let last = 'exit';
  try {
    if ((await cli.ask('prearm')).includes('###')) throw Error('firmware');
    name = boardOf(await cli.ask('version')).full;
    for (let i = 0; i < lines.length; i++) { step(i / lines.length, name); if ((await cli.ask(lines[i])).includes('###')) throw Error(lines[i].startsWith('prearm sticks') ? 'sticks' : 'refused'); }
    last = 'save';
  } finally { await cli.end(last); }
  return name;
}

// ---- the font in the analog OSD chip. Works with ordinary Betaflight. It can be written, but Betaflight has no way to read it
async function openMsp(port) {
  try { await port.open({ baudRate: 115200 }); } catch { throw Error('busy'); }
  const reader = port.readable.getReader(), writer = port.writable.getWriter(); let got = [], gone = false, wake = () => {};
  const reading = (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) break; got.push(...value); wake(); } } catch { /* unplugged */ } gone = true; wake(); })();
  const take = cmd => { // the answer to cmd, if it has arrived
    for (let i = 0; i + 6 <= got.length; i++) if (got[i] === 36 && got[i + 1] === 77 && (got[i + 2] === 62 || got[i + 2] === 33)) {
      // Answers of 255 bytes and more have their real length in two more bytes
      const long = got[i + 3] === 255, head = long ? 7 : 5; if (got.length < i + head) return null; const n = long ? got[i + 5] | got[i + 6] << 8 : got[i + 3], end = i + head + n + 1;
      if (got.length < end) return null; const body = got.slice(i + 3, end); if (body.reduce((a, b) => a ^ b, 0)) continue; got = got.slice(end); if (body[1] === cmd) return { data: body.slice(head - 3, -1) }; i = -1;
    }
    return null;
  };
  const ask = async (cmd, data = [], tries = 3) => {
    for (let t = 0; t < tries; t++) {
      got = []; const body = [data.length, cmd, ...data]; await writer.write(new Uint8Array([36, 77, 60, ...body, body.reduce((a, b) => a ^ b, 0)])); const end = Date.now() + 1200;
      for (;;) { const refused = got.length > 4 && got[0] === 36 && got[1] === 77 && got[2] === 33 && got[4] === cmd, r = take(cmd); if (refused) return null; if (r) return r.data; if (gone) throw Error('unplugged'); const left = end - Date.now(); if (left <= 0) break; await new Promise(ok => { const w = setTimeout(ok, left); wake = () => { clearTimeout(w); ok(); }; }); }
    }
    throw Error('silent');
  };
  const close = async () => { try { await reader.cancel(); } catch { /* gone */ } await reading; try { reader.releaseLock(); writer.releaseLock(); await port.close(); } catch { /* gone */ } };
  return { ask, close };
}
// chars: 54 bytes for each character from first on. All other characters keep what is in them
async function writeFont(port, first, chars, step = () => {}) {
  const msp = await openMsp(port);
  try {
    if (String.fromCharCode(...await msp.ask(2) || []) !== 'BTFL') throw Error('notbf');
    const info = await msp.ask(4) || []; let at = 8; const word = () => { const n = info[at] || 0, s = String.fromCharCode(...info.slice(at + 1, at + 1 + n)); at += 1 + n; return s; }, target = word(), board = word() || target, maker = word(), name = maker ? maker + '/' + board : board;
    const osd = await msp.ask(84) || [0]; if (!(osd[0] & 16)) throw Error('noanalog');
    for (let i = 0; i < chars.length; i++) { step(i / chars.length, name); if (!await msp.ask(87, [first + i, ...chars[i]])) throw Error('nochip'); }
    return name;
  } finally { await msp.close(); }
}
if (typeof module !== 'undefined') module.exports = { openCli, readBoard, writeDesign, writeFont };
