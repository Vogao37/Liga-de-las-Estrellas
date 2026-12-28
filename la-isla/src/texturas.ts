/** Texturas propias dibujadas con canvas, todas en un "array": así cada zona se pinta de una sola vez. */
import * as THREE from 'three';

export const CAPA = {
  liso: 0, asfalto: 1, losa: 2, acera: 3, cesped: 4, tierra: 5, agua: 6, azotea: 7,
  cascoBajo: 8, cascoAlto: 9, blancaBajo: 10, blancaAlto: 11, bloqueBajo: 12, bloqueAlto: 13,
  naveBajo: 14, naveAlto: 15, patio: 16, adoquin: 17, noble: 18, tapia: 19,
} as const;
const W = 512, H = 256;
type C = CanvasRenderingContext2D;

let semilla = 7;
const az = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;

function ruido(c: C, base: string, fuerza: number, n: number, t = 2) {
  c.fillStyle = base; c.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) {
    c.fillStyle = az() < .5 ? `rgba(0,0,0,${az() * fuerza})` : `rgba(255,255,255,${az() * fuerza})`;
    c.fillRect(az() * W, az() * H, 1 + az() * t, 1 + az() * t);
  }
}
function losas(c: C, base: string, junta: string, a: number, b: number, traba: boolean) {
  ruido(c, base, .1, 1500);
  for (let y = 0, f = 0; y < H; y += b, f++) for (let x = traba && f % 2 ? -a / 2 : 0; x < W; x += a) {
    c.fillStyle = `rgba(${az() < .5 ? '0,0,0' : '255,255,255'},${az() * .09})`; c.fillRect(x, y, a, b);
    c.strokeStyle = junta; c.lineWidth = 1.4; c.strokeRect(x + .5, y + .5, a, b);
  }
}
const yeso = (c: C) => {
  ruido(c, '#ffffff', .05, 700, 5);
  for (let i = 0; i < 6; i++) { c.fillStyle = `rgba(90,70,50,${.015 + az() * .03})`; c.fillRect(az() * W, 0, 4 + az() * 30, H); }
};
function cristal(c: C, x: number, y: number, w: number, h: number) {
  const g = c.createLinearGradient(x, y, x + w * .6, y + h);
  g.addColorStop(0, '#6d8b9c'); g.addColorStop(.45, '#33454f'); g.addColorStop(1, '#1d282f');
  c.fillStyle = g; c.fillRect(x, y, w, h);
}
function ventana(c: C, x: number, y: number, w: number, h: number, marco: string, persiana = 0) {
  c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x - 3, y - 3, w + 9, h + 9);
  c.fillStyle = marco; c.fillRect(x - 3, y - 3, w + 6, h + 6);
  cristal(c, x, y, w, h);
  c.fillStyle = marco; c.fillRect(x + w / 2 - 2, y, 4, h);
  if (persiana) {
    c.fillStyle = '#d9d5c8'; c.fillRect(x, y, w, h * persiana);
    c.fillStyle = 'rgba(0,0,0,.18)'; for (let k = y + 4; k < y + h * persiana; k += 6) c.fillRect(x, k, w, 1.5);
  }
}
function reja(c: C, x: number, y: number, w: number, h: number, paso = 8) {
  c.fillStyle = '#15191b';
  for (let k = x; k <= x + w; k += paso) c.fillRect(k, y, 2.2, h);
  for (const k of [y, y + h * .5, y + h - 3]) c.fillRect(x - 2, k, w + 5, 3);
}
function balcon(c: C, x: number, y: number, w: number) {           // balcón de hierro con puerta alta
  c.fillStyle = '#efe7d4'; c.fillRect(x - 10, y - 12, w + 20, 10);
  ventana(c, x, y, w, 158, '#46604c');
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x - 24, 226, w + 48, 12);
  c.fillStyle = '#cfc6b4'; c.fillRect(x - 24, 216, w + 48, 10);
  reja(c, x - 22, 142, w + 44, 74, 9);
}
function cierro(c: C, x: number, w: number) {                      // mirador acristalado típico de la Bahía
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 6, 26, w + 8, 214);
  c.fillStyle = '#f7f5ee'; c.fillRect(x, 18, w, 216);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cristal(c, x + 7 + i * (w - 10) / 3, 38 + j * 48, (w - 10) / 3 - 5, 43);
  c.fillStyle = '#dfe3dc'; c.fillRect(x + 6, 186, w - 12, 36);
  c.fillStyle = '#c9bfa9'; c.fillRect(x - 6, 228, w + 12, 12); c.fillRect(x - 6, 12, w + 12, 9);
}
const zocalo = (c: C, color: string, h: number) => { c.fillStyle = color; c.fillRect(0, H - h, W, h); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(0, H - h, W, 3); };
function puerta(c: C, x: number, y: number, w: number, color: string, marco: string) {
  c.fillStyle = marco; c.fillRect(x - 12, y - 14, w + 24, H - y + 14);
  c.fillStyle = color; c.fillRect(x, y, w, H - y);
  c.fillStyle = 'rgba(0,0,0,.25)';
  for (let j = 0; j < 3; j++) for (const k of [0, 1]) c.strokeRect(x + 6 + k * w / 2, y + 10 + j * 54, w / 2 - 12, 44), c.fillRect(x + w / 2 - 1, y, 2, H);
  c.fillStyle = '#d8b45a'; c.fillRect(x + w / 2 + 5, y + 95, 5, 8);
}

const DIBUJO: Record<keyof typeof CAPA, (c: C) => void> = {
  liso: c => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); },
  asfalto: c => { ruido(c, '#e9e9e9', .28, 9000); for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(0,0,0,.05)'; c.fillRect(az() * W, az() * H, 60 + az() * 90, 30 + az() * 60); } },
  losa: c => losas(c, '#f4f1ea', 'rgba(0,0,0,.18)', 64, 64, false),
  acera: c => losas(c, '#f2f2f2', 'rgba(0,0,0,.2)', 32, 32, false),
  cesped: c => ruido(c, '#e8f0e0', .25, 9000, 3),
  tierra: c => ruido(c, '#efece6', .22, 6000, 5),
  agua: c => { c.fillStyle = '#e8f4f6'; c.fillRect(0, 0, W, H); for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${.2 + az() * .4})`; c.fillRect(az() * W, az() * H, 20 + az() * 40, 1.6); } },
  azotea: c => { losas(c, '#f3eee8', 'rgba(0,0,0,.14)', 32, 16, true); },
  cascoBajo: c => {
    yeso(c); puerta(c, 74, 52, 96, '#4b3626', '#e6dcc6');
    c.fillStyle = '#e6dcc6'; c.fillRect(322, 44, 116, 160); ventana(c, 336, 56, 88, 136, '#e9e4d6', .25); reja(c, 330, 50, 100, 148);
    zocalo(c, '#cabfa8', 30); puerta(c, 74, 52, 96, '#4b3626', '#e6dcc6');
  },
  cascoAlto: c => { yeso(c); c.fillStyle = '#eee6d4'; c.fillRect(0, 0, W, 9); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, 9, W, 3); balcon(c, 82, 40, 78); cierro(c, 312, 126); },
  blancaBajo: c => { yeso(c); ventana(c, 322, 88, 104, 92, '#f4f4f0', .3); reja(c, 318, 84, 112, 100, 11); zocalo(c, '#b9c4c6', 34); puerta(c, 84, 66, 80, '#6b4630', '#f0eee6'); },
  blancaAlto: c => { yeso(c); ventana(c, 78, 74, 100, 104, '#f2f2ee', .45); ventana(c, 334, 62, 88, 150, '#f2f2ee', .2); c.fillStyle = '#ddd8cd'; c.fillRect(306, 214, 144, 9); reja(c, 308, 150, 140, 66, 10); },
  bloqueBajo: c => {
    ruido(c, '#efe9df', .1, 2500); c.fillStyle = '#2a3136'; c.fillRect(22, 58, 212, 180); cristal(c, 28, 64, 98, 168); cristal(c, 130, 64, 98, 168);
    c.fillStyle = '#5b7f8c'; c.fillRect(14, 34, 228, 26);                        // toldo de local, sin rótulo
    ventana(c, 304, 92, 60, 74, '#c9ccc9', .5); puerta(c, 404, 70, 66, '#76858c', '#d9d6cd'); zocalo(c, '#a89f92', 14);
  },
  bloqueAlto: c => {
    ruido(c, '#f6f2ea', .07, 1800); c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(0, 0, W, 5);
    c.fillStyle = '#7d8a90'; c.fillRect(30, 34, 208, 200); ventana(c, 48, 56, 172, 130, '#e8e8e6', .3);
    c.fillStyle = '#e4ddd0'; c.fillRect(22, 158, 224, 82); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(22, 238, 224, 7);
    ventana(c, 312, 66, 60, 96, '#e8e8e6', .55); ventana(c, 424, 66, 52, 96, '#e8e8e6', .15);
  },
  naveBajo: c => { ruido(c, '#eceae5', .08, 2000); c.fillStyle = '#8d979b'; c.fillRect(50, 40, 170, 216); c.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 44; y < H; y += 9) c.fillRect(50, y, 170, 2.5); ventana(c, 310, 74, 140, 56, '#dfe2e2'); },
  naveAlto: c => { ruido(c, '#eceae5', .08, 2000); ventana(c, 46, 70, 164, 92, '#dfe2e2', .2); ventana(c, 302, 70, 164, 92, '#dfe2e2'); },
  patio: c => { yeso(c); ventana(c, 226, 92, 50, 72, '#e6e6e0', .4); c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(400, 0, 6, H); },
  adoquin: c => losas(c, '#f1ece2', 'rgba(60,40,20,.2)', 42.667, 21.333, true),
  noble: c => { yeso(c); c.fillStyle = '#e2d7bd'; for (const x of [0, 246, 500]) c.fillRect(x, 0, 20, H); c.fillRect(0, 0, W, 16); for (const x of [92, 344]) { c.fillRect(x - 12, 46, 96, 178); ventana(c, x, 60, 72, 152, '#5b4a36'); } },
  tapia: c => { yeso(c); c.fillStyle = '#d8d2c4'; c.fillRect(0, 0, W, 20); zocalo(c, '#c9c2b2', 40); },
};

export function crearTexturas(renderer: THREE.WebGLRenderer) {
  const nombres = Object.keys(CAPA) as (keyof typeof CAPA)[];
  const datos = new Uint8Array(W * H * 4 * nombres.length);
  const lienzo = document.createElement('canvas'); lienzo.width = W; lienzo.height = H;
  const c = lienzo.getContext('2d', { willReadFrequently: true })!;
  for (const n of nombres) {
    c.save(); c.clearRect(0, 0, W, H); DIBUJO[n](c); c.restore();
    // la fila 0 de la textura es la de abajo
    const px = c.getImageData(0, 0, W, H).data, base = CAPA[n] * W * H * 4;
    for (let y = 0; y < H; y++) datos.set(px.subarray(y * W * 4, (y + 1) * W * 4), base + (H - 1 - y) * W * 4);
  }
  const t = new THREE.DataArrayTexture(datos, W, H, nombres.length);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
  return t;
}

/** Material único de calles y edificios: color por vértice × capa del array. */
export function crearMaterial(atlas: THREE.DataArrayTexture) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.atlas = { value: atlas };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float capa; varying vec2 vTex; varying float vCapa;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTex = uv; vCapa = capa;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2DArray atlas; varying vec2 vTex; varying float vCapa;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= texture(atlas, vec3(vTex, floor(vCapa + .5))).rgb;');
  };
  return m;
}
