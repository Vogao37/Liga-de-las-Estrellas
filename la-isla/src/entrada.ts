/** Controles táctiles, teclado y ratón. Todo acaba en el mismo objeto `estado`. */
export const pantalla = { girada: false, w: 1, h: 1 };
/** Si el móvil está en vertical, el juego se gira por CSS; aquí se corrigen las coordenadas del dedo. */
export const local = (e: { clientX: number; clientY: number }): [number, number] =>
  pantalla.girada ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];

export class Entrada {
  joy = { x: 0, y: 0 }; camara = { x: 0, y: 0 }; ultimaCamara = -9;
  botones = new Set<string>(); readonly pulsados = new Set<string>(); private teclas = new Set<string>();
  activa = false;
  private dedoJoy = -1; private dedoCam = -1; private cx = 0; private cy = 0; private ux = 0; private uy = 0;
  constructor(private zona: HTMLElement, private base: HTMLElement, private palo: HTMLElement) {
    zona.addEventListener('pointerdown', e => {
      const [x, y] = local(e); zona.setPointerCapture(e.pointerId);
      if (e.pointerType !== 'mouse' && x < pantalla.w * .42 && this.dedoJoy < 0) {
        this.dedoJoy = e.pointerId; this.cx = x; this.cy = y; base.style.transform = `translate(${x}px,${y}px)`; base.classList.add('on');
      } else if (this.dedoCam < 0) { this.dedoCam = e.pointerId; this.ux = x; this.uy = y; }
    });
    zona.addEventListener('pointermove', e => {
      const [x, y] = local(e);
      if (e.pointerId === this.dedoJoy) {
        const R = 56; let dx = x - this.cx, dy = y - this.cy; const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        this.joy.x = dx / R; this.joy.y = dy / R; palo.style.transform = `translate(${dx}px,${dy}px)`;
      } else if (e.pointerId === this.dedoCam) {
        this.camara.x += x - this.ux; this.camara.y += y - this.uy; this.ux = x; this.uy = y; this.ultimaCamara = performance.now() / 1000;
      }
    });
    const fin = (e: PointerEvent) => {
      if (e.pointerId === this.dedoJoy) this.soltarJoy(); else if (e.pointerId === this.dedoCam) this.dedoCam = -1;
    };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zona.addEventListener(t, fin);
    addEventListener('keydown', e => { if (!e.repeat) this.pulsados.add(e.code); this.teclas.add(e.code); if (this.activa && /Arrow|Space/.test(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => this.teclas.delete(e.code));
    addEventListener('blur', () => this.soltarTodo());
    addEventListener('contextmenu', e => e.preventDefault());
  }
  private soltarJoy() { this.dedoJoy = -1; this.joy.x = this.joy.y = 0; this.base.classList.remove('on'); this.palo.style.transform = ''; }
  soltarTodo() { this.soltarJoy(); this.dedoCam = -1; this.teclas.clear(); this.botones.clear(); this.pulsados.clear(); }
  /** Botón grande: `nombre` queda activo mientras se mantiene pulsado. */
  boton(el: HTMLElement, nombre: string) {
    let u: [number, number] | null = null;                     // arrastrar desde un botón también mueve la cámara
    el.addEventListener('pointermove', e => { if (!u || !this.botones.has(nombre)) return; const n = local(e); this.camara.x += n[0] - u[0]; this.camara.y += n[1] - u[1]; if (Math.hypot(n[0] - u[0], n[1] - u[1]) > 1) this.ultimaCamara = performance.now() / 1000; u = n; });
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); u = local(e); el.setPointerCapture(e.pointerId); this.botones.add(nombre); this.pulsados.add(nombre); el.classList.add('on'); });
    const f = () => { this.botones.delete(nombre); el.classList.remove('on'); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, f);
  }
  /** Consume una pulsación. */
  toque(...n: string[]) { let r = false; for (const k of n) if (this.pulsados.delete(k)) r = true; return r; }
  tecla(...n: string[]) { return n.some(k => this.teclas.has(k) || this.botones.has(k) || this.pulsados.has(k)); }
  direccion(): [number, number] {
    let x = this.joy.x, y = this.joy.y;
    if (this.tecla('KeyA', 'ArrowLeft')) x -= 1; if (this.tecla('KeyD', 'ArrowRight')) x += 1;
    if (this.tecla('KeyW', 'ArrowUp')) y -= 1; if (this.tecla('KeyS', 'ArrowDown')) y += 1;
    const d = Math.hypot(x, y); return d > 1 ? [x / d, y / d] : [x, y];
  }
  finDeCuadro() { this.camara.x = this.camara.y = 0; this.pulsados.clear(); }
}
