/** Minimapa, mapa grande y nombre de la calle. Se dibuja con los mismos datos que el mundo 3D. */
import type { Calle, Mundo, Punto } from './tipos';
import { local } from './entrada';

const ESC = 1.5;                                // píxeles por metro de cada loseta
const COLOR = { fondo: '#dcd3c0', edificio: '#b9a88c', agua: '#6fb3c4', verde: '#a9bd84', calle: '#ffffff', principal: '#ffd98a', pie: '#f1e3cf', bici: '#d99a86' };
const FUENTE = '"Roboto Condensed", "Arial Narrow", system-ui, sans-serif';

export interface Marca { x: number; y: number; letra: string; color: string; n: string }
export class Mapa {
  /** Ruta del GPS, destino y sitios de interés; se pintan en los dos mapas. */
  ruta: [number, number][] | null = null; destino: { x: number; y: number } | null = null; marcas: Marca[] = []; elegido: { x: number; y: number } | null = null;
  alPulsar: ((x: number, y: number, m: Marca | null) => void) | null = null;
  private losetas = new Map<string, HTMLCanvasElement>();
  private celda = new Map<string, { c: Calle; a: number; b: number }[]>();
  private porZona = new Map<string, { calles: Set<Calle>; polis: [string, number[][]][] }>();
  constructor(readonly m: Mundo, private mini: HTMLCanvasElement) {
    const T = m.trozo, [zx, zy] = m.zona;
    const zona = (x: number, y: number) => {
      const k = `${Math.floor((x - zx) / T)}_${Math.floor((y - zy) / T)}`;
      let r = this.porZona.get(k); if (!r) this.porZona.set(k, r = { calles: new Set(), polis: [] }); return r;
    };
    for (const c of m.calles) for (let i = 0; i + 1 < c.p.length; i++) {
      const [ax, ay] = this.nodo(c.p[i]), [bx, by] = this.nodo(c.p[i + 1]), n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 25));
      const vistas = new Set<string>();
      for (let k = 0; k <= n; k++) {
        const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n, q = `${Math.floor(x / 50)}_${Math.floor(y / 50)}`;
        for (const [ox, oy] of [[0, 0], [12, 12], [-12, -12], [12, -12], [-12, 12]]) zona(x + ox, y + oy).calles.add(c);
        if (!vistas.has(q)) { vistas.add(q); (this.celda.get(q) ?? this.celda.set(q, []).get(q)!).push({ c, a: c.p[i], b: c.p[i + 1] }); }
      }
    }
    for (const tipo of ['agua', 'verde', 'edificios'] as const) for (const p of m.plano[tipo]) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < p[0].length; i += 2) { x0 = Math.min(x0, p[0][i]); x1 = Math.max(x1, p[0][i]); y0 = Math.min(y0, p[0][i + 1]); y1 = Math.max(y1, p[0][i + 1]); }
      for (let x = Math.floor((x0 - zx) / T); x <= (x1 - zx) / T; x++) for (let y = Math.floor((y0 - zy) / T); y <= (y1 - zy) / T; y++) zona(zx + (x + .5) * T, zy + (y + .5) * T).polis.push([tipo, p]);
    }
  }
  nodo(i: number): [number, number] { return [this.m.nodos[2 * i], this.m.nodos[2 * i + 1]]; }
  /** Vía más cercana a un punto (y = norte). */
  cercana(x: number, y: number, max: number, vale: (c: Calle) => boolean): { c: Calle; d: number; x: number; y: number; ang: number; a: number; b: number } | null {
    let r: ReturnType<Mapa['cercana']> = null; const ci = Math.floor(x / 50), cj = Math.floor(y / 50), R = Math.max(1, Math.ceil(max / 50));
    for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) for (const s of this.celda.get(`${i}_${j}`) ?? []) {
      if (!vale(s.c)) continue;
      const [ax, ay] = this.nodo(s.a), [bx, by] = this.nodo(s.b), dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      const px = ax + dx * t, py = ay + dy * t, d = Math.hypot(x - px, y - py);
      if (d < max && (!r || d < r.d)) r = { c: s.c, d, x: px, y: py, ang: Math.atan2(dy, dx), a: s.a, b: s.b };
    }
    return r;
  }
  private loseta(k: string) {
    let l = this.losetas.get(k); if (l) { this.losetas.delete(k); this.losetas.set(k, l); return l; }
    const T = this.m.trozo, [i, j] = k.split('_').map(Number), x0 = this.m.zona[0] + i * T, y1 = this.m.zona[1] + (j + 1) * T;
    l = document.createElement('canvas'); l.width = l.height = T * ESC;
    const g = l.getContext('2d')!; g.fillStyle = COLOR.fondo; g.fillRect(0, 0, l.width, l.height); g.scale(ESC, -ESC); g.translate(-x0, -y1);
    const d = this.porZona.get(k);
    if (d) {
      const poli = (t: string, color: string) => { g.fillStyle = color; for (const [q, p] of d.polis) if (q === t) { g.beginPath(); for (const a of p) for (let n = 0; n < a.length; n += 2) n ? g.lineTo(a[n], a[n + 1]) : g.moveTo(a[n], a[n + 1]); g.fill('evenodd'); } };
      poli('agua', COLOR.agua); poli('verde', COLOR.verde); poli('edificios', COLOR.edificio);
      g.lineCap = g.lineJoin = 'round';
      const trazo = (c: Calle, color: string, w: number) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); c.p.forEach((n, q) => { const [x, y] = this.nodo(n); q ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
      const cs = [...d.calles], gorda = /motorway|trunk|primary|secondary|tertiary/;
      for (const c of cs) if (!c.v) trazo(c, c.h === 'cycleway' ? COLOR.bici : COLOR.pie, c.h === 'pedestrian' ? c.w * .8 : 1.6);
      for (const c of cs) if (c.v) trazo(c, 'rgba(70,60,45,.55)', c.w + 2);
      for (const c of cs) if (c.v && !gorda.test(c.h)) trazo(c, COLOR.calle, c.w);
      for (const c of cs) if (c.v && gorda.test(c.h)) trazo(c, COLOR.principal, c.w);
    }
    this.losetas.set(k, l);
    if (this.losetas.size > 70) this.losetas.delete(this.losetas.keys().next().value!);
    return l;
  }
  /** Pinta las losetas que caen en el recuadro dado (g ya transformado a metros, y hacia arriba). */
  private pintar(g: CanvasRenderingContext2D, x: number, y: number, r: number, ry = r) {
    const T = this.m.trozo, [zx, zy] = this.m.zona;
    for (const [i, j] of this.m.trozos) {
      const ax = zx + i * T, ay = zy + j * T;
      if (ax > x + r || ax + T < x - r || ay > y + ry || ay + T < y - ry) continue;
      g.save(); g.translate(ax, ay + T); g.scale(1, -1); g.drawImage(this.loseta(`${i}_${j}`), 0, 0, T + .4, T + .4); g.restore();
    }
  }
  /** Minimapa redondo: arriba es hacia donde mira la cámara. */
  dibujarMini(x: number, y: number, mira: number, ang: number, enCoche: boolean) {
    const cv = this.mini, lado = cv.clientWidth * Math.min(2, devicePixelRatio) | 0; if (!lado) return;
    if (cv.width !== lado) cv.width = cv.height = lado;
    const g = cv.getContext('2d')!, e = lado / (enCoche ? 260 : 150);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#9db5a8'; g.fillRect(0, 0, lado, lado);
    g.translate(lado / 2, lado / 2); g.rotate(mira - Math.PI / 2); g.scale(e, -e); g.translate(-x, -y);
    this.pintar(g, x, y, lado / e * .72);
    this.linea(g, 5 / e * (lado / 124));
    const cs = Math.cos(mira - Math.PI / 2), sn = Math.sin(mira - Math.PI / 2), borde = (px: number, py: number, c: string, t: string, fijo: boolean) => { let dx = (px - x) * e, dy = -(py - y) * e; [dx, dy] = [dx * cs - dy * sn, dx * sn + dy * cs]; const d = Math.hypot(dx, dy), M = lado * .43; if (d > M) { if (!fijo) return; dx *= M / d; dy *= M / d; } g.setTransform(1, 0, 0, 1, lado / 2 + dx, lado / 2 + dy); this.chapa(g, lado * .06, c, t); };
    for (const m of this.marcas) borde(m.x, m.y, m.color, m.letra, false); if (this.destino) borde(this.destino.x, this.destino.y, '#8a2be2', '●', true);
    // norte
    g.setTransform(1, 0, 0, 1, lado / 2, lado / 2); const a = mira - Math.PI / 2, R = lado * .42, nx = Math.sin(a) * R, ny = -Math.cos(a) * R;
    g.fillStyle = '#12303d'; g.beginPath(); g.arc(nx, ny, lado * .065, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = `700 ${lado * .085}px ${FUENTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + 1);
    g.rotate(mira - ang); this.flecha(g, lado * .062);
  }
  private linea(g: CanvasRenderingContext2D, w: number) { const r = this.ruta; if (!r || r.length < 2) return; g.lineCap = g.lineJoin = 'round'; g.beginPath(); r.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = '#fff'; g.lineWidth = w * 1.5; g.stroke(); g.strokeStyle = '#8a2be2'; g.lineWidth = w; g.stroke(); }
  private chapa(g: CanvasRenderingContext2D, r: number, c: string, t: string) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = r * .22; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = `700 ${r * 1.25}px ${FUENTE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, r * .08); }
  private flecha(g: CanvasRenderingContext2D, r: number) {
    g.beginPath(); g.moveTo(0, -r * 1.35); g.lineTo(r, r); g.lineTo(0, r * .5); g.lineTo(-r, r); g.closePath(); g.fillStyle = '#d6402b'; g.fill(); g.lineWidth = r * .28; g.strokeStyle = '#fff'; g.stroke();
  }

  // ---- mapa grande
  private cx = 0; private cy = 0; private e = 1; private cv!: HTMLCanvasElement; private yo = [0, 0, 0]; private pts: Punto[] = [];
  abrir(cv: HTMLCanvasElement, x: number, y: number, ang: number, pts: Punto[]) {
    this.yo = [x, y, ang]; this.cx = x; this.cy = y; this.e = 1.6; this.pts = pts; this.elegido = null;
    if (this.cv !== cv) {
      this.cv = cv; const d = new Map<number, [number, number]>(); let ini: [number, number, number] | null = null;
      cv.addEventListener('pointerdown', q => { cv.setPointerCapture(q.pointerId); d.set(q.pointerId, local(q)); ini = d.size === 1 ? [...local(q), performance.now()] : null; });
      cv.addEventListener('pointermove', q => {
        const v = d.get(q.pointerId); if (!v) return; const n = local(q);
        if (d.size === 1) { this.cx -= (n[0] - v[0]) / this.e; this.cy += (n[1] - v[1]) / this.e; }
        else { const o = [...d].find(([k]) => k !== q.pointerId)![1], a = Math.hypot(v[0] - o[0], v[1] - o[1]), b = Math.hypot(n[0] - o[0], n[1] - o[1]); this.zoom(b / (a || 1)); }
        d.set(q.pointerId, n); this.grande();
      });
      const f = (q: PointerEvent) => d.delete(q.pointerId);
      cv.addEventListener('pointerup', q => {                                 // toque corto sin arrastrar = elegir un punto
        const [X, Y] = local(q), o = ini; f(q); if (!o || Math.hypot(X - o[0], Y - o[1]) > 12 || performance.now() - o[2] > 700) return; ini = null;
        const W = cv.clientWidth, H = cv.clientHeight, x = this.cx + (X - W / 2) / this.e, y = this.cy - (Y - H / 2) / this.e; let m: Marca | null = null, k = 24 / this.e; for (const q of this.marcas) { const l = Math.hypot(q.x - x, q.y - y); if (l < k) { k = l; m = q; } }
        this.elegido = m ? { x: m.x, y: m.y } : { x, y }; this.grande(); this.alPulsar?.(this.elegido.x, this.elegido.y, m);
      }); cv.addEventListener('pointercancel', f);
      cv.addEventListener('wheel', q => { q.preventDefault(); this.zoom(q.deltaY < 0 ? 1.2 : 1 / 1.2); this.grande(); }, { passive: false });
    }
    this.grande();
  }
  centrar(x: number, y: number) { this.cx = x; this.cy = y; this.e = Math.max(this.e, 1.6); this.elegido = { x, y }; this.grande(); }
  zoom(k: number) { this.e = Math.max(.25, Math.min(6, this.e * k)); }
  grande() {
    const cv = this.cv, dpr = Math.min(2, devicePixelRatio), W = cv.clientWidth, H = cv.clientHeight, e = this.e; cv.width = W * dpr; cv.height = H * dpr;
    const [x0, y0, x1, y1] = this.m.zona; this.cx = Math.max(x0, Math.min(x1, this.cx)); this.cy = Math.max(y0, Math.min(y1, this.cy));
    const g = cv.getContext('2d')!; g.fillStyle = '#9db5a8'; g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(e * dpr, 0, 0, -e * dpr, W * dpr / 2 - this.cx * e * dpr, H * dpr / 2 + this.cy * e * dpr);
    this.pintar(g, this.cx, this.cy, W / e / 2, H / e / 2);
    this.linea(g, 6 / e); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const P = (x: number, y: number): [number, number] => [W / 2 + (x - this.cx) * e, H / 2 - (y - this.cy) * e];
    const puestos: [number, number, number][] = [];
    const cabe = (x: number, y: number, r: number) => { if (x < 0 || y < 0 || x > W || y > H || puestos.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + r)) return false; puestos.push([x, y, r]); return true; };
    const texto = (t: string, x: number, y: number, a: number, tam: number, color: string) => { g.save(); g.translate(x, y); g.rotate(a); g.font = `600 ${tam}px ${FUENTE}`; g.lineWidth = 3.5; g.strokeStyle = 'rgba(255,253,246,.95)'; g.strokeText(t, 0, 0); g.fillStyle = color; g.fillText(t, 0, 0); g.restore(); };
    for (const p of this.pts) { const [x, y] = P(p.x, p.y); if (!cabe(x, y, 13)) continue; g.fillStyle = '#12303d'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `700 13px ${FUENTE}`; g.fillText(String(p.k), x, y + 1); }
    const chapa = (x: number, y: number, r: number, c: string, t: string) => { const [a, b] = P(x, y); puestos.push([a, b, r]); g.save(); g.translate(a, b); this.chapa(g, r, c, t); g.restore(); };
    for (const m of this.marcas) chapa(m.x, m.y, 13, m.color, m.letra); if (this.destino) chapa(this.destino.x, this.destino.y, 11, '#8a2be2', '●');
    if (e > .5) for (const [n, x, y] of this.m.lugares) { const [a, b] = P(x, y); if (cabe(a, b, 38)) texto(n, a, b, 0, 13, '#7a2716'); }
    if (e > .8) for (const c of this.m.calles) {
      if (!c.n) continue; const k = c.p.length >> 1, [ax, ay] = this.nodo(c.p[Math.max(0, k - 1)]), [bx, by] = this.nodo(c.p[k]), [x, y] = P((ax + bx) / 2, (ay + by) / 2);
      let largo = 0; for (let i = 1; i < c.p.length; i++) { const [q, w] = this.nodo(c.p[i - 1]), [r, s] = this.nodo(c.p[i]); largo += Math.hypot(r - q, s - w); }
      if (largo * e < c.n.length * 4.6 || !cabe(x, y, c.n.length * 3)) continue;
      let a = -Math.atan2(by - ay, bx - ax); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; texto(c.n, x, y, a, 12, '#2b2a26');
    }
    if (this.elegido) { const [a, b] = P(this.elegido.x, this.elegido.y); g.save(); g.translate(a, b); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-5, -14, -14, -16, -14, -26); g.arc(0, -26, 14, Math.PI, 0); g.bezierCurveTo(14, -16, 5, -14, 0, 0); g.fillStyle = '#d6402b'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -26, 5, 0, 7); g.fill(); g.restore(); }
    const [a, b] = P(this.yo[0], this.yo[1]); g.translate(a, b); g.rotate(Math.PI / 2 - this.yo[2]); this.flecha(g, 10);
  }
}
