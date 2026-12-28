/** Modelos de coche propios (sin marcas), coches aparcados y conducción arcade. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RAPIER, GRUPO, PASO } from './fisica';
import type { CocheAparcado, Terreno } from './mundo';

export interface Modelo {
  nombre: string; largo: number; ancho: number; alto: number; rueda: number; ejes: [number, number];
  /** Perfil lateral de la carrocería y de la cabina, en metros desde el centro. */
  cuerpo: [number, number][]; cabina: [number, number][];
  vmax: number; acel: number; agarre: number;
}
export const MODELOS: Modelo[] = [
  { nombre: 'Levante 1.2', largo: 3.9, ancho: 1.72, alto: 1.5, rueda: .31, ejes: [1.2, -1.22], vmax: 38, acel: 7.5, agarre: 7,
    cuerpo: [[-1.93, .3], [-1.95, .72], [-1.85, .98], [.78, .98], [1.6, .84], [1.92, .66], [1.95, .3]],
    cabina: [[-1.84, .96], [-1.52, 1.44], [-1.2, 1.5], [.02, 1.48], [.86, .96]] },
  { nombre: 'Caleta GT', largo: 4.6, ancho: 1.82, alto: 1.42, rueda: .33, ejes: [1.4, -1.38], vmax: 50, acel: 10, agarre: 8,
    cuerpo: [[-2.26, .3], [-2.3, .74], [-2.18, .97], [.95, .95], [1.95, .82], [2.26, .62], [2.3, .3]],
    cabina: [[-1.72, .95], [-1.08, 1.36], [-.7, 1.42], [.12, 1.4], [1.08, .94]] },
  { nombre: 'Salinera', largo: 4.5, ancho: 1.86, alto: 1.7, rueda: .37, ejes: [1.36, -1.34], vmax: 42, acel: 8, agarre: 6.4,
    cuerpo: [[-2.2, .38], [-2.25, .85], [-2.18, 1.1], [.95, 1.1], [1.85, 1], [2.2, .8], [2.25, .38]],
    cabina: [[-2.12, 1.08], [-1.86, 1.62], [-1.5, 1.7], [.1, 1.68], [.98, 1.08]] },
  { nombre: 'Estero', largo: 4.8, ancho: 1.9, alto: 2.05, rueda: .34, ejes: [1.55, -1.45], vmax: 34, acel: 6, agarre: 5.6,
    cuerpo: [[-2.36, .34], [-2.4, 1.2], [-2.38, 1.98], [.2, 2.03], [.62, 1.98], [1.42, 1.16], [2.3, .92], [2.4, .34]],
    cabina: [[.3, 1.15], [.32, 1.88], [.64, 1.88], [1.36, 1.15]] },
];
export const COLORES = [0xf2f2ef, 0xf2f2ef, 0xbfc4c7, 0x8e9599, 0x2a2e33, 0x1d2230, 0xb3261e, 0x1f4e8c, 0x2f7f8a, 0xe2b13c, 0x5d7350, 0x7a2e35];

type Pintada = THREE.BufferGeometry;
function pintar(g: THREE.BufferGeometry, color: number): Pintada {
  const h = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color), n = h.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  h.setAttribute('color', new THREE.BufferAttribute(a, 3)); h.deleteAttribute('uv');
  return h;
}
function perfil(p: [number, number][], ancho: number, bisel: number) {
  const f = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(f, { depth: ancho - bisel * 2, bevelEnabled: true, bevelSize: bisel * .55, bevelThickness: bisel, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(ancho - bisel * 2) / 2);
  return g;
}
const caja = (x: number, y: number, z: number, a: number, b: number, c: number, color: number) => pintar(new THREE.BoxGeometry(a, b, c).translate(x, y, z), color);
function rueda(r: number) {
  return mergeGeometries([
    pintar(new THREE.CylinderGeometry(r, r, .22, 16).rotateX(Math.PI / 2), 0x17181a),
    pintar(new THREE.CylinderGeometry(r * .62, r * .62, .235, 10).rotateX(Math.PI / 2), 0xb9bdc0),
    pintar(new THREE.BoxGeometry(r * 1.1, .07, .245), 0x6d7276), pintar(new THREE.BoxGeometry(.07, r * 1.1, .245), 0x6d7276),
  ])!;
}
/** Dos geometrías por modelo: la pintura (se tiñe) y el resto. */
function construir(m: Modelo) {
  const furgon = m.nombre === 'Estero', A = m.ancho, L = m.largo / 2;
  // la cabina se estrecha hacia el techo
  const cristal = perfil(m.cabina, furgon ? A - .1 : A - .16, .05), q = cristal.attributes.position;
  const y0 = m.cabina[0][1], y1 = Math.max(...m.cabina.map(c => c[1]));
  if (!furgon) for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) * (1 - .2 * Math.max(0, (q.getY(i) - y0) / (y1 - y0))));
  if (furgon) cristal.scale(1.012, 1, 1.09);
  cristal.computeVertexNormals();
  const techoX = m.cabina.filter(c => c[1] > y1 - .1).map(c => c[0]), tx0 = Math.min(...techoX), tx1 = Math.max(...techoX);
  const pintura = [pintar(perfil(m.cuerpo, A, .1), 0xffffff)];
  if (!furgon) {
    pintura.push(caja((tx0 + tx1) / 2, y1 + .015, 0, tx1 - tx0 + .1, .06, A * .74, 0xffffff));
    const px = (tx0 + tx1) / 2 - .1;                                    // montante central
    pintura.push(caja(px, (y0 + y1) / 2, 0, .09, y1 - y0, A * .87, 0xffffff));
  }
  const resto = [
    pintar(cristal, 0x1c262d),
    caja(0, .3, 0, m.largo * .93, .16, A * .93, 0x1b1c1e),
    caja(L - .02, .42, 0, .14, .2, A * .9, 0x26282b), caja(-L + .02, .42, 0, .14, .2, A * .9, 0x26282b),
    caja(L + .055, .43, 0, .02, .11, .46, 0xf4f4f0), caja(-L - .055, .56, 0, .02, .11, .46, 0xf4f4f0),
    ...[-1, 1].flatMap(s => [
      caja(L - .1, .68, s * (A / 2 - .27), .2, .13, .36, 0xfff6d8), caja(-L + .02, .78, s * (A / 2 - .24), .16, .17, .3, 0xb81414),
      caja(.72, y0 + .06, s * (A / 2 + .06), .12, .12, .2, 0x222426), caja(-.25, .8, s * (A / 2 + .005), .2, .035, .02, 0x33363a),
    ]),
  ];
  const ruedas = m.ejes.flatMap(x => [-1, 1].map(s => rueda(m.rueda).translate(x, m.rueda, s * (A / 2 - .1))));
  return { pintura: mergeGeometries(pintura)!, resto: mergeGeometries(resto)!, conRuedas: mergeGeometries([...resto, ...ruedas])! };
}
/** Versión de lejos: silueta sencilla, unos 60 triángulos. */
function lejano(m: Modelo) {
  const [y0, y1] = [m.cabina[0][1], Math.max(...m.cabina.map(c => c[1]))], xs = m.cabina.map(c => c[0]), a = Math.min(...xs), b = Math.max(...xs);
  const cab = new THREE.BoxGeometry(b - a, y1 - y0, m.ancho * .84).translate((a + b) / 2, (y0 + y1) / 2, 0), q = cab.attributes.position;
  for (let i = 0; i < q.count; i++) if (q.getY(i) > (y0 + y1) / 2) { const x = q.getX(i); q.setX(i, x + (x > (a + b) / 2 ? -.7 : .3)); q.setZ(i, q.getZ(i) * .85); }
  cab.computeVertexNormals();
  const furgon = m.nombre === 'Estero', cuerpo = caja(0, (.3 + y0) / 2 + .02, 0, m.largo, y0 - .3, m.ancho, 0xffffff);
  const pintura = [cuerpo, ...(furgon ? [caja(-.9, 1.5, 0, 2.9, 1, m.ancho, 0xffffff)] : [caja((a + b) / 2 - .2, y1 + .01, 0, (b - a) * .6, .04, m.ancho * .7, 0xffffff)])];
  return { pintura: mergeGeometries(pintura)!, resto: mergeGeometries([pintar(cab, 0x1c262d), ...m.ejes.map(x => caja(x, m.rueda, 0, m.rueda * 1.9, m.rueda * 1.9, m.ancho + .02, 0x17181a))])! };
}
const GEO = MODELOS.map(construir), LEJOS = MODELOS.map(lejano), CERCA = 45;
const matPintura = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x555555 });
const matResto = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 50, specular: 0x333333 });

function manchaSombra() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const x = c.getContext('2d')!; x.filter = 'blur(4px)'; x.fillStyle = '#000'; x.fillRect(7, 6, 50, 20);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}
export const matSombra = manchaSombra();
const planoSombra = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** Coche que conduce el jugador: ruedas que giran y carrocería que se inclina. */
export class CocheVisual extends THREE.Group {
  private caja = new THREE.Group(); private ruedas: THREE.Mesh[] = [];
  constructor(readonly tipo: number, readonly color: number) {
    super();
    const m = MODELOS[tipo], pint = matPintura.clone(); pint.color.setHex(COLORES[color]);
    this.caja.add(new THREE.Mesh(GEO[tipo].pintura, pint), new THREE.Mesh(GEO[tipo].resto, matResto));
    const g = rueda(m.rueda);
    for (const x of m.ejes) for (const s of [-1, 1]) {
      const r = new THREE.Mesh(g, matResto); r.position.set(x, m.rueda, s * (m.ancho / 2 - .1)); r.rotation.order = 'YXZ';
      this.ruedas.push(r); this.add(r);
    }
    const s = new THREE.Mesh(planoSombra, matSombra); s.scale.set(m.largo * 1.18, 1, m.ancho * 1.35); s.position.y = .04; s.renderOrder = 1;
    this.add(this.caja, s);
    this.traverse(o => { if (o !== s) o.castShadow = true; });
  }
  animar(dt: number, avance: number, volante: number, cabeceo: number, balanceo: number) {
    const k = 1 - Math.exp(-dt * 7);
    this.caja.rotation.z += (cabeceo - this.caja.rotation.z) * k; this.caja.rotation.x += (balanceo - this.caja.rotation.x) * k;
    this.ruedas.forEach((r, i) => { r.rotation.z -= avance * dt / MODELOS[this.tipo].rueda; if (i < 2) r.rotation.y = volante; });
  }
  soltar() { ((this.caja.children[0] as THREE.Mesh).material as THREE.Material).dispose(); this.ruedas[0].geometry.dispose(); }
}

export interface Coche extends CocheAparcado { cuerpo: RAPIER.RigidBody | null }
export interface Mandos { gas: number; freno: number; giro: number; mano: boolean }

const eje = new THREE.Vector3(0, 1, 0), QUAT = new THREE.Quaternion(), M4 = new THREE.Matrix4(), P = new THREE.Vector3(), UNO = new THREE.Vector3(1, 1, 1), COL = new THREE.Color();
export function crearCuerpo(f: RAPIER.World, c: CocheAparcado, conductor: boolean) {
  const m = MODELOS[c.tipo];
  QUAT.setFromAxisAngle(eje, c.ang);
  const b = f.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.x, .95, c.z).setRotation(QUAT)
    .enabledTranslations(true, false, true).enabledRotations(false, true, false).setCcdEnabled(conductor)
    .setLinearDamping(conductor ? 0 : 1.6).setAngularDamping(conductor ? 0 : 2));
  // caja algo separada del suelo: así no tropieza con los bordillos
  f.createCollider(RAPIER.ColliderDesc.roundCuboid(m.largo / 2 - .15, .45, m.ancho / 2 - .15, .15).setCollisionGroups(GRUPO.coche)
    .setMass((m.nombre === 'Estero' ? 1700 : 1200) * (conductor ? 1 : .55)).setFriction(.15).setRestitution(.12), b);
  return b;
}
export const angulo = (q: { x: number; y: number; z: number; w: number }) => 2 * Math.atan2(q.y, q.w);

/** Todos los coches aparcados: se dibujan por instancias y solo los cercanos tienen física. */
export class Flota {
  coches: Coche[] = [];
  private robados = new Set<string>();
  private sueltos: Coche[] = [];                // los que ha dejado el jugador por ahí
  private mallas: { p: THREE.InstancedMesh; r: THREE.InstancedMesh }[] = []; private sombras: THREE.InstancedMesh;
  private reloj = 0; private n = 0; private sucio = true; private px = 1e9; private pz = 0;
  constructor(escena: THREE.Scene, private fisica: RAPIER.World, private terreno: Terreno) {
    const MAX = 900;
    // primero los modelos de cerca y después los de lejos
    for (const [a, b, sombra] of [...GEO.map(g => [g.pintura, g.conRuedas, true] as const), ...LEJOS.map(g => [g.pintura, g.resto, false] as const)]) {
      const p = new THREE.InstancedMesh(a, matPintura, MAX), r = new THREE.InstancedMesh(b, matResto, MAX);
      for (const x of [p, r]) { x.frustumCulled = false; x.count = 0; x.castShadow = sombra; escena.add(x); }
      p.setColorAt(0, COL.setHex(0xffffff)); this.mallas.push({ p, r });
    }
    this.sombras = new THREE.InstancedMesh(planoSombra, matSombra, MAX * 2); this.sombras.frustumCulled = false; this.sombras.renderOrder = 1; escena.add(this.sombras);
  }
  /** Rehace la lista al cambiar las zonas cargadas, conservando los coches que ya se han movido. */
  rehacer() {
    const previos = new Map(this.coches.map(c => [c.id, c]));
    const nuevos: Coche[] = [];
    for (const z of this.terreno.zonas.values()) for (const c of z.coches) if (!this.robados.has(c.id)) {
      nuevos.push(previos.get(c.id) ?? { ...c, cuerpo: null }); previos.delete(c.id);
    }
    for (const c of this.sueltos) { nuevos.push(c); previos.delete(c.id); }
    for (const c of previos.values()) this.quitarCuerpo(c);
    this.coches = nuevos; this.sucio = true;
  }
  private quitarCuerpo(c: Coche) { if (c.cuerpo) { this.fisica.removeRigidBody(c.cuerpo); c.cuerpo = null; } }
  cercano(x: number, z: number, max: number): Coche | null {
    let mejor: Coche | null = null, d = max;
    for (const c of this.coches) {
      if (Math.abs(c.x - x) > 6 || Math.abs(c.z - z) > 6) continue;
      // distancia al rectángulo del coche, no a su centro
      const m = MODELOS[c.tipo], dx = x - c.x, dz = z - c.z, l = dx * Math.cos(c.ang) - dz * Math.sin(c.ang), a = dx * Math.sin(c.ang) + dz * Math.cos(c.ang);
      const k = Math.hypot(Math.max(0, Math.abs(l) - m.largo / 2), Math.max(0, Math.abs(a) - m.ancho / 2));
      if (k < d) { d = k; mejor = c; }
    }
    return mejor;
  }
  sacar(c: Coche) {
    this.quitarCuerpo(c); this.robados.add(c.id); this.coches = this.coches.filter(k => k !== c); this.sueltos = this.sueltos.filter(k => k !== c); this.sucio = true;
  }
  dejar(c: CocheAparcado) {
    const k: Coche = { ...c, id: `s${Date.now()}`, cuerpo: null };
    this.sueltos.push(k); this.coches.push(k);
    if (this.sueltos.length > 12) { const v = this.sueltos.shift()!; this.quitarCuerpo(v); this.coches = this.coches.filter(x => x !== v); }
    k.cuerpo = crearCuerpo(this.fisica, k, false); this.sucio = true;
  }
  actualizar(dt: number, x: number, z: number) {
    this.reloj -= dt;
    if (this.reloj <= 0) {
      this.reloj = .3;
      for (const c of this.coches) {
        const d = Math.max(Math.abs(c.x - x), Math.abs(c.z - z));
        if (d < 55 && !c.cuerpo) c.cuerpo = crearCuerpo(this.fisica, c, false); else if (d > 75) this.quitarCuerpo(c);
      }
    }
    for (const c of this.coches) if (c.cuerpo && !c.cuerpo.isSleeping()) {
      const t = c.cuerpo.translation(), a = angulo(c.cuerpo.rotation());
      if (Math.abs(t.x - c.x) + Math.abs(t.z - c.z) + Math.abs(a - c.ang) > .002) { c.x = t.x; c.z = t.z; c.ang = a; this.sucio = true; }
    }
    if (Math.abs(x - this.px) + Math.abs(z - this.pz) > 8) { this.px = x; this.pz = z; this.sucio = true; }     // cambia qué coches se ven con detalle
    if (this.sucio) this.dibujar();
  }
  private dibujar() {
    this.sucio = false; this.n = 0;
    const cuenta = this.mallas.map(() => 0);
    for (const c of this.coches) {
      const cerca = Math.hypot(c.x - this.px, c.z - this.pz) < CERCA, q = c.tipo + (cerca ? 0 : MODELOS.length), k = cuenta[q], m = this.mallas[q]; if (k >= 900) continue;
      M4.compose(P.set(c.x, 0, c.z), QUAT.setFromAxisAngle(eje, c.ang), UNO);
      m.p.setMatrixAt(k, M4); m.r.setMatrixAt(k, M4); m.p.setColorAt(k, COL.setHex(COLORES[c.color])); cuenta[q]++; if (!cerca) continue;
      const o = MODELOS[c.tipo]; P.y = .04; M4.compose(P, QUAT, new THREE.Vector3(o.largo * 1.18, 1, o.ancho * 1.35)); this.sombras.setMatrixAt(this.n++, M4);
    }
    this.mallas.forEach((m, i) => { m.p.count = m.r.count = cuenta[i]; m.p.instanceMatrix.needsUpdate = m.r.instanceMatrix.needsUpdate = true; m.p.instanceColor!.needsUpdate = true; });
    this.sombras.count = this.n; this.sombras.instanceMatrix.needsUpdate = true;
  }
}

/** Conducción arcade: la velocidad se separa en avance y derrape, y el agarre va comiéndose el derrape. */
export class Conduccion {
  volante = 0; avance = 0; deriva = 0; cabeceo = 0; balanceo = 0; golpe = 0;
  private previa = { x: 0, z: 0 };
  constructor(readonly tipo: number, readonly cuerpo: RAPIER.RigidBody) { }
  paso(m: Mandos) {
    const o = MODELOS[this.tipo], b = this.cuerpo, v = b.linvel(), a = angulo(b.rotation());
    const fx = Math.cos(a), fz = -Math.sin(a), lx = Math.sin(a), lz = Math.cos(a);       // delante y derecha
    this.golpe = Math.hypot(v.x - this.previa.x, v.z - this.previa.z);                    // cambio brusco = choque
    let u = v.x * fx + v.z * fz, w = v.x * lx + v.z * lz;
    const antes = u;
    if (m.gas > 0) u += m.gas * o.acel * (u < 0 ? 2.2 : Math.max(0, 1 - (u / o.vmax) ** 2)) * PASO;
    if (m.freno > 0) u = u > .4 ? Math.max(0, u - 17 * m.freno * PASO) : Math.max(-9, u - 5 * m.freno * PASO);
    if (m.mano) u -= Math.sign(u) * Math.min(Math.abs(u), 7 * PASO);
    if (!m.gas && !m.freno) u -= Math.sign(u) * Math.min(Math.abs(u), (1.4 + Math.abs(u) * .045) * PASO);
    const agarre = m.mano ? 1.3 : o.agarre;
    w *= Math.exp(-agarre * PASO);
    // a más velocidad, menos giro de volante
    const tope = .62 / (1 + Math.max(0, Math.abs(u) - 3) * .075);
    this.volante += (m.giro * tope - this.volante) * (1 - Math.exp(-9 * PASO));
    let giro = -(u / 2.6) * Math.tan(this.volante) * (m.mano ? 1.5 : 1);
    giro = Math.max(-2.6, Math.min(2.6, giro));
    const g0 = b.angvel().y;
    b.setAngvel({ x: 0, y: g0 + (giro - g0) * (1 - Math.exp(-(m.mano ? 7 : 14) * PASO)), z: 0 }, true);
    b.setLinvel({ x: fx * u + lx * w, y: 0, z: fz * u + lz * w }, true);
    this.previa = { x: fx * u + lx * w, z: fz * u + lz * w };
    this.avance = u; this.deriva = w;
    this.cabeceo = Math.max(-.05, Math.min(.05, (u - antes) / PASO * .0035)); this.balanceo = Math.max(-.07, Math.min(.07, -giro * u * .005));
  }
}
