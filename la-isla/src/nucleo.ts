/** Lo que comparten peatones, tráfico, armas y misiones. */
import type * as THREE from 'three';
import type { RAPIER } from './fisica';
import type { Coche, Flota } from './coches';
import type { Efectos } from './efectos';
import type { Multitud } from './gente';
import type { Grafo } from './gps';
import type { Mapa } from './mapa';
import type { Sonido } from './sonido';
import type { Terreno } from './mundo';
export interface Nucleo {
  fisica: RAPIER.World; escena: THREE.Scene; terreno: Terreno; flota: Flota; mapa: Mapa; grafo: Grafo; multitud: Multitud; efectos: Efectos; sonido: Sonido;
  /** Jugador: z = −norte; ang antihorario desde el este. */
  yo: { x: number; y: number; z: number; ang: number; vel: number; vx: number; vz: number; vivo: boolean; tumbado: boolean; apunta: boolean };
  coche: Coche | null; dinero: number;
  herir(n: number, dx: number, dz: number, tumba?: boolean): void;
  /** Golpe a un coche: f = fuerza (m/s), (dx,dz) = hacia dónde está el obstáculo. */
  danar(c: Coche, f: number, dx: number, dz: number): void;
  decir(quien: { x: number; y: number; z: number }, texto: string, s?: number): void;
  aviso(t: string, s?: number): void; seVe(x: number, z: number): boolean;
}
export const vuelta = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const uno = <T>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
