/** Calidad gráfica y guardado automático. */
export type Nivel = 'auto' | 'baja' | 'media' | 'alta';
export interface Calidad { vista: number; pixel: number; sombras: boolean }
export const CALIDADES: Record<Exclude<Nivel, 'auto'>, Calidad> = {
  baja: { vista: 320, pixel: 1, sombras: false },
  media: { vista: 480, pixel: 1.5, sombras: false },
  alta: { vista: 700, pixel: 2, sombras: true },
};
const CLAVE = 'la-isla';
export interface Partida {
  v: 2; x: number; z: number; ang: number; coche: null | { tipo: number; color: number }; nivel: Nivel; robados: number;
  vida: number; dinero: number; hechas: string[]; armas: { tiene: boolean[]; reserva: number[]; cargador: number[]; actual: number }; hora: number; clima: number; auto: boolean; volumen: number; aspecto: number;
}
export function leerPartida(): Partida | null {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE) ?? 'null'); if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return null;
    const base = { vida: 100, dinero: 0, hechas: [], armas: { tiene: [true, true, false, false], reserva: [0, 48, 0, 0], cargador: [0, 12, 0, 0], actual: 0 }, hora: 10.5, clima: 0, auto: true, volumen: 1, aspecto: 0 };
    return p.v === 2 ? { ...base, ...p } : p.v === 1 ? { ...base, ...p, v: 2 } : null;        // las partidas de la primera versión siguen valiendo
  } catch { return null; }
}
export function guardarPartida(p: Partida) { try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch { /* sin almacenamiento */ } }

/** En modo automático baja o sube la nitidez según los fps reales. */
export class Regulador {
  pixel = 1.5; private suma = 0; private n = 0;
  constructor(private maximo: number) { this.pixel = Math.min(1.5, maximo); }
  /** Devuelve true si ha cambiado la nitidez. */
  medir(dt: number): boolean {
    if (dt > 0.25) return false;                // pausa o cambio de pestaña
    this.suma += dt; this.n++;
    if (this.suma < 2) return false;
    const fps = this.n / this.suma; this.suma = this.n = 0;
    const antes = this.pixel;
    if (fps < 50) this.pixel = Math.max(0.7, this.pixel - (fps < 35 ? 0.3 : 0.15));
    else if (fps > 57) this.pixel = Math.min(this.maximo, this.pixel + 0.1);
    return Math.abs(antes - this.pixel) > 0.01;
  }
}
