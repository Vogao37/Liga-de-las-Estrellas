/** Texturas de fachada propias (una por hueco), dibujadas con canvas a partir de fotos libres de San Fernando,
    y el material único de calles y edificios. El alfa dice qué es cada píxel:
    255 muro (toma el color de la casa) · 160 no se tiñe · 80 cristal · 0 agujero (rejas). */
import * as THREE from 'three';
import { MAT, SU, parche, profundidad } from './gfx';

const NOMBRES = ['liso', 'cBalcon', 'cVentana', 'cPuerta', 'cReja', 'cLiso', 'cBajo', 'bVentana', 'bBalcon', 'bPuerta', 'bReja', 'bGaraje', 'bBajo',
  'kTerraza', 'kVentana', 'kDoble', 'kLocal', 'kPortal', 'kCierre', 'nPorton', 'nVentana', 'patio', 'noble', 'cierro', 'reja', 'barrote', 'escaparate', 'rotuloA', 'rotuloB', 'toldo'] as const;
export const CAPA = Object.fromEntries(NOMBRES.map((n, i) => [n, i])) as Record<(typeof NOMBRES)[number], number>;
/** Suelos y cubiertas: usan los materiales con relieve de Gaviota, en coordenadas del mundo. */
export const PISO = { asfalto: 100, granito: 101, acera: 102, tierra: 103, cesped: 104, azotea: 105, liso: 106, adoquin: 107, balasto: 108 };
export const ROTULOS = ['MODA', 'BAR', 'CAFETERÍA', 'RESTAURANTE', 'FARMACIA', 'ALIMENTACIÓN', 'PANADERÍA', 'PELUQUERÍA', 'BANCO', 'ÓPTICA', 'JOYERÍA', 'CARNICERÍA', 'FRUTERÍA', 'LIBRERÍA', 'FERRETERÍA', 'CLÍNICA', 'TIENDA'];
const N = 512; type C = CanvasRenderingContext2D;
let semilla = 7; const az = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const MURO = 1, FIJO = 160 / 255, VIDRIO = 80 / 255;
/** Pinta con el alfa pedido, tapando lo que hubiera. */
const caja = (c: C, x: number, y: number, w: number, h: number, color: string, a = FIJO) => { c.clearRect(x, y, w, h); c.globalAlpha = a; c.fillStyle = color; c.fillRect(x, y, w, h); c.globalAlpha = 1; };
/** Sombra o luz encima, sin tocar el alfa. */
const vela = (c: C, x: number, y: number, w: number, h: number, color: string | CanvasGradient) => { c.globalCompositeOperation = 'source-atop'; c.fillStyle = color; c.fillRect(x, y, w, h); c.globalCompositeOperation = 'source-over'; };
function yeso(c: C, base = '#ffffff') {
  caja(c, 0, 0, N, N, base, MURO);
  for (let i = 0; i < 900; i++) vela(c, az() * N, az() * N, 1 + az() * 5, 1 + az() * 4, az() < .5 ? `rgba(0,0,0,${az() * .035})` : `rgba(255,255,255,${az() * .2})`);
}
function sombra(c: C, x: number, y: number, w: number, h: number, d = 9) {     // sombra que echa un saliente
  for (let i = 0; i < d; i++) { vela(c, x + i * .7, y + h, w, i + 1, `rgba(20,14,8,${.13 * (1 - i / d)})`); vela(c, x + w, y + i * .7, i * .7 + 1, h, `rgba(20,14,8,${.10 * (1 - i / d)})`); }
}
function cristal(c: C, x: number, y: number, w: number, h: number, cortina = 0) {
  caja(c, x, y, w, h, '#26323a', VIDRIO); const g = c.createLinearGradient(x, y, x + w * .8, y + h);
  g.addColorStop(0, 'rgba(120,150,170,.55)'); g.addColorStop(.45, 'rgba(40,55,65,.3)'); g.addColorStop(1, 'rgba(8,12,16,.6)'); vela(c, x, y, w, h, g);
  if (cortina) for (let k = 0; k < w * cortina; k += 7) { vela(c, x + k, y, 5, h, 'rgba(236,230,214,.42)'); vela(c, x + w - k - 5, y, 5, h, 'rgba(236,230,214,.42)'); }
  vela(c, x, y, w, 7, 'rgba(0,0,0,.45)'); vela(c, x, y, 5, h, 'rgba(0,0,0,.35)');
}
/** Carpintería de dos hojas con cuarterones. */
function hojas(c: C, x: number, y: number, w: number, h: number, color: string, filas: number, bajo = 0, cortina = .3) {
  caja(c, x, y, w, h, color); const m = w * .055, a = (w - m * 3) / 2, hh = h - bajo - m;
  for (const k of [0, 1]) for (let f = 0; f < filas; f++) cristal(c, x + m + k * (a + m), y + m + f * hh / filas, a, hh / filas - m, cortina);
  if (bajo) for (const k of [0, 1]) { vela(c, x + m + k * (a + m), y + h - bajo + 4, a, bajo - m - 4, 'rgba(0,0,0,.16)'); vela(c, x + m * 2 + k * (a + m), y + h - bajo + 4 + m, a - m * 2, bajo - m * 3 - 4, 'rgba(255,255,255,.12)'); }
  vela(c, x + w / 2 - 1, y, 2, h, 'rgba(0,0,0,.4)');
}
function persiana(c: C, x: number, y: number, w: number, h: number, color = '#dcd8cb') { caja(c, x, y, w, h, color); for (let k = y + 5; k < y + h; k += 8) { vela(c, x, k, w, 2, 'rgba(0,0,0,.26)'); vela(c, x, k + 2, w, 1.5, 'rgba(255,255,255,.3)'); } }
/** Moldura del hueco, con guardapolvo arriba, como en las casas del XIX. */
function moldura(c: C, x: number, y: number, w: number, h: number, g = 20, remate = true) {
  sombra(c, x - g, y - g, w + g * 2, h + g, 8); caja(c, x - g, y - g, w + g * 2, h + g, '#f2ece0', .86);
  vela(c, x - g, y - g, 3, h + g, 'rgba(255,255,255,.7)'); vela(c, x + w + g - 3, y - g, 3, h + g, 'rgba(0,0,0,.22)'); vela(c, x - g * .45, y - g * .45, w + g * .9, 2, 'rgba(0,0,0,.16)');
  if (remate) { caja(c, x - g * 1.7, y - g * 2.1, w + g * 3.4, g * .95, '#f7f2e8', .86); vela(c, x - g * 1.7, y - g * 1.25, w + g * 3.4, 3, 'rgba(0,0,0,.3)'); sombra(c, x - g * 1.7, y - g * 2.1, w + g * 3.4, g, 11); }
}
function piedra(c: C, y: number, h: number, tono = '#c9b48e') {                // zócalo de piedra ostionera
  caja(c, 0, y, N, h, tono); for (let i = 0; i < h * 26; i++) vela(c, az() * N, y + az() * h, 1 + az() * 4, 1 + az() * 3, az() < .55 ? `rgba(70,45,20,${az() * .35})` : `rgba(255,245,220,${az() * .35})`);
  for (let k = 0; k < N; k += 128) vela(c, k, y, 2, h, 'rgba(60,40,20,.4)'); vela(c, 0, y, N, 3, 'rgba(255,255,255,.4)'); vela(c, 0, y + 3, N, 2, 'rgba(0,0,0,.2)');
}
function rejaPintada(c: C, x: number, y: number, w: number, h: number, paso: number, color: string) {
  sombra(c, x, y, w, h, 7); for (let k = x; k <= x + w + 1; k += w / Math.round(w / paso)) { caja(c, k - 2, y, 4.5, h, color); vela(c, k - 2, y, 1.4, h, 'rgba(255,255,255,.35)'); }
  for (const k of [y, y + h * .33, y + h * .66, y + h - 5]) caja(c, x - 6, k, w + 12, 5, color);
}
function portada(c: C, x: number, y: number, w: number, color: string) {       // puerta de madera con cuarterones y postigo
  caja(c, x, y, w, N - y, color); vela(c, x, y, w, 9, 'rgba(0,0,0,.45)');
  for (const k of [0, 1]) for (let j = 0; j < 4; j++) { const a = x + 10 + k * w / 2, b = y + 16 + j * (N - y - 20) / 4, ww = w / 2 - 20, hh = (N - y - 20) / 4 - 14; vela(c, a, b, ww, hh, 'rgba(0,0,0,.3)'); vela(c, a + 6, b + 6, ww - 8, hh - 8, 'rgba(255,225,190,.17)'); }
  vela(c, x + w / 2 - 1.5, y, 3, N, 'rgba(0,0,0,.55)'); for (const s of [-1, 1]) caja(c, x + w / 2 + s * 13 - 4, y + (N - y) * .5, 8, 14, '#c9a24a');
}
const goteras = (c: C, n: number) => { for (let i = 0; i < n; i++) { const x = az() * N, w = 4 + az() * 26, g = c.createLinearGradient(0, 0, 0, N * (.3 + az() * .6)); g.addColorStop(0, `rgba(80,66,48,${.05 + az() * .09})`); g.addColorStop(1, 'rgba(80,66,48,0)'); vela(c, x, 0, w, N, g); } };

const DIBUJO: Record<(typeof NOMBRES)[number], (c: C) => void> = {
  liso: c => yeso(c),
  cBalcon: c => { yeso(c); goteras(c, 3); moldura(c, 166, 92, 180, 420); hojas(c, 166, 92, 180, 420, '#6b4a33', 4, 110); },
  cVentana: c => { yeso(c); goteras(c, 3); moldura(c, 178, 128, 156, 260); hojas(c, 178, 128, 156, 260, '#5d4636', 3); caja(c, 146, 388, 220, 16, '#efe8da', .86); sombra(c, 146, 388, 220, 16, 10); },
  cPuerta: c => { yeso(c); piedra(c, 452, 60); caja(c, 112, 66, 288, 446, '#e0d3b8'); for (let y = 66; y < N; y += 56) { vela(c, 112, y, 288, 2.5, 'rgba(70,50,30,.35)'); } vela(c, 112, 66, 4, 446, 'rgba(255,255,255,.5)'); vela(c, 396, 66, 4, 446, 'rgba(0,0,0,.25)'); caja(c, 96, 40, 320, 28, '#ece2cc'); sombra(c, 96, 40, 320, 28, 13); portada(c, 158, 112, 196, '#5b2f22'); caja(c, 214, 78, 84, 22, '#d3c29c'); },
  cReja: c => { yeso(c); goteras(c, 2); piedra(c, 452, 60); moldura(c, 158, 118, 196, 292, 18); hojas(c, 158, 118, 196, 292, '#54402f', 3); rejaPintada(c, 142, 96, 228, 330, 19, '#20201f'); caja(c, 134, 426, 244, 14, '#d8ccb2'); sombra(c, 134, 426, 244, 14, 9); },
  cLiso: c => { yeso(c); goteras(c, 4); },
  cBajo: c => { yeso(c); goteras(c, 3); piedra(c, 452, 60); },
  bVentana: c => { yeso(c); goteras(c, 2); caja(c, 146, 128, 220, 216, '#f4f3ee'); hojas(c, 156, 138, 200, 196, '#f0f0ec', 1, 0, .22); persiana(c, 156, 138, 200, 74); caja(c, 134, 344, 244, 14, '#e4ded2'); sombra(c, 134, 344, 244, 14, 8); },
  bBalcon: c => { yeso(c); goteras(c, 2); caja(c, 150, 104, 212, 408, '#f4f3ee'); hojas(c, 160, 114, 192, 398, '#eeeeea', 2, 0, .25); persiana(c, 160, 114, 192, 96); },
  bPuerta: c => { yeso(c); caja(c, 0, 420, N, 92, '#c6c3ba'); vela(c, 0, 420, N, 3, 'rgba(0,0,0,.25)'); for (let x = 0; x < N; x += 64) vela(c, x, 420, 2, 92, 'rgba(0,0,0,.15)'); caja(c, 156, 116, 200, 396, '#efece4'); portada(c, 172, 132, 168, '#7a4a2c'); cristal(c, 190, 150, 50, 120); cristal(c, 272, 150, 50, 120); rejaPintada(c, 190, 150, 50, 120, 14, '#e9e6dc'); rejaPintada(c, 272, 150, 50, 120, 14, '#e9e6dc'); },
  bReja: c => { yeso(c); caja(c, 0, 420, N, 92, '#c6c3ba'); vela(c, 0, 420, N, 3, 'rgba(0,0,0,.25)'); for (let x = 0; x < N; x += 64) vela(c, x, 420, 2, 92, 'rgba(0,0,0,.15)'); hojas(c, 146, 150, 220, 214, '#f0f0ec', 1, 0, .3); persiana(c, 146, 150, 220, 64); rejaPintada(c, 134, 138, 244, 238, 24, '#f3f1ea'); },
  bGaraje: c => { yeso(c); caja(c, 0, 440, N, 72, '#c6c3ba'); caja(c, 62, 128, 388, 384, '#b9bcb8'); vela(c, 62, 128, 388, 12, 'rgba(0,0,0,.4)'); for (let y = 140; y < N; y += 24) { vela(c, 62, y, 388, 3, 'rgba(0,0,0,.2)'); vela(c, 62, y + 3, 388, 2, 'rgba(255,255,255,.25)'); } },
  bBajo: c => { yeso(c); goteras(c, 2); caja(c, 0, 420, N, 92, '#c6c3ba'); vela(c, 0, 420, N, 3, 'rgba(0,0,0,.25)'); for (let x = 0; x < N; x += 64) vela(c, x, 420, 2, 92, 'rgba(0,0,0,.15)'); },
  kTerraza: c => { yeso(c); vela(c, 0, 0, N, 6, 'rgba(0,0,0,.2)'); caja(c, 40, 46, 432, 466, '#8f8a80'); vela(c, 40, 46, 432, 90, 'rgba(0,0,0,.42)'); hojas(c, 84, 120, 226, 392, '#dfe1df', 1, 0, .28); persiana(c, 84, 120, 226, 84, '#d3cfc3'); hojas(c, 346, 170, 96, 190, '#dfe1df', 1, 0, .2); },
  kVentana: c => { yeso(c); vela(c, 0, 0, N, 6, 'rgba(0,0,0,.2)'); hojas(c, 158, 144, 196, 206, '#d9dbd9', 1, 0, .25); persiana(c, 158, 144, 196, 110, '#e2dfd5'); vela(c, 158, 350, 196, 8, 'rgba(0,0,0,.25)'); },
  kDoble: c => { yeso(c); vela(c, 0, 0, N, 6, 'rgba(0,0,0,.2)'); for (const x of [70, 288]) { hojas(c, x, 144, 154, 206, '#8b8f8f', 1, 0, .2); persiana(c, x, 144, 154, 40 + az() * 110, '#e2dfd5'); vela(c, x, 350, 154, 8, 'rgba(0,0,0,.25)'); } },
  kLocal: c => { yeso(c, '#e9e4da'); caja(c, 24, 96, 464, 392, '#33383b'); cristal(c, 38, 110, 270, 364, .06); cristal(c, 322, 110, 152, 364); vela(c, 38, 330, 270, 144, 'rgba(200,170,120,.18)'); caja(c, 384, 280, 8, 70, '#c9cbca'); caja(c, 0, 488, N, 24, '#8d877c'); },
  kPortal: c => { yeso(c, '#e9e4da'); caja(c, 96, 82, 320, 430, '#a58c6a'); for (let y = 82; y < N; y += 54) vela(c, 96, y, 320, 2, 'rgba(0,0,0,.25)'); caja(c, 146, 128, 220, 384, '#4a4e50'); cristal(c, 158, 140, 92, 360); cristal(c, 262, 140, 92, 360); for (const x of [180, 206, 284, 310]) caja(c, x, 140, 5, 360, '#5c6062'); caja(c, 0, 488, 96, 24, '#8d877c'); caja(c, 416, 488, 96, 24, '#8d877c'); caja(c, 432, 250, 34, 60, '#b9bcbb'); },
  kCierre: c => { yeso(c, '#e9e4da'); caja(c, 34, 104, 444, 408, '#9da3a4'); for (let y = 112; y < N; y += 14) { vela(c, 34, y, 444, 4, 'rgba(0,0,0,.24)'); vela(c, 34, y + 5, 444, 3, 'rgba(255,255,255,.2)'); } vela(c, 34, 104, 444, 14, 'rgba(0,0,0,.45)'); c.save(); c.globalCompositeOperation = 'source-atop'; c.lineWidth = 11; c.lineCap = 'round'; for (const [k, y] of [['#3c6fb0', 330], ['#b8433a', 360]] as const) { c.strokeStyle = k; c.beginPath(); c.moveTo(90, y + 40); c.bezierCurveTo(130, y - 90, 170, y + 110, 210, y - 20); c.bezierCurveTo(250, y - 90, 270, y + 90, 330, y); c.stroke(); } c.restore(); },
  nPorton: c => { yeso(c, '#e8e6e0'); caja(c, 70, 90, 372, 422, '#6f8088'); for (let x = 70; x < 442; x += 22) { vela(c, x, 90, 5, 422, 'rgba(0,0,0,.22)'); vela(c, x + 5, 90, 4, 422, 'rgba(255,255,255,.14)'); } },
  nVentana: c => { yeso(c, '#efede8'); caja(c, 50, 150, 412, 150, '#d2d5d4'); for (let k = 0; k < 4; k++) cristal(c, 58 + k * 101, 158, 93, 134); caja(c, 40, 300, 432, 12, '#c7c4bb'); sombra(c, 40, 300, 432, 12, 8); },
  patio: c => { yeso(c); goteras(c, 3); hojas(c, 196, 170, 120, 150, '#d6d6d0', 1); persiana(c, 196, 170, 120, 60); },
  noble: c => { yeso(c); for (const x of [0, 456]) { caja(c, x, 0, 56, N, '#d9c9a5', .8); vela(c, x + (x ? 0 : 52), 0, 4, N, 'rgba(0,0,0,.25)'); } caja(c, 0, 0, N, 26, '#e2d5b6', .8); sombra(c, 0, 0, N, 26, 12); moldura(c, 176, 130, 160, 300); hojas(c, 176, 130, 160, 300, '#4c3a2b', 4, 0, 0); },
  cierro: c => { caja(c, 0, 0, N, N, '#f6f5f0'); vela(c, 0, 0, N, 26, 'rgba(0,0,0,.07)'); vela(c, 0, 34, N, 4, 'rgba(0,0,0,.25)'); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cristal(c, 22 + i * 160, 52 + j * 104, 146, 92, .24); for (let i = 0; i < 3; i++) { vela(c, 22 + i * 160, 376, 146, 100, 'rgba(0,0,0,.1)'); vela(c, 32 + i * 160, 386, 126, 80, 'rgba(255,255,255,.6)'); } vela(c, 0, 486, N, 26, 'rgba(0,0,0,.12)'); },
  reja: c => { c.clearRect(0, 0, N, N); const k = '#1b1c1c'; for (let x = 0; x < N; x += 42.67) { caja(c, x + 14, 0, 13, N, k); vela(c, x + 14, 0, 3, N, 'rgba(255,255,255,.18)'); c.globalAlpha = FIJO; c.strokeStyle = k; c.lineWidth = 9; c.beginPath(); c.arc(x + 20, 258, 17, 0, 7); c.stroke(); c.globalAlpha = 1; } caja(c, 0, 0, N, 34, k); caja(c, 0, 104, N, 14, k); caja(c, 0, 474, N, 24, k); vela(c, 0, 0, N, 6, 'rgba(255,255,255,.3)'); },
  barrote: c => { c.clearRect(0, 0, N, N); for (let x = 0; x < N; x += 64) caja(c, x + 24, 0, 15, N, '#c9d3d6'); caja(c, 0, 0, N, 44, '#dfe6e8'); caja(c, 0, 470, N, 30, '#c9d3d6'); },
  escaparate: c => { caja(c, 0, 0, N, N, '#2f2f30'); cristal(c, 14, 14, 318, 484, .03); cristal(c, 350, 14, 148, 484); for (let i = 0; i < 26; i++) { const h = 20 + az() * 70, w = 16 + az() * 34, y = 470 - (i % 3) * 120; vela(c, 24 + az() * 270, y - h, w, h, `hsla(${az() * 360},45%,60%,.5)`); } for (const y of [350, 230]) vela(c, 14, y, 318, 5, 'rgba(240,220,180,.4)'); caja(c, 360, 250, 9, 70, '#d5d7d6'); },
  rotuloA: c => rotulos(c, 0), rotuloB: c => rotulos(c, 9),
  toldo: c => { for (let x = 0; x < N; x += 64) { caja(c, x, 0, 32, N, '#f3ede0'); caja(c, x + 32, 0, 32, N, '#ffffff', MURO); } },
};
function rotulos(c: C, desde: number) {                                         // 9 rótulos genéricos por capa
  const F = ['#7a2230', '#23513a', '#5a3a22', '#8a2f1c', '#f4f6f4', '#2b5f8c', '#c9902e', '#3a3a44', '#1f3d6b', '#246d78', '#22242a', '#9c2b25', '#3d7a34', '#374a6b', '#a4491d', '#eef3f5', '#444a50'];
  for (let i = 0; i < 9; i++) {
    const t = ROTULOS[desde + i], y = i * 56.8, h = 56.8, f = F[desde + i] ?? '#444'; caja(c, 0, y, N, h, f); if (!t) continue; const claro = f > '#ee';
    vela(c, 0, y, N, 3, 'rgba(255,255,255,.35)'); vela(c, 0, y + h - 4, N, 4, 'rgba(0,0,0,.35)');
    c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = claro ? '#14793f' : '#fff6e2'; c.font = '700 40px "Roboto Condensed","Arial Narrow",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, N / 2, y + h / 2 + 2, N - 70);
    if (t === 'FARMACIA') for (const x of [52, N - 52]) { c.fillRect(x - 6, y + 10, 12, 36); c.fillRect(x - 18, y + 22, 36, 12); } c.restore();
  }
}

export function crearTexturas(render: THREE.WebGLRenderer) {
  const datos = new Uint8Array(N * N * 4 * NOMBRES.length), lz = document.createElement('canvas'); lz.width = lz.height = N; const c = lz.getContext('2d', { willReadFrequently: true })!;
  NOMBRES.forEach((n, k) => {
    c.save(); c.clearRect(0, 0, N, N); DIBUJO[n](c); c.restore();
    const px = c.getImageData(0, 0, N, N).data, b = k * N * N * 4; for (let y = 0; y < N; y++) datos.set(px.subarray(y * N * 4, (y + 1) * N * 4), b + (N - 1 - y) * N * 4);   // fila 0 = abajo
  });
  const t = new THREE.DataArrayTexture(datos, N, N, NOMBRES.length); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, render.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
}

/** Material único de calles y edificios. El alfa del color por vértice es la oclusión (rincones más oscuros). */
export function crearMaterial(atlas: THREE.DataArrayTexture) {
  const F = (n: number) => n.toFixed(1), P = PISO;
  return parche(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    clave: 'mundo', normal: true, uniformes: { atlas: { value: atlas } },
    varsV: 'attribute float capa;attribute vec2 uv0;flat varying float vCapa;varying vec2 vTex;\n', vert: 'vTex=uv0;vCapa=capa;',
    varsF: 'uniform mediump sampler2DArray atlas,uMat;flat varying float vCapa;varying vec2 vTex;vec3 gRf,gEm;float gRl;\n',
    color: /* glsl */`{ gRf=gEm=vec3(0.);gRl=1.;float ao=diffuseColor.a;diffuseColor.a=1.;float d=distance(vWP,cameraPosition),cer=1.-smoothstep(30.,130.,d);
     vec3 V=(vWP-cameraPosition)/d,N=normalize(vWN);
     if(vCapa<99.5){
      vec4 t=texture(atlas,vec3(vTex,vCapa));if(t.a<.16)discard;float mu=smoothstep(.70,.96,t.a),vi=1.-smoothstep(.36,.52,t.a);
      vec2 q=vec2(dot(vWP.xz,normalize(vec2(-N.z,N.x)+1e-5)),vWP.y);vec4 es=texture(uMat,vec3(q/3.2,${F(MAT.estuco)}));
      float man=texture2D(uNoise,q*vec2(.05,.021)).r,suc=texture2D(uNoise,q*vec2(.31,.06)).g;
      vec3 c=t.rgb*mix(vec3(1.),diffuseColor.rgb,mu);
      c*=mix(1.,(.80+.42*es.r)*(.86+.24*man)*(1.-.16*smoothstep(.55,.9,suc)),mu*(.35+.65*cer));
      diffuseColor.rgb=c*ao;gRl=1.+((es.g-.5)*2.2)*mu*cer;
      if(vi>.01){vec3 R=reflect(V,N);float F=pow(1.-clamp(-dot(V,N),0.,1.),4.);vec3 sk=skyCol(normalize(vec3(R.x,abs(R.y)+.02,R.z)));
       float cl=cloudD(R.xz/(abs(R.y)+.25)*2.);sk=mix(sk,uSunT*.6*uDay+uAmb*.3,cl*.4);gRf=sk*vi*(.14+.7*F)*mix(.55,1.,smoothstep(-.05,.22,R.y));
       vec2 cel=floor(vec2(q.x/3.1,(q.y+.0)/3.05));float e=hs(cel+floor(vWP.xz/40.)*.37);gEm=mix(vec3(1.,.62,.28),vec3(.85,.9,1.),step(.8,hs(cel+3.3)))*vi*uLit*step(.56,e)*(.25+.75*hs(cel+1.7))*.55*(.55+.45*t.r*4.);}
      if(vCapa>${F(CAPA.escaparate - .5)}&&vCapa<${F(CAPA.toldo - .5)}){gEm+=t.rgb*uLit*(vCapa>${F(CAPA.escaparate + .5)}?1.1:.9);}
      diffuseColor.rgb*=1.-uWet*.12*mu;
     }else{
      vec2 p=vWP.xz;float a1=texture2D(uNoise,p*.017).r,a2=texture2D(uNoise,p*.11).a,a3=texture2D(uNoise,p*.71).a,k=vCapa,duro=1.;vec4 m;vec3 c=diffuseColor.rgb;float md=1.-smoothstep(60.,420.,d);
      if(k<${F(P.asfalto + .5)}){m=texture(uMat,vec3(p/8.5,${F(MAT.asfalto)}));vec4 f=texture(uMat,vec3(p/2.3,${F(MAT.estuco)}));c*=1.+(m.r-.5)*.8*md+(f.r-.5)*.3*cer+(a1-.5)*.34;
       vec2 cl=floor(p/19.),h=vec2(hs(cl),hs(cl+7.7)),q=p-(cl+.2+.6*h)*19.;float tp=(1.-smoothstep(.36,.39,length(q)))*cer;c=mix(c,vec3(.05)*(.7+.9*step(.5,fract(q.x*7.))*step(.5,fract(q.y*7.))),tp);
       vec2 re=floor(p/vec2(13.,9.));if(hs(re+2.2)>.86){vec2 u=fract(p/vec2(13.,9.));float b=step(.2,u.x)*step(u.x,.72)*step(.3,u.y)*step(u.y,.66);c*=1.-.2*b*md;}
       c*=1.-.3*md*smoothstep(.62,.84,texture2D(uNoise,p*.063+.4).a);}
      else if(k<${F(P.granito + .5)}){vec2 u=vec2(p.x*.588+p.y*-.809,p.x*.809+p.y*.588)/vec2(.78,.3);u.x+=.5*mod(floor(u.y),2.);vec2 i=floor(u),g=fract(u);float j=min(min(g.x,1.-g.x)*3.,min(g.y,1.-g.y)),jw=length(fwidth(p))/.6;m=texture(uMat,vec3(p/1.7,${F(MAT.estuco)}));
       c*=mix(.74+.5*hs(i),.99,smoothstep(.25,1.1,jw))*(1.+(m.r-.5)*.5*cer)*mix(1.,.5+.5*smoothstep(.0,.05+jw,j),cer*(1.-smoothstep(.06,.22,jw)))*(.9+.2*a1);}
      else if(k<${F(P.acera + .5)}){m=texture(uMat,vec3(p/1.6,${F(MAT.losas)}));c*=1.+(m.r-.5)*1.2*md+(a1-.5)*.3+(a2-.5)*.14*md;}
      else if(k<${F(P.tierra + .5)}){m=texture(uMat,vec3(p/5.,${F(MAT.estuco)}));c*=.8+(m.r-.5)*.8*md+a1*.35+(a3-.5)*.3*cer;}
      else if(k<${F(P.cesped + .5)}){m=texture(uMat,vec3(p/4.+a1*.3,${F(MAT.hierba)}));c*=1.+(m.r-.5)*1.2*md+(a1-.5)*.5+(a2-.5)*.4*md;c=mix(c,c*vec3(1.35,1.06,.8),smoothstep(.45,.8,a1)*.8);duro=.15;}
      else if(k<${F(P.azotea + .5)}){m=texture(uMat,vec3(p/1.9,${F(MAT.losas)}));c*=.86+(m.r-.5)*.9*md+(a1-.4)*.5;}
      else if(k<${F(P.liso + .5)}){m=vec4(.5);c*=.88+.24*a3;}
      else if(k<${F(P.adoquin + .5)}){m=texture(uMat,vec3(p/3.,${F(MAT.adoquin)}));c*=1.+(m.r-.5)*1.4*md+(a1-.5)*.24;}
      else{m=texture(uMat,vec3(p/1.4,${F(MAT.hierba)}));c*=.55+m.r*1.1;}
      vec2 nb=(m.gb-.5)*2.*md*(vCapa<100.5?.35:.75);gRl=clamp((dot(normalize(vec3(nb.x,1.,-nb.y)),uSunDir)+.03)/(max(uSunDir.y,0.)+.05),.45,1.6);
      float pud=smoothstep(.42,.62,a1*.6+a2*.4)*duro;c*=1.-uWet*(.16+.2*duro);diffuseColor.rgb=c*ao;
      if(uWet>.01&&N.y>.5){vec3 n=normalize(vec3((a3-.5)*.1,1.,(a2-.5)*.1)),R=reflect(V,n);R.y=abs(R.y);float F=.02+.62*pow(1.-clamp(-V.y,0.,1.),4.);
       gRf=(skyCol(normalize(R))+uSunT*pow(max(dot(R,uSunDir),0.),120.)*4.)*F*uWet*mix(.35,1.,pud)*duro+vec3(1.,.62,.3)*uLit*F*uWet*.25*pud;}
     }}`,
    luz: 'outgoingLight+=reflectedLight.directDiffuse*(gRl-1.);outgoingLight+=gRf+gEm;',
  });
}
/** Sombra del mundo: los balcones y rejas dejan pasar la luz. */
export const sombraMundo = (atlas: THREE.DataArrayTexture) => profundidad('attribute float capa;attribute vec2 uv0;flat varying float vCapa;varying vec2 vTex;\n', 'vTex=uv0;vCapa=capa;', 'uniform mediump sampler2DArray atlas;flat varying float vCapa;varying vec2 vTex;\n', `if(vCapa>${CAPA.reja - .5}&&vCapa<${CAPA.barrote + .5}&&texture(atlas,vec3(vTex,vCapa)).a<.16)discard;`, { atlas: { value: atlas } });
