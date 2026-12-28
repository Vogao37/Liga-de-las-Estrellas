/** Personaje a pie: modelo articulado propio y movimiento con colisiones. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RAPIER, GRUPO, PASO } from './fisica';

const PIEL = 0xc98d68, CAMISA = 0xf3efe4, PANTALON = 0x2f4a63, PELO = 0x2a1d17, ZAPATO = 0xf5f5f2, RAYA = 0xc2412d;
function pieza(partes: [THREE.BufferGeometry, number][]) {
  return mergeGeometries(partes.map(([g, color]) => {
    const h = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color), a = new Float32Array(h.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    h.setAttribute('color', new THREE.BufferAttribute(a, 3)); h.deleteAttribute('uv'); return h;
  }))!;
}
const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 4, 10);

export class Muneco extends THREE.Group {
  private torso = new THREE.Group(); private piernas: THREE.Group[] = []; private rodillas: THREE.Group[] = []; private brazos: THREE.Group[] = []; private codos: THREE.Group[] = [];
  private fase = 0; private brio = 0;
  constructor() {
    super();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const m = (g: THREE.BufferGeometry) => { const x = new THREE.Mesh(g, mat); x.castShadow = true; return x; };
    this.torso.position.y = .93;
    this.torso.add(m(pieza([
      [cap(.165, .3).scale(.82, 1, 1.12).translate(0, .3, 0), CAMISA], [cap(.15, .06).scale(.85, 1, 1.1).translate(0, .02, 0), PANTALON],
      [new THREE.CylinderGeometry(.167, .167, .05, 12).scale(.84, 1, 1.13).translate(0, .33, 0), RAYA],
      [new THREE.CylinderGeometry(.055, .065, .12, 8).translate(.01, .57, 0), PIEL], [new THREE.SphereGeometry(.112, 14, 12).scale(1, 1.18, .92).translate(.02, .72, 0), PIEL],
      [new THREE.SphereGeometry(.122, 14, 9, 0, Math.PI * 2, 0, Math.PI * .52).scale(1.02, 1.1, .97).rotateZ(.35).translate(.005, .745, 0), PELO],
      [new THREE.BoxGeometry(.035, .04, .03).translate(.135, .71, 0), PIEL],
      [new THREE.BoxGeometry(.02, .02, .025).translate(.122, .745, .04), 0x1a1a1a], [new THREE.BoxGeometry(.02, .02, .025).translate(.122, .745, -.04), 0x1a1a1a],
    ])));
    for (const s of [-1, 1]) {
      const cadera = new THREE.Group(), rodilla = new THREE.Group(), hombro = new THREE.Group(), codo = new THREE.Group();
      cadera.position.set(0, .92, s * .095); rodilla.position.y = -.43; hombro.position.set(0, .47, s * .215); codo.position.y = -.27;
      cadera.add(m(pieza([[cap(.082, .3).translate(0, -.2, 0), PANTALON]])), rodilla);
      rodilla.add(m(pieza([[cap(.066, .28).translate(0, -.19, 0), PANTALON], [new THREE.BoxGeometry(.25, .085, .1).translate(.05, -.445, 0), ZAPATO]])));
      hombro.add(m(pieza([[cap(.056, .2).translate(0, -.11, 0), CAMISA]])), codo);
      codo.add(m(pieza([[cap(.043, .19).translate(0, -.12, 0), PIEL], [new THREE.SphereGeometry(.05, 8, 8).translate(0, -.27, 0), PIEL]])));
      this.piernas.push(cadera); this.rodillas.push(rodilla); this.brazos.push(hombro); this.codos.push(codo);
      this.torso.add(hombro); this.add(cadera);
    }
    const lz = document.createElement('canvas'); lz.width = lz.height = 32; const cx = lz.getContext('2d')!, gr = cx.createRadialGradient(16, 16, 2, 16, 16, 15); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lz), transparent: true, depthWrite: false })); s.position.y = .02; s.renderOrder = 1;
    this.add(this.torso, s);
  }
  animar(dt: number, v: number, aire: boolean) {
    this.brio += (Math.min(1, v / 5.5) - this.brio) * (1 - Math.exp(-dt * 10));
    this.fase += dt * (v > .1 ? 3.6 + v * 1.45 : 0);
    const k = this.brio, corre = Math.max(0, k * 5.5 - 2.6) / 2.9, amp = Math.min(1, k * 2.6) * (.48 + corre * .42), t = performance.now() / 1000;
    this.piernas.forEach((p, i) => {
      const f = this.fase + i * Math.PI, s = Math.sin(f);
      p.rotation.z = aire ? (i ? .7 : -.25) : s * amp;
      this.rodillas[i].rotation.z = aire ? -.9 : -Math.max(0, Math.sin(f + Math.PI * .62)) * amp * 1.55;
      this.brazos[i].rotation.z = aire ? 1 : -s * amp * .85; this.brazos[i].rotation.x = (i ? -1 : 1) * .07;
      this.codos[i].rotation.z = .18 + corre * 1.15 + (aire ? .5 : 0);
    });
    this.torso.rotation.z = -corre * .16; this.torso.position.y = .93 + Math.abs(Math.sin(this.fase)) * .035 * Math.min(1, k * 2) + Math.sin(t * 1.7) * .004;
  }
}

export class APie {
  readonly cuerpo: RAPIER.RigidBody; private col: RAPIER.Collider; private ctl: RAPIER.KinematicCharacterController;
  x = 0; z = 0; ang = 0; vel = 0; salto = 0; private vy = 0;
  constructor(private f: RAPIER.World) {
    this.cuerpo = f.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 0));
    this.col = f.createCollider(RAPIER.ColliderDesc.capsule(.5, .3).setCollisionGroups(GRUPO.persona), this.cuerpo);
    this.ctl = f.createCharacterController(.03); this.ctl.setSlideEnabled(true); this.ctl.setApplyImpulsesToDynamicBodies(false);
  }
  poner(x: number, z: number, ang: number) { this.x = x; this.z = z; this.ang = ang; this.vel = 0; this.cuerpo.setTranslation({ x, y: 1, z }, true); }
  activar(si: boolean) { this.col.setEnabled(si); }
  saltar() { if (this.salto === 0) this.vy = 4.6; }
  /** dx,dz: dirección deseada en el mundo (0..1); corre: sprint. */
  paso(dx: number, dz: number, corre: boolean) {
    const f = Math.min(1, Math.hypot(dx, dz)), meta = f < .08 ? 0 : corre ? 6.4 : 1.2 + f * 2.4;
    this.vel += (meta - this.vel) * (1 - Math.exp(-PASO * (meta ? 9 : 14)));
    if (f > .08) {
      let d = Math.atan2(-dz, dx) - this.ang; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.ang += d * (1 - Math.exp(-PASO * 13));
    }
    const mov = { x: Math.cos(this.ang) * this.vel * PASO, y: 0, z: -Math.sin(this.ang) * this.vel * PASO };
    this.ctl.computeColliderMovement(this.col, mov, undefined, GRUPO.persona);
    const r = this.ctl.computedMovement(); this.x += r.x; this.z += r.z;
    if (Math.hypot(r.x, r.z) < this.vel * PASO * .25) this.vel *= .8;       // empuja contra un muro
    this.cuerpo.setNextKinematicTranslation({ x: this.x, y: 1, z: this.z });
    if (this.vy || this.salto) { this.salto += this.vy * PASO; this.vy -= 13 * PASO; if (this.salto <= 0) this.salto = this.vy = 0; }
  }
}
