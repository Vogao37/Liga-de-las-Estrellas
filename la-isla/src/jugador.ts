/** Personaje a pie: movimiento con colisiones, saltos y empujones. (El aspecto lo pone gente.ts) */
import { RAPIER, GRUPO, PASO } from './fisica';

export class APie {
  readonly cuerpo: RAPIER.RigidBody; private col: RAPIER.Collider; private ctl: RAPIER.KinematicCharacterController;
  x = 0; z = 0; ang = 0; vel = 0; salto = 0; ex = 0; ez = 0; private vy = 0;
  constructor(private f: RAPIER.World) {
    this.cuerpo = f.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 0));
    this.col = f.createCollider(RAPIER.ColliderDesc.capsule(.5, .3).setCollisionGroups(GRUPO.persona), this.cuerpo);
    this.ctl = f.createCharacterController(.03); this.ctl.setSlideEnabled(true); this.ctl.setApplyImpulsesToDynamicBodies(false);
  }
  poner(x: number, z: number, ang: number) { this.x = x; this.z = z; this.ang = ang; this.vel = this.ex = this.ez = 0; this.cuerpo.setTranslation({ x, y: 1, z }, true); }
  activar(si: boolean) { this.col.setEnabled(si); }
  saltar() { if (this.salto === 0) this.vy = 4.6; }
  empujar(x: number, z: number, y = 0) { this.ex = x; this.ez = z; if (y) { this.vy = y; this.salto = Math.max(this.salto, .02); } }
  /** dx,dz: dirección deseada en el mundo (0..1); corre: sprint. */
  paso(dx: number, dz: number, corre: boolean, girar = true) {
    const f = Math.min(1, Math.hypot(dx, dz)), meta = f < .08 ? 0 : corre ? 6.4 : 1.2 + f * 2.4;
    this.vel += (meta - this.vel) * (1 - Math.exp(-PASO * (meta ? 9 : 14)));
    if (!girar && f > .08) {                                       // apuntando: anda de lado sin dejar de mirar al blanco
      const v = Math.min(3, this.vel); this.ctl.computeColliderMovement(this.col, { x: dx / f * v * PASO, y: 0, z: dz / f * v * PASO }, undefined, GRUPO.persona); const r = this.ctl.computedMovement(); this.x += r.x; this.z += r.z; this.vel = v; this.cuerpo.setNextKinematicTranslation({ x: this.x, y: 1, z: this.z }); return;
    }
    if (f > .08) {
      let d = Math.atan2(-dz, dx) - this.ang; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.ang += d * (1 - Math.exp(-PASO * 13));
    }
    const mov = { x: (Math.cos(this.ang) * this.vel + this.ex) * PASO, y: 0, z: (-Math.sin(this.ang) * this.vel + this.ez) * PASO };
    this.ex *= .93; this.ez *= .93;
    this.ctl.computeColliderMovement(this.col, mov, undefined, GRUPO.persona);
    const r = this.ctl.computedMovement(); this.x += r.x; this.z += r.z;
    if (Math.hypot(r.x, r.z) < this.vel * PASO * .25) this.vel *= .8;       // empuja contra un muro
    this.cuerpo.setNextKinematicTranslation({ x: this.x, y: 1, z: this.z });
    if (this.vy || this.salto) { this.salto += this.vy * PASO; this.vy -= 13 * PASO; if (this.salto <= 0) this.salto = this.vy = 0; }
  }
}
