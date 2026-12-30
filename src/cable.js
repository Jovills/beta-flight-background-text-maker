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
async function readBoard(port) {
  const cli = await openCli(port); let text = ''; try { text = await cli.ask('version'); } finally { await cli.end('exit'); }
  return (text.match(/board_name: (\S+)/) || [])[1] || '';
}
// commands: as the page shows them. Saves only if the drone accepted every line
async function writeDesign(port, commands, step = () => {}) {
  const cli = await openCli(port), lines = commands.split('\n').filter(l => l !== 'save'); let last = 'exit';
  try {
    if ((await cli.ask('prearm')).includes('###')) throw Error('firmware');
    for (let i = 0; i < lines.length; i++) { step(i / lines.length); if ((await cli.ask(lines[i])).includes('###')) throw Error('refused'); }
    last = 'save';
  } finally { await cli.end(last); }
}
if (typeof module !== 'undefined') module.exports = { openCli, readBoard, writeDesign };
