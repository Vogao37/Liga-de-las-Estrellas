/** Vehículos con textura de Gaviota (gazebo_models, CC BY 3.0): flota, daños con chapa abollada y conducción arcade. */
import * as THREE from 'three';
import { I16, I8, U16, json, type MallaB64 } from './datos';
import { RAPIER, GRUPO, PASO } from './fisica';
import { SU, parche, textura } from './gfx';
import type { CocheAparcado, Terreno } from './mundo';

export interface Modelo { id: string; nombre: string; esc: number; ancho: number; vmax: number; acel: number; agarre: number; masa: number; vida: number; largo: number; alto: number; batalla: number }
const M = (id: string, nombre: string, esc: number, ancho: number, vmax: number, acel: number, agarre: number, masa: number, vida: number): Modelo => ({ id, nombre, esc, ancho, vmax, acel, agarre, masa, vida, largo: 4, alto: 1.5, batalla: 2.6 });
export const MODELOS: Modelo[] = [
  M('compacto', 'Levante 1.2', .95, 1.8, 40, 8, 7.4, 1100, 100), M('turismo', 'Caleta GT', 1, 1.78, 52, 10.5, 8, 1300, 110), M('todoterreno', 'Estero 4x4', .92, 1.98, 43, 8.5, 6.6, 1800, 150),
  M('furgon', 'Salinera', .84, 1.66, 35, 6.5, 6, 1700, 140), M('camioneta', 'Almadraba', .9, 1.92, 41, 8, 6.2, 1700, 140), M('ambulancia', 'Ambulancia', .9, 1.75, 44, 8, 6.4, 1900, 150),
  M('autobus', 'Autobús', .92, 2.3, 28, 4.5, 5, 7000, 300), M('bomberos', 'Bomberos', .9, 2.25, 34, 6, 5.2, 7500, 320),
];
export const COLORES = [0xf2f2ee, 0xd8dadb, 0x9aa0a5, 0x2b2e33, 0x7b1f24, 0x1f3f6e, 0x9c2a22, 0x3f6a86, 0xd9c9a0, 0x274c3a, 0xb7b2a6, 0xd8a23a];
interface Juego { cerca: THREE.BufferGeometry; lejos: THREE.BufferGeometry; caja: THREE.BufferGeometry; ruedas: { g: THREE.BufferGeometry; x: number; y: number; z: number }[]; map: THREE.Texture; masc: THREE.Texture; mat: THREE.Material; sirena: boolean }
const JUEGO: Juego[] = [];

/** Geometría girada para que el morro mire a +x (en Gaviota miraba a −z). */
function geometria(l: MallaB64, e: number) {
  const g = new THREE.BufferGeometry(), p = I16(l.p), n = I8(l.n), P = new Float32Array(p.length), Q = new Int8Array(n.length);
  for (let i = 0; i < p.length; i += 3) { P[i] = -p[i + 2] / 2000 * e; P[i + 1] = p[i + 1] / 2000 * e; P[i + 2] = p[i] / 2000 * e; Q[i] = Math.max(-127, -n[i + 2]); Q[i + 1] = n[i + 1]; Q[i + 2] = n[i]; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(U16(l.u), 2, true)); g.setIndex(new THREE.BufferAttribute(U16(l.i), 1)); return g;
}
/** Separa las ruedas (piezas sueltas, redondas y a ras de suelo) de la carrocería. */
function separar(g: THREE.BufferGeometry) {
  const p = g.attributes.position.array, idx = g.index!.array, n = p.length / 3, padre = Array.from({ length: n }, (_, i) => i), raiz = (a: number) => { while (padre[a] !== a) a = padre[a] = padre[padre[a]]; return a; }, vistos = new Map<string, number>();
  for (let i = 0; i < n; i++) { const k = `${p[i * 3].toFixed(4)},${p[i * 3 + 1].toFixed(4)},${p[i * 3 + 2].toFixed(4)}`, v = vistos.get(k); if (v === undefined) vistos.set(k, i); else padre[raiz(i)] = raiz(v); }
  for (let i = 0; i < idx.length; i += 3) { padre[raiz(idx[i])] = raiz(idx[i + 1]); padre[raiz(idx[i + 1])] = raiz(idx[i + 2]); }
  const lim = new Map<number, number[]>();
  for (let i = 0; i < n; i++) { const r = raiz(i); let b = lim.get(r); if (!b) lim.set(r, b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]); for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], p[i * 3 + k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], p[i * 3 + k]); } }
  const esRueda = (r: number) => { const b = lim.get(r)!, h = b[3] - b[2], l = b[1] - b[0]; return b[2] < .12 && h > .4 && h < 1.25 && Math.abs(h - l) < .1; };
  const parte = (sel: (r: number) => boolean, dx = 0, dy = 0, dz = 0) => {
    const mapa = new Map<number, number>(), P: number[] = [], N: number[] = [], U: number[] = [], I: number[] = [], nn = g.attributes.normal.array, uu = g.attributes.uv.array;
    for (let i = 0; i < idx.length; i += 3) if (sel(raiz(idx[i]))) for (let k = 0; k < 3; k++) { const v = idx[i + k]; let m = mapa.get(v); if (m === undefined) { mapa.set(v, m = P.length / 3); P.push(p[v * 3] - dx, p[v * 3 + 1] - dy, p[v * 3 + 2] - dz); N.push(nn[v * 3], nn[v * 3 + 1], nn[v * 3 + 2]); U.push(uu[v * 2], uu[v * 2 + 1]); } I.push(m); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); q.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N), 3, true)); q.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(U), 2, true)); q.setIndex(I); return q;
  };
  const ruedas = [...lim.keys()].filter(esRueda).map(r => { const b = lim.get(r)!, x = (b[0] + b[1]) / 2, y = (b[2] + b[3]) / 2, z = (b[4] + b[5]) / 2; return { g: parte(k => k === r, x, y, z), x, y, z }; });
  return { caja: parte(r => !esRueda(r)), ruedas };
}
/** Máscara: R pintura (se tiñe) · G cristal. `aD` = daño por vértice. */
function material(map: THREE.Texture, masc: THREE.Texture, L: number, W: number, sirena: boolean, uno: null | { tinte: THREE.Vector4 }) {
  const m = parche(new THREE.MeshLambertMaterial({ map }), {
    clave: 'coche' + (sirena ? 'S' : '') + (uno ? 'U' : 'I'), normal: true, uniformes: { uDim: { value: new THREE.Vector2(L, W) }, uMasc: { value: masc }, ...(uno ? { uTinte: { value: uno.tinte } } : {}) },
    varsV: 'attribute float aD;varying float vD;varying vec3 vT,vLP;varying float vOn;varying vec2 vU3;' + (uno ? 'uniform vec4 uTinte;' : '') + '\n', varsF: 'varying float vD;varying vec3 vT,vLP;varying float vOn;uniform vec2 uDim;uniform sampler2D uMasc;varying vec2 vU3;vec2 gM;vec3 gLz;\n', vert: 'vLP=position;vU3=uv;',
    cambiaV: [['#include <color_vertex>', (uno ? '' : '#ifdef USE_INSTANCING_COLOR\nvColor=vec4(1.);\n#endif\n') + (uno ? 'vD=aD;vT=uTinte.rgb;vOn=uTinte.a;' : 'vD=0.;vT=vec3(1.);vOn=0.;\n#ifdef USE_INSTANCING_COLOR\nvOn=step(2.,instanceColor.r);vT=vec3(instanceColor.r-vOn*4.,instanceColor.gb);\n#endif')]],
    color: /* glsl */`{gM=texture2D(uMasc,vU3).rg;gLz=vec3(0.);float man=texture2D(uNoise,vLP.xy*.9+vLP.z*.7).a;diffuseColor.rgb*=mix(vec3(1.),vT,gM.x);diffuseColor.a=1.;
     float z=-vLP.x/uDim.x,x=abs(vLP.z)/uDim.y,y=vLP.y;
     if(gM.y>.4&&y<1.02&&y>.42){float f=step(z,-.62)*smoothstep(.5,.56,x),r=step(.80,z)*smoothstep(.5,.56,x);diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.55,.58,.6),f*.8),vec3(.42,.02,.015),r);gLz=(vec3(1.,.9,.7)*f*4.+vec3(1.,.015,.005)*r*1.1)*max(uLit,.12)*vOn*(1.-vD);}
     ${sirena ? 'float rj=step(.35,diffuseColor.r-diffuseColor.g)*step(1.7,y);gLz+=diffuseColor.rgb*rj*step(z,.1)*6.*step(.5,fract(uTime*2.6+step(0.,vLP.z)*.5))*vOn*step(2.,y);' : ''}
     diffuseColor.rgb*=.72+.28*smoothstep(.05,.9,y);diffuseColor.rgb*=1.-.14*texture2D(uNoise,vLP.xy*.31+vT.xy).g*(1.-smoothstep(.3,1.1,y));
     float ra=smoothstep(.25,.75,vD+(man-.5)*.7);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.155,.15)*(.5+man),ra*.75*step(.02,vD));gM*=1.-.8*ra*step(.02,vD);}`,
    luz: /* glsl */`{vec3 V=normalize(vWP-cameraPosition),N=normalize(vWN),R=reflect(V,N);R.y=abs(R.y)*.92+.04;float F=pow(1.-clamp(-dot(V,N),0.,1.),5.),k=gM.y*(.16+.8*F)+gM.x*(.03+.42*F)+.012;
     vec3 sk=skyCol(normalize(R));float hz=smoothstep(-.02,.16,R.y+(texture2D(uNoise,vWP.xz*.03+R.xz*.4).r-.5)*.22);sk=mix(vec3(dot(sk,vec3(.25,.5,.25))),sk,.45);sk=mix(uAmb*vec3(.2,.19,.18),sk,hz);
     outgoingLight+=sk*k+uSunT*pow(max(dot(reflect(V,N),uSunDir),0.),160.)*3.5*uDay*(gM.x*.6+gM.y)+gLz;}`,
  }); return m;
}
export async function cargarCoches(prog?: (p: number) => void) {
  let n = 0;
  await Promise.all(MODELOS.map(async (m, k) => {
    const [j, map, masc] = await Promise.all([json<{ L: number; W: number; H: number; lod: MallaB64[] }>(`coches/${m.id}.json`), textura(`coches/${m.id}.webp`), textura(`coches/${m.id}_m.webp`)]);
    m.largo = j.L * 2 * m.esc; m.alto = j.H * m.esc; const cerca = geometria(j.lod[0], m.esc), { caja, ruedas } = separar(cerca), sirena = m.id === 'ambulancia' || m.id === 'bomberos'; m.batalla = Math.max(...ruedas.map(r => r.x)) - Math.min(...ruedas.map(r => r.x));
    JUEGO[k] = { cerca, lejos: geometria(j.lod[1], m.esc), caja, ruedas, map, masc, sirena, mat: material(map, masc, m.largo / 2, m.ancho / 2 * 1.1, sirena, null) }; masc.colorSpace = THREE.NoColorSpace; prog?.(++n / MODELOS.length);
  }));
}

function manchaSombra() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const y = c.getContext('2d')!, im = y.createImageData(64, 64);
  for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { const u = Math.max(0, Math.abs(i - 31.5) / 31.5 - .6) / .4, v = Math.max(0, Math.abs(j - 31.5) / 31.5 - .42) / .58; im.data[(j * 64 + i) * 4 + 3] = 235 * Math.pow(1 - Math.min(1, Math.hypot(u, v)), 1.4); }
  y.putImageData(im, 0, 0); return parche(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0, transparent: true, depthWrite: false, opacity: .8, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), { clave: 'sombraCoche' });
}
const matSombra = manchaSombra(), planoSombra = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
/** Haz de los faros sobre el suelo. */
const matHaz = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d')!; for (const y of [22, 42]) { const g = x.createRadialGradient(30, y, 2, 44, y, 60); g.addColorStop(0, 'rgba(255,240,205,.9)'); g.addColorStop(1, 'rgba(255,235,190,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, y); x.lineTo(128, y - 30); x.lineTo(128, y + 30); x.fill(); }
  return parche(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), { clave: 'haz', luz: 'outgoingLight*=uLit*.9*diffuseColor.a;' });
})();
const planoHaz = new THREE.PlaneGeometry(15, 8).rotateX(-Math.PI / 2).translate(8.5, .05, 0);

/** Coche con malla propia: el que se conduce y los que ya tienen golpes. */
export class CocheVisual extends THREE.Group {
  private caja = new THREE.Group(); private ruedas: THREE.Mesh[] = []; private g: THREE.BufferGeometry | null = null; private malla: THREE.Mesh; private mat: THREE.Material; private tinte = new THREE.Vector4(); private haz: THREE.Mesh; private delante: boolean[] = [];
  constructor(readonly tipo: number, readonly color: number) {
    super(); const m = MODELOS[tipo], j = JUEGO[tipo], c = new THREE.Color(COLORES[color]); this.tinte.set(c.r, c.g, c.b, 0);
    this.mat = material(j.map, j.masc, m.largo / 2, m.ancho / 2 * 1.1, j.sirena, { tinte: this.tinte }); this.malla = new THREE.Mesh(j.caja, this.mat); this.caja.add(this.malla);
    for (const r of j.ruedas) { const q = new THREE.Mesh(r.g, this.mat); q.position.set(r.x, r.y, r.z); q.rotation.order = 'YXZ'; this.ruedas.push(q); this.delante.push(r.x > 0); this.add(q); }
    const s = new THREE.Mesh(planoSombra, matSombra); s.scale.set(m.largo * 1.22, 1, m.ancho * 1.45); s.position.y = .04; s.renderOrder = 1; this.haz = new THREE.Mesh(planoHaz, matHaz); this.haz.renderOrder = 2; this.haz.visible = false;
    this.add(this.caja, s, this.haz); this.traverse(o => { const q = o as THREE.Mesh; if (q.isMesh && q.material === this.mat) { q.castShadow = q.receiveShadow = true; } });
  }
  luces(si: boolean) { this.tinte.w = si ? 1 : 0; this.haz.visible = si && SU.uLit.value > .05; }
  quemar() { this.tinte.set(.03, .028, .026, 0); this.haz.visible = false; const d = this.propia().attributes.aD; for (let i = 0; i < d.count; i++) d.setX(i, 1); d.needsUpdate = true; }
  private propia() {                             // la primera abolladura hace una copia de la malla
    if (!this.g) { const o = JUEGO[this.tipo].caja; this.g = o.clone(); this.g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(o.attributes.position.count), 1)); this.malla.geometry = this.g; }
    return this.g;
  }
  /** Hunde la chapa. (lx,lz) = dirección del golpe vista desde el coche; f = fuerza en m/s. */
  abollar(lx: number, lz: number, f: number) {
    const m = MODELOS[this.tipo], g = this.propia(), p = g.attributes.position as THREE.BufferAttribute, o = JUEGO[this.tipo].caja.attributes.position, d = g.attributes.aD as THREE.BufferAttribute;
    const L = m.largo / 2, W = m.ancho / 2, k = 1 / Math.max(Math.abs(lx) / L, Math.abs(lz) / W, .01), cx = lx * k, cz = lz * k, cy = .55 + Math.random() * .3, R = .75 + Math.min(1.1, f * .06), hunde = Math.min(.5, f * .034), tope = .62 * Math.min(1, W);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x - cx, (y - cy) * .8, z - cz); if (q > R * 1.7) continue;
      const ox = o.getX(i), oy = o.getY(i), oz = o.getZ(i), w = Math.exp(-(q * q) / (R * R) * 1.6), az = Math.sin(ox * 23.1 + oy * 41.7) * Math.cos(oz * 31.3 + oy * 17.9), h = hunde * w * (1 + az * .55);
      let nx = x - lx * h + az * h * .25 * Math.abs(lz), ny = y + az * h * .45 - h * .12, nz = z - lz * h + az * h * .25 * Math.abs(lx); const t = Math.hypot(nx - ox, ny - oy, nz - oz); if (t > tope) { const e = tope / t; nx = ox + (nx - ox) * e; ny = oy + (ny - oy) * e; nz = oz + (nz - oz) * e; }
      p.setXYZ(i, nx, Math.max(.12, ny), nz); d.setX(i, Math.min(1, d.getX(i) + w * Math.min(.7, f * .05)));
    }
    p.needsUpdate = d.needsUpdate = true; g.deleteAttribute('normal'); g.computeVertexNormals();
  }
  animar(dt: number, avance: number, volante: number, cabeceo: number, balanceo: number) {
    const k = 1 - Math.exp(-dt * 7); this.caja.rotation.z += (cabeceo - this.caja.rotation.z) * k; this.caja.rotation.x += (balanceo - this.caja.rotation.x) * k;
    this.ruedas.forEach((r, i) => { r.rotation.z -= avance * dt / r.position.y; if (this.delante[i]) r.rotation.y = volante; });
  }
  soltar() { this.mat.dispose(); this.g?.dispose(); }
}

export interface Coche extends CocheAparcado { cuerpo: RAPIER.RigidBody | null; vida: number; v: CocheVisual | null; c: Conduccion | null; fuego: number; vx: number; vz: number; quemado: boolean }
export const nuevoCoche = (c: CocheAparcado): Coche => ({ ...c, cuerpo: null, vida: MODELOS[c.tipo].vida, v: null, c: null, fuego: 0, vx: 0, vz: 0, quemado: false });
export interface Mandos { gas: number; freno: number; giro: number; mano: boolean }

export const angulo = (q: { x: number; y: number; z: number; w: number }) => 2 * Math.atan2(q.y, q.w);
export function crearCuerpo(f: RAPIER.World, c: CocheAparcado, conductor: boolean) {
  const m = MODELOS[c.tipo], b = f.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.x, .95, c.z).setRotation({ x: 0, y: Math.sin(c.ang / 2), z: 0, w: Math.cos(c.ang / 2) })
    .enabledTranslations(true, false, true).enabledRotations(false, true, false).setCcdEnabled(conductor).setLinearDamping(conductor ? 0 : 1.6).setAngularDamping(conductor ? 0 : 2));
  // caja algo separada del suelo: así no tropieza con los bordillos
  f.createCollider(RAPIER.ColliderDesc.roundCuboid(m.largo / 2 - .15, .45, m.ancho / 2 - .15, .15).setCollisionGroups(GRUPO.coche).setMass(m.masa * (conductor ? 1 : .55)).setFriction(.15).setRestitution(.12), b); return b;
}
const CERCA = 45, MAX = 700;

/** Todos los coches del mundo menos el del jugador: aparcados, abandonados y los del tráfico. */
export class Flota {
  coches: Coche[] = []; vista = 400;
  /** Aviso de golpe fuerte en un coche: (coche, fuerza, dirección del golpe en el mundo). */
  alGolpear: ((c: Coche, f: number, dx: number, dz: number) => void) | null = null;
  private fuera = new Set<string>(); private sueltos: Coche[] = []; private mallas: THREE.InstancedMesh[][] = []; private sombras: THREE.InstancedMesh; private haces: THREE.InstancedMesh; private reloj = 0; private col = COLORES.map(c => new THREE.Color(c));
  constructor(private escena: THREE.Scene, private fisica: RAPIER.World, private terreno: Terreno) {
    const crear = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const q = new THREE.InstancedMesh(g, m, n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.frustumCulled = false; q.count = 0; escena.add(q); return q; };
    for (const j of JUEGO) this.mallas.push([j.cerca, j.lejos].map((g, i) => { const q = crear(g, j.mat, i ? MAX : 60); q.setColorAt(0, new THREE.Color()); q.instanceColor!.setUsage(THREE.DynamicDrawUsage); q.castShadow = !i; q.receiveShadow = true; return q; }));
    this.sombras = crear(planoSombra, matSombra, 300); this.sombras.renderOrder = 1; this.haces = crear(planoHaz, matHaz, 40); this.haces.renderOrder = 2;
  }
  /** Rehace la lista al cambiar las zonas cargadas, conservando los coches que ya se han movido. */
  rehacer() {
    const previos = new Map(this.coches.map(c => [c.id, c])), nuevos: Coche[] = [];
    for (const z of this.terreno.zonas.values()) for (const c of z.coches) if (!this.fuera.has(c.id)) { nuevos.push(previos.get(c.id) ?? nuevoCoche(c)); previos.delete(c.id); }
    for (const c of this.sueltos) { nuevos.push(c); previos.delete(c.id); }
    for (const c of previos.values()) this.vaciar(c);
    this.coches = nuevos;
  }
  private quitarCuerpo(c: Coche) { if (c.cuerpo) { this.fisica.removeRigidBody(c.cuerpo); c.cuerpo = null; } }
  private vaciar(c: Coche) { this.quitarCuerpo(c); if (c.v) { this.escena.remove(c.v); c.v.soltar(); c.v = null; } c.c = null; }
  cercano(x: number, z: number, max: number, vale: (c: Coche) => boolean = c => !c.quemado): Coche | null {
    let mejor: Coche | null = null, d = max;
    for (const c of this.coches) { if (Math.abs(c.x - x) > 9 || Math.abs(c.z - z) > 9 || !vale(c)) continue; const k = this.distancia(c, x, z); if (k < d) { d = k; mejor = c; } }
    return mejor;
  }
  /** Distancia al rectángulo del coche, no a su centro. */
  distancia(c: { x: number; z: number; ang: number; tipo: number }, x: number, z: number) {
    const m = MODELOS[c.tipo], dx = x - c.x, dz = z - c.z, l = dx * Math.cos(c.ang) - dz * Math.sin(c.ang), a = dx * Math.sin(c.ang) + dz * Math.cos(c.ang);
    return Math.hypot(Math.max(0, Math.abs(l) - m.largo / 2), Math.max(0, Math.abs(a) - m.ancho / 2));
  }
  /** Saca un coche de la lista y devuelve su malla propia si la tenía (con sus abolladuras). */
  sacar(c: Coche, borrar = false) { if (borrar) this.vaciar(c); else { this.quitarCuerpo(c); c.c = null; } this.fuera.add(c.id); this.coches = this.coches.filter(k => k !== c); this.sueltos = this.sueltos.filter(k => k !== c); }
  meter(c: Coche, conductor = false) {
    c.id = `s${Date.now()}${Math.random()}`; this.sueltos.push(c); this.coches.push(c);
    if (!conductor && this.sueltos.length > 26) { const v = this.sueltos.find(k => !k.c && k !== c); if (v) this.sacar(v, true); }
    c.cuerpo = crearCuerpo(this.fisica, c, conductor); c.vx = c.vz = 0;
  }
  visual(c: Coche) { if (!c.v) { c.v = new CocheVisual(c.tipo, c.color); this.escena.add(c.v); } return c.v; }
  actualizar(dt: number, x: number, z: number) {
    this.reloj -= dt;
    if (this.reloj <= 0) {
      this.reloj = .3;
      for (const c of this.coches) { const d = Math.max(Math.abs(c.x - x), Math.abs(c.z - z)); if (d < 55 && !c.cuerpo) c.cuerpo = crearCuerpo(this.fisica, c, false); else if (d > 75 && !c.c) this.quitarCuerpo(c); }
    }
    const cuenta = this.mallas.map(() => [0, 0]); let ns = 0, nh = 0; const S = this.sombras.instanceMatrix.array, lit = SU.uLit.value > .05;
    const pon = (A: ArrayLike<number> & { [n: number]: number }, i: number, c: Coche, l: number, w: number, y: number) => { const o = i * 16, cs = Math.cos(c.ang), sn = Math.sin(c.ang); A[o] = cs * l; A[o + 2] = -sn * l; A[o + 5] = 1; A[o + 8] = sn * w; A[o + 10] = cs * w; A[o + 1] = A[o + 3] = A[o + 4] = A[o + 6] = A[o + 7] = A[o + 9] = A[o + 11] = 0; A[o + 12] = c.x; A[o + 13] = y; A[o + 14] = c.z; A[o + 15] = 1; };
    for (const c of this.coches) {
      if (c.cuerpo && !c.cuerpo.isSleeping()) {
        const t = c.cuerpo.translation(); c.x = t.x; c.z = t.z; c.ang = angulo(c.cuerpo.rotation());
      }
      const d = Math.hypot(c.x - x, c.z - z);
      if (c.v) { c.v.visible = d < this.vista; c.v.position.set(c.x, 0, c.z); c.v.rotation.y = c.ang; if (c.c) { c.v.animar(dt, c.c.avance, -c.c.volante, c.c.cabeceo, c.c.balanceo); c.v.luces(true); } else c.v.luces(false); continue; }
      if (d > this.vista) continue;
      let L = d < CERCA ? 0 : 1; const q = cuenta[c.tipo], ms = this.mallas[c.tipo]; if (!L && q[0] >= 60) L = 1; if (q[L] >= ms[L].instanceMatrix.count) continue;
      const i = q[L]++, k = this.col[c.color] ?? this.col[0]; pon(ms[L].instanceMatrix.array, i, c, 1, 1, 0); const K = ms[L].instanceColor!.array; K[i * 3] = k.r + (c.c ? 4 : 0); K[i * 3 + 1] = k.g; K[i * 3 + 2] = k.b;
      const m = MODELOS[c.tipo]; if (d < 90 && ns < 300) pon(S, ns++, c, m.largo * 1.22, m.ancho * 1.45, .04); if (c.c && lit && nh < 40) pon(this.haces.instanceMatrix.array, nh++, c, 1, 1, 0);
    }
    this.mallas.forEach((ms, t) => ms.forEach((m, L) => { m.count = cuenta[t][L]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true; }));
    this.sombras.count = ns; this.sombras.instanceMatrix.needsUpdate = true; this.haces.count = nh; this.haces.visible = nh > 0; this.haces.instanceMatrix.needsUpdate = true;
  }
  /** Tras cada paso de física: detecta golpes por el cambio brusco de velocidad. */
  golpes() {
    for (const c of this.coches) {
      if (!c.cuerpo || c.cuerpo.isSleeping()) { c.vx = c.vz = 0; continue; }
      const v = c.cuerpo.linvel(), dx = v.x - c.vx, dz = v.z - c.vz, f = Math.hypot(dx, dz); c.vx = v.x; c.vz = v.z; if (f > 2.4) this.alGolpear?.(c, f, -dx / f, -dz / f);
    }
  }
}

/** Conducción arcade: la velocidad se separa en avance y derrape, y el agarre va comiéndose el derrape. */
export class Conduccion {
  volante = 0; avance = 0; deriva = 0; cabeceo = 0; balanceo = 0; golpe = 0; gx = 0; gz = 0; potencia = 1;
  private previa = { x: 0, z: 0 };
  constructor(readonly tipo: number, readonly cuerpo: RAPIER.RigidBody) { }
  paso(m: Mandos) {
    const o = MODELOS[this.tipo], b = this.cuerpo, v = b.linvel(), a = angulo(b.rotation());
    const fx = Math.cos(a), fz = -Math.sin(a), lx = Math.sin(a), lz = Math.cos(a);       // delante y derecha
    const dx = v.x - this.previa.x, dz = v.z - this.previa.z; this.golpe = Math.hypot(dx, dz); if (this.golpe > .01) { this.gx = -dx / this.golpe; this.gz = -dz / this.golpe; }   // cambio brusco = choque
    let u = v.x * fx + v.z * fz, w = v.x * lx + v.z * lz; const antes = u, vmax = o.vmax * (.5 + .5 * this.potencia);
    if (m.gas > 0) u += m.gas * o.acel * this.potencia * (u < 0 ? 2.2 : Math.max(0, 1 - (u / vmax) ** 2)) * PASO;
    if (m.freno > 0) u = u > .4 ? Math.max(0, u - 17 * m.freno * PASO) : Math.max(-9, u - 5 * m.freno * PASO);
    if (m.mano) u -= Math.sign(u) * Math.min(Math.abs(u), 7 * PASO);
    if (!m.gas && !m.freno) u -= Math.sign(u) * Math.min(Math.abs(u), (1.4 + Math.abs(u) * .045) * PASO);
    w *= Math.exp(-(m.mano ? 1.3 : o.agarre * (1 - .3 * SU.uWet.value)) * PASO);          // con lluvia agarra menos
    const tope = .62 / (1 + Math.max(0, Math.abs(u) - 3) * .075);                          // a más velocidad, menos giro
    this.volante += (m.giro * tope - this.volante) * (1 - Math.exp(-9 * PASO));
    const giro = Math.max(-2.6, Math.min(2.6, -(u / o.batalla) * Math.tan(this.volante) * (m.mano ? 1.5 : 1))), g0 = b.angvel().y;
    b.setAngvel({ x: 0, y: g0 + (giro - g0) * (1 - Math.exp(-(m.mano ? 7 : 14) * PASO)), z: 0 }, true);
    b.setLinvel({ x: fx * u + lx * w, y: 0, z: fz * u + lz * w }, true); this.previa = { x: fx * u + lx * w, z: fz * u + lz * w };
    this.avance = u; this.deriva = w; this.cabeceo = Math.max(-.05, Math.min(.05, (u - antes) / PASO * .0035)); this.balanceo = Math.max(-.07, Math.min(.07, -giro * u * .005));
  }
}
