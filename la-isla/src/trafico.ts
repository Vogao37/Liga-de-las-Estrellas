/** Tráfico: coches que siguen el grafo real de calles por su sentido, frenan ante obstáculos y pitan. */
import { COLORES, Conduccion, MODELOS, nuevoCoche, type Coche } from './coches';
import type { Calle } from './tipos';
import { uno, vuelta, type Nucleo } from './nucleo';

export interface Piloto { c: Coche; pts: [number, number][]; i: number; b: number; a: number; vmax: number; parado: number; pita: number; prisa: number; ruta: boolean; fin: boolean; atras: number; asusta: number }
const REPARTO = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6];
export class Trafico {
  pilotos: Piloto[] = []; maximo = 10; private t = 0;
  constructor(private n: Nucleo) { }
  private carril(a: number, b: number, c: Calle): [number, number][] {     // por la derecha en las de doble sentido
    const g = this.n.grafo, ax = g.x(a), ay = g.y(a), bx = g.x(b), by = g.y(b), l = Math.hypot(bx - ax, by - ay) || 1, o = c.o === 0 && c.w > 4.6 ? c.w / 4 : 0, nx = (by - ay) / l * o, ny = -(bx - ax) / l * o, k = Math.min(l * .3, 2.5) / l;
    return [[ax + nx + (bx - ax) * k, ay + ny + (by - ay) * k], [bx + nx - (bx - ax) * k, by + ny - (by - ay) * k]];
  }
  /** Coche conducido que sigue `pts` (y = norte). Lo usan el tráfico, las carreras y las persecuciones. */
  crear(tipo: number, color: number, pts: [number, number][], vmax: number, ruta = false): Piloto {
    const [a, b] = pts, c = nuevoCoche({ id: '', x: a[0], z: -a[1], ang: Math.atan2(b[1] - a[1], b[0] - a[0]), tipo, color }); this.n.flota.meter(c, true); c.c = new Conduccion(tipo, c.cuerpo!);
    const p: Piloto = { c, pts, i: 1, a: -1, b: -1, vmax, parado: 0, pita: 0, prisa: 0, ruta, fin: false, atras: 0, asusta: 0 }; this.pilotos.push(p); return p;
  }
  /** Deja el coche sin conductor. */
  soltar(c: Coche) { const p = this.pilotos.find(q => q.c === c); if (p) this.pilotos = this.pilotos.filter(q => q !== p); c.c = null; if (c.cuerpo) { c.cuerpo.setLinearDamping(1.6); c.cuerpo.setAngularDamping(2); } return p; }
  quitar(p: Piloto) { this.pilotos = this.pilotos.filter(q => q !== p); this.n.flota.sacar(p.c, true); }
  vaciar() { for (const p of [...this.pilotos]) if (!p.ruta) this.quitar(p); }
  private poblar() {
    const n = this.n, g = n.grafo; if (this.pilotos.filter(p => !p.ruta).length >= this.maximo) return;
    for (let k = 0; k < 12; k++) {
      const a = Math.random() * 6.283, r = 55 + Math.random() * 90, x = n.yo.x + Math.cos(a) * r, y = -n.yo.z + Math.sin(a) * r, s = n.mapa.cercana(x, y, 35, c => !!c.v && c.h !== 'service' && c.h !== 'busway'); if (!s || (n.seVe(s.x, -s.y) && r < 110) || !n.terreno.dentro(s.x, -s.y)) continue;
      let [i, j] = [s.a, s.b]; if (s.c.o < 0 || (s.c.o === 0 && Math.random() < .5)) [i, j] = [j, i]; if (g.largo(i, j) < 8) continue; const pts = this.carril(i, j, s.c); if (n.flota.cercano(pts[0][0], -pts[0][1], 4.5, () => true) || (n.coche && Math.hypot(n.coche.x - pts[0][0], n.coche.z + pts[0][1]) < 12)) continue;
      const tipo = uno(REPARTO); if (MODELOS[tipo].ancho > 2.1 && s.c.w < 6) continue; const rap = /motorway|trunk|primary|secondary|tertiary/.test(s.c.h) ? 11 : 7.5, p = this.crear(tipo, tipo > 4 ? 0 : Math.floor(Math.random() * COLORES.length), pts, rap); p.a = i; p.b = j; return;
    }
  }
  private sigue(p: Piloto) {
    const g = this.n.grafo, l = g.coche.get(p.b); if (!l?.length) return false; let op = l.filter(q => q.b !== p.a && q.c.h !== 'busway'); const buenas = op.filter(q => q.c.h !== 'service'); if (buenas.length) op = buenas; if (!op.length) return false;
    const q = uno(op); p.a = p.b; p.b = q.b; p.vmax = (/motorway|trunk|primary|secondary|tertiary/.test(q.c.h) ? 11 : 7.5); p.pts.push(...this.carril(p.a, p.b, q.c)); if (p.pts.length > 40) { p.pts.splice(0, 20); p.i -= 20; } return true;
  }
  /** Un paso de física (60 Hz). */
  paso(dt: number) {
    const n = this.n; if ((this.t -= dt) <= 0) { this.t = .4; this.poblar(); }
    for (const p of [...this.pilotos]) {
      const c = p.c, k = c.c!; if (!c.cuerpo || c.quemado) { this.soltar(c); continue; } const x = c.x, y = -c.z, dj = Math.hypot(x - n.yo.x, c.z - n.yo.z);
      if (!p.ruta && (dj > 190 || !n.terreno.dentro(c.x, c.z) || (p.parado > 14 && !n.seVe(c.x, c.z)))) { this.quitar(p); continue; }
      while (p.i < p.pts.length && Math.hypot(p.pts[p.i][0] - x, p.pts[p.i][1] - y) < Math.max(3.2, Math.abs(k.avance) * .55)) p.i++;
      if (p.i >= p.pts.length - 1 && !p.ruta && !this.sigue(p)) { if (p.i >= p.pts.length) { if (n.seVe(c.x, c.z)) { p.vmax = 0; p.i = p.pts.length - 1; } else { this.quitar(p); continue; } } }
      if (p.i >= p.pts.length) { p.fin = true; k.paso({ gas: 0, freno: Math.abs(k.avance) > .5 ? 1 : 0, giro: 0, mano: true }); continue; }
      const [tx, ty] = p.pts[p.i], err = vuelta(Math.atan2(ty - y, tx - x) - c.ang), sig = p.pts[p.i + 1], dist = Math.hypot(tx - x, ty - y); let vm = p.vmax * (p.prisa > 0 ? 1.9 : 1); p.prisa -= dt;
      if (sig) { const g = Math.abs(vuelta(Math.atan2(sig[1] - ty, sig[0] - tx) - Math.atan2(ty - y, tx - x))); vm = Math.min(vm, Math.max(3.4, (p.ruta ? 17 : 10) * (1 - g * .62)) + dist * (p.ruta ? .75 : .5)); } if (Math.abs(err) > .5) vm = Math.min(vm, 4.5);
      // obstáculos delante
      const fx = Math.cos(c.ang), fz = -Math.sin(c.ang), m = MODELOS[c.tipo], ojo = m.largo / 2 + 2.5 + Math.abs(k.avance) * .9; let hueco = 99, esYo = false;
      const mira = (ox: number, oz: number, r: number, yo = false) => { const dx = ox - c.x, dz = oz - c.z, f = dx * fx + dz * fz; if (f < 0 || f > ojo + r) return; const l = Math.abs(-dx * fz + dz * fx); if (l > m.ancho / 2 + r * .75) return; const h = f - m.largo / 2 - r; if (h < hueco) { hueco = h; esYo = yo; } };
      if (!n.coche) mira(n.yo.x, n.yo.z, .5, true); else mira(n.coche.x, n.coche.z, MODELOS[n.coche.tipo].ancho * .7 + .5, true); for (const q of n.flota.coches) if (q !== c && Math.abs(q.x - c.x) < 22 && Math.abs(q.z - c.z) < 22) { const suyo = !!q.c || q.v, a = Math.abs(Math.sin(q.ang - c.ang)); mira(q.x, q.z, suyo ? MODELOS[q.tipo].ancho * .5 + a * 1.2 + (q.c ? .7 : .2) : .35); }
      if (p.asusta <= 0) for (const [ox, oz] of this.personas) mira(ox, oz, .45); p.asusta -= dt; if (hueco < 99 && !p.ruta) vm = Math.min(vm, Math.max(0, (hueco - 1.2) * 1.3)); else if (hueco < 99) vm = Math.min(vm, Math.max(6, hueco * 2));
      if (p.atras > 0) { p.atras -= dt; k.paso({ gas: 0, freno: 1, giro: -Math.sign(err) * .8, mano: false }); continue; }
      const v = k.avance; k.paso({ gas: v < vm ? Math.min(1, (vm - v) * .5 + .15) : 0, freno: v > vm + .8 || vm < .3 && v > .2 ? Math.min(1, (v - vm) * .35 + .25) : 0, giro: Math.max(-1, Math.min(1, -err * 2.4)), mano: false });
      if (Math.abs(v) < .4) { p.parado += dt; if (hueco < 4 && esYo && (p.pita -= dt) < 0) { p.pita = 1.8 + Math.random() * 2.5; n.sonido.claxon(c.x, c.z, .2 + Math.random() * .5); } if ((hueco > 50 && p.parado > 1.5) || p.parado > 9) { p.atras = 1.1; p.parado = 0; p.asusta = 3; } } else p.parado = Math.max(0, p.parado - dt * 2);
    }
  }
  personas: [number, number][] = [];
}
