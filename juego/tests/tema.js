// Tema principal: suena en bucle, empieza en puntos distintos y, si falta el archivo, vuelve la música del juego.  node tests/tema.js
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), err = [], W = path.resolve(__dirname, '../www'), seg = 4, wav = Buffer.alloc(44 + 8000 * seg, 128); wav.write('RIFF', 0); wav.writeUInt32LE(36 + 8000 * seg, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(8000 * seg, 40);
  for (const hay of [true, false]) {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', e => err.push(e.stack));
    await p.route('https://juego.local/**', r => { const u = decodeURIComponent(new URL(r.request().url()).pathname); if (u === '/musica/futbol.mp3') return r.fulfill(hay ? { body: wav, contentType: 'application/octet-stream' } : { body: '', contentType: 'text/plain' }); const f = W + u, e = path.extname(f); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' }[e] || 'application/octet-stream' }) : r.fulfill({ body: '' }); });
    await p.addInitScript(() => { window.ini = []; const A = window.Audio; window.Audio = function () { const a = new A(); window.pista = a; a.addEventListener('seeked', () => ini.push(a.currentTime)); return a; }; });
    await p.goto('https://juego.local/index.html'); await p.waitForTimeout(900); await p.mouse.click(5, 5); await p.waitForTimeout(400);
    if (!hay) { if (await p.evaluate(() => !!window.pista || !Sonido.titulo() || Sonido.titulo() === 'Tema principal')) err.push('sin archivo no suena la música del juego'); continue; }
    if (await p.evaluate(() => Sonido.titulo()) !== 'Tema principal') err.push('no suena el tema principal');
    for (let i = 0; i < 5; i++) { await p.evaluate(() => { Sonido.para(); Sonido.musica(i => i); }); await p.waitForTimeout(250); }
    const r = await p.evaluate(() => ({ ini, loop: pista.loop, son: !pista.paused })); if (!r.loop || !r.son) err.push('no se repite en bucle: ' + JSON.stringify(r)); if (new Set(r.ini.map(x => x.toFixed(1))).size < 4) err.push('siempre empieza igual: ' + r.ini); console.log('empieza en', r.ini.map(x => x.toFixed(1)).join(' s, '), 's');
    await p.waitForTimeout(4300); if (await p.evaluate(() => pista.paused)) err.push('se para al llegar al final');
  }
  console.log(err.length ? 'FALLOS\n' + err.join('\n') : 'Tema OK'); await b.close(); process.exit(err.length ? 1 : 0);
})();
