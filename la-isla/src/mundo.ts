/** Carga y descarga el mapa por zonas de 250 m: geometría, colisiones, coches aparcados, árboles y farolas. */
import * as THREE from 'three';
import { RAPIER, GRUPO } from './fisica';
import { CAPA, PISO } from './texturas';
import type { Edificio, Malla2D, Mundo, Trozo } from './tipos';

export const ALTO_ACERA = 0.12;
const PLANTA_BAJA = 3.7, PLANTA = 3.15, PRETIL = 1.0;
export const alturaPlanta = (n: number) => (n <= 0 ? 0 : PLANTA_BAJA + (n - 1) * PLANTA);

/** Aspecto de cada capa del suelo: material y color. */
const SUELO: Record<string, [number, number]> = {
  calzada: [PISO.asfalto, 0x5b5c5e], anden: [PISO.granito, 0xb9b2a6], carril_bici: [PISO.asfalto, 0x96584a], peatonal: [PISO.granito, 0xa39a90], acera: [PISO.acera, 0xb0aaa0],
  paseo: [PISO.tierra, 0xc9b48c], pista: [PISO.liso, 0x5d8a63], balasto: [PISO.balasto, 0x8b8178], arena: [PISO.tierra, 0xe3cf9f],
  verde: [PISO.cesped, 0x5d6f42], marisma: [PISO.cesped, 0x86845a], suelo: [PISO.tierra, 0xb3a68c],
};
/** Colores de fachada por estilo, sacados de fotos de la Calle Real: albero, blanco, almagra, crema, gris perla… */
const TINTES = [
  [0xe2b863, 0xf4efe4, 0xf6f3ec, 0xe9c987, 0xf3ead6, 0xb5583f, 0xefe6d2, 0xf7f4ee, 0xd99a78, 0xdfe0d6, 0xf2e2bd, 0xf5f1e8, 0xc77f73, 0xcfd8d2],
  [0xfbfaf6, 0xf8f6f0, 0xffffff, 0xf6f0e2, 0xfbfaf6, 0xf3ead2, 0xffffff, 0xf7f3ea, 0xefe2c0],
  [0xf2efe8, 0xe2cfae, 0xf5f3ee, 0xc98a66, 0xe9e2d4, 0xd9b48c, 0xf4f1ea, 0xb87a5c, 0xdedbd2],
  [0xe8e6e0, 0xdcd6c8, 0xe3dccb],
];
const TEJADOS = [0xb06a50, 0xb98068, 0xc9beb0, 0xa86450, 0xbfb3a4, 0xad7a62];
const BLANCO = 0xffffff, PIEDRA = 0xe9e1d0;

/** Acumula triángulos con el formato del material único. */
class Pluma {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; capa: number[] = []; idx: number[] = [];
  /** Relieve pequeño (balcones, cornisas, jarrones): va al final del índice y no se dibuja en las zonas lejanas. */
  fino: number[] = [];
  conFino(f: () => void) { const q = this.idx; this.idx = this.fino; f(); this.idx = q; }
  private c = new THREE.Color(); private ultimo = -1; private r = 0; private g = 0; private b = 0;
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, color: number, capa: number, sombra = 1) {
    if (color !== this.ultimo) { this.ultimo = color; this.c.setHex(color); this.r = Math.round(this.c.r * 255); this.g = Math.round(this.c.g * 255); this.b = Math.round(this.c.b * 255); }
    this.pos.push(x, y, z); this.nor.push(nx * 127, ny * 127, nz * 127, 0); this.uv.push(u, w);
    this.col.push(this.r, this.g, this.b, Math.round(sombra * 255)); this.capa.push(capa);
    return this.pos.length / 3 - 1;
  }
  /** Pared vertical de (x0,z0) a (x1,z1), vista desde el lado `n`. */
  muro(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, nx: number, nz: number, u: number, color: number, capa: number, pie = 1, v0 = 0, v1 = 1, techo = 1) {
    // la textura siempre se lee de izquierda a derecha mirando la pared desde fuera
    const der = (z1 - z0) * -nx + (x1 - x0) * nz > 0, a0 = der ? 0 : u, a1 = der ? u : 0;
    const a = this.v(x0, y0, z0, nx, 0, nz, a0, v0, color, capa, pie), b = this.v(x1, y0, z1, nx, 0, nz, a1, v0, color, capa, pie);
    const c = this.v(x1, y1, z1, nx, 0, nz, a1, v1, color, capa, techo), d = this.v(x0, y1, z0, nx, 0, nz, a0, v1, color, capa, techo);
    if (-(z1 - z0) * nx + (x1 - x0) * nz > 0) this.idx.push(a, b, c, a, c, d); else this.idx.push(a, c, b, a, d, c);
  }
  /** Tapa horizontal de cuatro puntos (en orden), mirando arriba (ny=1) o abajo. */
  tapa(q: number[], y: number, ny: number, color: number, capa: number, s = 1) {
    const [a, b, c, d] = [0, 2, 4, 6].map(i => this.v(q[i], y, q[i + 1], 0, ny, 0, q[i] / 3, q[i + 1] / 3, color, capa, s));
    const area = (q[2] - q[0]) * (q[5] - q[1]) - (q[4] - q[0]) * (q[3] - q[1]);
    if (area < 0 === ny > 0) this.idx.push(a, b, c, a, c, d); else this.idx.push(a, c, b, a, d, c);
  }
  /** Rectángulo tumbado: centro, ángulo (rad, antihorario desde el este), largo y ancho. */
  tumbado(x: number, z: number, y: number, ang: number, largo: number, ancho: number, color: number) {
    const cx = Math.cos(ang), sx = Math.sin(ang), p = (l: number, a: number) => this.v(x + cx * l - sx * a, y, z - (sx * l + cx * a), 0, 1, 0, 0, 0, color, PISO.liso);
    const [a, b, c, d] = [p(-largo / 2, -ancho / 2), p(largo / 2, -ancho / 2), p(largo / 2, ancho / 2), p(-largo / 2, ancho / 2)];
    this.idx.push(a, b, c, a, c, d);
  }
  plano(m: Malla2D, y: number, capa: number, color: number) {
    const base = this.pos.length / 3, { v, i } = m;
    for (let k = 0; k < v.length; k += 2) this.v(v[k] / 100, y, -v[k + 1] / 100, 0, 1, 0, 0, 0, color, capa);
    for (let k = 0; k < i.length; k += 3) {
      const [a, b, c] = [i[k], i[k + 1], i[k + 2]];
      const area = (v[2 * b] - v[2 * a]) * (v[2 * c + 1] - v[2 * a + 1]) - (v[2 * c] - v[2 * a]) * (v[2 * b + 1] - v[2 * a + 1]);
      if (area > 0) this.idx.push(base + a, base + b, base + c); else this.idx.push(base + a, base + c, base + b);
    }
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nor), 4, true));
    g.setAttribute('uv0', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.col), 4, true));
    g.setAttribute('capa', new THREE.BufferAttribute(new Uint8Array(this.capa), 1));
    const I = new Uint32Array(this.idx.length + this.fino.length); I.set(this.idx); I.set(this.fino, this.idx.length); g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData.base = this.idx.length;
    g.computeBoundingSphere();
    return g;
  }
}

/** Triángulos de colisión. */
class Molde {
  v: number[] = []; i: number[] = [];
  muro(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) {
    const b = this.v.length / 3;
    this.v.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0); this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
}

/** Pared con ejes propios: `a` metros a lo largo, `f` metros hacia fuera. Con ella se montan balcones, cierros y cornisas. */
class Pared {
  constructor(readonly p: Pluma, private x0: number, private z0: number, private tx: number, private tz: number, readonly nx: number, readonly nz: number) { }
  x(a: number, f: number) { return this.x0 + this.tx * a + this.nx * f; }
  z(a: number, f: number) { return this.z0 + this.tz * a + this.nz * f; }
  frente(a0: number, a1: number, y0: number, y1: number, f: number, u: number, color: number, capa: number, pie = 1, v0 = 0, v1 = 1, techo = 1) {
    this.p.muro(this.x(a0, f), this.z(a0, f), this.x(a1, f), this.z(a1, f), y0, y1, this.nx, this.nz, u, color, capa, pie, v0, v1, techo);
  }
  lado(a: number, f0: number, f1: number, y0: number, y1: number, s: number, u: number, color: number, capa: number) {
    this.p.muro(this.x(a, f0), this.z(a, f0), this.x(a, f1), this.z(a, f1), y0, y1, this.tx * s, this.tz * s, u, color, capa);
  }
  losa(a0: number, a1: number, f0: number, f1: number, y: number, ny: number, color: number, capa = CAPA.liso, s = 1) {
    this.p.tapa([this.x(a0, f0), this.z(a0, f0), this.x(a1, f0), this.z(a1, f0), this.x(a1, f1), this.z(a1, f1), this.x(a0, f1), this.z(a0, f1)], y, ny, color, capa, s);
  }
  /** Caja saliente completa (repisas, cornisas, forjados). */
  caja(a0: number, a1: number, y0: number, y1: number, f: number, color: number, capa = CAPA.liso) {
    this.frente(a0, a1, y0, y1, f, (a1 - a0) / 3, color, capa); this.losa(a0, a1, 0, f, y1, 1, color, capa); this.losa(a0, a1, 0, f, y0, -1, color, capa, .6);
    this.lado(a0, 0, f, y0, y1, -1, f / 3, color, capa); this.lado(a1, 0, f, y0, y1, 1, f / 3, color, capa);
  }
  balcon(a0: number, a1: number, y: number, f: number, color: number, capa: number, alto = 1.02) {
    this.caja(a0, a1, y - .13, y, f, color); const g = f - .05;
    this.frente(a0 + .04, a1 - .04, y, y + alto, g, (a1 - a0) / 1.15, BLANCO, capa); this.p.muro(this.x(a0 + .04, g), this.z(a0 + .04, g), this.x(a1 - .04, g), this.z(a1 - .04, g), y, y + alto, -this.nx, -this.nz, (a1 - a0) / 1.15, BLANCO, capa);
    for (const [a, s] of [[a0 + .04, -1], [a1 - .04, 1]] as const) { this.lado(a, 0, g, y, y + alto, s, f / 1.15, BLANCO, capa); this.lado(a, 0, g, y, y + alto, -s, f / 1.15, BLANCO, capa); }
  }
  /** Mirador acristalado blanco, lo más típico de la Bahía. */
  cierro(a: number, y0: number, y1: number, w = 1.75, f = .62) {
    const a0 = a - w / 2, a1 = a + w / 2; this.caja(a0 - .08, a1 + .08, y0 - .16, y0, f + .08, BLANCO); this.caja(a0 - .08, a1 + .08, y1, y1 + .12, f + .1, BLANCO);
    this.frente(a0, a1, y0, y1, f, 1, BLANCO, CAPA.cierro); this.lado(a0, 0, f, y0, y1, -1, .34, BLANCO, CAPA.cierro); this.lado(a1, 0, f, y0, y1, 1, .34, BLANCO, CAPA.cierro);
  }
  /** Cara interior de un peto. */
  p2(a0: number, a1: number, y0: number, y1: number, f: number, color: number) { this.p.muro(this.x(a0, f), this.z(a0, f), this.x(a1, f), this.z(a1, f), y0, y1, -this.nx, -this.nz, 1, color, CAPA.liso, .7); }
  /** Jarrón de remate en la azotea. */
  jarron(a: number, y: number, color: number) {
    const px = this.x(a, -.12), pz = this.z(a, -.12), R = [[.2, 0], [.2, .3], [.1, .34], [.24, .62], [.17, .8], [.04, 1.02]], p = this.p, n = 6; let previo: number[] = [];
    for (const [r, h] of R) {
      const fila: number[] = []; for (let k = 0; k <= n; k++) { const g = k / n * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); fila.push(p.v(px + c * r, y + h, pz + s * r, c, .15, s, k / n, h, color, CAPA.liso, .7 + h * .3)); }
      if (previo.length) for (let k = 0; k < n; k++) p.idx.push(previo[k], fila[k], fila[k + 1], previo[k], fila[k + 1], previo[k + 1]);
      previo = fila;
    }
  }
}
for (const m of ['caja', 'balcon', 'p2', 'jarron'] as const) {
  const o = Pared.prototype[m] as (...a: unknown[]) => void;
  (Pared.prototype as unknown as Record<string, unknown>)[m] = function (this: Pared, ...a: unknown[]) { this.p.conFino(() => o.apply(this, a)); };
}
const azar = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function levantarEdificio(p: Pluma, m: Molde, e: Edificio) {
  const tintes = TINTES[e.s] ?? TINTES[1], techo = e.h || alturaPlanta(e.n);
  // semilla propia de cada casa: su referencia y su esquina
  const s0 = e.c * 13 + (e.m[0] ? (e.m[0][0] % 997) + (e.m[0][1] % 991) * .37 : 0), r = (k: number) => azar(s0 + k * 7.31);
  const tinte = tintes[Math.floor(r(1) * tintes.length)], remate = r(2), tipo = r(3);
  let puerta = -1, largo = 0;                                              // la puerta va en la fachada más larga
  e.m.forEach(([a, b, c, d, desde, calle], i) => { const L = Math.hypot(c - a, d - b); if (calle && !desde && L > largo) { largo = L; puerta = i; } });
  e.m.forEach(([a, b, c, d, desde, calle], iw) => {
    const x0 = a / 100, z0 = -b / 100, x1 = c / 100, z1 = -d / 100, L = Math.hypot(x1 - x0, z1 - z0);
    if (L < .02) return;
    const nx = -(z1 - z0) / L, nz = (x1 - x0) / L;                         // interior a la izquierda: la normal mira fuera
    if (desde === 0) m.muro(x0, z0, x1, z1, 0, Math.max(4, techo));
    const w = new Pared(p, x0, z0, (x1 - x0) / L, (z1 - z0) / L, nx, nz);
    const n = L > 1.9 ? Math.max(1, Math.round(L / (e.s === 2 ? 3.3 : 3.05))) : 0, an = n ? L / n : L;
    const fila = (y0: number, y1: number, capa: (i: number) => number, pie: number, techoAO = 1) => { if (!n) w.frente(0, L, y0, y1, 0, L / 3, tinte, CAPA.liso, pie, 0, 1, techoAO); else for (let i = 0; i < n; i++) w.frente(i * an, (i + 1) * an, y0, y1, 0, 1, tinte, capa(i), pie, 0, 1, techoAO); };
    const sim = (i: number) => Math.min(i, n - 1 - i), centro = (n - 1) >> 1;
    if (e.h) {                                                             // iglesias y teatros: dos cuerpos
      const cap = () => calle ? CAPA.noble : CAPA.liso; fila(0, techo / 2, cap, .6); fila(techo / 2, techo, cap, 1);
      if (calle && L > 1.5) { w.caja(0, L, techo / 2 - .15, techo / 2 + .1, .16, PIEDRA); w.caja(-.1, L + .1, techo - .3, techo, .4, PIEDRA); }
    } else if (!calle) {
      for (let k = desde; k < e.n; k++) fila(alturaPlanta(k), alturaPlanta(k + 1), i => L > 2.4 && r(60 + i * 3 + k * 7 + iw) < .3 ? CAPA.patio : CAPA.liso, k ? 1 : .62);
    } else for (let k = desde; k < e.n; k++) {
      const y0 = alturaPlanta(k), y1 = alturaPlanta(k + 1), H = y1 - y0, conPuerta = iw === puerta, mid = (i: number) => (i + .5) * an;
      if (e.s === 0) {                                                     // casco antiguo
        if (k === 0) fila(y0, y1, i => conPuerta && i === centro ? CAPA.cPuerta : r(20 + i + iw) < .82 ? CAPA.cReja : CAPA.cBajo, .62);
        else {
          const ultima = k === e.n - 1 && e.n > 2, conCierro = (i: number) => an > 2.1 && !ultima && (tipo < .3 ? sim(i) % 2 === 1 || n === 1 : tipo < .55 ? i === centro && r(5) < .8 : tipo < .7 ? sim(i) === 0 : false);
          fila(y0, y1, i => conCierro(i) ? CAPA.cLiso : ultima ? CAPA.cVentana : CAPA.cBalcon, 1, k === e.n - 1 ? .9 : 1);
          if (n && !ultima && r(6) < .22 && n > 1) w.balcon(.25, L - .25, y0 + .02, .62, PIEDRA, CAPA.reja);
          else for (let i = 0; i < n; i++) if (conCierro(i)) w.cierro(mid(i), y0 + .12, y0 + H - .3, Math.min(1.8, an - .35)); else if (!ultima) w.balcon(mid(i) - .82, mid(i) + .82, y0 + .02, .5, PIEDRA, CAPA.reja);
          if (L > 1.2) w.caja(0, L, y0 - .12, y0 + .02, .07, PIEDRA);
        }
      } else if (e.s === 1) {                                              // casa blanca de barrio
        const garaje = n > 1 && r(8) < .35 ? n - 1 : -1;
        if (k === 0) fila(y0, y1, i => conPuerta && i === (n > 2 ? centro : 0) ? CAPA.bPuerta : conPuerta && i === garaje ? CAPA.bGaraje : r(30 + i + iw) < .8 ? CAPA.bReja : CAPA.bBajo, .62);
        else {
          const conBalcon = (i: number) => tipo < .25 ? true : tipo < .7 ? i === (n > 2 ? centro : 0) : false, conCierro = (i: number) => tipo > .82 && i === centro && an > 2.1;
          fila(y0, y1, i => conCierro(i) ? CAPA.cLiso : conBalcon(i) ? CAPA.bBalcon : CAPA.bVentana, 1);
          for (let i = 0; i < n; i++) if (conCierro(i)) w.cierro(mid(i), y0 + .15, y0 + H - .35, 1.6); else if (conBalcon(i)) w.balcon(mid(i) - .95, mid(i) + .95, y0 + .02, .72, tinte, CAPA.reja);
        }
      } else if (e.s === 2) {                                              // bloque de pisos
        if (k === 0) fila(y0, y1, i => conPuerta && i === centro ? CAPA.kPortal : r(40 + i + iw) < .42 ? CAPA.kLocal : r(50 + i + iw) < .5 ? CAPA.kCierre : CAPA.bReja, .62);
        else {
          const terraza = (i: number) => n < 2 ? r(9) < .5 : tipo < .4 ? sim(i) % 2 === 0 : tipo < .7 ? sim(i) % 3 === 1 : sim(i) % 2 === 1, maciza = r(10) < .4;
          fila(y0, y1, i => terraza(i) ? CAPA.kTerraza : (i + (tipo < .5 ? 0 : 1)) % 2 ? CAPA.kVentana : CAPA.kDoble, 1);
          if (an > 2) for (let i = 0; i < n; i++) if (terraza(i)) {
            const c0 = i * an + .12, c1 = (i + 1) * an - .12; if (maciza) { w.caja(c0, c1, y0 - .14, y0, .95, tinte); w.frente(c0, c1, y0, y0 + .95, .95, (c1 - c0) / 3, tinte, CAPA.liso); w.p2(c0, c1, y0, y0 + .95, .85, tinte); w.lado(c0, 0, .95, y0, y0 + .95, -1, .3, tinte, CAPA.liso); w.lado(c1, 0, .95, y0, y0 + .95, 1, .3, tinte, CAPA.liso); w.losa(c0, c1, .85, .95, y0 + .95, 1, tinte); }
            else w.balcon(c0, c1, y0, .95, tinte, CAPA.barrote);
          }
        }
        if (k === 1 && L > 2) w.caja(0, L, y0 - .2, y0, .1, PIEDRA);
      } else fila(y0, y1, i => k === 0 && conPuerta && i === centro ? CAPA.nPorton : CAPA.nVentana, k ? 1 : .62);
    }
    // remate: cornisa y pretil; en el casco, además, jarrones
    if (calle && L > .8 && !e.h) { const viejo = e.s === 0; if (viejo) { w.caja(-.05, L + .05, techo - .34, techo - .16, .12, PIEDRA); w.caja(-.08, L + .08, techo - .16, techo, .3, PIEDRA); } else w.caja(0, L, techo - .1, techo, .12, e.s === 2 ? tinte : BLANCO); }
    p.muro(x0, z0, x1, z1, techo, techo + PRETIL, nx, nz, L / 3, tinte, CAPA.liso, .9);
    p.muro(x0, z0, x1, z1, techo, techo + PRETIL, -nx, -nz, L / 3, tinte, CAPA.liso, .6);
    if (calle && L > .8) w.losa(0, L, -.2, .06, techo + PRETIL, 1, PIEDRA);
    if (calle && L > 3 && ((e.s === 0 && remate < .5) || (e.h && remate < .8))) { const q = Math.max(1, Math.round(L / 3.05)); for (let i = 0; i <= q; i++) w.jarron(Math.min(L - .2, Math.max(.2, i * L / q)), techo + PRETIL, remate < .25 ? tinte : PIEDRA); }
  });
  if (e.t) p.plano(e.t, techo, PISO.azotea, TEJADOS[Math.floor(r(4) * TEJADOS.length)]);
}
/** Escaparate, rótulo y toldo de un comercio, pegados a la fachada. */
function levantarLocal(p: Pluma, x: number, z: number, ang: number, tipo: number, ancho: number) {
  const nx = Math.cos(ang), nz = -Math.sin(ang), tx = -nz, tz = nx, w = new Pared(p, x - tx * ancho / 2, z - tz * ancho / 2, tx, tz, nx, nz), r = azar(x * .37 + z * .71);
  w.frente(0, ancho, 0, 2.62, .07, 1, BLANCO, CAPA.escaparate, .8); w.lado(0, 0, .07, 0, 2.62, -1, .1, BLANCO, CAPA.liso); w.lado(ancho, 0, .07, 0, 2.62, 1, .1, BLANCO, CAPA.liso);
  const fila = tipo % 9, v1 = 1 - fila * 56.8 / 512, v0 = v1 - 56.8 / 512; w.caja(-.05, ancho + .05, 2.62, 3.2, .16, 0x3a3a3a); w.frente(0, ancho, 2.66, 3.16, .175, 1, BLANCO, tipo < 9 ? CAPA.rotuloA : CAPA.rotuloB, 1, v0 + .003, v1 - .003);
  if (r < .45 && tipo !== 4 && tipo !== 8) {
    const c = [0xb5392e, 0x2f6e4f, 0x2f5f94, 0xd9a13b][Math.floor(r * 40) % 4], y0 = 2.2, y1 = 2.6, f = 1.05, u = ancho / .9;
    const q = [[0, y1, .17], [ancho, y1, .17], [ancho, y0, f], [0, y0, f]].map(([a, y, ff], i) => p.v(w.x(a, ff), y, w.z(a, ff), nx * .3, .95, nz * .3, i === 1 || i === 2 ? u : 0, i < 2 ? 1 : 0, c, CAPA.toldo));
    p.idx.push(q[0], q[2], q[1], q[0], q[3], q[2], q[0], q[1], q[2], q[0], q[2], q[3]); w.frente(0, ancho, y0 - .2, y0, f, u, c, CAPA.toldo, 1, 0, .3);
  }
}

export interface CocheAparcado { id: string; x: number; z: number; ang: number; tipo: number; color: number }
export interface Arbol { x: number; z: number; giro: number; tipo: number }
export interface Farola { x: number; z: number; ang: number; tipo: number }
export interface Zona {
  clave: string; cx: number; cz: number; malla: THREE.Mesh; agua: THREE.Mesh | null; cuerpo: RAPIER.RigidBody;
  coches: CocheAparcado[]; arboles: Arbol[]; farolas: Farola[]; maceteros: [number, number][];
}
const seguido = (l: number[], f: (x0: number, z0: number, x1: number, z1: number) => void) => {
  for (let k = 0; k + 3 < l.length; k += 2) f(l[k] / 100, -l[k + 1] / 100, l[k + 2] / 100, -l[k + 3] / 100);
};

export class Terreno {
  zonas = new Map<string, Zona>();
  private pedidas = new Set<string>();
  private listas: { clave: string; i: number; j: number; t: Trozo }[] = [];
  private existe: Set<string>;
  alCambiar: (() => void) | null = null;
  constructor(readonly mundo: Mundo, private escena: THREE.Scene, private fisica: RAPIER.World, private material: THREE.Material, private matAgua: THREE.Material, private matSombra: THREE.Material) {
    this.existe = new Set(mundo.trozos.map(([i, j]) => `${i}_${j}`));
    // límite de la zona jugable
    const [x0, y0, x1, y1] = mundo.zona, cuerpo = fisica.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const pared = (x: number, y: number, ax: number, ay: number) => fisica.createCollider(
      RAPIER.ColliderDesc.cuboid(ax, 20, ay).setTranslation(x, 10, -y).setCollisionGroups(GRUPO.muro), cuerpo);
    const m = 6, w = x1 - x0, h = y1 - y0;
    pared(x0 + m - 5, (y0 + y1) / 2, 5, h); pared(x1 - m + 5, (y0 + y1) / 2, 5, h);
    pared((x0 + x1) / 2, y0 + m - 5, w, 5); pared((x0 + x1) / 2, y1 - m + 5, w, 5);
  }
  private distancia(i: number, j: number, x: number, z: number) {
    const { zona, trozo } = this.mundo, ax = zona[0] + i * trozo, ay = zona[1] + j * trozo, y = -z;
    return Math.hypot(Math.max(ax - x, 0, x - ax - trozo), Math.max(ay - y, 0, y - ay - trozo));
  }
  /** Pide las zonas cercanas, monta como mucho una por llamada y retira las lejanas. */
  actualizar(x: number, z: number, radio: number) {
    const { zona, trozo } = this.mundo;
    const ci = Math.floor((x - zona[0]) / trozo), cj = Math.floor((-z - zona[1]) / trozo), r = Math.ceil(radio / trozo) + 1;
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
      const clave = `${i}_${j}`;
      if (this.existe.has(clave) && !this.zonas.has(clave) && !this.pedidas.has(clave) && this.distancia(i, j, x, z) < radio) this.pedir(clave, i, j);
    }
    let cambio = false;
    if (this.listas.length) {
      this.listas.sort((a, b) => this.distancia(a.i, a.j, x, z) - this.distancia(b.i, b.j, x, z));
      const l = this.listas.shift()!; this.pedidas.delete(l.clave);
      if (this.distancia(l.i, l.j, x, z) < radio + 150) { this.montar(l.clave, l.i, l.j, l.t); cambio = true; }
    }
    for (const [clave, zo] of this.zonas) {
      const [i, j] = clave.split('_').map(Number), d = this.distancia(i, j, x, z), g = zo.malla.geometry;
      g.userData.n = d < 110 ? Infinity : g.userData.base; g.userData.ns = d < 15 ? Infinity : g.userData.base; g.setDrawRange(0, g.userData.n);
      if (d > radio + 150) {
        for (const q of [zo.malla, zo.agua]) if (q) { this.escena.remove(q); q.geometry.dispose(); } this.fisica.removeRigidBody(zo.cuerpo);
        this.zonas.delete(clave); cambio = true;
      }
    }
    if (cambio) this.alCambiar?.();
  }
  private async pedir(clave: string, i: number, j: number) {
    this.pedidas.add(clave);
    try {
      const r = await fetch(`mapa/t_${clave}.json`); if (!r.ok) throw new Error(String(r.status));
      this.listas.push({ clave, i, j, t: await r.json() });
    } catch { setTimeout(() => this.pedidas.delete(clave), 3000); }      // se reintenta sola
  }
  /** Proporción de zonas ya montadas en un radio (para la pantalla de carga y para no caer al vacío). */
  listo(x: number, z: number, radio: number) {
    let n = 0, ok = 0;
    for (const [i, j] of this.mundo.trozos) if (this.distancia(i, j, x, z) < radio) { n++; if (this.zonas.has(`${i}_${j}`)) ok++; }
    return n ? ok / n : 1;
  }
  /** ¿Está el punto dentro de la zona hecha y ya montada? */
  dentro(x: number, z: number) { const { zona: q, trozo: T } = this.mundo; return x > q[0] + 12 && x < q[2] - 12 && -z > q[1] + 12 && -z < q[3] - 12 && this.zonas.has(`${Math.floor((x - q[0]) / T)}_${Math.floor((-z - q[1]) / T)}`); }
  /** Altura del suelo: 0 en la calzada, 12 cm en aceras y plazas. */
  altura(x: number, z: number) {
    const t = this.fisica.castRay(new RAPIER.Ray({ x, y: 1.5, z }, { x: 0, y: -1, z: 0 }), 3, true, undefined, GRUPO.rayoSuelo);
    return t ? ALTO_ACERA : 0;
  }
  /** Lámina de agua; el atributo `orilla` marca los vértices del borde para la espuma. */
  private charco(m: Malla2D, orillas: number[][]) {
    const g = new THREE.BufferGeometry(), n = m.v.length / 2, P = new Float32Array(n * 3), O = new Float32Array(n), i: number[] = [];
    const borde = new Set<string>(); for (const l of orillas) for (let k = 0; k < l.length; k += 2) borde.add(`${Math.round(l[k] / 10)}_${Math.round(l[k + 1] / 10)}`);
    for (let k = 0; k < n; k++) { P[k * 3] = m.v[2 * k] / 100; P[k * 3 + 2] = -m.v[2 * k + 1] / 100; O[k] = borde.size && n > 60 && borde.has(`${Math.round(m.v[2 * k] / 10)}_${Math.round(m.v[2 * k + 1] / 10)}`) ? .25 : 0; }
    for (let k = 0; k < m.i.length; k += 3) { const [a, b, c] = [m.i[k], m.i[k + 1], m.i[k + 2]], ar = (P[b * 3] - P[a * 3]) * (P[c * 3 + 2] - P[a * 3 + 2]) - (P[c * 3] - P[a * 3]) * (P[b * 3 + 2] - P[a * 3 + 2]); if (ar < 0) i.push(a, b, c); else i.push(a, c, b); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('orilla', new THREE.BufferAttribute(O, 1)); g.setIndex(i); g.computeBoundingSphere();
    return new THREE.Mesh(g, this.matAgua);
  }
  private montar(clave: string, i: number, j: number, t: Trozo) {
    const { zona, trozo } = this.mundo, ox = zona[0] + i * trozo, oy = zona[1] + j * trozo;
    const p = new Pluma(), muros = new Molde(), piso = new Molde(); let agua: THREE.Mesh | null = null;
    for (const [nombre, m] of Object.entries(t.capas)) {
      if (nombre === 'agua') { agua = this.charco(m, t.orillas); continue; }
      const [capa, color] = SUELO[nombre] ?? SUELO.suelo, bajo = nombre === 'calzada';
      p.plano(m, bajo ? 0 : ALTO_ACERA, capa, color);
      if (!bajo) {
        const b = piso.v.length / 3;
        for (let k = 0; k < m.v.length; k += 2) piso.v.push(m.v[k] / 100, ALTO_ACERA, -m.v[k + 1] / 100);
        for (const k of m.i) piso.i.push(b + k);
      }
    }
    const doble = (l: number[], y0: number, y1: number, color: number, capa: number) => seguido(l, (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0); if (L < .02) return;
      const nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
      p.muro(x0, z0, x1, z1, y0, y1, nx, nz, L / 3, color, capa); p.muro(x0, z0, x1, z1, y0, y1, -nx, -nz, L / 3, color, capa);
    });
    for (const l of t.bordillos) doble(l, 0, ALTO_ACERA, 0xbdb8ae, CAPA.liso);
    for (const l of t.orillas) { doble(l, -1.2, ALTO_ACERA, 0x8a7f69, CAPA.liso); seguido(l, (a, b, c, d) => muros.muro(a, b, c, d, 0, 2)); }
    for (const l of t.tapias) { doble(l, 0, 2.9, 0xf4f0e6, CAPA.cBajo); seguido(l, (a, b, c, d) => muros.muro(a, b, c, d, 0, 4)); }
    for (const l of t.railes) seguido(l, (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z0 - z1, x1 - x0); if (L < .05) return;
      for (const s of [-.75, .75]) p.tumbado((x0 + x1) / 2 - Math.sin(ang) * s, (z0 + z1) / 2 - Math.cos(ang) * s, ALTO_ACERA + .012, ang, L + .05, .13, 0x6d6a64), p.tumbado((x0 + x1) / 2 - Math.sin(ang) * s, (z0 + z1) / 2 - Math.cos(ang) * s, ALTO_ACERA + .022, ang, L + .05, .06, 0x9aa0a2);
    });
    const rad = Math.PI / 180;
    for (const [x, y, a] of t.flechas) {
      const X = x / 100, Z = -y / 100, r = a * rad, cx = Math.cos(r), sx = Math.sin(r);
      p.tumbado(X - cx * .8, Z + sx * .8, .03, r, 2.4, .2, 0xe4e4de);
      const q = (l: number, w: number) => p.v(X + cx * l - sx * w, .03, Z - (sx * l + cx * w), 0, 1, 0, 0, 0, 0xe4e4de, PISO.liso);
      p.idx.push(q(1.9, 0), q(.4, .5), q(.4, -.5));
    }
    for (const [x, y, a] of t.eje) p.tumbado(x / 100, -y / 100, .03, a * rad, 2, .13, 0xe4e4de);
    for (const [x, y, a, w] of t.cebras) {
      const r = a * rad, ancho = w / 100;
      for (let k = -ancho / 2 + .45; k < ancho / 2 - .2; k += .95) p.tumbado(x / 100 - Math.sin(r) * k, -y / 100 - Math.cos(r) * k, .032, r, 3, .48, 0xe4e4de);
    }
    for (const e of t.edificios) levantarEdificio(p, muros, e);
    for (const [x, y, a, tipo, w] of t.locales ?? []) levantarLocal(p, x / 100, -y / 100, a * rad, tipo, w / 100);

    const malla = new THREE.Mesh(p.geometria(), this.material);
    malla.position.set(ox, 0, -oy); malla.matrixAutoUpdate = false; malla.updateMatrix(); malla.receiveShadow = malla.castShadow = true;
    // en la sombra, el relieve solo cuenta en la zona del jugador
    const gm = malla.geometry; malla.onBeforeShadow = () => gm.setDrawRange(0, gm.userData.ns ?? Infinity); malla.onAfterShadow = () => gm.setDrawRange(0, gm.userData.n ?? Infinity);
    malla.customDepthMaterial = this.matSombra; this.escena.add(malla); if (agua) { agua.position.set(ox, -.75, -oy); agua.matrixAutoUpdate = false; agua.updateMatrix(); this.escena.add(agua); }
    const cuerpo = this.fisica.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(ox, 0, -oy));
    if (muros.i.length) this.fisica.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(muros.v), new Uint32Array(muros.i)).setCollisionGroups(GRUPO.muro).setFriction(.1), cuerpo);
    if (piso.i.length) this.fisica.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(piso.v), new Uint32Array(piso.i)).setCollisionGroups(GRUPO.suelo).setSensor(true), cuerpo);
    this.zonas.set(clave, {
      clave, cx: ox + trozo / 2, cz: -oy - trozo / 2, malla, agua, cuerpo,
      coches: t.coches.map(([x, y, a, tipo, color], k) => ({ id: `${clave}:${k}`, x: ox + x / 100, z: -(oy + y / 100), ang: a * rad, tipo, color })),
      arboles: t.arboles.map(([x, y, g, tipo]) => ({ x: ox + x / 100, z: -(oy + y / 100), giro: g * rad, tipo })),
      farolas: (t.farolas ?? []).map(([x, y, a, tipo]) => ({ x: ox + x / 100, z: -(oy + y / 100), ang: a * rad, tipo })), maceteros: (t.maceteros ?? []).map(([x, y]) => [ox + x / 100, -(oy + y / 100)] as [number, number]),
    });
  }
}
