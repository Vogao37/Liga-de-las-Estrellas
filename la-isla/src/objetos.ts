/** Cosas que se recogen (armas, munición, botiquines) y columnas de luz que marcan destinos. */
import * as THREE from 'three';
import { ARMAS, matArma, modeloArma } from './armas';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { parche } from './gfx';
import type { Marca } from './mapa';
interface Cosa { x: number; z: number; tipo: number; malla: THREE.Group; t: number }
/** Dónde está cada cosa (x este, y norte; se ajusta a la calle más cercana). Tipo: 1–3 arma, 4 botiquín. */
const SITIOS: [number, number, number][] = [[520, 235, 2], [-98, 90, 3], [-136, -150, 4], [150, 150, 4], [560, 480, 4], [-250, 215, 1], [-500, -680, 2], [690, 370, 3], [-640, -60, 4], [-160, 330, 1], [30, 20, 4], [-8, 325, 4], [800, 100, 1], [-1040, -230, 3], [-1190, -530, 4], [465, 425, 1]];
export class Objetos {
  private cosas: Cosa[] = []; private col: THREE.Mesh; private aro: THREE.Mesh; meta: { x: number; z: number; r: number } | null = null; private columnas: THREE.Mesh[] = []; puntos: { x: number; z: number }[] = [];
  constructor(private escena: THREE.Scene, sitio: (x: number, y: number) => { x: number; y: number } | null) {
    const m = matArma(), cruz = mergeGeometries([new THREE.BoxGeometry(.5, .34, .2), new THREE.BoxGeometry(.24, .07, .22), new THREE.BoxGeometry(.07, .24, .22)].map((g, i) => { const n = g.attributes.position.count, c = new THREE.Color(i ? 0xd6402b : 0xffffff); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n * 3 }, (_, k) => [c.r, c.g, c.b][k % 3])), 3)); return g; }))!;
    const disco = new THREE.RingGeometry(.42, .55, 24).rotateX(-Math.PI / 2), md = [0xffc53d, 0x57c75e].map(c => parche(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .8, depthWrite: false }), { clave: 'aro' }));
    for (const [x, y, tipo] of SITIOS) { const p = sitio(x, y); if (!p) continue; const g = new THREE.Group(), q = new THREE.Mesh(tipo < 4 ? modeloArma(tipo) : cruz, m), a = new THREE.Mesh(disco, md[tipo < 4 ? 0 : 1]); if (tipo < 4) q.scale.setScalar(1.7); q.position.y = .95; a.position.y = .16; g.add(q, a); g.position.set(p.x, 0, -p.y); g.visible = false; escena.add(g); this.cosas.push({ x: p.x, z: -p.y, tipo, malla: g, t: 0 }); }
    this.col = this.columna(0xffc53d); this.aro = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 40).rotateX(-Math.PI / 2), md[0]); this.aro.visible = false; escena.add(this.aro);
    for (let i = 0; i < 6; i++) this.columnas.push(this.columna(0x4fb3ff));
  }
  private columna(color: number) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, .5, 0), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'varying float h;void main(){h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying float h;void main(){gl_FragColor=vec4(c,pow(1.-h,2.2)*.3);}' }));
    m.visible = false; m.renderOrder = 18; this.escena.add(m); return m;
  }
  marcas(): Marca[] { return this.cosas.filter(c => c.t <= 0).map(c => ({ x: c.x, y: -c.z, letra: c.tipo < 4 ? 'A' : '+', color: c.tipo < 4 ? '#5b4a34' : '#2f8a45', n: c.tipo < 4 ? ARMAS[c.tipo].n : 'Botiquín' })); }
  actualizar(dt: number, t: number, x: number, z: number, aPie: boolean, coger: (tipo: number) => boolean) {
    for (const c of this.cosas) { if (c.t > 0) c.t -= dt; const d = Math.hypot(c.x - x, c.z - z); c.malla.visible = c.t <= 0 && d < 140; if (!c.malla.visible) continue; c.malla.children[0].rotation.y = t * 1.6; c.malla.children[0].position.y = .95 + Math.sin(t * 2.2) * .08; if (d < 1.3 && aPie && coger(c.tipo)) c.t = 120; }
    const m = this.meta; this.col.visible = this.aro.visible = !!m; if (m) { const k = 1 + Math.sin(t * 3) * .04; this.col.position.set(m.x, .1, m.z); this.col.scale.set(m.r * k, 9, m.r * k); this.aro.position.set(m.x, .17, m.z); this.aro.scale.setScalar(m.r * k); }
    this.columnas.forEach((c, i) => { const p = this.puntos[i]; c.visible = !!p && !m; if (p) { c.position.set(p.x, .1, p.z); c.scale.set(1.6, 6, 1.6); } });
  }
}
