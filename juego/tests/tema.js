// Tema principal: suena en bucle, empieza siempre desde el principio y, si falta el archivo, vuelve la música del juego.  node tests/tema.js
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), err = [], W = path.resolve(__dirname, '../www'), seg = 4, wav = Buffer.alloc(44 + 8000 * seg, 128); wav.write('RIFF', 0); wav.writeUInt32LE(36 + 8000 * seg, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(8000 * seg, 40);
  for (const hay of [true, false]) {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', e => err.push(e.stack));
    await p.route('https://juego.local/**', r => { const u = decodeURIComponent(new URL(r.request().url()).pathname); if (u === '/musica/futbol.mp3') return r.fulfill(hay ? { body: wav, contentType: 'application/octet-stream' } : { body: '', contentType: 'text/plain' }); const f = W + u, e = path.extname(f); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' }[e] || 'application/octet-stream' }) : r.fulfill({ body: '' }); });
    await p.addInitScript(() => { const A = window.Audio; window.Audio = function () { const a = new A(); window.pista = a; return a; }; });
    await p.goto('https://juego.local/index.html'); await p.waitForTimeout(900); await p.mouse.click(5, 5); await p.waitForTimeout(hay ? 400 : 1200);
    if (!hay) { if (await p.evaluate(() => !window.pista || pista.paused || !pista.currentTime || !Sonido.temas.includes(Sonido.titulo()))) err.push('sin archivo no suena la música del juego'); // al salir de la app se calla y al volver sigue; en el partido cambia de tema y al terminar vuelve al menú
      const q = await p.evaluate(async () => { const e = t => new Promise(r => setTimeout(r, t)), o = []; Sonido.pausa(); await e(100); o.push(pista.paused); Sonido.sigue(); await e(200); o.push(!pista.paused); const a = Sonido.titulo(); Sonido.musica(); o.push(Sonido.titulo() === a); Sonido.musica('partido'); await e(500); const b = Sonido.titulo(); o.push(a !== b && !pista.paused); Sonido.musica(); await e(500); o.push(![a, b].includes(Sonido.titulo()) && !pista.paused); const c = Sonido.titulo(); pista.onended(); await e(500); o.push(Sonido.titulo() !== c && !pista.paused); Sonido.para(); return o; }); if (q.includes(false)) err.push('música del juego: ' + q);
      continue; }
    if (await p.evaluate(() => Sonido.titulo()) !== 'Tema principal') err.push('no suena el tema principal');
    for (let i = 0; i < 3; i++) { await p.waitForTimeout(700); const s = await p.evaluate(async () => { Sonido.para(); Sonido.musica(0); await new Promise(r => setTimeout(r, 200)); return pista.currentTime; }); if (s > .5) err.push('no empieza desde el principio: ' + s); }
    if (!await p.evaluate(() => pista.loop && !pista.paused)) err.push('no se repite en bucle');
    await p.waitForTimeout(4300); if (await p.evaluate(() => pista.paused)) err.push('se para al llegar al final');
  }
  console.log(err.length ? 'FALLOS\n' + err.join('\n') : 'Tema OK'); await b.close(); process.exit(err.length ? 1 : 0);
})();
