/** Grafo de calles y GPS: ruta más rápida respetando los sentidos reales e indicaciones de giro. (y = norte) */
import type { Calle, Mundo } from './tipos';
import type { Mapa } from './mapa';
export interface Arista { b: number; l: number; c: Calle }
const VEL: Record<string, number> = { motorway: 25, motorway_link: 16, trunk: 20, primary: 14, secondary: 13, tertiary: 11, tertiary_link: 10, unclassified: 9, residential: 7, living_street: 4, service: 4 };
export class Grafo {
  coche = new Map<number, Arista[]>(); pie = new Map<number, Arista[]>();
  constructor(readonly m: Mundo) {
    const mete = (g: Map<number, Arista[]>, a: number, b: number, c: Calle) => { const l = this.largo(a, b); if (l < .01) return; const q = g.get(a); if (q) q.push({ b, l, c }); else g.set(a, [{ b, l, c }]); };
    for (const c of m.calles) for (let i = 0; i + 1 < c.p.length; i++) {
      const [a, b] = [c.p[i], c.p[i + 1]]; if (c.v) { if (c.o >= 0) mete(this.coche, a, b, c); if (c.o <= 0) mete(this.coche, b, a, c); }
      if (!/^motorway/.test(c.h)) { mete(this.pie, a, b, c); mete(this.pie, b, a, c); }
    }
  }
  x(n: number) { return this.m.nodos[2 * n]; } y(n: number) { return this.m.nodos[2 * n + 1]; }
  largo(a: number, b: number) { return Math.hypot(this.x(b) - this.x(a), this.y(b) - this.y(a)); }
}
export interface Ruta { pts: [number, number][]; calles: Calle[]; acum: number[]; nodos: number[]; enCoche: boolean }
export function calcular(g: Grafo, mapa: Mapa, x0: number, y0: number, x1: number, y1: number, enCoche: boolean): Ruta | null {
  const vale = (c: Calle) => enCoche ? !!c.v : !/^motorway/.test(c.h), s = mapa.cercana(x0, y0, 250, vale), e = mapa.cercana(x1, y1, 250, vale); if (!s || !e) return null;
  const ady = enCoche ? g.coche : g.pie, vel = (c: Calle) => enCoche ? VEL[c.h] ?? 6 : 1.4;
  const armar = (nodos: number[], calles: Calle[]): Ruta => { const pts: [number, number][] = [[s.x, s.y], ...nodos.map(n => [g.x(n), g.y(n)] as [number, number]), [e.x, e.y]], acum = [0]; for (let i = 1; i < pts.length; i++) acum.push(acum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, calles, acum, nodos: [-1, ...nodos, -1], enCoche }; };
  if (s.c === e.c && s.a === e.a) { const k = (g.x(s.b) - g.x(s.a)) * (e.x - s.x) + (g.y(s.b) - g.y(s.a)) * (e.y - s.y); if (!enCoche || s.c.o === 0 || k * s.c.o >= 0) return armar([], [s.c]); }
  for (const libre of enCoche ? [false, true] : [true]) {               // si los sentidos no dejan llegar, se ignoran
    const D = new Map<number, number>(), P = new Map<number, [number, Calle]>(), cola: [number, number][] = [], hechos = new Set<number>();
    const mete = (n: number, d: number, de: number, c: Calle) => { if (d < (D.get(n) ?? 1e12)) { D.set(n, d); P.set(n, [de, c]); cola.push([d, n]); let i = cola.length - 1; while (i) { const p = (i - 1) >> 1; if (cola[p][0] <= cola[i][0]) break; [cola[p], cola[i]] = [cola[i], cola[p]]; i = p; } } };
    const saca = () => { const r = cola[0], u = cola.pop()!; if (cola.length) { cola[0] = u; let i = 0; for (; ;) { let k = 2 * i + 1; if (k >= cola.length) break; if (k + 1 < cola.length && cola[k + 1][0] < cola[k][0]) k++; if (cola[i][0] <= cola[k][0]) break; [cola[k], cola[i]] = [cola[i], cola[k]]; i = k; } } return r; };
    if (libre || s.c.o >= 0) mete(s.b, Math.hypot(g.x(s.b) - s.x, g.y(s.b) - s.y) / vel(s.c), -1, s.c); if (libre || s.c.o <= 0) mete(s.a, Math.hypot(g.x(s.a) - s.x, g.y(s.a) - s.y) / vel(s.c), -1, s.c);
    const fin = new Map<number, number>(); if (libre || e.c.o >= 0) fin.set(e.a, Math.hypot(g.x(e.a) - e.x, g.y(e.a) - e.y) / vel(e.c)); if (libre || e.c.o <= 0) fin.set(e.b, Math.hypot(g.x(e.b) - e.x, g.y(e.b) - e.y) / vel(e.c));
    let mejor = 1e12, ult = -1;
    while (cola.length) {
      const [d, n] = saca(); if (d >= mejor) break; if (hechos.has(n)) continue; hechos.add(n); const f = fin.get(n); if (f !== undefined && d + f < mejor) { mejor = d + f; ult = n; }
      for (const q of ady.get(n) ?? []) mete(q.b, d + q.l / vel(q.c), n, q.c); if (libre && enCoche) for (const q of g.pie.get(n) ?? []) if (q.c.v) mete(q.b, d + q.l * 3 / vel(q.c), n, q.c);
    }
    if (ult < 0) continue; const ns: number[] = [], cs: Calle[] = [e.c]; for (let n = ult; n >= 0;) { ns.push(n); const [p, c] = P.get(n)!; cs.push(c); n = p; } return armar(ns.reverse(), cs.reverse());
  }
  return null;
}
const metros = (d: number) => d < 1000 ? `${Math.max(10, Math.round(d / 10) * 10)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`;
export class Gps {
  destino: { x: number; y: number; n: string } | null = null; ruta: Ruta | null = null; texto = ''; giro = 0; alto = 0; private i = 0; private t = 0; private lejos = 0;
  alLlegar: ((n: string) => void) | null = null; alGirar: (() => void) | null = null; private avisado = -1; private fijo = false;
  constructor(readonly g: Grafo, private mapa: Mapa) { }
  /** `fijo`: lo pone una misión, que decide cuándo se ha llegado. */
  poner(x: number, y: number, n: string, fijo = false) { this.destino = { x, y, n }; this.ruta = null; this.t = 0; this.fijo = fijo; this.avisado = -1; }
  quitar() { this.destino = this.ruta = null; this.texto = ''; }
  get deMision() { return this.fijo && !!this.destino; }
  actualizar(dt: number, x: number, y: number, enCoche: boolean) {
    const d = this.destino; if (!d) return; this.t -= dt;
    if (!this.fijo && Math.hypot(d.x - x, d.y - y) < (enCoche ? 16 : 7)) { this.quitar(); this.alLlegar?.(d.n); return; }
    if (this.ruta && this.ruta.enCoche !== enCoche) this.ruta = null;
    if (!this.ruta && this.t <= 0) { this.ruta = calcular(this.g, this.mapa, x, y, d.x, d.y, enCoche); this.i = 0; this.t = 2; this.lejos = 0; this.avisado = -1; if (!this.ruta) { this.texto = 'Sin ruta por calle'; this.giro = 0; return; } }
    const r = this.ruta; if (!r) return;
    let mejor = 1e9, k = this.i, tt = 0; for (let i = Math.max(0, this.i - 2); i < Math.min(r.pts.length - 1, this.i + 12); i++) { const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), q = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (q < mejor - .5) { mejor = q; k = i; tt = t; } }
    this.i = k; this.lejos = mejor > (enCoche ? 24 : 18) ? this.lejos + dt : 0; if (this.lejos > 1.2) { this.ruta = null; this.t = 0; return; }   // te has salido: se recalcula
    const hecho = r.acum[k] + (r.acum[k + 1] - r.acum[k]) * tt; this.alto = r.acum[r.acum.length - 1] - hecho; this.giro = 0; let txt = `Sigue recto ${metros(this.alto)}`;
    for (let i = k + 1; i < r.pts.length - 1; i++) {
      const [ax, ay] = r.pts[i - 1], [bx, by] = r.pts[i], [cx, cy] = r.pts[i + 1]; let a = Math.atan2(cy - by, cx - bx) - Math.atan2(by - ay, bx - ax); a = Math.atan2(Math.sin(a), Math.cos(a)); const cruce = (this.g.pie.get(r.nodos[i])?.length ?? 0) > 2, cambia = r.calles[i] && r.calles[i - 1] && r.calles[i].n !== r.calles[i - 1].n;
      if (Math.abs(a) < .55 || (!cruce && !cambia)) continue; const l = r.acum[i] - hecho, n = r.calles[i]?.n; this.giro = Math.abs(a) > 2.4 ? 2 : a > 0 ? -1 : 1;
      const que = this.giro === 2 ? 'da la vuelta' : `gira a la ${a > 0 ? 'izquierda' : 'derecha'}`; txt = l < 14 ? `${que[0].toUpperCase()}${que.slice(1)}` : `En ${metros(l)}, ${que}`; if (n) txt += ` por ${n}`; if (l < (enCoche ? 60 : 15) && this.avisado !== i) { this.avisado = i; this.alGirar?.(); } break;
    }
    this.texto = txt;
  }
}
