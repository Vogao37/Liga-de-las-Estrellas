/** Personas de Gaviota (Microsoft Rocketbox, MIT): esqueleto de 20 huesos animado en la GPU y dibujo por instancias. */
import * as THREE from 'three';
import { I16, I8, U16, U8, json, type MallaB64 } from './datos';
import { COMUN, SU, parche, profundidad, textura } from './gfx';

const NB = 20, MANO = 13;                       // MANO: hueso de la mano derecha
type Q4 = number[];
function qmul(a: ArrayLike<number>, b: ArrayLike<number>, o: Q4) { const x = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], y = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], z = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]; o[0] = x; o[1] = y; o[2] = z; o[3] = w; return o; }
function qrot(q: ArrayLike<number>, v: ArrayLike<number>, o: number[]) { const x = v[0], y = v[1], z = v[2], a = q[0], b = q[1], c = q[2], w = q[3], ix = w * x + b * z - c * y, iy = w * y + c * x - a * z, iz = w * z + a * y - b * x, iw = -a * x - b * y - c * z; o[0] = ix * w - iw * a - iy * c + iz * b; o[1] = iy * w - iw * b - iz * a + ix * c; o[2] = iz * w - iw * c - ix * b + iy * a; return o; }
/** Gestos hechos a mano: giro hacia delante (+) de cada hueso según la fase 0..1, sobre una animación base. */
const cv = (u: number, p: number[][]) => { for (let i = 1; i < p.length; i++) if (u <= p[i][0]) { const a = p[i - 1], b = p[i]; let t = (u - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * t; } return p[p.length - 1][1]; };
interface Gesto { de: string; N: number; s: number; loop: number; f: (i: number, u: number) => number }
const apunta = (i: number) => i === 11 ? 1.42 : i === 7 ? 1.18 : i === 8 ? .35 : i === 2 ? -.04 : 0;
const GESTO: Record<string, Gesto> = {
  patada: { de: 'quieto', N: 20, s: .72, loop: 1, f: (i, u) => i === 17 ? cv(u, [[0, 0], [.3, -.75], [.52, 1.35], [.66, 1.2], [1, 0]]) : i === 18 ? cv(u, [[0, 0], [.3, -1.15], [.5, -.05], [.7, -.3], [1, 0]]) : i === 2 ? cv(u, [[0, 0], [.3, -.12], [.55, .24], [1, 0]]) : i === 7 ? cv(u, [[0, 0], [.4, .8], [1, 0]]) : i === 11 ? cv(u, [[0, 0], [.5, -.7], [1, 0]]) : 0 },
  punio: { de: 'quieto', N: 18, s: .5, loop: 1, f: (i, u) => i === 11 ? cv(u, [[0, .5], [.25, .15], [.48, 1.5], [.62, 1.45], [1, .5]]) : i === 12 ? cv(u, [[0, 1.6], [.25, 2], [.48, .1], [.62, .15], [1, 1.6]]) : i === 7 ? cv(u, [[0, .7], [.48, .3], [1, .7]]) : i === 8 ? 1.7 : i === 2 ? cv(u, [[0, 0], [.25, -.08], [.5, .22], [1, 0]]) : 0 },
  apuntar: { de: 'quieto', N: 40, s: 5, loop: 0, f: apunta }, apuntaAnda: { de: 'andar', N: 0, s: 0, loop: 1, f: apunta }, apuntaCorre: { de: 'correr', N: 0, s: 0, loop: 1, f: apunta },
  manos: { de: 'quieto', N: 20, s: .9, loop: 1, f: (i, u) => i === 11 || i === 7 ? 2.5 + .18 * Math.sin(u * 6.283) : i === 12 || i === 8 ? .5 : i === 2 ? .1 : 0 },
};
interface Clip { n: string; N: number; s: number; loop: number; paso: number; leg: number; q: string; p: string }
interface Persona { g: 'm' | 'f'; h: number; leg: number; off: number[][]; ib: number[][]; lod: MallaB64[] }
type Anim = { padre: number[]; m: Clip[]; f: Clip[] };
interface ClipGpu { r: number; N: number; s: number; loop: number; paso: number; fps: number }
export interface Avatar { id: string; g: 'm' | 'f'; h: number; clips: Record<string, ClipGpu>; mano: Float32Array; m: THREE.InstancedMesh[]; A: THREE.InstancedBufferAttribute[]; K: THREE.InstancedBufferAttribute[]; n: number[] }
/** Lo que hace falta para dibujar a una persona. `a` = rumbo del juego (0 = este, antihorario). */
export interface Ficha { av: Avatar; x: number; y: number; z: number; a: number; sc: number; t: [number, number, number]; viejo: boolean; clip: string; row: number; N: number; fps: number; ph: number; inc: number }

/** Posa el esqueleto en todos los fotogramas y guarda las matrices en una textura. */
function esqueleto(j: Persona, anim: Anim) {
  const base = anim[j.g], todos = [...base.map(c => ({ c, ge: null as Gesto | null, n: c.n, N: c.N, s: c.s, loop: c.loop })), ...Object.entries(GESTO).map(([n, ge]) => { const c = base.find(q => q.n === ge.de)!; return { c, ge, n, N: ge.N || c.N, s: ge.s || c.s, loop: ge.loop }; })];
  const F = todos.reduce((s, c) => s + c.N, 0), D = new Float32Array(NB * 3 * F * 4), mano = new Float32Array(F * 3), clips: Record<string, ClipGpu> = {}, P = anim.padre; let row = 0;
  const W: Q4[] = Array.from({ length: NB }, () => [0, 0, 0, 1]), Pp = Array.from({ length: NB }, () => [0, 0, 0]), l = [0, 0, 0, 1], v = [0, 0, 0], qi = [0, 0, 0, 1], q = [0, 0, 0, 1];
  for (const { c, ge, n, N, s, loop } of todos) {
    const Q = I16(c.q), R = I16(c.p), k0 = j.leg / c.leg; clips[n] = { r: row, N, s, loop, paso: c.paso, fps: N / s };
    for (let f = 0; f < N; f++, row++) {
      const fq = ge && !ge.N ? f : ge ? 0 : f, o = fq * (NB + 1) * 4, rq = [0, 1, 2, 3].map(k => Q[o + k] / 32767), rp = [0, 1, 2].map(k => R[fq * 3 + k] / 1e4 * k0);
      for (let i = 0; i < NB; i++) {
        const h = o + 4 + i * 4; for (let k = 0; k < 4; k++) l[k] = Q[h + k] / 32767; const pq = P[i] < 0 ? rq : W[P[i]], pp = P[i] < 0 ? rp : Pp[P[i]];
        qmul(pq, l, W[i]); if (ge) { const g = ge.f(i, f / N); if (g) qmul([Math.sin(g / 2), 0, 0, Math.cos(g / 2)], W[i].slice(), W[i]); }
        qrot(pq, j.off[i], v); for (let k = 0; k < 3; k++) Pp[i][k] = pp[k] + v[k];
        const b = j.ib[i]; qi[0] = -b[0]; qi[1] = -b[1]; qi[2] = -b[2]; qi[3] = b[3]; qmul(W[i], qi, q); qrot(q, [b[4], b[5], b[6]], v);
        const m = 1 / Math.hypot(q[0], q[1], q[2], q[3]), x = q[0] * m, y = q[1] * m, z = q[2] * m, w = q[3] * m, d = (row * NB * 3 + i * 3) * 4;
        D.set([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), Pp[i][0] - v[0], 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), Pp[i][1] - v[1], 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), Pp[i][2] - v[2]], d);
        if (i === MANO) { qrot(W[i], [.07, -.02, 0], v); mano.set([Pp[i][0] + v[0], Pp[i][1] + v[1], Pp[i][2] + v[2]], row * 3); }
      }
    }
  }
  const t = new THREE.DataTexture(D, NB * 3, F, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return { t, clips, mano };
}
const PIEL = /* glsl */`attribute vec3 aB;attribute vec4 iA;attribute vec3 iT;uniform highp sampler2D uBones;varying vec3 vT;varying vec2 vU2;
void hueso(float b,int r,float w,inout vec4 a0,inout vec4 a1,inout vec4 a2){int x=int(b+.5)*3;a0+=w*texelFetch(uBones,ivec2(x,r),0);a1+=w*texelFetch(uBones,ivec2(x+1,r),0);a2+=w*texelFetch(uBones,ivec2(x+2,r),0);}
float cuadroA(float t,float N){return N>0.?mod(t,N):(t=mod(t,-2.*N-2.),t>-N-1.?-2.*N-2.-t:t);}
void piel(out vec4 a0,out vec4 a1,out vec4 a2){a0=a1=a2=vec4(0.);float w=aB.z/255.,N=abs(iA.y),t=cuadroA(iA.z+uTime*iA.w,iA.y);
#ifdef CERCA
float f=fract(t);int r=int(iA.x)+int(t),s=int(iA.x)+int(iA.y>0.?mod(floor(t)+1.,N):min(floor(t)+1.,N-1.));
hueso(aB.x,r,w*(1.-f),a0,a1,a2);hueso(aB.x,s,w*f,a0,a1,a2);if(w<.99){hueso(aB.y,r,(1.-w)*(1.-f),a0,a1,a2);hueso(aB.y,s,(1.-w)*f,a0,a1,a2);}
#else
int r=int(iA.x)+int(min(t,N-1.));hueso(aB.x,r,w,a0,a1,a2);if(w<.99)hueso(aB.y,r,1.-w,a0,a1,a2);
#endif
}
`;
const POSE = 'transformed=vec3(dot(k0,vec4(position,1.)),dot(k1,vec4(position,1.)),dot(k2,vec4(position,1.)));';
function material(map: THREE.Texture, uBones: THREE.IUniform, lod: number) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: lod === 2 ? .5 : .42 }); if (!lod) m.defines = { ...m.defines, CERCA: 1 };
  return parche(m, {
    clave: 'gente' + lod, normal: true, uniformes: { uBones }, varsV: PIEL, varsF: 'varying vec3 vT;varying vec2 vU2;\n', vert: POSE + 'vT=iT;vU2=uv;',
    cambiaV: [['#include <beginnormal_vertex>', 'vec4 k0,k1,k2;piel(k0,k1,k2);vec3 objectNormal=vec3(dot(k0.xyz,normal),dot(k1.xyz,normal),dot(k2.xyz,normal));']],
    color: `{float ropa=vU2.x<.6667?1.-smoothstep(.78,.95,diffuseColor.a):0.;diffuseColor.rgb*=mix(vec3(1.),abs(vT),ropa);
     if(vT.x<0.&&vU2.x>.6667){float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)),pelo=vU2.y<.5?1.:1.-smoothstep(.78,.95,diffuseColor.a);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.33,.32)+l*1.1,pelo*.85);}
     if(vU2.x<.6667||vU2.y>.5)diffuseColor.a=1.;diffuseColor.rgb*=1.12;}`,
    luz: '{vec3 V=normalize(vWP-cameraPosition);float f=pow(1.-abs(dot(V,normalize(vWN))),3.);outgoingLight+=diffuseColor.rgb*(uAmb*.5+uSunT*.25*uDay)*f+diffuseColor.rgb*vec3(1.,.72,.42)*uLit*.16;}',
  });
}
function malla(l: MallaB64) {
  const g = new THREE.BufferGeometry(), p = I16(l.p), P = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P[i] = p[i] / 1e4;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(I8(l.n), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(U16(l.u), 2, true)); g.setAttribute('aB', new THREE.BufferAttribute(U8(l.b!), 3)); g.setIndex(new THREE.BufferAttribute(U16(l.i), 1)); return g;
}

export class Multitud {
  avatares: Avatar[] = []; private sombra: THREE.InstancedMesh; private ns = 0; private anim: Anim | null = null; private D = [20, 55, 170]; private cap = [10, 24, 40];
  constructor(private escena: THREE.Scene) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.45, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.sombra = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.05, 1.05).rotateX(-Math.PI / 2), parche(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, color: 0, opacity: .62, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), { clave: 'sombraGente' }), 200);
    this.sombra.frustumCulled = false; this.sombra.renderOrder = 1; this.sombra.instanceMatrix.setUsage(THREE.DynamicDrawUsage); escena.add(this.sombra);
  }
  /** Descarga y prepara un personaje. */
  async cargar(id: string) {
    const ya = this.avatares.find(a => a.id === id); if (ya) return ya;
    this.anim ??= await json<Anim>('gente/anim.json'); const [j, map] = await Promise.all([json<Persona>(`gente/${id}.json`), textura(`gente/${id}.webp`)]), e = esqueleto(j, this.anim), uBones = { value: e.t };
    const a: Avatar = { id, g: j.g, h: j.h, clips: e.clips, mano: e.mano, m: [], A: [], K: [], n: [0, 0, 0] }, prof = profundidad(COMUN.slice(0, 0) + PIEL, 'vec4 k0,k1,k2;piel(k0,k1,k2);' + POSE + 'vT=iT;vU2=vec2(0.);', '', '', { uBones });
    for (let L = 0; L < 3; L++) {
      const g = malla(j.lod[L]), N = this.cap[L], m = new THREE.InstancedMesh(g, material(map, uBones, L), N), A = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), K = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
      for (const q of [A, K, m.instanceMatrix]) q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', A); g.setAttribute('iT', K);
      m.frustumCulled = false; m.count = 0; m.visible = false; m.receiveShadow = L < 2; m.castShadow = L < 2; if (L < 2) m.customDepthMaterial = prof; this.escena.add(m); a.m.push(m); a.A.push(A); a.K.push(K);
    }
    this.avatares.push(a); return a;
  }
  ficha(av: Avatar, r = Math.random): Ficha {
    const ropa = () => .35 + r() * .9, t: [number, number, number] = r() < .3 ? [1, 1, 1] : [ropa(), ropa(), ropa()];
    return this.viste({ av, x: 0, y: 0, z: 0, a: 0, sc: .96 + r() * .08, t, viejo: r() < .16, clip: '', row: 0, N: 1, fps: 0, ph: r() * 80, inc: 0 }, 'quieto');
  }
  /** Cambia la animación; con `vel` acompasa los pasos a la velocidad real. */
  viste(f: Ficha, n: string, vel = 0) {
    const c = f.av.clips[n] ?? f.av.clips.quieto, fps = c.loop && vel ? Math.max(.4, vel / (c.paso * f.sc)) * c.N : c.fps;
    if (f.clip !== n) { f.clip = n; f.ph = -SU.uTime.value * fps + (c.loop && vel ? Math.random() * c.N : 0); } else if (fps !== f.fps) f.ph += SU.uTime.value * (f.fps - fps);   // sin saltos al cambiar de ritmo
    f.row = c.r; f.N = c.loop ? c.N : -c.N; f.fps = fps; return f;
  }
  dura(f: Ficha, n: string) { return f.av.clips[n]?.s ?? 1; }
  empezar() { for (const a of this.avatares) a.n[0] = a.n[1] = a.n[2] = 0; this.ns = 0; }
  dibuja(f: Ficha, d2: number) {
    const a = f.av, D = this.D; if (d2 > D[2] * D[2]) return; let L = d2 < D[0] * D[0] ? 0 : d2 < D[1] * D[1] ? 1 : 2; while (L < 3 && a.n[L] >= this.cap[L]) L++; if (L > 2) return;
    const i = a.n[L]++, g = f.a - Math.PI / 2, M = a.m[L].instanceMatrix.array, c = Math.cos(g), s = Math.sin(g), k = f.sc, o = i * 16, ci = Math.cos(f.inc), si = -Math.sin(f.inc);   // la malla mira a −z
    M[o] = c * k; M[o + 1] = 0; M[o + 2] = -s * k; M[o + 3] = 0; M[o + 4] = s * si * k; M[o + 5] = ci * k; M[o + 6] = c * si * k; M[o + 7] = 0; M[o + 8] = s * ci * k; M[o + 9] = -si * k; M[o + 10] = c * ci * k; M[o + 11] = 0; M[o + 12] = f.x; M[o + 13] = f.y; M[o + 14] = f.z; M[o + 15] = 1;
    a.A[L].array.set([f.row, f.N, f.ph, f.fps], i * 4); a.K[L].array.set([f.t[0] * (f.viejo ? -1 : 1), f.t[1], f.t[2]], i * 3);
    if (L < 2 && Math.abs(f.inc) < .5 && this.ns < 200) { const S = this.sombra.instanceMatrix.array, q = this.ns++ * 16; S.fill(0, q, q + 16); S[q] = S[q + 5] = S[q + 10] = S[q + 15] = 1; S[q + 12] = f.x; S[q + 13] = Math.min(f.y, .12) + .035; S[q + 14] = f.z; }
  }
  /** Posición de la mano derecha en el mundo. */
  mano(f: Ficha, o: THREE.Vector3) {
    const N = Math.abs(f.N); let u = f.ph + SU.uTime.value * f.fps; if (f.N > 0) u = ((u % N) + N) % N; else { const p = 2 * N - 2; u = ((u % p) + p) % p; if (u > N - 1) u = p - u; }
    const h = (f.row + Math.min(N - 1, Math.floor(u))) * 3, m = f.av.mano, g = f.a - Math.PI / 2, c = Math.cos(g), s = Math.sin(g), x = m[h] * f.sc, z = m[h + 2] * f.sc; return o.set(f.x + c * x + s * z, f.y + m[h + 1] * f.sc, f.z - s * x + c * z);
  }
  acabar() {
    for (const a of this.avatares) for (let L = 0; L < 3; L++) { const m = a.m[L]; m.count = a.n[L]; m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = a.A[L].needsUpdate = a.K[L].needsUpdate = true; }
    this.sombra.count = this.ns; this.sombra.visible = this.ns > 0; this.sombra.instanceMatrix.needsUpdate = true;
  }
}
export const PERSONAS = ['f01', 'f02', 'f03', 'f04', 'f05', 'f06', 'f08', 'f09', 'f12', 'f13', 'f14', 'f17', 'fp2', 'm01', 'm03', 'm04', 'm05', 'm06', 'm08', 'm10', 'm12', 'm13', 'm14', 'm16', 'm17', 'pf1', 'pm3', 'bf1', 'bm2', 'bm7'];
