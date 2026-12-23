// Graba los temas de www/js/music.js en www/musica/*.ogg (Chromium genera, ffmpeg masteriza).  node tools/musica.js [n.º de tema…]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process'), W = path.resolve(__dirname, '../www');
(async () => {
  const b = await chromium.launch(), n = await (async () => { const p = await b.newPage(); await p.goto('file://' + W + '/index.html'); const c = await p.evaluate(() => Sonido.claves); await p.close(); return c; })(), l = process.argv.length > 2 ? process.argv.slice(2).map(Number) : n.map((x, i) => i), tmp = fs.mkdtempSync(os.tmpdir() + '/mus');
  const graba = async i => {
    const p = await b.newPage(); await p.goto('file://' + W + '/index.html'); const t0 = Date.now(), partes = await p.evaluate(async i => { const a = await Sonido.ensaya(i), L = a.getChannelData(0), R = a.getChannelData(1), v = new Float32Array(L.length * 2); for (let j = 0; j < L.length; j++) { v[j * 2] = L[j]; v[j * 2 + 1] = R[j]; } window.u8 = new Uint8Array(v.buffer); return Math.ceil(u8.length / 6e6); }, i), f = `${tmp}/${i}.f32`;
    for (let k = 0; k < partes; k++) fs.appendFileSync(f, Buffer.from(await p.evaluate(k => { const u = u8.subarray(k * 6e6, (k + 1) * 6e6); let q = ''; for (let j = 0; j < u.length; j += 32768) q += String.fromCharCode(...u.subarray(j, j + 32768)); return btoa(q); }, k), 'base64')); await p.close();
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', f, '-af', 'highpass=f=30,equalizer=f=300:t=q:w=1:g=-1.5,equalizer=f=9000:t=q:w=.8:g=2,acompressor=threshold=-20dB:ratio=2.2:attack=12:release=160:makeup=2,loudnorm=I=-15:TP=-1.5:LRA=9,aresample=48000', '-c:a', 'libopus', '-b:a', '80k', `${W}/musica/${n[i]}.ogg`]); console.log(n[i], Math.round(fs.statSync(`${W}/musica/${n[i]}.ogg`).size / 1024) + ' KB', Date.now() - t0 + ' ms');
  };
  while (l.length) await Promise.all(l.splice(0, 3).map(graba)); fs.rmSync(tmp, { recursive: true }); await b.close();
})();
