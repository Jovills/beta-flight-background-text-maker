// Pixel art for the text screen. One letter is one character on the screen, which is taller than wide (2 : 3).
// keys: what a letter means: [the font character that everyone has, the colour in full-colour mode]
const DARK = '#1c2229', WHITE = '#ffffff', GREEN = '#22d44f', RED = '#ff4a38', YELLOW = '#ffd21f', BLUE = '#35b6ff';
const ART = {
  drone: { name: 'Drone', keys: { x: ['8B', GREEN], p: ['90', DARK] }, rows: [
    ' pppppp            pppppp ',
    'pppxxppp          pppxxppp',
    ' ppppppxx        xxpppppp ',
    '       xxxxxxxxxxxx       ',
    '       xxxxxxxxxxxx       ',
    ' ppppppxx        xxpppppp ',
    'pppxxppp          pppxxppp',
    ' pppppp            pppppp '] },
  radio: { name: 'Transmitter', keys: { x: ['8B', BLUE], p: ['90', DARK] }, rows: [
    '     p            p     ',
    '     p            p     ',
    '  xxxxxxxxxxxxxxxxxxxx  ',
    'xxx pp xx      xx pp xxx',
    'xxx pp xx FPV! xx pp xxx',
    'xxxxxxxxxxxxxxxxxxxxxxxx',
    ' xxxxxx          xxxxxx ',
    ' xxxx              xxxx '] },
  goggles: { name: 'Goggles', keys: { x: ['8B', YELLOW], p: ['90', DARK] }, rows: [
    '    p              p    ',
    '    p              p    ',
    '  xxxxxxxxxxxxxxxxxxxx  ',
    'xxx ppppp xxxx ppppp xxx',
    'xxx ppppp xxxx ppppp xxx',
    'xxxxxxxxxxxxxxxxxxxxxxxx',
    ' xxxxxxxxx    xxxxxxxxx '] },
  battery: { name: 'Battery', keys: { x: ['8B', GREEN], p: ['90', DARK] }, rows: [
    'xxxxxxxxxxxxxxxxxxxxxx  ',
    'xx                  xx  ',
    'xx pppp pppp pppp   xxxx',
    'xx pppp pppp pppp   xxxx',
    'xx pppp pppp pppp   xxxx',
    'xx                  xx  ',
    'xxxxxxxxxxxxxxxxxxxxxx  '] },
  gate: { name: 'Race gate', keys: { x: ['8B', RED], p: ['90', DARK], d: ['9C', DARK] }, rows: [
    'xxxxxxxxxxxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxxxxxxxxxxx',
    'xxx                  xxx',
    'xxx  ppp        ppp  xxx',
    'xxx    pppppppppp    xxx',
    'xxx  ppp        ppp  xxx',
    'xxx                  xxx',
    'xxx                  xxx'] },
  trophy: { name: 'Trophy', keys: { x: ['8B', YELLOW], p: ['90', DARK] }, rows: [
    '   xxxxxxxxxxxxxx   ',
    'ppp xxxxxxxxxxxx ppp',
    'p   xxxxx  xxxxx   p',
    'ppp xxxxxxxxxxxx ppp',
    '     xxxxxxxxxx     ',
    '        xxxx        ',
    '        xxxx        ',
    '    pppppppppppp    '] },
  bolt: { name: 'Lightning', keys: { x: ['8B', YELLOW] }, rows: [
    '       xxxxxxxx ',
    '      xxxxxxx   ',
    '     xxxxxx     ',
    '    xxxxxxxxxxx ',
    '        xxxxx   ',
    '       xxxx     ',
    '      xxx       ',
    '     xx         '] },
  skull: { name: 'Skull', keys: { x: ['8B', WHITE], e: ['97', RED] }, rows: [
    '   xxxxxxxxxxxx   ',
    ' xxxxxxxxxxxxxxxx ',
    'xxx    xxxx    xxx',
    'xxx ee xxxx ee xxx',
    'xxxxxxxx  xxxxxxxx',
    '  xxxxxxxxxxxxxx  ',
    '    xx  xx  xx    ',
    '    xx  xx  xx    '] },
};
// The character of every cell. code: use this one for all of them
const artCells = (art, code = 0) => art.rows.map(r => [...r].map(k => k === ' ' ? 0 : code || (art.keys[k] ? parseInt(art.keys[k][0], 16) : k.charCodeAt(0))));
if (typeof module !== 'undefined') module.exports = { ART, artCells };
