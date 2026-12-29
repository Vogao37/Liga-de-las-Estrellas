/** Perros que pasean con algún vecino. Las patas se mueven en el sombreador (atributo `pata`). */
import * as THREE from 'three';
import { I16, I8, json, U16, type MallaB64 } from './datos';
import { parche, textura } from './gfx';
import type { Peaton } from './peatones';
import { uno, type Nucleo } from './nucleo';

interface Perro { m: THREE.Mesh; anda: THREE.IUniform; dueno: Peaton | null; x: number; z: number; ang: number; guau: number }
const PELO = [0xffffff, 0xe8dccb, 0xb9a894, 0x8c8580];
export class Perros {
  private lista: Perro[] = []; private espera = 0;
  constructor(private n: Nucleo, private gente: { lista: Peaton[] }) { }
  async cargar() {
    for (const id of ['perro1', 'perro2']) {
      const [j, map] = await Promise.all([json<MallaB64 & { l: string; H: number }>(`gente/${id}.json`), textura(`gente/${id}.webp`)]), g = new THREE.BufferGeometry(), p = I16(j.p);
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, v => v / 1e4), 3)); g.setAttribute('normal', new THREE.BufferAttribute(I8(j.n), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(U16(j.u), 2, true));
      g.setAttribute('pata', new THREE.BufferAttribute(I8(j.l), 1, true)); g.setIndex(new THREE.BufferAttribute(U16(j.i), 1));
      for (let k = 0; k < 2; k++) {
        const anda = { value: 0 }, m = new THREE.Mesh(g, parche(new THREE.MeshLambertMaterial({ map, color: uno(PELO) }), {
          clave: 'perro' + id, uniformes: { uAnda: anda }, varsV: 'attribute float pata;uniform float uAnda;\n', luz: 'outgoingLight+=diffuseColor.rgb*uAmb*.12;',
          vert: `if(pata!=0.){float an=sin(uAnda)*pata*.55,h=${(j.H * .44).toFixed(3)};vec2 q=vec2(transformed.y-h,transformed.z);transformed.y=h+q.x*cos(an)-q.y*sin(an);transformed.z+=q.x*sin(an);}`,
        }));
        m.scale.setScalar(1.05); m.castShadow = true; m.visible = false; this.n.escena.add(m); this.lista.push({ m, anda, dueno: null, x: 0, z: 0, ang: 0, guau: 5 });
      }
    }
  }
  actualizar(dt: number) {
    this.espera -= dt; const yo = this.n.yo;
    for (const d of this.lista) {
      let p = d.dueno;
      if (p && (!this.gente.lista.includes(p) || p.ko)) { d.dueno = p = null; d.m.visible = false; }
      if (!p) {
        if (this.espera > 0) continue; this.espera = 1.5;
        p = this.gente.lista.find(q => q.estado === 'anda' && !q.fijo && !this.lista.some(o => o.dueno === q) && (Math.hypot(q.f.x - yo.x, q.f.z - yo.z) > 32 || !this.n.seVe(q.f.x, q.f.z))) ?? null;
        if (!p) continue; d.dueno = p; d.x = p.f.x + Math.sin(p.f.a) * .7; d.z = p.f.z + Math.cos(p.f.a) * .7; d.ang = p.f.a; d.m.visible = true;
      }
      // trota hasta su sitio, a la derecha y un poco por delante del dueño
      const mx = p.f.x + Math.cos(p.f.a) * .55 + Math.sin(p.f.a) * .65, mz = p.f.z - Math.sin(p.f.a) * .55 + Math.cos(p.f.a) * .65, dx = mx - d.x, dz = mz - d.z, l = Math.hypot(dx, dz), v = l < .12 ? 0 : Math.min(7, l * 3 + .4);
      if (v) { const a = Math.atan2(-dz, dx), g = Math.atan2(Math.sin(a - d.ang), Math.cos(a - d.ang)); d.ang += g * Math.min(1, dt * 8); d.x += dx / l * Math.min(l, v * dt); d.z += dz / l * Math.min(l, v * dt); }
      d.anda.value += v * dt * 8; d.m.position.set(d.x, this.n.terreno.altura(d.x, d.z), d.z); d.m.rotation.y = d.ang + Math.PI / 2;
      if ((d.guau -= dt) < 0) { d.guau = 9 + Math.random() * 20; if (Math.hypot(d.x - yo.x, d.z - yo.z) < 25) this.n.sonido.ladrido(d.x, d.z); }
    }
  }
  get visibles() { return this.lista.filter(d => d.dueno).map(d => [d.x, d.z, d.ang]); }
}
