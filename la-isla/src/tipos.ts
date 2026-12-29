/** Formato de los ficheros que genera tools/mapa/procesar.py (coordenadas en metros o cm; y = norte). */
export interface Calle { n: string; h: string; o: -1 | 0 | 1; w: number; v: 0 | 1; k: number; id: number; p: number[] }
export interface Mundo {
  zona: [number, number, number, number]; trozo: number; trozos: [number, number][];
  nodos: number[]; calles: Calle[]; lugares: [string, number, number][];
  plano: Record<'edificios' | 'agua' | 'verde', number[][][]>;
}
export interface Malla2D { v: number[]; i: number[] }
export interface Edificio { n: number; s: number; c: number; h: number; m: number[][]; t: Malla2D | null }
export interface Trozo {
  capas: Record<string, Malla2D>; bordillos: number[][]; orillas: number[][]; tapias: number[][]; railes: number[][];
  edificios: Edificio[]; coches: number[][]; flechas: number[][]; eje: number[][]; cebras: number[][]; arboles: number[][]; locales?: number[][]; farolas?: number[][]; maceteros?: number[][];
}
export interface Punto { k: number; x: number; y: number; n: string; d: string[] }
