import RAPIER from '@dimforge/rapier3d-compat';
export { RAPIER };
/** Grupos de colisión: (a qué pertenece << 16) | (con qué choca). */
const g = (es: number, con: number) => (es << 16) | con;
export const G = { MURO: 1, SUELO: 2, COCHE: 4, PERSONA: 8 };
export const GRUPO = {
  muro: g(G.MURO, 0xffff), suelo: g(G.SUELO, 0xffff), coche: g(G.COCHE, G.MURO | G.COCHE | G.PERSONA), persona: g(G.PERSONA, G.MURO | G.COCHE),
  rayoSuelo: g(0xffff, G.SUELO), rayoMuro: g(0xffff, G.MURO),
};
export const PASO = 1 / 60;
export async function crearFisica() {
  await RAPIER.init();
  const w = new RAPIER.World({ x: 0, y: 0, z: 0 });      // el terreno es plano: cada objeto lleva su altura
  w.timestep = PASO;
  return w;
}
