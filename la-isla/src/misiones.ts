/** Misiones: cada una es una lista de pasos con su texto, su meta y su condición. (x este, y norte) */
import { MODELOS } from './coches';
import type { Gps } from './gps';
import { calcular } from './gps';
import type { Marca } from './mapa';
import { uno, type Nucleo } from './nucleo';
import type { Objetos } from './objetos';
import type { Gente, Peaton } from './peatones';
import type { Piloto, Trafico } from './trafico';
import type { Arsenal } from './armas';

interface Paso { texto: string | (() => string); meta?: [number, number, number]; /** Segundos que se añaden al reloj. */ tiempo?: number; entra?: () => void; cada?: (dt: number) => void; listo?: () => boolean; falla?: () => string | null }
interface Mision { id: string; n: string; quien: string; desc: string; x: number; y: number; premio: number; pasos: () => Paso[] }
export interface Ayudas { gente: Gente; trafico: Trafico; armas: Arsenal; objetos: Objetos; gps: Gps }

export class Misiones {
  lista: Mision[]; hechas = new Set<string>(); actual: Mision | null = null; reloj = 0; cerca: Mision | null = null; private pasos: Paso[] = []; private i = 0; private sitio: [number, number][] = []; private mios: Peaton[] = []; private pil: Piloto[] = []; private lejos = 0;
  alAcabar: ((ok: boolean, m: Mision, por: string) => void) | null = null;
  constructor(private n: Nucleo, private a: Ayudas) {
    const s = (x: number, y: number, pie = false): [number, number] => { const c = n.mapa.cercana(x, y, 120, c => pie ? !c.v && !/^(steps|cycleway)/.test(c.h) : !!c.v && !/^motorway|service|busway/.test(c.h)); return c ? [c.x, c.y] : [x, y]; };
    const [L1, L2, L3, L4, L5] = [s(3, 30, true), s(-98, 110), s(-136, -172), s(153, 164), s(-250, 195)];
    const ir = (p: [number, number], texto: string, r = 6, mas: Partial<Paso> = {}): Paso => ({ texto, meta: [p[0], p[1], r], ...mas }), enCoche = () => !!n.coche, matar = () => this.mios.every(p => p.ko);
    const maton = (x: number, y: number, op: Partial<Peaton>) => { const p = a.gente.crear(x, -y, Math.random() * 6, op); this.mios.push(p); return p; };
    this.lista = [
      {
        id: 'bienvenida', n: 'Bienvenido a La Isla', quien: 'Tito Manolo', desc: 'Hazte con un coche, da una vuelta y ayuda a Manolo con un pesado.', x: L1[0], y: L1[1], premio: 150, pasos: () => {
          const q = s(200, 128); return [
            { texto: 'Acércate a un coche y pulsa Robar', listo: enCoche }, ir(q, 'Conduce hasta la Iglesia Mayor', 7, { falla: () => null }), { texto: 'Frena y pulsa Bajar', listo: () => !n.coche && !n.yo.tumbado },
            { texto: 'Dale su merecido al pesado (botón Pegar)', entra: () => { const c = s(n.yo.x + 7, -n.yo.z + 4, true); const p = maton(c[0], c[1], { salud: 45 }); n.decir(p.f, '¡Tú eres el del Manolo! ¡Ven pa’cá!'); a.gente.enfadar(p); }, listo: matar }];
        },
      },
      {
        id: 'reparto', n: 'Tortillitas a domicilio', quien: 'Bar La Compuerta', desc: 'Lleva cuatro pedidos antes de que se enfríen. Necesitas un coche.', x: L2[0], y: L2[1], premio: 300, pasos: () => {
          const d = ([[-8, 330, 'la Plaza de Medinaceli'], [465, 440, 'la Pastora'], [198, 126, 'la Iglesia Mayor'], [-187, -264, 'San Francisco']] as const); return [{ texto: 'Consigue un coche para el reparto', listo: enCoche }, ...d.map(([x, y, t], i) => ir(s(x, y), `Pedido ${i + 1} de 4: ${t}`, 6, { tiempo: i ? 115 : 110, falla: () => null, listo: undefined }))];
        },
      },
      {
        id: 'ladron', n: 'Al ladrón', quien: 'Doña Carmen', desc: 'Le han robado el bolso. Persigue el coche, embístelo hasta pararlo y recupera el bolso.', x: L3[0], y: L3[1], premio: 450, pasos: () => {
          let p: Piloto, l: Peaton | null = null; return [{ texto: '¡Rápido, consigue un coche!', listo: enCoche, tiempo: 60 }, {
            texto: () => `Embiste al coche del ladrón · le queda ${Math.max(0, Math.round((p.c.vida / MODELOS[p.c.tipo].vida - .45) / .55 * 100))} %`, entra: () => { this.reloj = 0; p = this.vuelta(1, 5, 12.5, 30); }, cada: () => { this.seguir(p.c.x, p.c.z); if (p.fin) { p.fin = false; p.i = 1; } },
            listo: () => p.c.vida < MODELOS[p.c.tipo].vida * .45, falla: () => Math.hypot(p.c.x - n.yo.x, p.c.z - n.yo.z) > 260 ? 'El ladrón se ha escapado' : null,
          }, {
            texto: 'Baja y túmbalo: lleva el bolso', entra: () => { a.trafico.soltar(p.c); this.pil = []; l = a.gente.conductor(p.c, true) ?? null; if (l) { l.fijo = true; l.t = 1e9; l.salud = 75; this.mios.push(l); } }, cada: () => { if (l) this.seguir(l.f.x, l.f.z); }, listo: matar,
          }, { texto: 'Devuelve el bolso a Doña Carmen', meta: [L3[0], L3[1], 9] }];
        },
      },
      {
        id: 'carrera', n: 'Carrera de La Isla', quien: 'El Chispa', desc: 'Tres coches y siete puntos de control por el centro. Gana el primero en llegar.', x: L4[0], y: L4[1], premio: 600, pasos: () => {
          const P = ([[-41, 60], [-97, 106], [-160, 345], [-8, 339], [250, 420], [465, 440], [153, 164]] as const).map(([x, y]) => s(x, y)); let r: Piloto[] = []; const pos = () => 1 + r.filter(p => p.fin).length;
          return [{ texto: 'Consigue un coche rápido y vuelve a la salida', listo: enCoche }, ir(L4, 'Colócate en la salida', 7), ...P.map((p, i): Paso => ir(p, `Punto ${i + 1} de ${P.length}`, 9, {
            entra: i ? undefined : () => { r = [this.rival(L4, P, 1, 6, 14), this.rival(L4, P, 0, 11, 12.5)]; n.aviso('¡Ya!', 2); n.sonido.claxon(undefined, undefined, .7); }, falla: () => pos() > 1 ? 'Ha ganado otro' : !n.coche && Math.hypot(n.yo.x - p[0], n.yo.z + p[1]) > 9 ? null : null,
          }))];
        },
      },
      {
        id: 'cuentas', n: 'Cuentas pendientes', quien: 'Tito Manolo', desc: 'Cinco matones mandan en el parque. Dos van armados: busca dónde cubrirte.', x: L5[0], y: L5[1], premio: 900, pasos: () => {
          const c = s(-250, 235, true); return [{ texto: () => `Echa a los matones del parque · quedan ${this.mios.filter(p => !p.ko).length}`, entra: () => { a.armas.coger(1); for (let i = 0; i < 5; i++) { const q = s(c[0] + Math.cos(i * 1.26) * 16, c[1] + Math.sin(i * 1.26) * 16, true); const p = maton(q[0] + i * .7, q[1], { salud: i < 2 ? 55 : 70, pistola: i < 2 }); a.gente.enfadar(p, i ? undefined : '¡Este parque es nuestro!'); } }, cada: () => { const p = this.mios.find(p => !p.ko); if (p) this.seguir(p.f.x, p.f.z); }, listo: matar }, ir(L1, 'Vuelve con Manolo a la Plaza del Rey', 6)];
        },
      },
    ];
    this.refrescar();
  }
  private seguir(x: number, z: number) { const o = this.a.gps.destino; this.a.objetos.meta = null; if (!o || Math.hypot(o.x - x, o.y + z) > 25) this.a.gps.poner(x, -z, 'Objetivo', true); else { o.x = x; o.y = -z; } }
  /** Coche que da vueltas por la zona. */
  private vuelta(tipo: number, color: number, vmax: number, lejos: number) {
    const n = this.n, pts: [number, number][] = [], c = n.mapa.cercana(n.yo.x + Math.cos(n.yo.ang) * lejos, -n.yo.z + Math.sin(n.yo.ang) * lejos, 80, c => !!c.v && /tertiary|residential/.test(c.h)); let x = c?.x ?? n.yo.x, y = c?.y ?? -n.yo.z;
    for (const [q, w] of [[-250, 195], [-160, 345], [200, 380], [465, 440], [560, 260], [200, 126], [-41, 60], [-188, -264], [-136, -172], [-97, 106], [-8, 339], [153, 164]]) { const r = calcular(n.grafo, n.mapa, x, y, q, w, true); if (!r) continue; pts.push(...r.pts); [x, y] = r.pts[r.pts.length - 1]; }
    return this.piloto(tipo, color, pts, vmax);
  }
  private piloto(tipo: number, color: number, pts: [number, number][], vmax: number) { const l = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1.5), p = this.a.trafico.crear(tipo, color, l, vmax, true); this.pil.push(p); return p; }
  private rival(s: [number, number], P: [number, number][], tipo: number, color: number, vmax: number) { const n = this.n, pts: [number, number][] = []; let [x, y] = s; for (const [q, w] of P) { const r = calcular(n.grafo, n.mapa, x, y, q, w, true); if (r) { pts.push(...r.pts); x = q; y = w; } } const i = this.pil.length, d = 7 + i * 6, a = Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]); pts.unshift([pts[0][0] + Math.cos(a) * d, pts[0][1] + Math.sin(a) * d]); pts.splice(1, 1); return this.piloto(tipo, color, pts, vmax); }
  marcas(): Marca[] { return this.actual ? [] : this.lista.map(m => ({ x: m.x, y: m.y, letra: this.hechas.has(m.id) ? '✓' : 'M', color: this.hechas.has(m.id) ? '#6d8794' : '#1b6fc2', n: m.n })); }
  refrescar() { this.a.objetos.puntos = this.actual ? [] : this.lista.map(m => ({ x: m.x, z: -m.y })); }
  empezar(m: Mision) { this.limpiar(); this.actual = m; this.pasos = m.pasos(); this.i = -1; this.reloj = 0; this.refrescar(); this.sigue(); }
  private sigue() {
    this.i++; const p = this.pasos[this.i]; this.a.objetos.meta = null; if (!p) { this.fin(true, ''); return; } if (this.i || p.meta) this.a.gps.quitar(); if (p.tiempo) this.reloj += p.tiempo; p.entra?.();
    if (p.meta) { this.a.objetos.meta = { x: p.meta[0], z: -p.meta[1], r: p.meta[2] }; this.a.gps.poner(p.meta[0], p.meta[1], 'Objetivo', true); } if (this.i) this.n.sonido.aviso('recoger');
  }
  private limpiar() { for (const p of this.mios) p.fijo = false; for (const p of this.pil) if (this.a.trafico.pilotos.includes(p)) { p.ruta = false; p.fin = false; p.pts = p.pts.slice(0, 1); p.i = 9; } this.mios = []; this.pil = []; this.a.objetos.meta = null; if (this.a.gps.deMision) this.a.gps.quitar(); this.reloj = 0; }
  fin(ok: boolean, por: string) { const m = this.actual; if (!m) return; if (ok) this.hechas.add(m.id); this.limpiar(); this.actual = null; this.refrescar(); this.alAcabar?.(ok, m, por); }
  get texto() { if (!this.actual) return ''; const p = this.pasos[this.i]; return p ? typeof p.texto === 'function' ? p.texto() : p.texto : ''; }
  actualizar(dt: number) {
    const y = this.n.yo, v = Math.abs(y.vel); this.cerca = null; if (!this.actual) { for (const m of this.lista) if (Math.hypot(m.x - y.x, m.y + y.z) < (this.n.coche ? 7 : 5.5)) this.cerca = m; return; }
    const p = this.pasos[this.i]; if (this.reloj > 0 && (this.reloj -= dt) <= 0) { this.fin(false, 'Se acabó el tiempo'); return; } p.cada?.(dt); const f = p.falla?.(); if (f) { this.fin(false, f); return; } void uno; void this.lejos; void this.sitio;
    const dentro = p.meta ? Math.hypot(p.meta[0] - y.x, p.meta[1] + y.z) < p.meta[2] && v < 40 : true; if (dentro && (p.listo ? p.listo() : !!p.meta)) this.sigue();
  }
}
