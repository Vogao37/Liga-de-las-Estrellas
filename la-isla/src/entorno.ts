/** Árboles con hojas de Gaviota, farolas, maceteros y horizonte. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAT, SU, parche, profundidad } from './gfx';
import type { Mundo } from './tipos';
import { ALTO_ACERA, type Terreno } from './mundo';

const Y = new THREE.Vector3(0, 1, 0), MAX = 1500;
export class Entorno {
  private arboles: THREE.InstancedMesh[]; private farolas: THREE.InstancedMesh[]; private luz: THREE.InstancedMesh; private maceteros: THREE.InstancedMesh; private uLuz = { value: 0 };
  /** Sitio de cada árbol y farola cercanos, para que los coches choquen. */
  postes: { x: number; z: number; r: number }[] = [];
  constructor(escena: THREE.Scene, mundo: Mundo, hojas: THREE.Texture) {
    // terreno lejano fuera de la zona ya hecha
    const [x0, y0, x1, y1] = mundo.zona, f = new THREE.Shape([[-3e3, -3e3], [3e3, -3e3], [3e3, 3e3], [-3e3, 3e3]].map(([x, y]) => new THREE.Vector2(x, y)));
    f.holes.push(new THREE.Path([[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(([x, y]) => new THREE.Vector2(x, y))));
    const lejos = new THREE.Mesh(new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2), parche(new THREE.MeshLambertMaterial({ color: 0x98916f }), { clave: 'lejos' })); lejos.position.y = .1; escena.add(lejos);
    const mat = matArbol(hojas), crear = (g: THREE.BufferGeometry, m: THREE.Material, sombra = true) => { const q = new THREE.InstancedMesh(g, m, MAX); q.count = 0; q.frustumCulled = false; q.castShadow = sombra; q.receiveShadow = true; escena.add(q); return q; };
    this.arboles = [copa(2.2, 1.45, .95, 0x587440, 26, 1), palmera(), copa(5.2, 2.5, .5, 0x4a6a34, 34, 2), copa(2.55, 1.5, 1.02, 0x4a6b38, 34, 3)].map(g => crear(g, mat));
    const sombra = profundidad('attribute float aw;attribute vec2 uv0;varying float vAw;varying vec2 vQ;\n', 'vAw=aw;vQ=uv0;', 'uniform sampler2D uHoja;varying float vAw;varying vec2 vQ;\n', 'if(vAw>.5&&vAw<1.5&&texture2D(uHoja,vQ).a<.4)discard;', { uHoja: { value: hojas } }); for (const a of this.arboles) a.customDepthMaterial = sombra;
    this.farolas = [farola(0), farola(1), farola(2)].map(g => crear(g, matFarola()));
    this.maceteros = crear(macetero(), mat);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,205,140,1)'); g.addColorStop(.4, 'rgba(255,180,100,.4)'); g.addColorStop(1, 'rgba(255,160,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.luz = crear(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), parche(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { clave: 'charcoLuz', luz: 'outgoingLight*=uLit*.33*diffuseColor.a;' }), false); this.luz.renderOrder = 2; void this.uLuz;
  }
  plantar(t: Terreno) {
    const n = [0, 0, 0, 0], h = [0, 0, 0]; let l = 0, k = 0; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Vector3(), p = new THREE.Vector3(); this.postes = [];
    const col = new THREE.Color();
    for (const z of t.zonas.values()) {
      for (const a of z.arboles) {
        if (n[a.tipo] >= MAX) continue; const e = (a.tipo === 3 ? .95 : .85) + (a.giro * 7 % 1) * (a.tipo === 3 ? .12 : .35); this.postes.push({ x: a.x, z: a.z, r: .22 }); const i = n[a.tipo]++, m = this.arboles[a.tipo];
        m.setMatrixAt(i, M.compose(p.set(a.x, ALTO_ACERA, a.z), q.setFromAxisAngle(Y, a.giro), e3.setScalar(e))); const b = .85 + (a.giro * 13 % 1) * .35; m.setColorAt(i, col.setRGB(b, b * 1.02, b * .9));
      }
      for (const f of z.farolas) {
        if (h[f.tipo] >= MAX) continue; if (f.tipo !== 1) this.postes.push({ x: f.x, z: f.z, r: .12 }); q.setFromAxisAngle(Y, f.ang); e3.setScalar(1);
        this.farolas[f.tipo].setMatrixAt(h[f.tipo]++, M.compose(p.set(f.x, ALTO_ACERA, f.z), q, e3)); if (l < MAX) this.luz.setMatrixAt(l++, M.compose(p.set(f.x + Math.cos(f.ang) * 1.2, ALTO_ACERA + .03, f.z - Math.sin(f.ang) * 1.2), q, e3));
      }
      for (const [x, y] of z.maceteros) if (k < MAX) { this.postes.push({ x, z: y, r: .5 }); this.maceteros.setMatrixAt(k++, M.compose(p.set(x, ALTO_ACERA, y), q.setFromAxisAngle(Y, x), e3.setScalar(1))); this.maceteros.setColorAt(k - 1, col.setRGB(1, 1, 1)); }
    }
    const fin = (m: THREE.InstancedMesh, c: number) => { m.count = c; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
    this.arboles.forEach((m, i) => fin(m, n[i])); this.farolas.forEach((m, i) => fin(m, h[i])); fin(this.luz, l); fin(this.maceteros, k);
  }
  actualizar() { this.luz.visible = SU.uLit.value > .03; }
}

/** aw: 0 corteza · 1 hoja (recortada con la textura) · 2 relleno oscuro de la copa · 3 color liso. */
function matArbol(hojas: THREE.Texture) {
  const m = parche(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    clave: 'arbol', normal: true, uniformes: { uHoja: { value: hojas } }, varsV: 'attribute float aw;attribute vec2 uv0;varying float vAw;varying vec2 vQ;\n', varsF: 'uniform mediump sampler2DArray uMat;uniform sampler2D uHoja;varying float vAw;varying vec2 vQ;\n',
    vert: `vAw=aw;vQ=uv0;
     #ifdef USE_INSTANCING
     {vec3 iO=vec3(instanceMatrix[3]);float sw=(sin(uTime*1.7+iO.x*.13+iO.z*.09)+.5*sin(uTime*3.9+iO.x+transformed.y))*.007*(1.+uWet*2.5);transformed.xz+=vec2(sw,sw*.6)*transformed.y*min(aw,1.);
      if(aw>.5&&aw<1.5)transformed+=normal*.035*sin(uTime*3.1+position.x*3.+position.z*2.+iO.x);}
     #endif`,
    color: `if(vAw>.5&&vAw<1.5){vec4 h=texture2D(uHoja,vQ);if(h.a<.4)discard;vec3 lc=h.rgb;diffuseColor.rgb*=mix(vec3(dot(lc,vec3(.33))),lc,.8)*1.5+.05;}
     else if(vAw>1.5&&vAw<2.5){float n=texture2D(uNoise,vWP.xy*.9+vWP.z*.7).a;diffuseColor.rgb*=.3+.55*n;}
     else if(vAw<.5){vec4 mt=texture(uMat,vec3(atan(vWN.x,vWN.z)*.32,vWP.y*.5,${MAT.corteza}.));diffuseColor.rgb*=.3+1.4*mt.r;}`,
    luz: 'if(vAw>.5&&vAw<2.5){vec3 V=normalize(vWP-cameraPosition);float b=pow(max(dot(V,uSunDir),0.),4.);outgoingLight+=diffuseColor.rgb*uSunT*b*1.2*uDay*(1.-uCov*.6)+diffuseColor.rgb*vec3(1.,.7,.4)*uLit*.12;}',
    cambiaF: [['#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;']],
  }); return m;
}
type Pieza = [g: THREE.BufferGeometry, color: number, aw: number];
function junta(partes: Pieza[], conAO?: (x: number, y: number, z: number) => number) {
  return mergeGeometries(partes.map(([g, color, aw]) => {
    const h = g.index ? g.toNonIndexed() : g, n = h.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3), w = new Float32Array(n).fill(aw), p = h.attributes.position;
    for (let i = 0; i < n; i++) { const k = conAO && aw > .5 && aw < 2.5 ? conAO(p.getX(i), p.getY(i), p.getZ(i)) : 1; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
    h.setAttribute('color', new THREE.BufferAttribute(a, 3)); h.setAttribute('aw', new THREE.BufferAttribute(w, 1)); h.setAttribute('uv0', h.attributes.uv); h.deleteAttribute('uv'); return h;
  }))!;
}
const tronco = (h: number, a: number, b: number, color: number): Pieza => [new THREE.CylinderGeometry(a, b, h, 7, 2).translate(0, h / 2, 0), color, 0];
/** Copa redonda: relleno oscuro y tarjetas con ramas alrededor. */
function copa(alto: number, r: number, sy: number, verde: number, n: number, semilla: number) {
  let s = semilla * 7919; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, cy = alto + r * sy * .75, partes: Pieza[] = [tronco(alto + r * .4, .1 + r * .02, .15 + r * .045, 0x9c8a72)];
  partes.push([new THREE.IcosahedronGeometry(r * .8, 2).scale(1, sy, 1).translate(0, cy, 0), verde, 2]);
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), t = i * 2.39996, d = new THREE.Vector3(Math.cos(t) * q, y, Math.sin(t) * q), g = new THREE.PlaneGeometry(r * 1.35, r * 1.35), u = g.attributes.uv, k = i % 2 * .5;
    for (let j = 0; j < 4; j++) u.setXY(j, k + u.getX(j) * .5, .5 + u.getY(j) * .5);
    g.rotateZ(az() * 6.28); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().add(new THREE.Vector3(az() - .5, az() - .5, az() - .5).multiplyScalar(.7)).normalize())); g.translate(d.x * r * .84, cy + d.y * r * sy * .84, d.z * r * .84);
    const nn = g.attributes.normal; for (let j = 0; j < 4; j++) nn.setXYZ(j, d.x, d.y * .8 + .35, d.z);
    partes.push([g, verde, 1]);
  }
  return junta(partes, (_x, y) => .55 + .6 * Math.max(0, Math.min(1, (y - cy + r * sy) / (2 * r * sy))));
}
function palmera() {
  const partes: Pieza[] = [tronco(7, .17, .26, 0x8c7355), [new THREE.IcosahedronGeometry(.42, 1).scale(1, .8, 1).translate(0, 7, 0), 0x8f7a3f, 3]];
  for (let i = 0; i < 20; i++) {
    const L = 3.2, g = new THREE.PlaneGeometry(L, 1.15, 5, 2).rotateX(-Math.PI / 2), v = g.attributes.position, u = g.attributes.uv, sube = i % 3 === 0 ? 1.1 : i % 3 === 1 ? .6 : .1;
    for (let k = 0; k < v.count; k++) { const x = v.getX(k) + L / 2, z = v.getZ(k); u.setXY(k, u.getX(k), .27 + u.getY(k) * .21); v.setXYZ(k, x, sube * x - .27 * x * x - Math.abs(z) * .35, z); }
    g.computeVertexNormals(); const n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, n.getX(k) * .4, Math.abs(n.getY(k)) + .4, n.getZ(k) * .4);
    partes.push([g.rotateY(i * 2.39996).translate(0, 7.1, 0), i % 2 ? 0x5f7d40 : 0x4d6e36, 1]);
  }
  return junta(partes);
}
function macetero() {
  const p: Pieza[] = [[new THREE.CylinderGeometry(.62, .38, .55, 12).translate(0, .3, 0), 0x8d8478, 3], [new THREE.IcosahedronGeometry(.5, 2).translate(0, .92, 0), 0x4f7038, 2]];
  for (let i = 0; i < 10; i++) { const g = new THREE.PlaneGeometry(.75, .75), u = g.attributes.uv; for (let j = 0; j < 4; j++) u.setXY(j, u.getX(j) * .5, .5 + u.getY(j) * .5); const y = 1 - 2 * (i + .5) / 10, q = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(i * 2.4) * q, y, Math.sin(i * 2.4) * q); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)).translate(d.x * .46, .92 + d.y * .46, d.z * .46); p.push([g, 0x587c40, 1]); }
  return junta(p);
}
/** Farolas: 0 báculo de calle · 1 brazo en la pared · 2 la gris con campana de la Calle Real. El brazo sale hacia +x. */
function farola(tipo: number) {
  const tubo = (r: number, h: number, x: number, y: number, z = 0, r2 = r): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r2, h, 8).translate(x, y + h / 2, z), barra = (l: number, r: number, x: number, y: number) => new THREE.CylinderGeometry(r, r, l, 6).rotateZ(Math.PI / 2).translate(x + l / 2, y, 0);
  const gris = 0x6f7b7a, negro = 0x23282a, P: Pieza[] = [], campana = (x: number, y: number, c: number) => { P.push([new THREE.CylinderGeometry(.09, .3, .34, 10).translate(x, y + .17, 0), c, 3], [new THREE.CylinderGeometry(.27, .2, .1, 10).translate(x, y - .04, 0), 0xfff2d0, 4]); };
  if (tipo === 1) { P.push([barra(.85, .03, 0, 4.3), negro, 3], [new THREE.BoxGeometry(.06, .5, .16).translate(.03, 4.2, 0), negro, 3]); campana(.85, 3.85, negro); }
  else if (tipo === 2) { P.push([tubo(.075, 6.4, 0, 0, 0, .12), gris, 3], [barra(1.15, .04, 0, 6.1), gris, 3], [tubo(.17, .5, 0, 0), gris, 3]); campana(1.15, 5.6, gris); }
  else { P.push([tubo(.06, 5.2, 0, 0, 0, .1), gris, 3], [barra(1, .035, 0, 5.15), gris, 3], [new THREE.BoxGeometry(.6, .1, .24).translate(1.05, 5.1, 0), gris, 3], [new THREE.BoxGeometry(.45, .04, .18).translate(1.05, 5.03, 0), 0xfff2d0, 4]); }
  return junta(P);
}
const matFarola = () => parche(new THREE.MeshLambertMaterial({ vertexColors: true }), { clave: 'farola', varsV: 'attribute float aw;varying float vAw;\n', varsF: 'varying float vAw;\n', vert: 'vAw=aw;', luz: 'if(vAw>3.5)outgoingLight+=vec3(1.,.78,.45)*uLit*5.;' });
