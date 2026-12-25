/* Música y sonidos originales, sintetizados al vuelo con Web Audio (sin ficheros de audio). */
if (typeof window !== 'undefined' && !window.ruta) window.ruta = r => r; // en la versión de un solo archivo (tools/pc.py) da la imagen o canción que lleva dentro
(function (root) {
'use strict';
let ac = null, bus, efx, eco, ruido, tema = -1, paso = 0, sig = 0, reloj = null, publico = null, gPub = null;
const op = { mus: true, son: true };
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 440 * Math.pow(2, (N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
/* Temas originales del juego. Cada parte (A, B) tiene 8 compases: acordes, bajo y melodía ("nota:duración" en semicorcheas; "-" es silencio).
   El plan dice qué suena en cada vuelta: d batería · h solo platos · b bajo · c acordes · p colchón · g arpegio · m melodía · o melodía doblada.
   Tipo: 'menu' suena en los despachos y 'partido' antes y después de jugar. */
const T = [
  { n: 'Pretemporada', tipo: 'menu', bpm: 140, mez: { c: 2.8, m: 3.8 }, bat: 'dance', bajo: 'octava', acorde: 'stab', solo: 'sierra', plan: ['A:hgp', 'A:dbgc', 'A:dbcm', 'B:dbcmp', 'A:pg', 'A:dbcmg', 'B:dbcop', 'A:dbcog'],
    A: { ac: ['A3 C4 E4', 'F3 A3 C4', 'C4 E4 G4', 'G3 B3 D4', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4', 'E3 G#3 B3'], ba: 'A1 F1 C2 G1 A1 F1 G1 E1',
      me: 'E5:3 E5:3 D5:2 E5:3 A5:3 G5:2 | F5:3 F5:3 E5:2 C5:6 -:2 | E5:3 E5:3 D5:2 E5:3 G5:3 E5:2 | D5:3 D5:3 B4:2 G4:6 -:2 | A5:3 A5:3 G5:2 E5:3 A5:3 B5:2 | C6:3 C6:3 B5:2 A5:6 G5:2 | G5:3 A5:3 B5:2 D6:3 B5:3 G5:2 | G#5:3 B5:3 G#5:2 E5:8' },
    B: { ac: ['F3 A3 C4', 'G3 B3 D4', 'A3 C4 E4', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4', 'C4 E4 G4', 'E3 G#3 B3'], ba: 'F1 G1 A1 A1 F1 G1 C2 E1',
      me: 'A5:6 G5:2 F5:4 C5:4 | B5:6 A5:2 G5:4 D5:4 | C6:6 B5:2 A5:8 | E5:2 A5:2 C6:2 B5:2 A5:4 E5:4 | A5:6 G5:2 F5:4 A5:4 | B5:6 A5:2 G5:4 B5:4 | C6:4 G5:4 E5:4 C5:4 | B4:4 E5:4 G#5:4 B5:4' } },
  { n: 'El mercado de fichajes', tipo: 'menu', bpm: 106, mez: { b: 2, c: 4, m: 3.6 }, bat: 'funk', bajo: 'slap', acorde: 'clavi', solo: 'metal', plan: ['A:hbc', 'A:dbc', 'A:dbcm', 'A:dbcmp', 'B:dbcmp', 'A:dc', 'A:dbcom', 'B:dbcop'],
    A: { ac: ['E3 G3 B3 D4', 'A3 C#4 E4 G4', 'E3 G3 B3 D4', 'A3 C#4 E4 G4', 'C4 E4 G4 B4', 'D4 F#4 A4', 'E3 G3 B3 D4', 'B3 D#4 F#4 A4'], ba: 'E1 A1 E1 A1 C2 D2 E1 B1',
      me: '-:2 B4:2 D5:2 E5:4 D5:1 B4:3 G4:2 | A4:3 C#5:3 E5:2 -:8 | -:2 B4:2 D5:2 E5:4 G5:2 E5:2 D5:2 | E5:3 C#5:3 A4:2 -:8 | G5:3 E5:3 C5:2 B4:4 C5:4 | A4:3 D5:3 F#5:2 A5:4 F#5:4 | G5:2 E5:2 D5:2 B4:4 -:6 | B4:2 D#5:2 F#5:2 A5:4 F#5:2 D#5:4' },
    B: { ac: ['C4 E4 G4 B4', 'B3 D4 F#4 A4', 'A3 C4 E4 G4', 'G3 B3 D4', 'C4 E4 G4 B4', 'B3 D4 F#4 A4', 'A3 C4 E4 G4', 'B3 D#4 F#4 A4'], ba: 'C2 B1 A1 G1 C2 B1 A1 B1',
      me: 'E5:6 G5:2 B5:6 A5:2 | F#5:6 D5:2 B4:8 | C5:6 E5:2 G5:6 E5:2 | D5:12 -:4 | E5:6 G5:2 B5:4 C6:4 | B5:4 A5:4 F#5:4 D5:4 | E5:3 G5:3 A5:2 C6:8 | B5:6 A5:2 F#5:4 D#5:4' } },
  { n: 'Vuelo chárter', tipo: 'menu', bpm: 124, mez: { c: 2.4, m: 2.2 }, bat: 'house', bajo: 'organo', acorde: 'piano', solo: 'campana', plan: ['A:hcg', 'A:hcb', 'A:dcb', 'A:dcbm', 'B:dcbmp', 'A:pg', 'A:dcbmg', 'B:dcbop'],
    A: { ac: ['F3 Ab3 C4 Eb4', 'Db3 F3 Ab3 C4', 'Ab3 C4 Eb4', 'Eb3 G3 Bb3', 'F3 Ab3 C4 Eb4', 'Db3 F3 Ab3 C4', 'Bb3 Db4 F4', 'C4 E4 G4'], ba: 'F1 Db2 Ab1 Eb2 F1 Db2 Bb1 C2',
      me: 'C5:4 -:2 Eb5:2 F5:4 -:4 | Ab5:4 -:2 F5:2 C5:4 -:4 | C5:4 -:2 Eb5:2 Ab5:4 G5:4 | G5:6 Eb5:2 Bb4:8 | C5:4 -:2 Eb5:2 F5:4 Ab5:4 | C6:6 Ab5:2 F5:8 | Bb5:4 Ab5:4 F5:4 Db5:4 | E5:4 G5:4 C6:8' },
    B: { ac: ['Db3 F3 Ab3 C4', 'Eb3 G3 Bb3', 'F3 Ab3 C4', 'Ab3 C4 Eb4', 'Db3 F3 Ab3 C4', 'Eb3 G3 Bb3', 'F3 Ab3 C4', 'C4 E4 G4'], ba: 'Db2 Eb2 F1 Ab1 Db2 Eb2 F1 C2',
      me: 'F5:3 Ab5:3 C6:6 Ab5:4 | G5:3 Bb5:3 Eb6:6 Bb5:4 | C6:3 Ab5:3 F5:10 | Eb5:4 Ab5:4 C6:8 | F5:3 Ab5:3 C6:6 Db6:4 | Eb6:4 Bb5:4 G5:4 Eb5:4 | F5:4 Ab5:4 C6:4 Ab5:4 | G5:8 E5:4 C5:4' } },
  { n: 'Sala de trofeos', tipo: 'menu', bpm: 96, mez: { b: .6, c: 2.2, m: 2.2, d: 1 }, bat: 'balada', bajo: 'largo', acorde: 'suave', solo: 'campana', plan: ['A:pgc', 'A:hpgbc', 'A:dpgbm', 'B:dpbmc', 'A:dpgbm', 'B:dpboc'],
    A: { ac: ['D4 F#4 A4', 'B3 D4 F#4', 'G3 B3 D4', 'A3 C#4 E4', 'D4 F#4 A4', 'B3 D4 F#4', 'E3 G3 B3', 'A3 C#4 E4'], ba: 'D2 B1 G1 A1 D2 B1 E1 A1',
      me: 'F#5:6 E5:2 D5:4 A4:4 | B4:6 D5:2 F#5:8 | G5:6 F#5:2 D5:4 B4:4 | C#5:6 E5:2 A4:8 | F#5:6 G5:2 A5:4 F#5:4 | D5:6 F#5:2 B5:8 | B5:4 G5:4 E5:4 G5:4 | A5:12 -:4' },
    B: { ac: ['G3 B3 D4', 'A3 C#4 E4', 'F#3 A3 C#4', 'B3 D4 F#4', 'G3 B3 D4', 'A3 C#4 E4', 'D4 F#4 A4', 'A3 C#4 E4'], ba: 'G1 A1 F#1 B1 G1 A1 D2 A1',
      me: 'B5:6 A5:2 G5:4 D5:4 | C#5:4 E5:4 A5:8 | A5:6 F#5:2 C#5:8 | D5:4 F#5:4 B5:8 | B5:6 A5:2 G5:4 B5:4 | A5:4 E5:4 C#6:8 | D6:8 A5:4 F#5:4 | E5:4 C#5:4 A4:8' } },
  { n: 'Domingo de fútbol', tipo: 'menu', bpm: 138, mez: { c: 2.6, m: 2.2 }, bat: 'rock', bajo: 'corcheas', acorde: 'stab', solo: 'cuadrada', plan: ['A:db', 'A:dbc', 'A:dbcm', 'B:dbcmp', 'A:dbcom', 'B:dbcop'],
    A: { ac: ['A3 C4 E4', 'F3 A3 C4', 'C4 E4 G4', 'G3 B3 D4', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4', 'E3 G#3 B3'], ba: 'A1 F1 C2 G1 A1 F1 G1 E1',
      me: 'E5:3 -:1 E5:2 D5:2 C5:2 D5:2 E5:4 | F5:3 E5:1 C5:4 A4:6 -:2 | G5:3 -:1 G5:2 E5:2 D5:2 E5:2 G5:4 | D5:6 B4:2 G4:6 -:2 | E5:3 -:1 E5:2 D5:2 C5:2 D5:2 A5:4 | A5:3 G5:1 F5:4 C5:6 -:2 | D5:2 E5:2 F5:2 D5:2 G5:4 F5:4 | E5:8 G#5:4 B5:4' },
    B: { ac: ['A3 C4 E4', 'F3 A3 C4', 'C4 E4 G4', 'G3 B3 D4', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4', 'E3 G#3 B3'], ba: 'A1 F1 C2 G1 A1 F1 G1 E1',
      me: 'A5:4 E5:2 A5:2 G5:3 E5:5 | F5:4 C5:2 F5:2 E5:3 C5:5 | G5:4 E5:2 G5:2 C6:4 B5:4 | B5:3 A5:1 G5:4 D5:8 | A5:2 B5:2 C6:4 B5:2 A5:2 E5:4 | F5:2 G5:2 A5:4 G5:2 F5:2 C5:4 | G5:3 A5:3 B5:2 D6:4 B5:4 | E5:2 G#5:2 B5:2 E6:10' } },
  { n: 'Saltan al campo', tipo: 'partido', bpm: 148, mez: { c: 1.5, m: 3.4 }, bat: 'rock', bajo: 'corcheas', acorde: 'guitarra', solo: 'metal', plan: ['A:hcb', 'A:dbcg', 'A:dbcm', 'B:dbcmp', 'A:dbcm', 'B:dbcop', 'A:hpg', 'A:dbcom'],
    A: { ac: ['D3 A3 D4', 'Bb2 F3 Bb3', 'F3 C4 F4', 'C3 G3 C4', 'D3 A3 D4', 'Bb2 F3 Bb3', 'G3 D4 G4', 'A2 E3 A3'], ba: 'D2 Bb1 F1 C2 D2 Bb1 G1 A1',
      me: 'D5:4 A4:2 D5:2 F5:6 E5:2 | D5:4 Bb4:2 D5:2 F5:8 | A5:4 F5:2 A5:2 C6:6 A5:2 | G5:6 E5:2 C5:8 | D5:4 A4:2 D5:2 F5:4 A5:4 | Bb5:6 A5:2 F5:8 | G5:4 Bb5:4 D6:4 Bb5:4 | A5:8 C#6:4 E6:4' },
    B: { ac: ['Bb2 F3 Bb3', 'C3 G3 C4', 'D3 A3 D4', 'D3 A3 D4', 'Bb2 F3 Bb3', 'C3 G3 C4', 'F3 C4 F4', 'A2 E3 A3'], ba: 'Bb1 C2 D2 D2 Bb1 C2 F1 A1',
      me: 'D6:6 C6:2 Bb5:4 F5:4 | E6:6 D6:2 C6:4 G5:4 | F6:8 D6:4 A5:4 | F5:2 A5:2 D6:4 A5:8 | D6:6 C6:2 Bb5:4 D6:4 | C6:4 E6:4 G6:8 | F6:6 E6:2 C6:4 A5:4 | A5:4 C#6:4 E6:8' } },
  { n: 'Noche europea', tipo: 'partido', bpm: 132, mez: { c: 3, m: 3.8 }, bat: 'dance', bajo: 'galope', acorde: 'cuerdas', solo: 'sierra', plan: ['A:pgc', 'A:hbgp', 'A:dbgc', 'A:dbgcm', 'B:dbcmp', 'A:pm', 'B:dbcopg'],
    A: { ac: ['C4 Eb4 G4', 'C4 Eb4 G4', 'Ab3 C4 Eb4', 'Bb3 D4 F4', 'C4 Eb4 G4', 'Eb4 G4 Bb4', 'F3 Ab3 C4', 'G3 B3 D4'], ba: 'C2 C2 Ab1 Bb1 C2 Eb2 F1 G1',
      me: 'C5:8 G5:8 | Eb5:6 D5:2 C5:8 | C5:8 Ab5:8 | F5:6 Eb5:2 D5:8 | C5:4 Eb5:4 G5:4 C6:4 | Bb5:6 Ab5:2 G5:8 | Ab5:4 G5:4 F5:4 C5:4 | D5:4 G5:4 B5:8' },
    B: { ac: ['Ab3 C4 Eb4', 'Bb3 D4 F4', 'G3 Bb3 D4', 'C4 Eb4 G4', 'Ab3 C4 Eb4', 'Bb3 D4 F4', 'C4 Eb4 G4', 'G3 B3 D4'], ba: 'Ab1 Bb1 G1 C2 Ab1 Bb1 C2 G1',
      me: 'C6:6 Bb5:2 Ab5:4 Eb5:4 | D6:6 C6:2 Bb5:4 F5:4 | D6:4 Bb5:4 G5:8 | Eb6:8 C6:4 G5:4 | C6:6 Bb5:2 Ab5:4 C6:4 | D6:4 F6:4 Bb5:8 | Eb6:6 D6:2 C6:8 | B5:4 D6:4 G5:8' } },
  { n: 'Tarde de gloria', tipo: 'partido', bpm: 126, mez: { c: 3, m: 3.4 }, bat: 'marcha', bajo: 'octava', acorde: 'cuerdas', solo: 'metal', plan: ['A:db', 'A:dbcm', 'B:dbcm', 'A:pg', 'A:dbcmp', 'B:dbcop'],
    A: { ac: ['C4 E4 G4', 'G3 B3 D4', 'A3 C4 E4', 'F3 A3 C4', 'C4 E4 G4', 'G3 B3 D4', 'F3 A3 C4', 'G3 B3 D4'], ba: 'C2 G1 A1 F1 C2 G1 F1 G1',
      me: 'G4:4 C5:6 D5:2 E5:4 | D5:6 B4:2 G4:8 | A4:4 E5:6 D5:2 C5:4 | C5:6 A4:2 F4:8 | G4:4 C5:6 D5:2 E5:4 | G5:6 F5:2 D5:8 | F5:4 E5:4 D5:4 C5:4 | D5:12 G4:4' },
    B: { ac: ['C4 E4 G4', 'G3 B3 D4', 'A3 C4 E4', 'F3 A3 C4', 'C4 E4 G4', 'G3 B3 D4', 'F3 A3 C4', 'C4 E4 G4'], ba: 'C2 G1 A1 F1 C2 G1 F1 C2',
      me: 'E5:3 E5:1 G5:8 E5:4 | D5:3 D5:1 G5:8 D5:4 | C5:3 C5:1 E5:8 A5:4 | A5:6 G5:2 F5:8 | E5:3 E5:1 G5:8 C6:4 | B5:6 A5:2 G5:8 | A5:4 G5:4 F5:4 D5:4 | C5:4 E5:4 G5:8' } }];
const BAT = { // bombo, caja, palmas, plato cerrado, plato abierto
  dance: ['x...x...x...x...', '................', '....x.......x...', 'x.xxx.xxx.xxx.xx', '..x...x...x...x.'], house: ['x...x...x...x...', '................', '....x.......x..x', 'x..xx..xx..xx.xx', '..x...x...x...x.'],
  funk: ['x..x..x...x..x..', '....x..x.x..x..x', '................', 'x.xxx.xxx.xxx.x.', '......x.......x.'], rock: ['x.....x.x.x.....', '....x.......x...', '................', 'x.x.x.x.x.x.x.x.', '................'],
  balada: ['x......x..x.....', '....x.......x...', '................', 'x.x.x.x.x.x.x.x.', '..............x.'], marcha: ['x...x...x...x...', '....x.......x.xx', '................', 'x.x.x.x.x.x.x.x.', '................'] };
const BAJO = { octava: '..xo..xo..xo..xo', slap: 'x..x.o..x.xo..x.', organo: 'x..x..x.x..x..o.', largo: 'x.........x.....', corcheas: 'x.x.x.x.x.x.x.o.', galope: 'x.xxx.xxx.xxx.xo' };
const GOLPES = { stab: [0, 3, 6, 10, 12], clavi: [2, 3, 6, 9, 11, 14], piano: [0, 3, 6, 8, 11, 14], suave: [0], guitarra: [0, 4, 6, 8, 12, 14], cuerdas: [0, 8] };
T.forEach(t => ['A', 'B'].forEach(k => { const s = t[k]; s.ac = s.ac.map(x => x.split(' ').map(hz)); s.ba = s.ba.split(' ').map(hz); const o = []; let n = 0; s.me.split(/[|\s]+/).filter(Boolean).forEach(x => { const [a, d] = x.split(':'); if (a !== '-') o[n] = [hz(a), +d]; n += +d; }); s.lin = o; s.pasos = n; }));

let sala, bomba, dist, mul = 1; // mul: volumen de la capa que se está tocando
const MEZ = { d: .8, b: 1.05, c: 2.5, p: 1.7, g: 1.6, m: 3 };
function abre() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
  const A = root.AudioContext || root.webkitAudioContext; if (!A) return false; monta(new A()); return true;
}
function monta(x) { // mesa de mezclas: música (bus) y efectos (efx), con eco, sala y distorsión
  ac = x; bus = ac.createGain(); efx = ac.createGain(); eco = ac.createDelay(1); sala = ac.createConvolver(); bomba = ac.createGain(); dist = ac.createWaveShaper();
  const com = ac.createDynamicsCompressor(), fb = ac.createGain(), gs = ac.createGain(), ge = ac.createGain(), gd = ac.createGain(), fd = ac.createBiquadFilter(), sr = ac.sampleRate;
  eco.delayTime.value = .27; fb.gain.value = .3; ge.gain.value = .5; eco.connect(fb); fb.connect(eco); eco.connect(ge); ge.connect(bus);
  const im = ac.createBuffer(2, sr * 1.3, sr); for (let c = 0; c < 2; c++) { const d = im.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); } sala.buffer = im; gs.gain.value = .3; sala.connect(gs); gs.connect(bus);
  const cu = new Float32Array(257); for (let i = 0; i < 257; i++) cu[i] = Math.tanh((i / 128 - 1) * 5); dist.curve = cu; gd.gain.value = .2; fd.type = 'lowpass'; fd.frequency.value = 3400; dist.connect(fd); fd.connect(gd); gd.connect(bus); gd.connect(sala); bomba.connect(bus);
  com.threshold.value = -12; com.ratio.value = 4; com.knee.value = 12; bus.gain.value = .3; efx.gain.value = .6; bus.connect(com); efx.connect(com); com.connect(ac.destination);
  const b = ac.createBuffer(1, sr * 2, sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ruido = b;
}
function voz(tipo, f, t, dur, vol, o) {
  vol *= mul; o = o || {}; const os = ac.createOscillator(), g = ac.createGain(), fi = ac.createBiquadFilter();
  os.type = tipo; os.frequency.setValueAtTime(f, t); if (o.a) os.frequency.exponentialRampToValueAtTime(o.a, t + dur); if (o.det) os.detune.value = o.det;
  if (o.fm) { const m = ac.createOscillator(), gm = ac.createGain(); m.frequency.value = f * o.fm[0]; gm.gain.setValueAtTime(f * o.fm[1], t); gm.gain.exponentialRampToValueAtTime(f * o.fm[1] * .03 + .01, t + dur * .8); m.connect(gm); gm.connect(os.frequency); m.start(t); m.stop(t + dur + .02); }
  if (o.vib) { const m = ac.createOscillator(), gm = ac.createGain(); m.frequency.value = 5.6; gm.gain.setValueAtTime(0, t); gm.gain.linearRampToValueAtTime(o.vib, t + Math.min(.35, dur)); m.connect(gm); gm.connect(os.detune); m.start(t); m.stop(t + dur + .02); }
  fi.type = 'lowpass'; if (o.q) fi.Q.value = o.q; fi.frequency.setValueAtTime(o.corte || 4000, t); if (o.corte2) fi.frequency.exponentialRampToValueAtTime(o.corte2, t + dur * (o.fil || 1));
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (o.at || .006)); if (o.per) g.gain.exponentialRampToValueAtTime(vol * .25, t + dur * .5); else g.gain.setValueAtTime(vol, t + Math.max(o.at || .006, dur * .6)); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  let s = g; if (o.pan && ac.createStereoPanner) { s = ac.createStereoPanner(); s.pan.value = o.pan; g.connect(s); }
  os.connect(fi); fi.connect(g); s.connect(o.sal || bus); if (o.eco) s.connect(eco); if (o.sala) s.connect(sala); os.start(t); os.stop(t + dur + .02);
}
function golpe(t, dur, vol, tipo, frec, sal, o) {
  vol *= mul; const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = ruido; f.type = tipo; f.frequency.value = frec; if (o && o.q) f.Q.value = o.q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(sal || bus); if (o && o.sala) g.connect(sala); s.start(t, Math.random()); s.stop(t + dur);
}
const DRUM = {
  bombo(t, v) { voz('sine', 165, t, .2, .95 * v, { a: 44 }); golpe(t, .012, .3 * v, 'highpass', 2500); bomba.gain.cancelScheduledValues(t); bomba.gain.setValueAtTime(.5, t); bomba.gain.linearRampToValueAtTime(1, t + .2); },
  caja(t, v) { golpe(t, .17, .46 * v, 'highpass', 1400, 0, { sala: 1 }); voz('triangle', 215, t, .09, .34 * v, { a: 130 }); }, palmas(t, v) { [0, .011, .023].forEach((x, i) => golpe(t + x, i === 2 ? .16 : .02, .5 * v, 'bandpass', 1500, 0, { q: 1.1, sala: i === 2 })); },
  plato(t, v) { golpe(t, .04, .13 * v, 'highpass', 8200); }, abierto(t, v) { golpe(t, .16, .15 * v, 'highpass', 7200); }, tom(t, f) { voz('sine', f, t, .2, .5, { a: f * .5, sala: 1 }); golpe(t, .05, .1, 'bandpass', 900); }, crash(t) { golpe(t, 1.5, .24, 'highpass', 4800); }
};
const BAJISTA = {
  octava: (f, t, d) => voz('sawtooth', f, t, d * 1.4, .46, { corte: 1400, corte2: 240, q: 3 }), galope: (f, t, d) => voz('sawtooth', f, t, d * 1.1, .42, { corte: 1300, corte2: 260, q: 4 }), corcheas: (f, t, d) => voz('sawtooth', f, t, d * 1.8, .44, { corte: 950, corte2: 220 }),
  slap(f, t, d) { voz('sawtooth', f, t, d * 1.6, .46, { corte: 3200, corte2: 260, fil: .5, q: 2, per: 1 }); golpe(t, .012, .12, 'bandpass', 2600); }, organo(f, t, d) { voz('sine', f * 2, t, d * 1.5, .42, {}); voz('sine', f * 4, t, d * .9, .16, {}); voz('triangle', f, t, d * 1.6, .34, {}); }, largo(f, t, d) { voz('triangle', f, t, d * 7, .5, { corte: 900 }); voz('sine', f, t, d * 7, .3, {}); }
};
const TECLAS = {
  stab: (l, t, d) => l.forEach((f, i) => [7, -7].forEach(x => voz('sawtooth', f, t, d * 2.2, .075, { corte: 3400, corte2: 700, det: x, pan: (i - 1) * .4, sala: 1 }))), clavi: (l, t, d) => l.forEach((f, i) => voz('square', f * 2, t, d * 1.1, .085, { corte: 3800, corte2: 900, q: 4, per: 1, pan: i % 2 ? .35 : -.35 })),
  piano: (l, t, d) => l.concat(l[0] * 2).forEach((f, i) => { voz('sine', f * 2, t, d * 3.4, .085, { fm: [2, 1.6], per: 1, sala: 1, pan: (i - 1.5) * .25 }); voz('triangle', f, t, d * 3, .07, { per: 1 }); }), suave: (l, t, d) => l.forEach((f, i) => voz('sine', f * 2, t, d * 9, .12, { fm: [1, .8], per: 1, eco: 1, pan: (i - 1) * .4 })),
  guitarra: (l, t, d) => l.forEach(f => voz('sawtooth', f, t, d * 1.9, .3, { corte: 2600, sal: dist })), cuerdas: (l, t, d) => l.forEach((f, i) => [6, -6].forEach(x => voz('sawtooth', f * 2, t, d * 7.6, .055, { corte: 2600, at: .05, det: x, sala: 1, pan: (i - 1) * .5 })))
};
const SOLO = {
  sierra(f, t, l) { [8, -8].forEach(x => voz('sawtooth', f, t, l, .095, { corte: 5200, corte2: 2200, det: x, eco: 1, at: .008, pan: x / 40 })); voz('square', f / 2, t, l, .05, { corte: 1800 }); }, metal(f, t, l) { [5, -5].forEach(x => voz('sawtooth', f, t, l, .1, { corte: 900, corte2: 3600, fil: .25, det: x, at: .025, vib: 9, sala: 1 })); voz('square', f, t, l, .05, { corte: 2400, at: .02 }); },
  campana(f, t, l) { voz('sine', f, t, Math.max(l, .5), .19, { fm: [3.5, 1.3], per: 1, eco: 1, sala: 1 }); voz('triangle', f, t, l, .09, { vib: 6, eco: 1 }); }, cuadrada(f, t, l) { voz('square', f, t, l, .13, { corte: 3200, corte2: 1500, eco: 1, at: .012, vib: 7 }); voz('sawtooth', f, t, l, .075, { corte: 4200, eco: 1, det: 9 }); }
};
const TOTAL = t => t.plan.length * 128;
function semi(t, k, d) { // toca una semicorchea del tema
  const v = Math.floor(k / 128) % t.plan.length, [parte, cap] = t.plan[v].split(':'), s = t[parte], q = k % 128, c = q >> 4, i = q % 16, hay = x => cap.includes(x), b = BAT[t.bat], fin = q >= 124 && hay('d'), sw = t.bat === 'funk' && i % 2 ? d * .18 : 0, x = sig + sw, z = Object.assign({}, MEZ, t.mez); mul = z.d;
  if (hay('d')) { if (b[0][i] === 'x') DRUM.bombo(x, 1); if (b[1][i] === 'x' && !fin) DRUM.caja(x, i % 4 ? .45 : 1); if (b[2][i] === 'x') DRUM.palmas(x, .8); if (q === 0) DRUM.crash(x); if (fin) DRUM.tom(x, 260 - (q - 124) * 45); }
  if (hay('d') || hay('h')) { if (b[4][i] === 'x') DRUM.abierto(x, 1); else if (b[3][i] === 'x') DRUM.plato(x, i % 4 === 0 ? 1 : .65); }
  if (!hay('d') && q >= 112) golpe(x, .09, .04 + (q - 112) * .016, 'highpass', 1500 + (q - 112) * 200); // redoble de subida
  const ba = BAJO[t.bajo][i]; mul = z.b; if (hay('b') && ba !== '.') BAJISTA[t.bajo](s.ba[c] * (ba === 'o' ? 2 : 1), x, d);
  mul = z.c; if (hay('c') && GOLPES[t.acorde].includes(i)) TECLAS[t.acorde](s.ac[c], x, d);
  mul = z.p; if (hay('p') && i === 0) s.ac[c].forEach((f, n) => [9, -9].forEach(w => voz('sawtooth', f, x, d * 16.5, .062, { corte: 700, corte2: 1700, at: d * 3, det: w, pan: (n - 1) * .6, sal: bomba, sala: 1 })));
  mul = z.g; if (hay('g')) { const a = s.ac[c], n = [0, 1, 2, 1, 2, 0, 1, 2][i % 8]; voz('square', a[n % a.length] * (i % 8 > 4 ? 4 : 2), x, d * .9, .11, { corte: 1200 + 900 * Math.sin(q / 128 * Math.PI) + 600, q: 3, eco: i % 4 === 0, pan: i % 2 ? .5 : -.5 }); }
  mul = z.m; const m = s.lin[q]; if (m && (hay('m') || hay('o'))) { const l = m[1] * d * .95; SOLO[t.solo](m[0], x, l); if (hay('o')) voz('sawtooth', m[0] / 2, x, l, .06, { corte: 2200, at: .015, sala: 1 }); } mul = 1;
}
function bucle() { if (!ac || ac.state !== 'running') return; const t = T[tema], d = 60 / t.bpm / 4; if (sig < ac.currentTime) sig = ac.currentTime + .05; while (sig < ac.currentTime + .3) { semi(t, paso, d); sig += d; paso++; if (paso >= TOTAL(t)) { otra(t.tipo); return; } } }
/* Genera un tema entero sin altavoces (tools/musica.js lo graba en www/musica). capas: solo esas capas, para comprobar la mezcla */
async function ensaya(i, o) {
  o = o || {}; const v = [ac, bus, efx, eco, ruido, sala, bomba, dist, sig], t0 = T[i], t = o.capas ? Object.assign({}, t0, { plan: t0.plan.map(x => x.split(':')[0] + ':' + [...x.split(':')[1]].filter(c => o.capas.includes(c)).join('')) }) : t0, d = 60 / t.bpm / 4, k0 = (o.desde || 0) * 128, n = Math.min(TOTAL(t) - k0, (o.vueltas || 99) * 128), fr = o.fr || 44100, off = new OfflineAudioContext(2, Math.ceil((n * d + 2.5) * fr), fr);
  monta(off); const mio = [ac, bus, efx, eco, ruido, sala, bomba, dist], toca = (a, b) => { const w = [ac, bus, efx, eco, ruido, sala, bomba, dist, sig]; [ac, bus, efx, eco, ruido, sala, bomba, dist] = mio; for (let k = a; k < Math.min(b, n); k++) { sig = k * d; semi(t, k0 + k, d); } [ac, bus, efx, eco, ruido, sala, bomba, dist, sig] = w; };
  toca(0, 32); for (let k = 32; k < n; k += 16) { const q = Math.round((k - 14) * d * fr / 128) * 128 / fr; off.suspend(q).then(() => { toca(k, k + 16); off.resume(); }); } [ac, bus, efx, eco, ruido, sala, bomba, dist, sig] = v; return off.startRendering();
}
/* Canciones propias: ficheros que el usuario elige en su móvil; sustituyen a los temas del juego */
let son = false, mias = [], nm = 0, au = null, url = '', fija = null;
// Tema principal: www/musica/futbol.mp3, en bucle y siempre desde el principio.
const lista = l => l.length ? l : fija ? [fija] : [];
const principal = () => location.protocol === 'file:' ? Promise.resolve() : fetch('musica/futbol.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => { if (b && b.byteLength > 1000) { fija = { n: 'Tema principal', b: new Blob([b], { type: 'audio/mpeg' }) }; if (!mias.length) propias([]); } }).catch(() => {});
// cada canción propia puede sonar siempre (u: 0), solo en los menús (1) o solo en los partidos (2)
let donde = 'menu'; const vale = m => m && (!m.u || m.u === (donde === 'partido' ? 2 : 1)), hayMias = () => mias.some(vale);
function mia(k, todas) { const n = mias.length; if (!n) return; for (let i = 0; i < n; i++, k++) if (todas || vale(mias[(k + n) % n])) break; nm = (k + n) % n; if (!au) { au = new Audio(); au.volume = .55; au.onended = () => mia(nm + 1); } au.loop = mias.filter(vale).length === 1; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(mias[nm].b); au.src = url; au.play().catch(() => {}); }
function propias(l) { const antes = mias.length; para(); mias = lista(l); nm = 0; if (au) { au.removeAttribute('src'); au = null; } if (op.mus && (mias.length || antes)) musica(); }
function prueba(i) { if (!abre()) return; para(); mia(i, 1); } // escuchar una canción de la lista
/* musica('menu' | 'partido'): si ya suena un tema de ese tipo, sigue; si no, entra el siguiente de ese tipo. musica(n) pone uno concreto */
const ultimo = { menu: -1, partido: -1 };
const clave = t => t.n.normalize('NFD').replace(/[^a-z ]/gi, '').toLowerCase().trim().replace(/ +/g, '-');
let disco = null, sinDisco = false; // las canciones van ya grabadas; si un fichero falta, se tocan con el sintetizador
let oculto = false; // la app está en segundo plano
const enlaces = {}, lee = c => enlaces[c] ? Promise.resolve(enlaces[c]) : location.protocol === 'file:' ? Promise.resolve(ruta(`musica/${c}.ogg`)) : fetch(`musica/${c}.ogg`).then(r => r.ok ? r.blob() : Promise.reject()).then(b => { if (b.size < 1e4) throw 0; return enlaces[c] = URL.createObjectURL(new Blob([b], { type: 'audio/ogg' })); });
function pon(i) { // el fichero se lee entero antes de sonar: así no depende de cómo lo sirva el móvil
  para(); tema = i; ultimo[T[i].tipo] = i; if (sinDisco) return toca(i);
  const a = disco = new Audio(), falla = () => { if (disco !== a) return; disco = null; sinDisco = true; toca(i); }; a.volume = .6; a.onended = () => { if (disco === a) otra(T[i].tipo); };
  lee(clave(T[i])).then(u => { if (disco !== a) return; a.onerror = falla; a.src = u; if (oculto) return; a.play().catch(e => { if (e.name === 'NotAllowedError' && disco === a) { disco = null; tema = -1; } }); }).catch(falla);
}
function apaga(a) { let v = a.volume; const f = setInterval(() => { v -= .1; if (v <= 0) { clearInterval(f); a.pause(); a.removeAttribute('src'); } else a.volume = v; }, 40); }
function toca(i) { paso = 0; sig = ac.currentTime + .1; bus.gain.cancelScheduledValues(0); bus.gain.setValueAtTime(.3, ac.currentTime); reloj = setInterval(bucle, 80); }
function otra(tipo) { const l = T.map((t, i) => i).filter(i => T[i].tipo === tipo); pon(l[(l.indexOf(ultimo[tipo]) + 1) % l.length]); }
function musica(q) { if (typeof q === 'string') donde = q; if (!op.mus || !abre()) return; if (hayMias()) { if (disco || reloj) para(); if (!au || au.paused || !vale(mias[nm])) mia(nm); return; } if (au && !au.paused) au.pause(); if (typeof q === 'number') { if (!suenaTema() || q !== tema) pon(q); return; } q = q || 'menu'; if (suenaTema() && T[tema].tipo === q) return; otra(q); }
const suenaTema = () => reloj || disco;
function para() { if (au) au.pause(); if (disco) { const a = disco; disco = null; a.onended = a.onerror = null; apaga(a); } if (reloj) { clearInterval(reloj); reloj = null; if (ac) bus.gain.setTargetAtTime(0, ac.currentTime, .08); } }
function siguiente() { if (hayMias()) { mia(nm + 1); return mias[nm].n; } if (!op.mus || !abre()) return ''; const n = (tema + 1) % T.length; pon(n); return T[n].n; }
const S = {
  clic() { voz('square', 660, ac.currentTime, .05, .1, { sal: efx, a: 880 }); },
  caja() { [988, 1319].forEach((f, i) => voz('square', f, ac.currentTime + i * .08, .16, .12, { sal: efx })); },
  mal() { voz('sawtooth', 180, ac.currentTime, .25, .2, { sal: efx, a: 110 }); },
  pito(n) { for (let i = 0; i < (n || 1); i++) { const t = ac.currentTime + i * .38, l = i === (n || 1) - 1 && n > 1 ? .7 : .28; for (let k = 0; k < l / .03; k++) voz('square', k % 2 ? 2350 : 2150, t + k * .03, .035, .1, { sal: efx, corte: 6000 }); } },
  gol(mio) { const t = ac.currentTime, g = ac.createGain(), s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = ruido; s.loop = true; f.type = 'bandpass'; f.frequency.value = 850; f.Q.value = .5; g.gain.setValueAtTime(.02, t); g.gain.linearRampToValueAtTime(mio ? 1 : .4, t + .25); g.gain.exponentialRampToValueAtTime(.001, t + 3.6); s.connect(f); f.connect(g); g.connect(efx); s.start(t); s.stop(t + 3.7); if (mio) ['C5', 'E5', 'G5', 'C6', 'G5', 'C6'].forEach((n, i) => voz('square', hz(n), t + .15 + i * .12, i === 5 ? .6 : .13, .16, { sal: efx, corte: 3500 })); },
  silba() { for (let i = 0; i < 9; i++) { const t = ac.currentTime + Math.random() * .9, f = 1900 + Math.random() * 1300; voz('sine', f, t, .35 + Math.random() * .4, .05, { sal: efx, a: f * (.85 + Math.random() * .4) }); } golpe(ac.currentTime, 1.5, .22, 'bandpass', 380, efx); },
  ova() { for (let i = 0; i < 46; i++) golpe(ac.currentTime + Math.random() * 1.7, .045, .16, 'bandpass', 1100 + Math.random() * 1300, efx); },
  uy() { const t = ac.currentTime; golpe(t, 1.1, .4, 'bandpass', 600, efx); }
};
const suena = (k, a) => { if (op.son && abre()) S[k](a); };
function grada(v) { // rumor del público: 0 lo apaga
  if (!v || !op.son) { if (publico) { publico.stop(); publico = null; } return; } if (!abre()) return;
  if (!publico) { publico = ac.createBufferSource(); publico.buffer = ruido; publico.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .6; gPub = ac.createGain(); gPub.gain.value = 0; publico.connect(f); f.connect(gPub); gPub.connect(efx); publico.start(); }
  gPub.gain.setTargetAtTime(v * .16, ac.currentTime, .4);
}
root.Sonido = { op, principal, musica, para, siguiente, suena, grada, propias, prueba, titulo: () => hayMias() || au && !au.paused ? (au ? mias[nm].n : '') : tema >= 0 ? T[tema].n : '', temas: T.map(t => t.n), claves: T.map(clave), planes: T.map(t => t.plan), ensaya, pausa: () => { if (ac) ac.suspend(); oculto = true; const x = au || disco; son = !!x && (!x.paused || x === disco); if (x) x.pause(); }, sigue: () => { oculto = false; if (ac) ac.resume(); const x = au || disco; if (son && op.mus && x && x.src) x.play().catch(() => {}); son = false; } };
})(window);
