/** Carga y descarga el mapa por zonas de 250 m: geometría, colisiones, coches aparcados y árboles. */
import * as THREE from 'three';
import { RAPIER, GRUPO } from './fisica';
import { CAPA } from './texturas';
import type { Edificio, Malla2D, Mundo, Trozo } from './tipos';

export const ALTO_ACERA = 0.12;
const PLANTA_BAJA = 3.5, PLANTA = 3, PRETIL = 0.95;
export const alturaPlanta = (n: number) => (n <= 0 ? 0 : PLANTA_BAJA + (n - 1) * PLANTA);

/** Aspecto de cada capa del suelo: textura, color y repeticiones por metro. */
const SUELO: Record<string, [number, number, number]> = {
  calzada: [CAPA.asfalto, 0x54575b, 1 / 8], agua: [CAPA.agua, 0x3f7d8c, 1 / 24], anden: [CAPA.losa, 0xb9b4a8, 1 / 8],
  carril_bici: [CAPA.asfalto, 0x9a5446, 1 / 8], peatonal: [CAPA.adoquin, 0xc4b9a6, 1 / 4], acera: [CAPA.acera, 0xb8b3aa, 1 / 5],
  paseo: [CAPA.tierra, 0xcbb892, 1 / 8], pista: [CAPA.liso, 0x5d8a63, 1 / 8], balasto: [CAPA.tierra, 0x8b8178, 1 / 4],
  arena: [CAPA.tierra, 0xe3cf9f, 1 / 8], verde: [CAPA.cesped, 0x7a9150, 1 / 8], marisma: [CAPA.tierra, 0x8d8a62, 1 / 12], suelo: [CAPA.tierra, 0xb6a98f, 1 / 10],
};
/** Colores de fachada por estilo: casco antiguo, casa blanca, bloque moderno, nave o edificio público. */
const TINTES = [
  [0xf6f1e4, 0xf3e6c4, 0xf4efe6, 0xeed9b8, 0xf2ddcf, 0xe6ead9, 0xf7f3ea, 0xe9d3a4],
  [0xffffff, 0xfbf8f1, 0xfdfbf6, 0xf6efe0, 0xffffff, 0xf7f4ec],
  [0xe9d8bd, 0xd9a583, 0xf0e8da, 0xc98f6d, 0xe6e2d8, 0xd9c7a4, 0xeddcc4],
  [0xe8e6e0, 0xdcd6c8, 0xe3dccb],
];
const TEJADOS = [0xb5705a, 0xc08871, 0xd9d2c6, 0xa9614c, 0xcfc4b4, 0xbdb5a9];
const PARES: [number, number, number][] = [        // [planta baja, plantas altas, metros por cada dos huecos]
  [CAPA.cascoBajo, CAPA.cascoAlto, 6.4], [CAPA.blancaBajo, CAPA.blancaAlto, 7], [CAPA.bloqueBajo, CAPA.bloqueAlto, 7.4], [CAPA.naveBajo, CAPA.naveAlto, 8],
];

/** Acumula triángulos con el formato del material único. */
class Pluma {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; capa: number[] = []; idx: number[] = [];
  private c = new THREE.Color();
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, color: number, capa: number, sombra = 1) {
    this.c.setHex(color);                       // pasa de sRGB a lineal
    this.pos.push(x, y, z); this.nor.push(nx * 127, ny * 127, nz * 127, 0); this.uv.push(u, w);
    const raiz = (k: number) => Math.min(255, Math.round(k * sombra * 255));
    this.col.push(raiz(this.c.r), raiz(this.c.g), raiz(this.c.b), 255); this.capa.push(capa);
    return this.pos.length / 3 - 1;
  }
  /** Pared vertical de (x0,z0) a (x1,z1), vista desde el lado `n`. */
  muro(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, nx: number, nz: number, u: number, color: number, capa: number, pie = 1, vMax = 1) {
    const a = this.v(x0, y0, z0, nx, 0, nz, 0, 0, color, capa, pie), b = this.v(x1, y0, z1, nx, 0, nz, u, 0, color, capa, pie);
    const c = this.v(x1, y1, z1, nx, 0, nz, u, vMax, color, capa), d = this.v(x0, y1, z0, nx, 0, nz, 0, vMax, color, capa);
    // orden según hacia dónde mira la normal
    const ux = x1 - x0, uz = z1 - z0;
    if (-uz * nx + ux * nz > 0) this.idx.push(a, b, c, a, c, d); else this.idx.push(a, c, b, a, d, c);
  }
  /** Rectángulo tumbado: centro, ángulo (rad, antihorario desde el este), largo y ancho. */
  tumbado(x: number, z: number, y: number, ang: number, largo: number, ancho: number, color: number) {
    const cx = Math.cos(ang), sx = Math.sin(ang), p = (l: number, a: number) => this.v(x + cx * l - sx * a, y, z - (sx * l + cx * a), 0, 1, 0, 0, 0, color, CAPA.liso);
    const [a, b, c, d] = [p(-largo / 2, -ancho / 2), p(largo / 2, -ancho / 2), p(largo / 2, ancho / 2), p(-largo / 2, ancho / 2)];
    this.idx.push(a, b, c, a, c, d);
  }
  plano(m: Malla2D, y: number, capa: number, color: number, escala: number, ox: number, oy: number) {
    const base = this.pos.length / 3, { v, i } = m;
    // el origen de la textura es el mundo, para que no se note el salto entre zonas
    const fx = (ox * escala) % 1, fy = (oy * escala * 2) % 1;
    for (let k = 0; k < v.length; k += 2) {
      const x = v[k] / 100, n = v[k + 1] / 100;
      this.v(x, y, -n, 0, 1, 0, x * escala + fx, n * escala * 2 + fy, color, capa);
    }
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
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.col), 4, true));
    g.setAttribute('capa', new THREE.BufferAttribute(new Uint8Array(this.capa), 1));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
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

function levantarEdificio(p: Pluma, m: Molde, e: Edificio) {
  const tintes = TINTES[e.s] ?? TINTES[1], tinte = tintes[e.c % tintes.length];
  const [bajo, alto, modulo] = PARES[e.s] ?? PARES[1];
  const techo = e.h || alturaPlanta(e.n);
  for (const [a, b, c, d, desde, calle] of e.m) {
    const x0 = a / 100, z0 = -b / 100, x1 = c / 100, z1 = -d / 100, L = Math.hypot(x1 - x0, z1 - z0);
    if (L < .02) continue;
    const nx = -(z1 - z0) / L, nz = (x1 - x0) / L;                      // interior a la izquierda: la normal mira fuera
    if (desde === 0) m.muro(x0, z0, x1, z1, 0, Math.max(4, techo));
    const huecos = L > 1.6 ? Math.max(1, Math.round(L / (modulo / 2))) / 2 : 0;
    if (e.h) {
      p.muro(x0, z0, x1, z1, 0, techo / 2, nx, nz, huecos, tinte, calle && huecos ? CAPA.noble : CAPA.liso, .72);
      p.muro(x0, z0, x1, z1, techo / 2, techo, nx, nz, huecos, tinte, calle && huecos ? CAPA.noble : CAPA.liso);
    } else for (let n = desde; n < e.n; n++) {
      const capa = !huecos ? CAPA.liso : !calle ? (e.s === 2 && n > 0 ? alto : CAPA.patio) : n === 0 ? bajo : alto;
      p.muro(x0, z0, x1, z1, alturaPlanta(n), alturaPlanta(n + 1), nx, nz, huecos, tinte, capa, n === 0 ? .7 : 1);
    }
    // pretil de la azotea, por fuera y por dentro
    p.muro(x0, z0, x1, z1, techo, techo + PRETIL, nx, nz, L / 6, tinte, CAPA.tapia);
    p.muro(x0, z0, x1, z1, techo, techo + PRETIL, -nx, -nz, L / 6, tinte, CAPA.liso, .8);
  }
  if (e.t) p.plano(e.t, techo, CAPA.azotea, TEJADOS[(e.c * 7 + e.s) % TEJADOS.length], 1 / 8, 0, 0);
}

export interface CocheAparcado { id: string; x: number; z: number; ang: number; tipo: number; color: number }
export interface Arbol { x: number; z: number; giro: number; tipo: number }
export interface Zona {
  clave: string; cx: number; cz: number; malla: THREE.Mesh; cuerpo: RAPIER.RigidBody;
  coches: CocheAparcado[]; arboles: Arbol[];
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
  constructor(readonly mundo: Mundo, private escena: THREE.Scene, private fisica: RAPIER.World, private material: THREE.Material) {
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
      const [i, j] = clave.split('_').map(Number);
      if (this.distancia(i, j, x, z) > radio + 150) {
        this.escena.remove(zo.malla); zo.malla.geometry.dispose(); this.fisica.removeRigidBody(zo.cuerpo);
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
  /** Altura del suelo: 0 en la calzada, 12 cm en aceras y plazas. */
  altura(x: number, z: number) {
    const t = this.fisica.castRay(new RAPIER.Ray({ x, y: 1.5, z }, { x: 0, y: -1, z: 0 }), 3, true, undefined, GRUPO.rayoSuelo);
    return t ? ALTO_ACERA : 0;
  }
  private montar(clave: string, i: number, j: number, t: Trozo) {
    const { zona, trozo } = this.mundo, ox = zona[0] + i * trozo, oy = zona[1] + j * trozo;
    const p = new Pluma(), muros = new Molde(), piso = new Molde();
    for (const [nombre, m] of Object.entries(t.capas)) {
      const [capa, color, esc] = SUELO[nombre] ?? SUELO.suelo, bajo = nombre === 'calzada', y = bajo ? 0 : nombre === 'agua' ? -.9 : ALTO_ACERA;
      p.plano(m, y, capa, color, esc, ox, oy);
      if (!bajo && nombre !== 'agua') {
        const b = piso.v.length / 3;
        for (let k = 0; k < m.v.length; k += 2) piso.v.push(m.v[k] / 100, ALTO_ACERA, -m.v[k + 1] / 100);
        for (const k of m.i) piso.i.push(b + k);
      }
    }
    const doble = (l: number[], y0: number, y1: number, color: number, capa: number) => seguido(l, (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0); if (L < .02) return;
      const nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
      p.muro(x0, z0, x1, z1, y0, y1, nx, nz, L / 6, color, capa); p.muro(x0, z0, x1, z1, y0, y1, -nx, -nz, L / 6, color, capa);
    });
    for (const l of t.bordillos) doble(l, 0, ALTO_ACERA, 0xd6d2c8, CAPA.liso);
    for (const l of t.orillas) { doble(l, -1, ALTO_ACERA, 0x8a7f69, CAPA.tierra); seguido(l, (a, b, c, d) => muros.muro(a, b, c, d, 0, 2)); }
    for (const l of t.tapias) { doble(l, 0, 2.9, 0xf4f0e6, CAPA.tapia); seguido(l, (a, b, c, d) => muros.muro(a, b, c, d, 0, 4)); }
    for (const l of t.railes) seguido(l, (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z0 - z1, x1 - x0); if (L < .05) return;
      for (const s of [-.75, .75]) p.tumbado((x0 + x1) / 2 - Math.sin(ang) * s, (z0 + z1) / 2 - Math.cos(ang) * s, ALTO_ACERA + .025, ang, L + .05, .07, 0x7c8386);
    });
    const rad = Math.PI / 180;
    for (const [x, y, a] of t.flechas) {
      const X = x / 100, Z = -y / 100, r = a * rad, cx = Math.cos(r), sx = Math.sin(r);
      p.tumbado(X - cx * .8, Z + sx * .8, .03, r, 2.4, .2, 0xeeeeea);
      const q = (l: number, w: number) => p.v(X + cx * l - sx * w, .03, Z - (sx * l + cx * w), 0, 1, 0, 0, 0, 0xeeeeea, CAPA.liso);
      p.idx.push(q(1.9, 0), q(.4, .5), q(.4, -.5));
    }
    for (const [x, y, a] of t.eje) p.tumbado(x / 100, -y / 100, .03, a * rad, 2, .13, 0xeeeeea);
    for (const [x, y, a, w] of t.cebras) {
      const r = a * rad, ancho = w / 100;
      for (let k = -ancho / 2 + .45; k < ancho / 2 - .2; k += .95) p.tumbado(x / 100 - Math.sin(r) * k, -y / 100 - Math.cos(r) * k, .032, r, 3, .48, 0xeeeeea);
    }
    for (const e of t.edificios) levantarEdificio(p, muros, e);

    const malla = new THREE.Mesh(p.geometria(), this.material);
    malla.position.set(ox, 0, -oy); malla.matrixAutoUpdate = false; malla.updateMatrix(); malla.receiveShadow = malla.castShadow = true;
    this.escena.add(malla);
    const cuerpo = this.fisica.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(ox, 0, -oy));
    if (muros.i.length) this.fisica.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(muros.v), new Uint32Array(muros.i)).setCollisionGroups(GRUPO.muro).setFriction(.1), cuerpo);
    if (piso.i.length) this.fisica.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(piso.v), new Uint32Array(piso.i)).setCollisionGroups(GRUPO.suelo).setSensor(true), cuerpo);
    this.zonas.set(clave, {
      clave, cx: ox + trozo / 2, cz: -oy - trozo / 2, malla, cuerpo,
      coches: t.coches.map(([x, y, a, tipo, color], k) => ({ id: `${clave}:${k}`, x: ox + x / 100, z: -(oy + y / 100), ang: a * rad, tipo, color })),
      arboles: t.arboles.map(([x, y, g, tipo]) => ({ x: ox + x / 100, z: -(oy + y / 100), giro: g * rad, tipo })),
    });
  }
}
