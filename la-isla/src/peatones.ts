/** Peatones: pasean por aceras y calles peatonales, huyen, se enfadan, pelean y salen despedidos si los atropellan. */
import { GRUPO, RAPIER } from './fisica';
import type { Avatar, Ficha } from './gente';
import { uno, vuelta, type Nucleo } from './nucleo';
import type { Coche } from './coches';
import { MODELOS } from './coches';
import { ALTO_ACERA } from './mundo';

const DICE = {
  charla: ['Qué levante hace hoy', '¿Un cafelito?', 'Voy pa la Alameda', 'Hoy tortillitas de camarones', 'Ojú, qué calor', 'Esto está de bote en bote', '¿Tú eres de La Isla?', 'Que no se te haga tarde, pisha'],
  susto: ['¡Ojú, qué susto!', '¡Socorro!', '¡Quillo, que me matas!', '¡Ay, mi madre!', '¡Que viene, que viene!', '¡Corred!'],
  enfado: ['¡Te vas a enterar!', '¿Tú estás majara?', '¡Ven pa’cá, sieso!', '¡Pisha, a mí no me hagas eso!', '¡Ahora verás tú!', '¡Mira por dónde vas, carajote!'],
  empujon: ['¡Cuidado, quillo!', '¡Oye!', '¡Mira por dónde vas!'], coche: ['¡Baja del coche si eres valiente!', '¡Sal de ahí!'], rendido: ['¡Vale, vale, no dispares!', '¡Tranquilo, pisha!'], robo: ['¡Mi coche!', '¡Ladrón!', '¡Eh, que ese es mi coche!'],
};
type Estado = 'anda' | 'quieto' | 'huye' | 'ataca' | 'vuela' | 'suelo' | 'levanta' | 'rendido';
export interface Peaton {
  f: Ficha; estado: Estado; t: number; salud: number; vel: number; ritmo: number; a: number; b: number; lado: number; mx: number; mz: number; vx: number; vy: number; vz: number; genio: number; ko: boolean; reloj: number; golpe: number; charla: number; hx: number; hz: number;
  /** Personaje de misión: no desaparece ni se cansa. */
  fijo: boolean; pistola: boolean; atasco: number; compi: Peaton | null;
}
const TODO_MURO = GRUPO.rayoMuro;

export class Gente {
  lista: Peaton[] = []; maximo = 24; private reponer = 0; private suelo = new Map<Peaton, number>();
  /** Aviso de que alguien ha caído (para las misiones). */
  alCaer: ((p: Peaton) => void) | null = null; atropellos = 0; noqueados = 0;
  constructor(private n: Nucleo) { }
  private nuevo(av: Avatar, x: number, z: number): Peaton {
    const f = this.n.multitud.ficha(av); f.x = x; f.z = z; f.y = ALTO_ACERA; const p: Peaton = { f, estado: 'anda', t: 0, salud: 60, vel: 0, ritmo: 1 + Math.random() * .5, a: -1, b: -1, lado: Math.random() < .5 ? -1 : 1, mx: x, mz: z, vx: 0, vy: 0, vz: 0, genio: Math.random(), ko: false, reloj: Math.random(), golpe: 0, charla: 5 + Math.random() * 60, hx: 0, hz: 0, fijo: false, pistola: false, atasco: 0, compi: null };
    this.lista.push(p); return p;
  }
  /** Cualquiera menos el personaje del jugador. */
  mio = ''; private publico() { return this.n.multitud.avatares.filter(a => a.id !== this.mio); }
  /** Punto por donde camina: la acera del lado que le toca, sin meterse en una pared. */
  private meta(p: Peaton, n: number, ang: number, w: number, v: number) {
    const g = this.n.grafo, x = g.x(n), z = -g.y(n), q = v ? w / 2 + .95 : Math.min(2.4, Math.max(.4, w * .25)), dx = Math.sin(ang) * p.lado, dz = Math.cos(ang) * p.lado, h = this.libre(x, z, dx, dz, q + .5), o = Math.max(0, Math.min(q, h - .5));
    p.mx = x + dx * o; p.mz = z + dz * o;
  }
  private libre(x: number, z: number, dx: number, dz: number, max: number) { const r = this.n.fisica.castRay(new RAPIER.Ray({ x, y: 1, z }, { x: dx, y: 0, z: dz }), max, true, undefined, TODO_MURO); return r ? r.timeOfImpact : max; }
  private sigue(p: Peaton) {
    const g = this.n.grafo, l = g.pie.get(p.b); if (!l) return this.quitar(p); const op = l.filter(q => q.b !== p.a), q = op.length ? uno(op) : l[0]; p.a = p.b; p.b = q.b;
    this.meta(p, q.b, Math.atan2(g.y(q.b) - g.y(p.a), g.x(q.b) - g.x(p.a)), q.c.w, q.c.v);
  }
  quitar(p: Peaton) { this.lista = this.lista.filter(q => q !== p); if (p.compi) p.compi.compi = null; }
  vaciar() { this.lista = this.lista.filter(p => p.fijo); }
  /** Crea gente alrededor, sin que aparezca delante de la cámara. */
  private poblar(ya: boolean) {
    const n = this.n, avs = this.publico(); if (avs.length < 4) return; const libres = this.lista.filter(p => !p.fijo).length; if (libres >= this.maximo) return;
    for (let k = 0; k < (ya ? 260 : 14) && this.lista.length < this.maximo; k++) {
      const a = Math.random() * 6.283, r = ya ? 6 + Math.random() * 85 : 38 + Math.random() * 60, x = n.yo.x + Math.cos(a) * r, z = n.yo.z + Math.sin(a) * r, s = n.mapa.cercana(x, -z, 20, c => !/^(motorway|cycleway|steps)/.test(c.h)); if (!s || !n.terreno.dentro(s.x, -s.y)) continue;
      if (s.c.v && Math.random() < .45) continue; if ((!ya && r < 70 && n.seVe(s.x, -s.y))) continue;
      const alguien = Math.random() < .5, [i, j] = alguien ? [s.a, s.b] : [s.b, s.a], g = n.grafo, p = this.nuevo(uno(avs), 0, 0), ang = Math.atan2(g.y(j) - g.y(i), g.x(j) - g.x(i)); p.a = i; p.b = j; this.meta(p, j, ang, s.c.w, s.c.v);
      const q = s.c.v ? s.c.w / 2 + .95 : Math.min(2.4, Math.max(.4, s.c.w * .25)), dx = Math.sin(ang) * p.lado, dz = Math.cos(ang) * p.lado, o = Math.max(0, Math.min(q, this.libre(s.x, -s.y, dx, dz, q + .5) - .5)); p.f.x = s.x + dx * o; p.f.z = -s.y + dz * o; p.f.a = ang; if (this.lista.some(k => k !== p && Math.hypot(k.f.x - p.f.x, k.f.z - p.f.z) < .8)) { this.quitar(p); continue; }
      const t = Math.random();
      if (t < .22 && !s.c.v) {                                             // pareja charlando
        const c = this.nuevo(uno(avs), p.f.x + Math.cos(ang), p.f.z - Math.sin(ang)); c.a = j; c.b = i; c.mx = c.f.x; c.mz = c.f.z; p.f.a = ang; c.f.a = vuelta(ang + Math.PI); for (const w of [p, c]) { this.para(w, 'hablar', 15 + Math.random() * 40); } p.compi = c; c.compi = p;
      } else if (t < .4) this.para(p, uno(['movil', 'mirar', 'quieto', 'foto']), 6 + Math.random() * 20);
    }
  }
  private para(p: Peaton, clip: string, t: number) { p.estado = 'quieto'; p.t = t; p.vel = 0; this.n.multitud.viste(p.f, clip); }
  /** Personaje colocado a mano por una misión. */
  crear(x: number, z: number, ang: number, op: Partial<Peaton> = {}) { const p = this.nuevo(uno(this.publico().filter(a => a.g === 'm')) ?? this.n.multitud.avatares[0], x, z); p.f.a = ang; p.fijo = true; this.para(p, 'quieto', 1e9); Object.assign(p, op); return p; }
  conductor(c: Coche, enfadado: boolean) {
    const m = MODELOS[c.tipo], l = m.ancho / 2 + .6; let s = -1; if (this.libre(c.x, c.z, -Math.sin(c.ang), -Math.cos(c.ang), l + .4) < l + .3) s = 1; if (!this.n.multitud.avatares.length) return;
    const p = this.nuevo(uno(this.publico()) ?? this.n.multitud.avatares[0], c.x + Math.sin(c.ang) * l * s, c.z + Math.cos(c.ang) * l * s); p.f.a = c.ang; const q = this.n.mapa.cercana(p.f.x, -p.f.z, 60, c => !/^motorway/.test(c.h)); if (q) { p.a = q.a; p.b = q.b; } if (enfadado) this.enfadar(p, uno(DICE.robo)); else this.huir(p, c.x, c.z, uno(DICE.robo)); return p;
  }
  private habla(p: Peaton, t: string) { this.n.decir(p.f, t); }
  huir(p: Peaton, x: number, z: number, dice?: string) {
    if (p.ko || p.estado === 'vuela' || p.estado === 'suelo') return; if (p.estado !== 'huye') { if (dice || Math.random() < .35) this.habla(p, dice ?? uno(DICE.susto)); if (Math.random() < .5) this.n.sonido.voz(p.f.av.g === 'f', 'susto', p.f.x, p.f.z); }
    p.estado = 'huye'; p.t = 5 + Math.random() * 5; p.hx = x; p.hz = z; p.reloj = 0;
  }
  enfadar(p: Peaton, dice?: string) { if (p.ko) return; if (p.estado === 'vuela' || p.estado === 'suelo') { p.genio = 0; return; } if (p.estado !== 'ataca') { this.habla(p, dice ?? uno(DICE.enfado)); this.n.sonido.voz(p.f.av.g === 'f', 'enfado', p.f.x, p.f.z); } p.estado = 'ataca'; p.t = p.fijo ? 1e9 : 28; p.golpe = .3; }
  /** Los que lo ven reaccionan: la mayoría corre; algún valiente se encara. */
  alarma(x: number, z: number, r: number, valientes = .06) { for (const p of this.lista) { const d = Math.hypot(p.f.x - x, p.f.z - z); if (d > r || d < .01 || p.fijo || p.estado === 'ataca') continue; if (p.genio < valientes) this.enfadar(p); else this.huir(p, x, z); } }
  herir(p: Peaton, dano: number, dx: number, dz: number, fuerza: number) {
    if (p.ko) return; p.salud -= dano; const f = p.f; this.n.efectos.golpe(f.x, f.y + 1.2, f.z); if (Math.random() < .7) this.n.sonido.voz(f.av.g === 'f', 'dolor', f.x, f.z);
    if (p.salud <= 0) { p.ko = true; this.noqueados++; } if (fuerza > 2.6 || p.ko) { p.estado = 'vuela'; p.vx = dx * fuerza; p.vz = dz * fuerza; p.vy = Math.min(6.5, 1.4 + fuerza * .32); f.a = Math.atan2(dz, -dx); this.n.multitud.viste(f, 'quieto'); if (p.ko) this.alCaer?.(p); return; }
    f.x += dx * .15; f.z += dz * .15; if (p.fijo || p.genio < .62) this.enfadar(p); else this.huir(p, this.n.yo.x, this.n.yo.z);
  }
  /** Puñetazo o patada del jugador: alcanza a quien tenga delante. */
  pegar(dano: number, alcance: number) {
    const y = this.n.yo; let m: Peaton | null = null, d = alcance; for (const p of this.lista) { if (p.ko || p.estado === 'vuela' || p.estado === 'suelo') continue; const dx = p.f.x - y.x, dz = p.f.z - y.z, k = Math.hypot(dx, dz); if (k < d && Math.abs(vuelta(Math.atan2(-dz, dx) - y.ang)) < 1.1) { d = k; m = p; } }
    if (!m) return null; const dx = (m.f.x - y.x) / (d || 1), dz = (m.f.z - y.z) / (d || 1); this.herir(m, dano, dx, dz, Math.random() < .3 ? 3.2 : 1); this.n.sonido.punio(m.f.x, m.f.z); this.alarma(m.f.x, m.f.z, 9, .1); return m;
  }
  /** Explosión o golpe en área. */
  onda(x: number, z: number, r: number, dano: number) { for (const p of [...this.lista]) { const dx = p.f.x - x, dz = p.f.z - z, d = Math.hypot(dx, dz) || .1; if (d < r) this.herir(p, dano * (1 - d / r * .7), dx / d, dz / d, 9 * (1 - d / r) + 3); } this.alarma(x, z, 45, 0); }
  private mover(p: Peaton, ang: number, vel: number, dt: number) {
    const f = p.f; f.a += vuelta(ang - f.a) * (1 - Math.exp(-dt * 9)); p.vel += (vel - p.vel) * (1 - Math.exp(-dt * 8)); const s = p.vel * dt; if (s < 1e-4) return true;
    const dx = Math.cos(f.a), dz = -Math.sin(f.a); if ((p.reloj -= dt) <= 0) { p.reloj = .16; p.atasco = this.libre(f.x, f.z, dx, dz, .5 + p.vel * .22) < .45 + p.vel * .16 ? p.atasco + 1 : 0; }
    if (p.atasco) return false; f.x += dx * s; f.z += dz * s; return true;
  }
  actualizar(dt: number, coches: { x: number; z: number; ang: number; tipo: number; vx: number; vz: number; mio: boolean; c: Coche }[]) {
    const n = this.n, yo = n.yo; if ((this.reponer -= dt) <= 0) { this.reponer = .5; this.poblar(this.lista.length < this.maximo * .3); }
    for (const p of [...this.lista]) {
      const f = p.f, dx = yo.x - f.x, dz = yo.z - f.z, d = Math.hypot(dx, dz) || .01;
      if (!p.fijo && (d > 125 || (p.ko && d > 45 && p.t > 12))) { this.quitar(p); continue; }
      // --- coches: atropello o susto
      if (p.estado !== 'vuela' && !(p.ko && p.estado === 'suelo')) for (const c of coches) {
        const cx = f.x - c.x, cz = f.z - c.z; if (Math.abs(cx) > 16 || Math.abs(cz) > 16) continue; const v = Math.hypot(c.vx, c.vz); if (v < 1.6) continue;
        const k = n.flota.distancia(c, f.x, f.z), hacia = (cx * c.vx + cz * c.vz) / v;
        if (k < .32 && hacia > 0) {
          n.sonido.atropello(f.x, f.z); n.efectos.polvo(f.x, .4, f.z, 4); if (v > 5) n.danar(c.c, Math.min(7, v * .28), c.vx / v, c.vz / v); if (c.mio) { this.atropellos++; }
          p.genio = c.mio ? p.genio * .8 : 1; this.herir(p, Math.max(6, (v - 3) * 6.5), c.vx / v + (Math.random() - .5) * .5, c.vz / v + (Math.random() - .5) * .5, Math.max(3, v * .95)); if (c.mio) this.alarma(f.x, f.z, 22, .12); break;
        }
        if (c.mio && v > 6 && hacia > 0 && hacia < 3 + v * .45 && Math.abs(cx * c.vz - cz * c.vx) / v < 2 && (p.estado === 'anda' || p.estado === 'quieto') && p.genio > .5) { this.huir(p, c.x, c.z); p.t = 1.6; break; }
      }
      p.t -= dt; const m = n.multitud;
      switch (p.estado) {
        case 'anda': {
          const ax = p.mx - f.x, az = p.mz - f.z; if (Math.hypot(ax, az) < .7) { this.sigue(p); if (Math.random() < .07) this.para(p, uno(['movil', 'mirar', 'quieto']), 3 + Math.random() * 8); break; }
          if (!this.mover(p, Math.atan2(-az, ax), p.ritmo, dt) && p.atasco > 3) { const q = n.mapa.cercana(f.x, -f.z, 40, c => !/^motorway/.test(c.h)); if (q) { p.mx = q.x; p.mz = -q.y; p.a = q.a; p.b = q.b; } p.atasco = 0; if (Math.random() < .2) { this.quitar(p); break; } }
          m.viste(f, p.vel > .3 ? 'andar' : 'quieto', p.vel); if (d < .75 && yo.vivo && !n.coche && yo.vel > .5) { f.x -= dx / d * .3; f.z -= dz / d * .3; if (yo.vel > 5) this.herir(p, 4, -dx / d, -dz / d, 3); else if (p.t < 0) { p.t = 4; this.habla(p, uno(DICE.empujon)); if (p.genio < .12) this.enfadar(p); } }
          if (d < 9 && (p.charla -= dt) < 0) { p.charla = 40 + Math.random() * 80; this.habla(p, uno(DICE.charla)); } break;
        }
        case 'quieto': if (d < .7 && !n.coche) { f.x -= dx / d * .1; f.z -= dz / d * .1; } if (p.compi && Math.random() < dt * .06 && d < 12) this.habla(p, uno(DICE.charla)); if (yo.apunta && !p.fijo && d < 9 && p.genio > .5) { p.estado = 'rendido'; p.t = 4; m.viste(f, 'manos'); if (Math.random() < .5) this.habla(p, uno(DICE.rendido)); break; } if (p.t <= 0) { p.estado = 'anda'; p.compi = null; } break;
        case 'rendido': f.a += vuelta(Math.atan2(-dz, dx) - f.a) * Math.min(1, dt * 6); if (yo.apunta && d < 14) p.t = Math.max(p.t, 1); if (p.t <= 0) this.huir(p, yo.x, yo.z); break;
        case 'huye': {
          let a = Math.atan2(-(f.z - p.hz), f.x - p.hx); if (p.atasco) { for (const g of [.8, -.8, 1.6, -1.6, 2.4]) { const q = a + g * p.lado; if (this.libre(f.x, f.z, Math.cos(q), -Math.sin(q), 2.5) > 2.2) { a = q; break; } } f.a = a; p.atasco = 0; p.reloj = 0; } else if (p.reloj > 0 && p.vel > 3) a = f.a + vuelta(a - f.a) * .1;
          this.mover(p, a, 4.6 + p.ritmo * .6, dt); m.viste(f, 'correr', Math.max(2, p.vel)); if (p.t <= 0) { const q = n.mapa.cercana(f.x, -f.z, 60, c => !/^motorway/.test(c.h)); if (q) { p.a = q.a; p.b = q.b; p.mx = q.x; p.mz = -q.y; } p.estado = 'anda'; } break;
        }
        case 'ataca': {
          if (!yo.vivo || (!p.fijo && (p.t <= 0 || d > 42))) { p.estado = 'anda'; const q = n.mapa.cercana(f.x, -f.z, 60, c => !/^motorway/.test(c.h)); if (q) { p.a = q.a; p.b = q.b; p.mx = q.x; p.mz = -q.y; } break; }
          p.golpe -= dt; const cara = Math.atan2(-dz, dx), cd = n.coche ? n.flota.distancia(n.coche, f.x, f.z) : d, tiro = p.pistola && d < 22 && this.libre(f.x, f.z, dx / d, dz / d, d) >= d - .6;
          if (tiro && d > 3) { f.a += vuelta(cara - f.a) * Math.min(1, dt * 8); p.vel = 0; m.viste(f, 'apuntar'); if (p.golpe <= 0) { p.golpe = 1.1 + Math.random() * .8; this.dispara(p, d); } break; }
          if (cd > (n.coche ? .75 : 1.25)) {
            if (p.golpe > .75) { p.vel = 0; break; } let a = cara; if (p.atasco) { for (const g of [.7, -.7, 1.4, -1.4]) if (this.libre(f.x, f.z, Math.cos(a + g * p.lado), -Math.sin(a + g * p.lado), 2) > 1.8) { a += g * p.lado; break; } f.a = a; p.atasco = 0; p.reloj = .35; }
            this.mover(p, a, 5.1, dt); m.viste(f, 'correr', Math.max(2, p.vel)); if (n.coche && Math.random() < dt * .25) this.habla(p, uno(DICE.coche)); break;
          }
          p.vel = 0; f.a += vuelta(cara - f.a) * Math.min(1, dt * 12);
          if (p.golpe <= 0) { p.golpe = 1.15 + Math.random() * .4; const g = Math.random() < .3 ? 'patada' : 'punio'; f.clip = ''; m.viste(f, g); f.ph = -tiempo() * f.fps; p.hx = g === 'patada' ? 11 : 7; }
          else if (p.golpe < .92 && p.hx > 0 && f.clip !== 'quieto') { if (n.coche) { n.danar(n.coche, 2.5, -dx / d, -dz / d); n.sonido.choque(3, f.x, f.z); } else if (d < 1.7) { n.herir(p.hx, dx / d, dz / d); n.sonido.punio(yo.x, yo.z); } p.hx = 0; } else if (p.golpe < .55 && f.clip !== 'quieto') m.viste(f, 'quieto'); break;
        }
        case 'vuela': {
          const l = Math.hypot(p.vx, p.vz); if (l > .5) { const q = this.libre(f.x, f.z, p.vx / l, p.vz / l, l * dt + .4); if (q < l * dt + .35) { p.vx *= -.25; p.vz *= -.25; } } f.x += p.vx * dt; f.z += p.vz * dt; f.y += p.vy * dt; p.vy -= 14 * dt; f.inc += (-1.5 - f.inc) * Math.min(1, dt * 7);
          if (f.y <= .2 && p.vy < 0) { f.y = .2; if (p.vy < -3) { p.vy *= -.3; n.efectos.polvo(f.x, .2, f.z, 3); n.sonido.muestra('land', .7, .8, f.x, f.z); } else p.vy = 0; const r = Math.exp(-dt * 5); p.vx *= r; p.vz *= r; if (Math.hypot(p.vx, p.vz) < .4) { p.estado = 'suelo'; f.inc = -1.5; p.t = p.ko ? 0 : 1.5 + Math.random() * 2; } } break;
        }
        case 'suelo': if (!p.ko && p.t <= 0) { p.estado = 'levanta'; p.t = .7; } else if (p.ko) p.t += 2 * dt; break;         // en el suelo, t cuenta el tiempo tumbado
        case 'levanta': f.inc = -1.5 * Math.max(0, p.t / .7); if (p.t <= 0) { f.inc = 0; if (p.fijo || p.genio < .55) this.enfadar(p); else this.huir(p, yo.x, yo.z); } break;
      }
      if (!this.lista.includes(p)) continue;
      if (p.estado !== 'vuela' && p.estado !== 'suelo') { const k = (this.suelo.get(p) ?? 0) - dt; if (k <= 0 && d < 60) { f.y = n.terreno.altura(f.x, f.z); this.suelo.set(p, .25); } else this.suelo.set(p, k); }
    }
    if (this.suelo.size > 120) this.suelo.clear();
    // que no se pisen entre ellos
    const l = this.lista; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i].f, b = l[j].f, dx = b.x - a.x, dz = b.z - a.z; if (Math.abs(dx) > .6 || Math.abs(dz) > .6 || l[i].ko || l[j].ko) continue; const d = Math.hypot(dx, dz) || .01; if (d < .6) { const e = (.6 - d) * .25; a.x -= dx / d * e; a.z -= dz / d * e; b.x += dx / d * e; b.z += dz / d * e; } }
  }
  private dispara(p: Peaton, d: number) {
    const n = this.n, f = p.f; n.multitud.mano(f, MANO); n.efectos.fogonazo(MANO.x, MANO.y, MANO.z); n.sonido.disparo(1, f.x, f.z); const acierta = Math.random() < (n.yo.vel > 4 ? .22 : .5) * (1 - d / 40); FIN.set(n.yo.x + (acierta ? 0 : (Math.random() - .5) * 2.4), n.yo.y + 1.2 + (acierta ? 0 : Math.random()), n.yo.z + (acierta ? 0 : (Math.random() - .5) * 2.4)); n.efectos.trazo(MANO, FIN); if (acierta) { if (n.coche) n.danar(n.coche, 2.5, (f.x - n.yo.x) / d, (f.z - n.yo.z) / d); else n.herir(8, (n.yo.x - f.x) / d, (n.yo.z - f.z) / d); }
  }
  dibujar(cx: number, cz: number) { for (const p of this.lista) { const dx = p.f.x - cx, dz = p.f.z - cz; this.n.multitud.dibuja(p.f, dx * dx + dz * dz); } }
}
import * as THREE from 'three';
import { SU } from './gfx';
const tiempo = () => SU.uTime.value, MANO = new THREE.Vector3(), FIN = new THREE.Vector3();
