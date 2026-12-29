/** Partículas (humo, chispas, polvo, cristales, fuego), trazadoras y fogonazos. */
import * as THREE from 'three';
import { SU } from './gfx';
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; r0: number; r1: number; c: [number, number, number]; a: number; brillo: number; g: number; roce: number }
const N = 420, az = (a = 1, b?: number) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

export class Efectos {
  private ps: P[] = []; private puntos: THREE.Points; private g = new THREE.BufferGeometry(); private pos = new Float32Array(N * 3); private col = new Float32Array(N * 4); private tam = new Float32Array(N); private alto = { value: 400 };
  private lineas: THREE.LineSegments; private lp = new Float32Array(16 * 6); private lt = new Float32Array(16); private li = 0; private lg = new THREE.BufferGeometry(); private lc = new Float32Array(32);
  constructor(escena: THREE.Scene) {
    const d = (a: Float32Array, n: number) => { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); return b; };
    this.g.setAttribute('position', d(this.pos, 3)); this.g.setAttribute('col', d(this.col, 4)); this.g.setAttribute('tam', d(this.tam, 1));
    this.puntos = new THREE.Points(this.g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { alto: this.alto, uAmb: SU.uAmb, uSunT: SU.uSunT },
      vertexShader: 'attribute vec4 col;attribute float tam;uniform float alto;varying vec4 c;varying float br;void main(){br=step(2.,tam);float t=tam-br*4.;c=col;vec4 m=viewMatrix*vec4(position,1.);gl_PointSize=clamp(t*alto/-m.z,1.,420.);gl_Position=projectionMatrix*m;}',
      fragmentShader: 'uniform vec3 uAmb,uSunT;varying vec4 c;varying float br;void main(){float r=length(gl_PointCoord-.5);float a=smoothstep(.5,.08,r)*c.a;vec3 k=c.rgb*mix(uAmb*.8+uSunT*.35,vec3(3.),br);gl_FragColor=vec4(k*a,a*(1.-br*.85));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    })); this.puntos.frustumCulled = false; this.puntos.renderOrder = 20; escena.add(this.puntos);
    this.lg.setAttribute('position', d(this.lp, 3)); this.lg.setAttribute('a', d(this.lc, 1));
    this.lineas = new THREE.LineSegments(this.lg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(1.,.85,.5,v);}' })); this.lineas.frustumCulled = false; escena.add(this.lineas);
  }
  medir(alto: number, fov: number) { this.alto.value = alto / (2 * Math.tan(fov * Math.PI / 360)); }
  private echa(p: Partial<P> & { x: number; y: number; z: number }) { if (this.ps.length >= N) this.ps.shift(); this.ps.push({ vx: 0, vy: 0, vz: 0, t: 0, T: 1, r0: .2, r1: .6, c: [.5, .5, .5], a: .5, brillo: 0, g: 0, roce: 1, ...p }); }
  chispas(x: number, y: number, z: number, n: number) { for (let i = 0; i < n; i++) this.echa({ x, y, z, vx: az(-5, 5), vy: az(.5, 5), vz: az(-5, 5), T: az(.2, .6), r0: .07, r1: .03, c: [1, .7, .25], a: 1, brillo: 1, g: 11, roce: .6 }); }
  polvo(x: number, y: number, z: number, n: number, c: [number, number, number] = [.62, .56, .48], r = 1) { for (let i = 0; i < n; i++) this.echa({ x: x + az(-.3, .3), y: y + az(-.2, .3), z: z + az(-.3, .3), vx: az(-1.3, 1.3), vy: az(.2, 1.2), vz: az(-1.3, 1.3), T: az(.6, 1.5), r0: .3 * r, r1: 1.4 * r, c, a: .38, roce: 1.8 }); }
  cristales(x: number, y: number, z: number, n: number) { for (let i = 0; i < n; i++) this.echa({ x, y, z, vx: az(-3, 3), vy: az(1, 4), vz: az(-3, 3), T: az(.5, .9), r0: .06, r1: .05, c: [.75, .9, .95], a: .9, g: 11, roce: .3 }); }
  golpe(x: number, y: number, z: number) { for (let i = 0; i < 6; i++) this.echa({ x, y, z, vx: az(-1.2, 1.2), vy: az(0, 1.6), vz: az(-1.2, 1.2), T: az(.25, .5), r0: .08, r1: .26, c: [.42, .05, .05], a: .6, g: 4, roce: 1.5 }); }
  humo(x: number, y: number, z: number, negro: number) { const k = .5 - .42 * negro; this.echa({ x: x + az(-.3, .3), y, z: z + az(-.3, .3), vx: az(.1, .9), vy: az(1.1, 2.2), vz: az(-.3, .5), T: az(1.2, 2.4), r0: .35, r1: 1.9, c: [k, k, k], a: .3 + .3 * negro, roce: .3 }); }
  fuego(x: number, y: number, z: number) { this.echa({ x: x + az(-.5, .5), y, z: z + az(-.5, .5), vx: az(-.2, .4), vy: az(1.4, 3), vz: az(-.2, .3), T: az(.35, .8), r0: .75, r1: .15, c: [1, .42, .08], a: .8, brillo: 1, roce: .3 }); }
  explosion(x: number, y: number, z: number) {
    for (let i = 0; i < 42; i++) this.echa({ x, y, z, vx: az(-7, 7), vy: az(.5, 8), vz: az(-7, 7), T: az(.35, .9), r0: 1, r1: 2.9, c: [1, az(.3, .6), .08], a: .9, brillo: 1, roce: 3 });
    for (let i = 0; i < 34; i++) this.echa({ x, y, z, vx: az(-4, 4), vy: az(1.5, 6), vz: az(-4, 4), T: az(1.6, 3.6), r0: 1, r1: 4.4, c: [.09, .085, .08], a: .6, roce: 1.6 }); this.chispas(x, y, z, 26);
  }
  fogonazo(x: number, y: number, z: number) { this.echa({ x, y, z, T: .06, r0: .5, r1: .35, c: [1, .75, .3], a: 1, brillo: 1 }); this.echa({ x, y, z, vy: .5, T: .5, r0: .1, r1: .5, c: [.7, .7, .7], a: .25 }); }
  trazo(a: THREE.Vector3, b: THREE.Vector3) { const i = this.li = (this.li + 1) % 16; this.lp.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); this.lt[i] = .07; }
  actualizar(dt: number) {
    let n = 0; const vivos: P[] = [];
    for (const p of this.ps) {
      if ((p.t += dt) >= p.T) continue; vivos.push(p); const k = p.t / p.T, f = Math.exp(-p.roce * dt); p.vx *= f; p.vy = p.vy * f - p.g * dt; p.vz *= f; p.x += p.vx * dt; p.y = Math.max(.05, p.y + p.vy * dt); p.z += p.vz * dt;
      this.pos.set([p.x, p.y, p.z], n * 3); this.col.set([...p.c, p.a * (1 - k) * Math.min(1, k * 12 + (p.brillo ? 1 : .2))], n * 4); this.tam[n++] = Math.min(1.99, (p.r0 + (p.r1 - p.r0) * Math.sqrt(k)) * .5) + (p.brillo ? 4 : 0);
    }
    this.ps = vivos; this.g.setDrawRange(0, n); this.puntos.visible = n > 0; for (const a of ['position', 'col', 'tam']) this.g.attributes[a].needsUpdate = true;
    let hay = false; for (let i = 0; i < 16; i++) { this.lt[i] = Math.max(0, this.lt[i] - dt); const v = this.lt[i] / .07 * .8; if (v > 0) hay = true; this.lc[i * 2] = v * .3; this.lc[i * 2 + 1] = v; }
    this.lineas.visible = hay; this.lg.attributes.position.needsUpdate = this.lg.attributes.a.needsUpdate = true;
  }
}
