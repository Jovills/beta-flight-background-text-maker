// Fits pictures into tiles away from the page, so that the controls stay quick
importScripts('core.js');
const tilesOf = (b, s, members) => members.map(m => drawTile(b.px, s.cols, s.W, s.H, m));
onmessage = ({ data: { id, op, s, budget, members } }) => {
  if (op === 'hello') return postMessage({ id, out: true });
  if (op === 'fit') { const r = fitScreen(s, budget); return postMessage({ id, out: { map: r.map, members: r.members, small: r.small, look: r.look, unique: r.unique, cells: r.cells, error: r.error, tiles: tilesOf(r, s, r.members) } }); }
  if (op === 'draw') postMessage({ id, out: tilesOf(buildScreen(s), s, members) });
};
