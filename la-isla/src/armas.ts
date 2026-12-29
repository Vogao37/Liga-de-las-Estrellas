/** Armas con apuntado asistido: elige el blanco más centrado y dispara rayos. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, RAPIER } from './fisica';
import { parche } from './gfx';
import type { Ficha } from './gente';
import { vuelta, type Nucleo } from './nucleo';
import type { Gente, Peaton } from './peatones';
import type { Coche } from './coches';

export interface Arma { n: string; dano: number; cada: number; alcance: number; cargador: number; disp: number; balas: number; recarga: number; caja: number }
export const ARMAS: Arma[] = [
  { n: 'Puños', dano: 17, cada: .5, alcance: 1.7, cargador: 0, disp: 0, balas: 1, recarga: 0, caja: 0 }, { n: 'Pistola', dano: 26, cada: .3, alcance: 60, cargador: 12, disp: .018, balas: 1, recarga: 1.1, caja: 36 },
  { n: 'Escopeta', dano: 13, cada: .85, alcance: 26, cargador: 6, disp: .075, balas: 8, recarga: 1.7, caja: 18 }, { n: 'Subfusil', dano: 13, cada: .095, alcance: 48, cargador: 30, disp: .04, balas: 1, recarga: 1.5, caja: 90 },
];
/** Modelos propios: el cañón apunta a +x y el origen es la empuñadura. */
export function modeloArma(i: number) {
  const P: THREE.BufferGeometry[] = [], c = (x: number, y: number, z: number, a: number, b: number, d: number, col: number, r = 0) => { const g = new THREE.BoxGeometry(a, b, d).rotateZ(r).translate(x, y, z), n = g.attributes.position.count, k = new THREE.Color(col); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n * 3 }, (_, q) => [k.r, k.g, k.b][q % 3])), 3)); P.push(g); }, n = 0x23262a, g = 0x4a4f55, m = 0x6b4527;
  if (i === 1) { c(.07, .06, 0, .2, .042, .03, g); c(.06, .03, 0, .17, .02, .026, n); c(-.01, -.02, 0, .045, .11, .028, n, -.2); c(.05, .0, 0, .05, .01, .01, n); }
  else if (i === 2) { c(.42, .06, 0, .7, .028, .028, g); c(.38, .028, 0, .5, .024, .024, n); c(.3, .028, 0, .18, .045, .045, m); c(.02, .045, 0, .2, .06, .036, n); c(-.2, 0, 0, .3, .075, .034, m, .22); }
  else { c(.12, .06, 0, .3, .062, .04, n); c(.32, .065, 0, .14, .022, .022, g); c(-.01, -.03, 0, .042, .11, .03, n, -.2); c(.12, -.06, 0, .035, .19, .025, g, .08); c(-.14, .055, 0, .24, .02, .02, g); c(-.26, .03, 0, .02, .09, .03, g); }
  return mergeGeometries(P)!;
}
export const matArma = () => parche(new THREE.MeshLambertMaterial({ vertexColors: true }), { clave: 'arma', luz: 'outgoingLight+=diffuseColor.rgb*uAmb*.25;' });
const O = new THREE.Vector3(), D = new THREE.Vector3(), F = new THREE.Vector3();
export class Arsenal {
  actual = 0; tiene = [true, true, false, false]; reserva = [0, 48, 0, 0]; cargador = [0, 12, 0, 0]; t = 0; recargando = 0; blanco: Peaton | null = null; mallas: THREE.Mesh[] = []; apunta = 0; private patada = false; disparos = 0;
  constructor(private n: Nucleo, private gente: Gente) { const m = matArma(); for (let i = 0; i < 4; i++) { const q = new THREE.Mesh(modeloArma(i || 1), m); q.visible = false; q.castShadow = true; n.escena.add(q); this.mallas.push(q); } }
  cambiar(i?: number) { do this.actual = i ?? (this.actual + 1) % ARMAS.length; while (i === undefined && !this.tiene[this.actual]); this.recargando = 0; this.t = .2; this.n.sonido.muestra('weapon_change', .6, 1); }
  coger(i: number) { this.tiene[i] = true; this.reserva[i] += ARMAS[i].caja; if (!this.cargador[i]) { this.cargador[i] = ARMAS[i].cargador; this.reserva[i] -= ARMAS[i].cargador; } }
  recargar() { const a = ARMAS[this.actual], i = this.actual; if (!i || this.recargando || this.cargador[i] >= a.cargador || !this.reserva[i]) return; this.recargando = a.recarga; this.n.sonido.muestra('weapon_change', .7, .8); }
  private visible(x: number, z: number) { const y = this.n.yo, dx = x - y.x, dz = z - y.z, d = Math.hypot(dx, dz) || .1, r = this.n.fisica.castRay(new RAPIER.Ray({ x: y.x, y: 1.3, z: y.z }, { x: dx / d, y: 0, z: dz / d }), d - .3, true, undefined, (0xffff << 16) | G.MURO); return !r; }
  /** Blanco más centrado en la cámara; los que atacan tienen preferencia. */
  buscar(mira: number) {
    const a = ARMAS[this.actual], y = this.n.yo; let m: Peaton | null = null, s = 1e9;
    for (const p of this.gente.lista) { if (p.ko) continue; const dx = p.f.x - y.x, dz = p.f.z - y.z, d = Math.hypot(dx, dz); if (d > (this.actual ? a.alcance : 3)) continue; const g = Math.abs(vuelta(Math.atan2(-dz, dx) - mira)); if (g > (this.actual ? .5 : 1.6) && !(p.estado === 'ataca' && g < 1.2)) continue; const v = g * 26 + d * .45 - (p.estado === 'ataca' ? 14 : 0) - (p === this.blanco ? 3 : 0); if (v < s && this.visible(p.f.x, p.f.z)) { s = v; m = p; } }
    return this.blanco = m;
  }
  /** Devuelve el gesto que debe hacer el jugador, o null. */
  actualizar(dt: number, fuego: boolean, mira: number, alza: number, f: Ficha): string | null {
    this.t -= dt; this.apunta -= dt; const i = this.actual, a = ARMAS[i], y = this.n.yo;
    if (this.recargando && (this.recargando -= dt) <= 0) { this.recargando = 0; const q = Math.min(a.cargador - this.cargador[i], this.reserva[i]); this.cargador[i] += q; this.reserva[i] -= q; this.n.sonido.muestra('weapon_change', .5, 1.3); }
    if (!fuego) { if (this.apunta <= 0) this.blanco = null; return null; } this.apunta = i ? 1.1 : .4; this.buscar(mira);
    if (this.blanco) y.ang = Math.atan2(-(this.blanco.f.z - y.z), this.blanco.f.x - y.x); else if (i) y.ang = mira; if (this.t > 0 || this.recargando) return null; this.t = a.cada;
    if (!i) { this.patada = !this.patada && Math.random() < .4; const k = this.patada; setTimeout(() => { if (!this.gente.pegar(k ? 24 : a.dano, a.alcance)) this.golpeaCoche(); }, k ? 330 : 210); return k ? 'patada' : 'punio'; }
    if (!this.cargador[i]) { if (this.reserva[i]) this.recargar(); else { this.n.sonido.seco(); this.t = .4; } return null; }
    this.cargador[i]--; this.disparos++; this.n.multitud.mano(f, O); O.y = Math.max(1.1, O.y); O.x += Math.cos(y.ang) * .25; O.z -= Math.sin(y.ang) * .25; this.n.efectos.fogonazo(O.x, O.y, O.z); this.n.sonido.disparo(i); this.gente.alarma(y.x, y.z, 38, .02);
    for (let k = 0; k < a.balas; k++) {
      if (this.blanco) D.set(this.blanco.f.x - O.x, this.blanco.f.y + 1.15 - O.y, this.blanco.f.z - O.z).normalize(); else D.set(Math.cos(mira) * Math.cos(alza * .4), -Math.sin(alza * .25), -Math.sin(mira) * Math.cos(alza * .4)); D.x += (Math.random() - .5) * 2 * a.disp; D.y += (Math.random() - .5) * a.disp; D.z += (Math.random() - .5) * 2 * a.disp; D.normalize(); this.bala(a, k < 3);
    }
    if (!this.cargador[i]) this.recargar(); return null;
  }
  private golpeaCoche() { const y = this.n.yo, c = this.n.flota.cercano(y.x + Math.cos(y.ang) * .8, y.z - Math.sin(y.ang) * .8, .5); if (c) { this.n.danar(c, 4, -Math.cos(y.ang), Math.sin(y.ang)); this.n.sonido.choque(4, c.x, c.z); if (c.c) this.gente.alarma(c.x, c.z, 3, 1); } }
  private bala(a: Arma, traza: boolean) {
    const n = this.n, r = n.fisica.castRay(new RAPIER.Ray(O, D), a.alcance, true, undefined, (0xffff << 16) | G.MURO | G.COCHE), c = n.coche ? null : r?.collider.parent(); let t = r ? r.timeOfImpact : a.alcance, p: Peaton | null = null; if (D.y < 0) t = Math.min(t, (O.y - .05) / -D.y);
    for (const q of this.gente.lista) { const dx = q.f.x - O.x, dz = q.f.z - O.z, h = Math.hypot(D.x, D.z), k = (dx * D.x + dz * D.z) / (h * h); if (k < 0 || k > t || q.estado === 'suelo' && q.ko) continue; const y = O.y + D.y * k; if (Math.hypot(dx - D.x * k, dz - D.z * k) < .36 && y > q.f.y && y < q.f.y + 1.95) { t = k; p = q; } }
    F.copy(O).addScaledVector(D, t); if (traza) n.efectos.trazo(O, F); if (p) { this.gente.herir(p, a.dano, D.x, D.z, a.balas > 1 ? 4 : .8); return; } if (!r || t < r.timeOfImpact - .01) { if (t < a.alcance) n.efectos.polvo(F.x, .1, F.z, 2, [.6, .57, .5], .35); return; }
    const coche = c ? n.flota.coches.find((q: Coche) => q.cuerpo?.handle === c.handle) : undefined; if (coche) { n.efectos.chispas(F.x, F.y, F.z, 5); n.danar(coche, 3.2 * a.dano / 26, -D.x, -D.z); n.sonido.muestra('impact', .3, 1.9, F.x, F.z, .04); if (Math.random() < .12) { n.efectos.cristales(F.x, F.y, F.z, 8); n.sonido.cristal(F.x, F.z); } } else { n.efectos.polvo(F.x, F.y, F.z, 3, [.8, .76, .68], .3); n.efectos.chispas(F.x, F.y, F.z, 2); }
  }
  /** Coloca el arma en la mano del personaje. */
  colocar(f: Ficha, ve: boolean) { this.mallas.forEach((m, i) => { m.visible = ve && i === this.actual && i > 0; if (!m.visible) return; this.n.multitud.mano(f, m.position); const ap = /^apunta/.test(f.clip); m.rotation.set(0, f.a, ap ? 0 : -1.25, 'YXZ'); }); }
}
