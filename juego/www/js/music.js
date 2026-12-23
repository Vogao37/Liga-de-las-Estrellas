/* Música y sonidos originales, sintetizados al vuelo con Web Audio (sin ficheros de audio). */
(function (root) {
'use strict';
let ac = null, bus, efx, eco, ruido, tema = -1, paso = 0, sig = 0, reloj = null, publico = null, gPub = null;
const op = { mus: true, son: true };
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 440 * Math.pow(2, (N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
/* Melodías: "nota:duración" en semicorcheas; "-" es silencio. */
const T = [
  { n: 'Domingo de fútbol', bpm: 138, bat: 'rock',
    ac: ['A3 C4 E4', 'F3 A3 C4', 'C4 E4 G4', 'G3 B3 D4', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4', 'E3 G#3 B3'], ba: ['A1', 'F1', 'C2', 'G1', 'A1', 'F1', 'G1', 'E1'],
    me: ['E5:3 -:1 E5:2 D5:2 C5:2 D5:2 E5:4 | F5:3 E5:1 C5:4 A4:6 -:2 | G5:3 -:1 G5:2 E5:2 D5:2 E5:2 G5:4 | D5:6 B4:2 G4:6 -:2 | E5:3 -:1 E5:2 D5:2 C5:2 D5:2 A5:4 | A5:3 G5:1 F5:4 C5:6 -:2 | D5:2 E5:2 F5:2 D5:2 G5:4 F5:4 | E5:8 G#5:4 B5:4',
      'A5:4 E5:2 A5:2 G5:3 E5:5 | F5:4 C5:2 F5:2 E5:3 C5:5 | G5:4 E5:2 G5:2 C6:4 B5:4 | B5:3 A5:1 G5:4 D5:8 | A5:2 B5:2 C6:4 B5:2 A5:2 E5:4 | F5:2 G5:2 A5:4 G5:2 F5:2 C5:4 | G5:3 A5:3 B5:2 D6:4 B5:4 | E5:2 G#5:2 B5:2 E6:10'] },
  { n: 'El despacho del míster', bpm: 104, bat: 'funk',
    ac: ['D4 F4 A4 C5', 'G3 B3 D4 F4', 'C4 E4 G4 B4', 'A3 C4 E4 G4', 'D4 F4 A4 C5', 'G3 B3 D4 F4', 'E4 G4 B4', 'A3 C#4 E4 G4'], ba: ['D2', 'G1', 'C2', 'A1', 'D2', 'G1', 'E2', 'A1'],
    me: ['-:4 A4:2 C5:2 D5:4 C5:2 A4:2 | B4:6 G4:2 -:8 | -:4 E5:2 D5:2 C5:3 B4:3 G4:2 | A4:8 -:8 | -:2 F5:2 E5:2 D5:2 C5:3 A4:3 C5:2 | D5:6 B4:2 G4:4 -:4 | B4:3 D5:3 E5:2 G5:4 E5:4 | C#5:6 A4:2 -:8',
      'A5:3 F5:3 D5:2 -:8 | G5:3 F5:3 D5:2 B4:4 -:4 | E5:3 G5:3 B5:2 A5:4 G5:4 | E5:10 -:6 | D5:2 E5:2 F5:4 A5:4 G5:2 F5:2 | D5:8 -:4 B4:2 D5:2 | E5:4 G5:4 B5:4 G5:4 | A5:12 -:4'] },
  { n: 'Tarde de gloria', bpm: 126, bat: 'marcha',
    ac: ['C4 E4 G4', 'G3 B3 D4', 'A3 C4 E4', 'F3 A3 C4', 'C4 E4 G4', 'G3 B3 D4', 'F3 A3 C4', 'G3 B3 D4'], ba: ['C2', 'G1', 'A1', 'F1', 'C2', 'G1', 'F1', 'G1'],
    me: ['G4:4 C5:6 D5:2 E5:4 | D5:6 B4:2 G4:8 | A4:4 E5:6 D5:2 C5:4 | C5:6 A4:2 F4:8 | G4:4 C5:6 D5:2 E5:4 | G5:6 F5:2 D5:8 | F5:4 E5:4 D5:4 C5:4 | D5:12 G4:4',
      'E5:3 E5:1 G5:8 E5:4 | D5:3 D5:1 G5:8 D5:4 | C5:3 C5:1 E5:8 A5:4 | A5:6 G5:2 F5:8 | E5:3 E5:1 G5:8 C6:4 | B5:6 A5:2 G5:8 | A5:4 G5:4 F5:4 D5:4 | C5:4 E5:4 G5:8'] }];
const BAT = { rock: ['x...x...x...x.x.', '....x.......x...', 'x.x.x.x.x.x.x.x.'], funk: ['x..x..x...x.....', '....x..x.x..x...', 'xxx.xxx.xxx.xxx.'], marcha: ['x...x...x...x...', '....x.......x.xx', 'x.x.x.x.x.x.x.x.'] };
const BAJO = { rock: 'x.xxx.x.x.xxx.x.', funk: 'x..x..x.o..x.x..', marcha: 'x...o...x...o...' };
T.forEach(t => { t.lin = t.me.map(m => { const o = []; let k = 0; m.split(/[|\s]+/).filter(Boolean).forEach(x => { const [n, d] = x.split(':'); if (n !== '-') o[k] = [hz(n), +d]; k += +d; }); return o; }); });

function abre() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
  const A = root.AudioContext || root.webkitAudioContext; if (!A) return false;
  ac = new A(); bus = ac.createGain(); efx = ac.createGain(); eco = ac.createDelay(1);
  const com = ac.createDynamicsCompressor(), fb = ac.createGain();
  eco.delayTime.value = .27; fb.gain.value = .28; eco.connect(fb); fb.connect(eco); eco.connect(bus);
  bus.gain.value = .3; efx.gain.value = .6; bus.connect(com); efx.connect(com); com.connect(ac.destination);
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ruido = b;
  return true;
}
function voz(tipo, f, t, dur, vol, o) {
  o = o || {}; const os = ac.createOscillator(), g = ac.createGain(), fi = ac.createBiquadFilter();
  os.type = tipo; os.frequency.setValueAtTime(f, t); if (o.a) os.frequency.exponentialRampToValueAtTime(o.a, t + dur); if (o.det) os.detune.value = o.det;
  fi.type = 'lowpass'; fi.frequency.setValueAtTime(o.corte || 4000, t); if (o.corte2) fi.frequency.exponentialRampToValueAtTime(o.corte2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (o.at || .006)); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  os.connect(fi); fi.connect(g); g.connect(o.sal || bus); if (o.eco) g.connect(eco); os.start(t); os.stop(t + dur + .02);
}
function golpe(t, dur, vol, tipo, frec, sal) {
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = ruido; f.type = tipo; f.frequency.value = frec;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(sal || bus); s.start(t, Math.random()); s.stop(t + dur);
}
function semi(t, k, d) { // toca una semicorchea del tema
  const c = Math.floor(k / 16) % 8, i = k % 16, vuelta = Math.floor(k / 128) % 4, b = BAT[t.bat], ba = BAJO[t.bat][i];
  if (b[0][i] === 'x') voz('sine', 150, sig, .16, .9, { a: 42 });
  if (b[1][i] === 'x') { golpe(sig, .15, .42, 'highpass', 1500); voz('triangle', 210, sig, .08, .3, { a: 130 }); }
  if (b[2][i] === 'x') golpe(sig, .04, i % 4 === 2 ? .2 : .11, 'highpass', 7500);
  if (k % 128 > 123) golpe(sig, .1, .35, 'bandpass', 500 + (k % 4) * 260);
  if (k % 128 === 0) golpe(sig, 1.1, .22, 'highpass', 5200);
  if (ba !== '.') voz('sawtooth', hz(t.ba[c]) * (ba === 'o' ? 1.5 : 1), sig, d * 1.7, .5, { corte: 900, corte2: 180 });
  const st = t.bat === 'funk' ? [3, 6, 11].includes(i) : t.bat === 'rock' ? [0, 6, 12].includes(i) : i % 8 === 0;
  if (st) t.ac[c].split(' ').forEach(n => { const f = hz(n), l = d * (t.bat === 'marcha' ? 6 : 2.4); voz('sawtooth', f, sig, l, .085, { corte: 2400, corte2: 700, det: 7 }); voz('sawtooth', f, sig, l, .085, { corte: 2400, corte2: 700, det: -7 }); });
  if (vuelta > 0) { const m = t.lin[vuelta === 2 ? 1 : 0][k % 128]; if (m) { const l = m[1] * d * .95; voz('square', m[0], sig, l, .13, { corte: 3200, corte2: 1500, eco: 1, at: .012 }); voz('sawtooth', m[0] * (vuelta === 3 ? 2 : 1), sig, l, .075, { corte: 4200, eco: 1, det: 9 }); } }
}
function bucle() { if (!ac || ac.state !== 'running') return; const t = T[tema], d = 60 / t.bpm / 4; if (sig < ac.currentTime) sig = ac.currentTime + .05; while (sig < ac.currentTime + .3) { semi(t, paso, d); sig += d; paso++; if (paso >= 128 * 8) { siguiente(); return; } } }
/* Canciones propias: ficheros que el usuario elige en su móvil; sustituyen a los temas del juego */
let son = false, mias = [], nm = 0, au = null, url = '', fija = null, azar = false;
// Tema principal: www/musica/futbol.mp3, en bucle y empezando cada vez por un punto distinto. Se carga entero para poder saltar dentro de él.
const lista = l => l.length ? l : fija ? [fija] : [];
const principal = () => fetch('musica/futbol.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => { if (b && b.byteLength > 1000) { fija = { n: 'Tema principal', b: new Blob([b], { type: 'audio/mpeg' }) }; if (!mias.length) propias([]); } }).catch(() => {});
function mia(k) { if (!mias.length) return; nm = (k + mias.length) % mias.length; if (!au) { au = new Audio(); au.volume = .55; au.onended = () => mia(nm + 1); au.onloadedmetadata = () => { if (azar && isFinite(au.duration)) au.currentTime = Math.random() * au.duration * .95; azar = false; }; } au.loop = mias.length === 1; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(mias[nm].b); au.src = url; au.play().catch(() => {}); }
function propias(l) { const antes = mias.length; para(); mias = lista(l); nm = 0; if (au) { au.removeAttribute('src'); au = null; } if (op.mus && (mias.length || antes)) musica(); }
function musica(i) { if (!op.mus || !abre()) return; if (mias.length) { if (!au || au.paused) { azar = true; mia(nm); } return; } if (i === undefined) i = tema < 0 ? 0 : tema; if (reloj && i === tema) return; para(); tema = i; paso = 0; sig = ac.currentTime + .1; bus.gain.cancelScheduledValues(0); bus.gain.setValueAtTime(.3, ac.currentTime); reloj = setInterval(bucle, 80); }
function para() { if (au) au.pause(); if (reloj) { clearInterval(reloj); reloj = null; if (ac) bus.gain.setTargetAtTime(0, ac.currentTime, .08); } }
function siguiente() { if (mias.length) { azar = mias.length === 1; mia(nm + 1); return mias[nm].n; } const n = (tema + 1) % T.length; para(); musica(n); return T[n].n; }
const S = {
  clic() { voz('square', 660, ac.currentTime, .05, .1, { sal: efx, a: 880 }); },
  caja() { [988, 1319].forEach((f, i) => voz('square', f, ac.currentTime + i * .08, .16, .12, { sal: efx })); },
  mal() { voz('sawtooth', 180, ac.currentTime, .25, .2, { sal: efx, a: 110 }); },
  pito(n) { for (let i = 0; i < (n || 1); i++) { const t = ac.currentTime + i * .38, l = i === (n || 1) - 1 && n > 1 ? .7 : .28; for (let k = 0; k < l / .03; k++) voz('square', k % 2 ? 2350 : 2150, t + k * .03, .035, .1, { sal: efx, corte: 6000 }); } },
  gol(mio) { const t = ac.currentTime, g = ac.createGain(), s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = ruido; s.loop = true; f.type = 'bandpass'; f.frequency.value = 850; f.Q.value = .5; g.gain.setValueAtTime(.02, t); g.gain.linearRampToValueAtTime(mio ? 1 : .4, t + .25); g.gain.exponentialRampToValueAtTime(.001, t + 3.6); s.connect(f); f.connect(g); g.connect(efx); s.start(t); s.stop(t + 3.7); if (mio) ['C5', 'E5', 'G5', 'C6', 'G5', 'C6'].forEach((n, i) => voz('square', hz(n), t + .15 + i * .12, i === 5 ? .6 : .13, .16, { sal: efx, corte: 3500 })); },
  uy() { const t = ac.currentTime; golpe(t, 1.1, .4, 'bandpass', 600, efx); }
};
const suena = (k, a) => { if (op.son && abre()) S[k](a); };
function grada(v) { // rumor del público: 0 lo apaga
  if (!v || !op.son) { if (publico) { publico.stop(); publico = null; } return; } if (!abre()) return;
  if (!publico) { publico = ac.createBufferSource(); publico.buffer = ruido; publico.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .6; gPub = ac.createGain(); gPub.gain.value = 0; publico.connect(f); f.connect(gPub); gPub.connect(efx); publico.start(); }
  gPub.gain.setTargetAtTime(v * .16, ac.currentTime, .4);
}
root.Sonido = { op, principal, musica, para, siguiente, suena, grada, propias, titulo: () => mias.length ? (au ? mias[nm].n : '') : tema >= 0 ? T[tema].n : '', temas: T.map(t => t.n), pausa: () => { if (ac) ac.suspend(); son = !!au && !au.paused; if (son) au.pause(); }, sigue: () => { if (ac) ac.resume(); if (son && op.mus) au.play().catch(() => {}); son = false; } };
})(window);
