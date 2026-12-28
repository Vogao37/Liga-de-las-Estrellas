/** Cielo, luz, horizonte y árboles. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Mundo } from './tipos';
import { ALTO_ACERA, type Terreno } from './mundo';

const HORIZONTE = 0xcfe6ee;
export class Entorno {
  sol = new THREE.DirectionalLight(0xfff0d2, 2.7); private cielo: THREE.Mesh; private dir = new THREE.Vector3(-.5, .74, .52).normalize();
  private arboles: THREE.InstancedMesh[]; niebla = new THREE.Fog(HORIZONTE, 100, 500);
  constructor(private escena: THREE.Scene, mundo: Mundo) {
    escena.fog = this.niebla; escena.add(new THREE.HemisphereLight(0xdcefff, 0xb59a78, 1.75), this.sol, this.sol.target);
    this.cielo = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sol: { value: this.dir } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sol;
        float r(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(r(i),r(i+vec2(1,0)),f.x),mix(r(i+vec2(0,1)),r(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec3 v=normalize(d); float h=max(v.y,0.);
          vec3 c=mix(vec3(.62,.79,.855),vec3(.10,.34,.66),pow(h,.55));
          vec2 q=v.xz/(h+.12)*1.3; float nu=smoothstep(.52,.85,n(q)*.6+n(q*2.3)*.28+n(q*5.)*.12)*smoothstep(.02,.25,h);
          c=mix(c,vec3(.93,.95,.96),nu*.55); float s=max(dot(v,sol),0.); c+=vec3(1.,.8,.5)*(pow(s,900.)*3.+pow(s,18.)*.16);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    }));
    this.cielo.renderOrder = -1; this.cielo.frustumCulled = false; escena.add(this.cielo);
    // terreno lejano fuera de la zona ya hecha
    const [x0, y0, x1, y1] = mundo.zona, f = new THREE.Shape([[-9e3, -9e3], [9e3, -9e3], [9e3, 9e3], [-9e3, 9e3]].map(([x, y]) => new THREE.Vector2(x, y)));
    f.holes.push(new THREE.Path([[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(([x, y]) => new THREE.Vector2(x, y))));
    const lejos = new THREE.Mesh(new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9c9468 })); lejos.position.y = .1; escena.add(lejos);
    const c = this.sol.shadow.camera; c.left = c.bottom = -60; c.right = c.top = 60; c.near = 10; c.far = 260; this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.bias = -.0006; this.sol.shadow.normalBias = .06;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true });
    this.arboles = [naranjo(), palmera(), pino()].map(g => { const m = new THREE.InstancedMesh(g, mat, 1500); m.count = 0; m.frustumCulled = false; m.castShadow = true; escena.add(m); return m; });
  }
  plantar(t: Terreno) {
    const n = [0, 0, 0], M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    for (const z of t.zonas.values()) for (const a of z.arboles) {
      if (n[a.tipo] >= 1500) continue; const e = .85 + (a.giro % 1) * .35;
      this.arboles[a.tipo].setMatrixAt(n[a.tipo]++, M.compose(new THREE.Vector3(a.x, ALTO_ACERA, a.z), q.setFromAxisAngle(Y, a.giro), new THREE.Vector3(e, e, e)));
    }
    this.arboles.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; });
  }
  actualizar(foco: THREE.Vector3, vista: number) {
    this.niebla.near = vista * .45; this.niebla.far = vista * 1.05;
    const p = 120 / 2048 * 4, x = Math.round(foco.x / p) * p, z = Math.round(foco.z / p) * p;      // a saltos, para que la sombra no tiemble
    this.sol.target.position.set(x, 0, z); this.sol.position.set(x, 0, z).addScaledVector(this.dir, 130);
  }
}
const pinta = (g: THREE.BufferGeometry, color: number) => {
  const h = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color), p = h.attributes.position, a = new Float32Array(p.count * 3);
  g.computeBoundingBox(); const b = g.boundingBox!;
  for (let i = 0; i < p.count; i++) { const k = .68 + .42 * (p.getY(i) - b.min.y) / (b.max.y - b.min.y || 1); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
  h.setAttribute('color', new THREE.BufferAttribute(a, 3)); h.deleteAttribute('uv'); return h;
};
const bola = (r: number, x: number, y: number, z: number, sy: number, color: number) => pinta(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), color);
const tronco = (h: number, a: number, b: number, color: number) => pinta(new THREE.CylinderGeometry(a, b, h, 7).translate(0, h / 2, 0), color);
const naranjo = () => mergeGeometries([tronco(2.1, .09, .13, 0x6d543c), bola(1.25, 0, 2.95, 0, .9, 0x3f7a35), bola(.8, .65, 2.6, .35, .85, 0x4a8a3c), bola(.75, -.55, 2.7, -.5, .9, 0x37702f)])!;
const pino = () => mergeGeometries([tronco(5.4, .16, .27, 0x7a583e), bola(2.5, 0, 6, 0, .42, 0x40682f), bola(1.7, 1.3, 5.8, .8, .45, 0x4a7536), bola(1.6, -1.2, 5.9, -.9, .45, 0x3b612b)])!;
function palmera() {
  const p = [tronco(7, .17, .25, 0x8c7355), bola(.42, 0, 7, 0, .8, 0x8f7a3f)];
  for (let i = 0; i < 13; i++) {
    const g = new THREE.PlaneGeometry(3, .62, 5, 2).rotateX(-Math.PI / 2), v = g.attributes.position;
    for (let k = 0; k < v.count; k++) { const x = v.getX(k) + 1.5, z = v.getZ(k); v.setXYZ(k, x, (i % 2 ? .75 : .3) * x - .27 * x * x - Math.abs(z) * .7, z * (1 - x / 3.3) * 1.3); }
    p.push(pinta(g.rotateY(i * Math.PI * 2 / 13).translate(0, 7.1, 0), i % 2 ? 0x5e8f3e : 0x4b7b33));
  }
  return mergeGeometries(p)!;
}
