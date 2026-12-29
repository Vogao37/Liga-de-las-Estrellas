/** Clima y hora del día: mueve el sol, la luna, la niebla, la lluvia y la luz (climas de Gaviota). */
import * as THREE from 'three';
import { SU, cielo, lluvia } from './gfx';

export const CLIMAS = [
  { n: 'Despejado', cov: .42, wet: 0, rain: 0, fog: 1 }, { n: 'Nublado', cov: .62, wet: 0, rain: 0, fog: 1.5 },
  { n: 'Lluvia', cov: .82, wet: 1, rain: 1, fog: 2.6 }, { n: 'Niebla', cov: .6, wet: .25, rain: 0, fog: 11 },
];
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mezcla = (a: number, b: number, t: number) => a + (b - a) * t;
const LAT = 36.46 * Math.PI / 180, DEC = 15 * Math.PI / 180;       // San Fernando, sol de mayo

export class Clima {
  hora = 10.5; clima = 0; automatico = true;
  /** Minutos reales que dura un día entero del juego. */
  duracion = 40;
  luces = 0; lluvia = 0; trueno: (() => void) | null = null;
  sol = new THREE.DirectionalLight(0xffffff, 3); private hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 3); private niebla = new THREE.Fog(0xffffff, .0002, 420);
  private cielo = cielo(); private agua = lluvia(); private W = { cov: .42, wet: 0, rain: 0, fog: 1 }; private cambio = 240; private rayo = 8; private flash = 0;
  constructor(escena: THREE.Scene, private render: THREE.WebGLRenderer) {
    render.toneMapping = THREE.ACESFilmicToneMapping; render.shadowMap.type = THREE.PCFShadowMap;
    escena.fog = this.niebla; escena.add(this.sol, this.sol.target, this.hemi, this.cielo.malla, this.agua.malla);
    const c = this.sol.shadow.camera; c.left = c.bottom = -45; c.right = c.top = 45; c.near = 10; c.far = 260;
    this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.bias = -.0006; this.sol.shadow.normalBias = .05;
  }
  poner(clima: number, ya = false) { this.clima = clima; if (ya) { const c = CLIMAS[clima]; Object.assign(this.W, { cov: c.cov, wet: c.wet, rain: c.rain, fog: c.fog }); } }
  actualizar(dt: number, foco: THREE.Vector3, vista: number) {
    this.hora = (this.hora + dt * 24 / (this.duracion * 60)) % 24; SU.uTime.value += dt;
    if (this.automatico && (this.cambio -= dt) <= 0) { this.cambio = 150 + Math.random() * 240; const r = Math.random(); this.clima = r < .62 ? 0 : r < .82 ? 1 : r < .94 ? 2 : 3; }
    const c = CLIMAS[this.clima], W = this.W, k = Math.min(1, dt * .45); W.cov += (c.cov - W.cov) * k; W.rain += (c.rain - W.rain) * k; W.fog += (c.fog - W.fog) * k; W.wet += (c.wet - W.wet) * Math.min(1, dt * .22);
    SU.uCov.value = W.cov; SU.uWet.value = W.wet; this.lluvia = W.rain; this.agua.malla.visible = W.rain > .03; this.agua.k.value = W.rain;
    if (W.rain > .7 && (this.rayo -= dt) <= 0) { this.flash = 1; this.rayo = 9 + Math.random() * 16; this.trueno?.(); }
    this.flash = Math.max(0, this.flash - dt * 3.2); this.cielo.flash.value = this.flash * (.6 + .4 * Math.sin(this.flash * 40));

    // posición del sol (x = este, z = sur); la luna, enfrente
    const H = (this.hora - 14) * Math.PI / 12, sy = Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H), d = SU.uSunDir.value;
    d.set(-Math.cos(DEC) * Math.sin(H), sy, -(Math.cos(LAT) * Math.sin(DEC) - Math.sin(LAT) * Math.cos(DEC) * Math.cos(H))).normalize();
    SU.uMoonDir.value.set(-d.x * .8, Math.max(-d.y, -.2) * .8 + .25, -d.z * .8 + .3).normalize();
    const alt = Math.asin(Math.max(-1, Math.min(1, sy))) * 180 / Math.PI, am = 1 / (Math.max(sy, 0) + .15 * Math.pow(Math.max(alt, -2) + 3.885, -1.253));
    const tw = sy > 0 ? 1 : Math.exp(sy * 22), be = [.052, .118, .262].map(b => Math.exp(-b * Math.min(am, 34) * .86)), ov = ss(.55, .85, W.cov), kS = 1.32 * tw * mezcla(1, .42, ov);
    SU.uSunT.value.set(be[0] * kS, be[1] * kS, be[2] * kS);
    const hi = ss(-.2, .32, sy) * 1.12 * mezcla(1, .55, ov), hs = ss(0, .3, sy); SU.uSunHi.value.set(.62 * hi + .36 * hi * hs, .78 * hi + .2 * hi * hs, 1.04 * hi);
    const dia = ss(-.05, .16, sy), noche = 1 - ss(-.22, -.02, sy); SU.uDay.value = dia;
    SU.uNightC.value.set(.009, .0105, .019).multiplyScalar(noche * (1 + ov * .7));
    this.luces = Math.min(1, Math.max(0, ss(.1, -.05, sy) + ov * .25 * (1 - ss(.1, .5, sy)))); SU.uLit.value = this.luces;
    // luces de three (las actuales dividen el color entre π)
    const mx = Math.max(be[0], .001); let fuerza = (1.55 + 1.35 * ss(.02, .35, sy)) * mx * ss(-.01, .05, sy) * mezcla(1, .13, ov);
    const luna = noche * .22 * (1 - ov * .8), deLuna = luna > fuerza; this.sol.color.setRGB(...(deLuna ? [.55, .68, 1] : [be[0] / mx, be[1] / mx, be[2] / mx]) as [number, number, number]); if (deLuna) fuerza = luna;
    this.sol.intensity = fuerza * Math.PI;
    const oro = ss(.36, .02, sy) * ss(-.16, 0, sy), hk = mezcla(1, 1.12, ov * dia);
    this.hemi.color.setRGB((mezcla(.1, .60, dia) + oro * .12) * hk, (mezcla(.11, .70, dia) - oro * .04) * hk, (mezcla(.17, .88, dia) - oro * .16) * hk * mezcla(1, .8, ov));
    this.hemi.groundColor.setRGB(mezcla(.03, .40, dia) + this.luces * .13, mezcla(.03, .36, dia) + this.luces * .08, mezcla(.04, .30, dia) + this.luces * .042); this.hemi.intensity = (.95 + this.flash * 3) * Math.PI;
    SU.uAmb.value.set(this.hemi.color.r * .95, this.hemi.color.g * .95, this.hemi.color.b * .95);
    // niebla: near = densidad, far = altura, color.r = distancia a la que todo se funde con el cielo
    this.niebla.near = .00016 * W.fog * (1 + .6 * noche); this.niebla.far = W.fog > 4 ? 130 : 420; SU.uVista.value = vista;
    this.render.toneMappingExposure = mezcla(mezcla(1.5, 1.05, ss(-.12, .05, sy)), .74, ss(.02, .4, sy)) * mezcla(1, 1.25, ov);
    const p = 90 / 2048 * 4, x = Math.round(foco.x / p) * p, z = Math.round(foco.z / p) * p, l = deLuna ? SU.uMoonDir.value : d;     // a saltos, para que la sombra no tiemble
    this.sol.target.position.set(x, 0, z); this.sol.position.set(x + l.x * 130, Math.max(l.y, .12) * 130, z + l.z * 130);
  }
  get reloj() { const h = Math.floor(this.hora), m = Math.floor((this.hora - h) * 60); return `${h}:${String(m).padStart(2, '0')}`; }
}
