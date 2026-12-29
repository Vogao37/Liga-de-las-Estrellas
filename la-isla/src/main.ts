import * as THREE from 'three';
import { CALIDADES, Regulador, guardarPartida, leerPartida, type Calidad, type Nivel } from './ajustes';
import { ARMAS, Arsenal } from './armas';
import { CLIMAS, Clima } from './clima';
import { COLORES, Conduccion, Flota, MODELOS, angulo, cargarCoches, crearCuerpo, nuevoCoche, type Coche } from './coches';
import { json } from './datos';
import { Efectos } from './efectos';
import { Entorno } from './entorno';
import { Entrada, pantalla } from './entrada';
import { GRUPO, PASO, RAPIER, crearFisica } from './fisica';
import { Multitud, PERSONAS, type Ficha } from './gente';
import { SU, agua, prepararGfx, textura } from './gfx';
import { Gps, Grafo } from './gps';
import { APie } from './jugador';
import { Mapa } from './mapa';
import { Misiones } from './misiones';
import { Terreno } from './mundo';
import { vuelta, type Nucleo } from './nucleo';
import { Objetos } from './objetos';
import { Perros } from './perros';
import { Gente } from './peatones';
import { Sonido } from './sonido';
import { crearMaterial, crearTexturas, sombraMundo } from './texturas';
import { Trafico } from './trafico';
import type { Mundo, Punto } from './tipos';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const app = $('app'), suave = (k: number, dt: number) => 1 - Math.exp(-k * dt);
/** Punto de salida: Calle Real, junto a la Plaza del Rey. */
const SALIDA = { x: 3, z: -28, ang: Math.PI * .3 }, ASPECTOS = ['m10', 'f12', 'm04', 'f03', 'm06', 'f13'];

async function arrancar() {
  const barra = $('barra').firstElementChild as HTMLElement, prog = (p: number) => { barra.style.transform = `scaleX(${p})`; };
  const render = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('escena'), antialias: true, powerPreference: 'high-performance' }), escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(62, 1, .25, 2600);
  const partida = leerPartida(), multitud = new Multitud(escena); let aspecto = partida?.aspecto ?? 0;
  const [mundo, puntos, fisica, hojas] = await Promise.all([json<Mundo>('mapa/mundo.json'), json<Punto[]>('mapa/puntos.json'), crearFisica(), textura('tex/hojas.webp'), prepararGfx(), cargarCoches(p => prog(p * .3))]);
  await multitud.cargar(ASPECTOS[aspecto] ?? 'm10'); prog(.35);

  // ------------------------------------------------------------ mundo
  const atlas = crearTexturas(render), terreno = new Terreno(mundo, escena, fisica, crearMaterial(atlas), agua(), sombraMundo(atlas)), clima = new Clima(escena, render), entorno = new Entorno(escena, mundo, hojas), flota = new Flota(escena, fisica, terreno);
  const mapa = new Mapa(mundo, $<HTMLCanvasElement>('mini')), grafo = new Grafo(mundo), gps = new Gps(grafo, mapa), sonido = new Sonido(), efectos = new Efectos(escena);
  const postes = fisica.createRigidBody(RAPIER.RigidBodyDesc.fixed()); let rejilla = new Map<string, typeof entorno.postes>(), puestos: RAPIER.Collider[] = [], tPoste = 0;
  terreno.alCambiar = () => { flota.rehacer(); entorno.plantar(terreno); rejilla = new Map(); for (const p of entorno.postes) { const k = `${Math.floor(p.x / 30)}_${Math.floor(p.z / 30)}`; (rejilla.get(k) ?? rejilla.set(k, []).get(k)!).push(p); } tPoste = 0; };
  /** Solo tienen colisión los árboles y farolas cercanos. */
  function plantarPostes(x: number, z: number) { for (const c of puestos) fisica.removeCollider(c, false); puestos = []; const i = Math.floor(x / 30), j = Math.floor(z / 30); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of rejilla.get(`${i + a}_${j + b}`) ?? []) puestos.push(fisica.createCollider(RAPIER.ColliderDesc.cylinder(1.5, p.r).setTranslation(p.x, 1.6, p.z).setCollisionGroups((16 << 16) | 0xffff), postes)); }

  // ------------------------------------------------------------ estado
  let nivel: Nivel = partida?.nivel ?? 'auto', cal: Calidad = CALIDADES.media, regulador = new Regulador(2), modo: 'pie' | 'entrando' | 'coche' = 'pie', pausa = true, robados = partida?.robados ?? 0;
  const pie = new APie(fisica); let tEntrar = 0, cercano: Coche | null = null, tCerca = 0, mira = 0, alza = .2, dist = 5, vida = partida?.vida || 100, tCura = 0, dano = 0, tumbado = 0, muriendo = 0, gesto = '', tGesto = 0, invencible = false, desmayos = 0;
  const antes = { x: 0, z: 0, a: 0 }, ahora = { x: 0, z: 0, a: 0 }, foco = new THREE.Vector3(); let ySuelo = 0;
  let yoF: Ficha = multitud.ficha(multitud.avatares[0]); const vestir = () => { yoF.t = [1, 1, 1]; yoF.viejo = false; yoF.sc = 1; }; vestir();
  const ent = new Entrada($('toque'), $('joy'), $('palo')); for (const b of ['fuego', 'correr', 'saltar', 'coche', 'gas', 'freno', 'mano', 'bajar', 'claxon', 'arma', 'mision']) ent.boton($('b-' + b), b);

  // ---- bocadillos
  const voces: { e: HTMLElement; q: { x: number; y: number; z: number }; t: number }[] = [], v3 = new THREE.Vector3(), tronco = new THREE.Frustum(), mp = new THREE.Matrix4();
  const pantallaDe = (x: number, y: number, z: number): [number, number, boolean] => { v3.set(x, y, z).project(camara); return [(v3.x + 1) / 2 * pantalla.w, (1 - v3.y) / 2 * pantalla.h, v3.z < 1 && Math.abs(v3.x) < 1.1]; };
  const N: Nucleo = {
    fisica, escena, terreno, flota, mapa, grafo, multitud, efectos, sonido, yo: { x: 0, y: 0, z: 0, ang: 0, vel: 0, vx: 0, vz: 0, vivo: true, tumbado: false, apunta: false }, coche: null, dinero: partida?.dinero ?? 0,
    herir(n, dx, dz, tumba) {
      if (muriendo || pausa) return; if (!invencible) vida -= n; tCura = 0; dano = Math.min(1, dano + .25 + n / 60); navigator.vibrate?.(40); if (modo === 'pie') { pie.empujar(dx * (tumba ? 7 : 2.2), dz * (tumba ? 7 : 2.2), tumba ? 3 : 0); if (tumba) tumbado = 1.7; }
      if (vida <= 0) { vida = 0; muriendo = 3; N.yo.vivo = false; if (modo === 'pie') tumbado = 9; aviso('Te has desmayado', 3); sonido.aviso('mal'); }
    },
    danar(c, f, dx, dz) {
      if (c.quemado) return; const cs = Math.cos(c.ang), sn = Math.sin(c.ang), v = flota.visual(c), m = MODELOS[c.tipo], lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; v.abollar(lx, lz, f); const era = c.vida; c.vida -= Math.max(f * f * .22, f * 1.1) * (c === N.coche && invencible ? 0 : 1);
      const k = 1 / Math.max(Math.abs(lx) / (m.largo / 2), Math.abs(lz) / (m.ancho / 2), .01), px = c.x + dx * k, pz = c.z + dz * k; if (f > 3) efectos.chispas(px, .7, pz, Math.min(22, f * 1.6)); if (f > 5) efectos.cristales(px, 1, pz, Math.min(18, f)); if (f > 7) efectos.polvo(px, .5, pz, 5);
      if (era > 0 && c.vida <= 0) { c.fuego = 5; if (c === N.coche) aviso('¡Está ardiendo, sal del coche!', 4); if (c.c && c !== N.coche) { trafico.soltar(c); const p = gente.conductor(c, false); if (p) p.t = 9; } }
    },
    decir(q, t, s = 2.6) { if (voces.some(v => v.q === q) || voces.length > 4 || Math.hypot(q.x - ahora.x, q.z - ahora.z) > 28) return; const e = document.createElement('span'); e.textContent = t; $('voces').append(e); voces.push({ e, q, t: s }); },
    aviso: (t, s) => aviso(t, s), seVe: (x, z) => tronco.intersectsSphere(new THREE.Sphere(v3.set(x, 1, z), 3)),
  };
  const gente = new Gente(N), trafico = new Trafico(N), armas = new Arsenal(N, gente), objetos = new Objetos(escena, (x, y) => mapa.cercana(x, y, 90, c => !c.v && c.h !== 'steps' && c.h !== 'cycleway') ?? mapa.cercana(x, y, 90, () => true)), misiones = new Misiones(N, { gente, trafico, armas, objetos, gps });
  const perros = new Perros(N, gente);
  gente.mio = yoF.av.id;
  if (partida) { Object.assign(armas, { tiene: partida.armas.tiene, reserva: partida.armas.reserva, cargador: partida.armas.cargador, actual: partida.armas.actual }); partida.hechas.forEach(h => misiones.hechas.add(h)); clima.hora = partida.hora; clima.clima = partida.clima; clima.automatico = partida.auto; sonido.volumen = partida.volumen; } clima.poner(clima.clima, true);
  clima.trueno = () => sonido.trueno(); gps.alLlegar = n => { aviso(`Has llegado: ${n}`, 4); sonido.aviso('bien'); }; gps.alGirar = () => sonido.aviso('giro');
  misiones.alAcabar = (ok, m, por) => { if (ok) { N.dinero += m.premio; aviso(`¡Misión superada! +${m.premio} €`, 5); } else aviso(`Misión fallida: ${por}`, 5); sonido.aviso(ok ? 'bien' : 'mal'); guardar(); };

  // ------------------------------------------------------------ pantalla y calidad
  function medir() {
    pantalla.girada = innerHeight > innerWidth && matchMedia('(pointer: coarse)').matches; pantalla.w = pantalla.girada ? innerHeight : innerWidth; pantalla.h = pantalla.girada ? innerWidth : innerHeight; app.classList.toggle('girada', pantalla.girada);
    render.setPixelRatio(Math.min(devicePixelRatio, nivel === 'auto' ? regulador.pixel : cal.pixel)); render.setSize(pantalla.w, pantalla.h, false); camara.aspect = pantalla.w / pantalla.h; camara.updateProjectionMatrix(); efectos.medir(pantalla.h * render.getPixelRatio(), camara.fov); if (!$('plano').hidden) mapa.grande();
  }
  function calidad(n: Nivel) {
    nivel = n; cal = n === 'auto' ? { vista: 480, pixel: 2, sombras: true } : CALIDADES[n]; regulador = new Regulador(cal.pixel); [gente.maximo, trafico.maximo] = { auto: [20, 9], baja: [12, 6], media: [20, 9], alta: [32, 13] }[n]; flota.vista = cal.vista * .7; sombras(cal.sombras); medir();
  }
  function sombras(si: boolean) { if (render.shadowMap.enabled !== si) { render.shadowMap.enabled = clima.sol.castShadow = si; escena.traverse(o => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) m.needsUpdate = true; }); } }
  addEventListener('resize', medir);

  // ------------------------------------------------------------ acciones
  let tAviso = 0; const aviso = (t: string, s = 2.5) => { $('aviso').textContent = t; tAviso = s; };
  const fijar = (x: number, z: number, a: number) => { antes.x = ahora.x = N.yo.x = x; antes.z = ahora.z = N.yo.z = z; antes.a = ahora.a = N.yo.ang = a; };
  function subir(c: Coche) { c.cuerpo = crearCuerpo(fisica, c, true); c.c = new Conduccion(c.tipo, c.cuerpo); const v = flota.visual(c); v.position.set(c.x, 0, c.z); v.rotation.y = c.ang; v.visible = true; N.coche = c; }
  function robar(c: Coche) { const iba = !!c.c, p = iba ? trafico.pilotos.find(q => q.c === c) : null; if (p) { trafico.soltar(c); gente.conductor(c, Math.random() < .6); } flota.sacar(c); subir(c); pie.activar(false); modo = 'entrando'; tEntrar = 0; robados++; N.yo.apunta = false; }
  function conducir() { modo = 'coche'; const c = N.coche!; fijar(c.x, c.z, c.ang); botones(); aviso(MODELOS[c.tipo].nombre); sonido.muestra('land', .5, .8); }
  const contornos = mundo.plano.edificios.map(q => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < q[0].length; i += 2) { a = Math.min(a, q[0][i]); c = Math.max(c, q[0][i]); b = Math.min(b, q[0][i + 1]); d = Math.max(d, q[0][i + 1]); } return { q, a, b, c, d }; });
  /** ¿Cae el punto dentro del contorno de un edificio? (y = norte) */
  function enCasa(x: number, y: number) {
    return contornos.some(({ q, a, b, c, d }) => { if (x < a || x > c || y < b || y > d) return false; let n = false; for (const r of q) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) n = !n; return n; });
  }
  /** ¿Hay una pared entre estos dos puntos? (Los edificios son huecos: sin esto la acera de una calle estrecha caería dentro de una casa.) */
  function hayMuro(a: [number, number], b: [number, number]) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return l > .05 && l < 12 && !!fisica.castRay(new RAPIER.Ray({ x: a[0], y: 1, z: a[1] }, { x: dx / l, y: 0, z: dz / l }), l + .3, true, undefined, GRUPO.rayoMuro); }
  function libre(x: number, z: number) { return !fisica.intersectionWithShape({ x, y: 1, z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(.5, .32), undefined, GRUPO.persona); }
  function bajar() {
    const c = N.coche; if (!c) return; if (Math.abs(c.c!.avance) > 4 && c.fuego <= 0) { aviso('Frena antes de bajar'); return; } const a = c.ang, m = MODELOS[c.tipo], l = m.ancho / 2 + .55, f = m.largo / 2 + .6;
    // puerta izquierda, derecha, detrás y delante: la primera que esté libre
    const sitios = [[0, -l], [0, l], [-1.2, -l], [-1.2, l], [-f, 0], [f, 0]].map(([d, s]) => [c.x + Math.cos(a) * d + Math.sin(a) * s, c.z - Math.sin(a) * d + Math.cos(a) * s]);
    const llega = (x: number, z: number) => { const d = Math.hypot(x - c.x, z - c.z); return !fisica.castRay(new RAPIER.Ray({ x: c.x, y: 1, z: c.z }, { x: (x - c.x) / d, y: 0, z: (z - c.z) / d }), d + .3, true, undefined, GRUPO.rayoMuro); };
    const s = sitios.find(([x, z]) => libre(x, z) && llega(x, z)); if (!s) { aviso('No hay sitio para bajar'); return; } soltarCoche(true); modo = 'pie'; pie.activar(true); pie.poner(s[0], s[1], a); fijar(s[0], s[1], a); botones();
  }
  function soltarCoche(dejarlo: boolean) { const c = N.coche; if (!c) return; fisica.removeRigidBody(c.cuerpo!); c.cuerpo = null; c.c = null; N.coche = null; if (dejarlo) flota.meter(c); else if (c.v) { escena.remove(c.v); c.v.soltar(); c.v = null; } }
  function explotar(c: Coche) {
    c.fuego = 0; c.vida = 0; c.quemado = true; if (c.c && c !== N.coche) trafico.soltar(c); efectos.explosion(c.x, .9, c.z); sonido.explosion(c.x, c.z); flota.visual(c).quemar(); for (let i = 0; i < 4; i++) c.v!.abollar(Math.cos(i * 1.57), Math.sin(i * 1.57), 12); gente.onda(c.x, c.z, 8, 110);
    for (const o of [...flota.coches, ...(N.coche && N.coche !== c ? [N.coche] : [])]) { const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz); if (o === c || d > 9 || o.quemado) continue; N.danar(o, 15 * (1 - d / 11), dx / d, dz / d); o.cuerpo?.applyImpulse({ x: -dx / d * 5000, y: 0, z: -dz / d * 5000 }, true); }
    const d = Math.hypot(ahora.x - c.x, ahora.z - c.z); if (N.coche === c) N.herir(200, 0, 0); else if (d < 9) N.herir(70 * (1 - d / 10), (ahora.x - c.x) / (d || 1), (ahora.z - c.z) / (d || 1), d < 6); sacudida = Math.max(sacudida, .9 * Math.max(0, 1 - d / 60));
  }
  flota.alGolpear = (c, f, dx, dz) => { const d = Math.hypot(c.x - ahora.x, c.z - ahora.z); if (d > 90) return; const t = performance.now(); if (t - (ultGolpe.get(c) ?? 0) < 130) return; ultGolpe.set(c, t); sonido.choque(f, c.x, c.z); N.danar(c, f, dx, dz); if (c.c && N.coche && d < 8) enojo(c, f); };
  const ultGolpe = new WeakMap<Coche, number>();
  /** El conductor al que has dado: baja a pedirte cuentas o acelera asustado. */
  function enojo(c: Coche, f: number) { const p = trafico.pilotos.find(q => q.c === c); if (!p || p.ruta) return; sonido.claxon(c.x, c.z, .6); if (f > 3 && Math.random() < .5) { trafico.soltar(c); gente.conductor(c, true); } else p.prisa = 6; }
  const botones = () => { $('pie').hidden = modo !== 'pie'; $('volante').hidden = modo !== 'coche'; $('hud').classList.toggle('coche', modo === 'coche'); };
  /** Lleva al jugador a pie a un punto; lo acerca a la calle más próxima y espera a que cargue la zona. */
  async function irA(x: number, z: number, ang = 0, alPaso = true) {
    pausa = true; soltarCoche(false); modo = 'pie'; pie.activar(true); tumbado = 0;
    // Siempre sobre una calle: los edificios son huecos y no se puede aparecer dentro.
    const [zx0, zy0, zx1, zy1] = mundo.zona, enZona = (px: number, pz: number) => px > zx0 + 12 && px < zx1 - 12 && -pz > zy0 + 12 && -pz < zy1 - 12, sitios: [number, number][] = []; let eje: [number, number] | null = null;
    if (alPaso) {                                                          // la calle más cercana; si es de coches, en la acera
      const c = mapa.cercana(x, -z, 60, k => k.h !== 'steps' && k.h !== 'motorway');
      if (c) { if (c.c.v) eje = [c.x, -c.y]; if (c.c.v) for (const s of [1, -1]) { const o = (c.c.w / 2 + 1) * s; sitios.push([c.x + Math.sin(c.ang) * o, -c.y + Math.cos(c.ang) * o]); } sitios.push([c.x, -c.y]); }
    } else sitios.push([x, z]);
    const nodos: [number, number][] = []; for (let i = 0; i < mundo.nodos.length; i += 2) nodos.push([mundo.nodos[i], -mundo.nodos[i + 1]]);
    sitios.push(...nodos.sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z)).slice(0, 400)); const validos = sitios.filter(([a, b]) => enZona(a, b)); [x, z] = validos[0];
    pie.poner(x, z, ang); fijar(x, z, ang); mira = ang; botones(); trafico.vaciar(); gente.vaciar(); await cargar(x, z, 180); const s = validos.slice(0, 40).find(([a, b]) => libre(a, b) && !enCasa(a, -b) && (!eje || !hayMuro(eje, [a, b]))); if (s) { pie.poner(s[0], s[1], ang); fijar(s[0], s[1], ang); }
  }
  async function cargar(x: number, z: number, radio: number, avance?: (p: number) => void) {
    const t0 = performance.now(); while (terreno.listo(x, z, radio) < 1) { terreno.actualizar(x, z, Math.max(radio, cal.vista)); avance?.(terreno.listo(x, z, radio)); await new Promise(r => setTimeout(r, 8)); if (performance.now() - t0 > 45000) throw new Error('El mapa tarda demasiado en cargar'); }
    flota.actualizar(1, x, z); plantarPostes(x, z); fisica.step(); fisica.step();
  }
  function guardar() { if (modo === 'entrando') return; const c = N.coche; guardarPartida({ v: 2, x: ahora.x, z: ahora.z, ang: ahora.a, coche: c && !c.quemado ? { tipo: c.tipo, color: c.color } : null, nivel, robados, vida: Math.max(30, vida), dinero: N.dinero, hechas: [...misiones.hechas], armas: { tiene: armas.tiene, reserva: armas.reserva, cargador: armas.cargador, actual: armas.actual }, hora: clima.hora, clima: clima.clima, auto: clima.automatico, volumen: sonido.volumen, aspecto }); }
  async function reaparecer() { muriendo = 0; const era = N.dinero; N.dinero = Math.round(N.dinero * .9); if (misiones.actual) misiones.fin(false, 'te has desmayado'); await irA(-136, 172, 0); vida = 100; dano = 0; N.yo.vivo = true; desmayos++; $('dano').classList.remove('fin'); yoF.inc = 0; seguir(); aviso(era > 9 ? `Despiertas en la Alameda. La cura te cuesta ${era - N.dinero} €` : 'Despiertas en la Alameda', 5); }

  // ------------------------------------------------------------ menús
  const abrir = (id: string) => { pausa = true; ent.soltarTodo(); $(id).hidden = false; sonido.pausar(true); guardar(); };
  const seguir = () => { $('menu').hidden = $('plano').hidden = true; (document.activeElement as HTMLElement | null)?.blur(); pausa = false; ultimo = performance.now(); sonido.pausar(false); };
  function verMenu() {
    abrir('menu'); const c = $('cuerpo'); c.replaceChildren(); const h = (t: string) => { const e = document.createElement('h3'); e.textContent = t; c.append(e); }, fila = () => { const e = document.createElement('div'); e.className = 'fila'; c.append(e); return e; }, otra = () => { const y = c.scrollTop; verMenu(); c.scrollTop = y; };
    const boton = (en: HTMLElement, t: string, f: () => void, si = false) => { const b = document.createElement('button'); b.textContent = t; b.classList.toggle('si', si); b.onclick = f; en.append(b); return b; }, parrafo = (html: string) => { const e = document.createElement('p'); e.innerHTML = html; c.append(e); };
    let f = fila(); boton(f, 'Ver el mapa', () => { $('menu').hidden = true; verMapa(); }); boton(f, 'Pantalla completa', completa); boton(f, 'Volver a la Plaza del Rey', async () => { await irA(SALIDA.x, SALIDA.z, SALIDA.ang, false); seguir(); });
    boton(f, 'Cambiar de personaje', async () => { aspecto = (aspecto + 1) % ASPECTOS.length; const a = multitud.avatares.find(a => a.id === ASPECTOS[aspecto]) ?? await multitud.cargar(ASPECTOS[aspecto]); yoF = multitud.ficha(a); vestir(); gente.mio = a.id; seguir(); });
    h('Misiones'); if (misiones.actual) { boton(fila(), `Dejar «${misiones.actual.n}»`, () => { misiones.fin(false, 'la has dejado'); seguir(); }); }
    for (const m of misiones.lista) { const d = document.createElement('div'), t = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); d.className = 'tarea'; b.textContent = `${misiones.hechas.has(m.id) ? '✓ ' : ''}${m.n} · ${m.premio} €`; s.textContent = `${m.quien}: ${m.desc}`; t.append(b, s); d.append(t); c.append(d); if (!misiones.actual) { const k = document.createElement('button'); k.textContent = 'Ir con GPS'; k.onclick = () => { gps.poner(m.x, m.y, m.n); seguir(); }; d.append(k); } }
    h('Tiempo'); f = fila(); boton(f, 'Cambia solo', () => { clima.automatico = true; otra(); }, clima.automatico); CLIMAS.forEach((q, i) => boton(f, q.n, () => { clima.automatico = false; clima.poner(i, true); otra(); }, !clima.automatico && clima.clima === i));
    f = fila(); f.style.marginTop = '8px'; for (const [t, q] of [['Amanecer', 7], ['Mediodía', 13], ['Atardecer', 20.2], ['Noche', 23]] as const) boton(f, t, () => { clima.hora = q; seguir(); });
    h('Sonido'); f = fila(); for (const [t, v] of [['Sin sonido', 0], ['Bajo', .4], ['Alto', 1]] as const) boton(f, t, () => { sonido.poner(v); otra(); }, sonido.volumen === v);
    h('Calidad gráfica'); f = fila(); for (const [n, t] of [['auto', 'Automática'], ['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta']] as [Nivel, string][]) boton(f, t, () => { calidad(n); otra(); }, n === nivel); boton(f, $('fps').hidden ? 'Mostrar fps' : 'Ocultar fps', () => { $('fps').hidden = !$('fps').hidden; otra(); });
    h('Puntos de control'); parrafo('Pulsa uno para ir allí y compáralo con Google Maps (la lista con enlaces está en PUNTOS_CONTROL.md).');
    for (const p of puntos) { const b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('span'); b.className = 'punto'; n.textContent = String(p.k); t.textContent = p.d.join(' · '); b.append(n, t); b.onclick = async () => { b.disabled = true; await irA(p.x, -p.y); seguir(); aviso(`Punto ${p.k}: ${p.n}`, 5); }; c.append(b); }
    h('Créditos'); parrafo('Calles, sentidos y nombres: © colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, licencia ODbL.'); parrafo('Edificios y plantas: © Dirección General del Catastro (servicio INSPIRE), datos transformados para el juego.'); parrafo('Contraste: ortofoto PNOA, © Instituto Geográfico Nacional de España, CC BY 4.0.');
    parrafo('Personas: Microsoft Rocketbox (MIT). Vehículos: gazebo_models, Open Source Robotics Foundation (CC BY 3.0), modificados. Sonidos: Kenney (CC0). Motor: Three.js y Rapier.'); boton(fila(), 'Licencias completas', async () => { const r = await fetch('LICENCIAS.txt'), e = document.createElement('pre'); e.textContent = await r.text(); c.append(e); e.scrollIntoView(); });
    parrafo('Los colores de las fachadas, las alturas en metros, las farolas y los coches aparcados son aproximados.');
  }

  // ---- mapa: tocar un punto → teletransporte o GPS
  let elegido: { x: number; y: number; n: string } | null = null; const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function elegir(x: number, y: number, n?: string) {
    const c = mapa.cercana(x, y, 80, q => !!q.n) ?? mapa.cercana(x, y, 80, () => true); elegido = { x, y, n: n ?? c?.c.n ?? 'Punto del mapa' }; const [x0, y0, x1, y1] = mundo.zona, vale = x > x0 && x < x1 && y > y0 && y < y1; $('pista').hidden = true; $('destino').hidden = false;
    $('d-nombre').textContent = vale ? elegido.n || 'Punto del mapa' : 'Fuera de la zona hecha'; const d = Math.hypot(x - ahora.x, y + ahora.z); $('d-dist').textContent = d < 1000 ? `a ${Math.round(d)} m` : `a ${(d / 1000).toFixed(1).replace('.', ',')} km`; $<HTMLButtonElement>('b-tele').disabled = $<HTMLButtonElement>('b-gps').disabled = !vale;
  }
  mapa.alPulsar = (x, y, m) => { $('hallazgos').replaceChildren(); $('q-calle').blur(); elegir(x, y, m?.n); };
  function verMapa() { abrir('plano'); mapa.marcas = [...misiones.marcas(), ...objetos.marcas()]; elegido = null; $('destino').hidden = true; $('pista').hidden = false; $('b-quitar-gps').hidden = !gps.destino || gps.deMision; $<HTMLInputElement>('q-calle').value = ''; $('hallazgos').replaceChildren(); mapa.abrir($<HTMLCanvasElement>('grande'), ahora.x, -ahora.z, ahora.a, []); }
  const sitios = new Map<string, [number, number]>(); for (const [n, x, y] of mundo.lugares) sitios.set(n, [x, y]); for (const c of mundo.calles) if (c.n && !sitios.has(c.n)) { const k = c.p[c.p.length >> 1]; sitios.set(c.n, mapa.nodo(k)); }
  $('q-calle').oninput = () => { const q = llano($<HTMLInputElement>('q-calle').value.trim()), l = $('hallazgos'); l.replaceChildren(); if (q.length < 2) return; const r = [...sitios.keys()].filter(n => llano(n).includes(q)).sort((a, b) => llano(a).indexOf(q) - llano(b).indexOf(q) || a.length - b.length).slice(0, 8); for (const n of r) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { l.replaceChildren(); $('q-calle').blur(); const [x, y] = sitios.get(n)!; mapa.centrar(x, y); elegir(x, y, n); }; l.append(b); } if (!r.length) { const b = document.createElement('button'); b.textContent = 'No está en la zona hecha'; b.disabled = true; l.append(b); } };
  $('b-tele').onclick = async () => { const d = elegido; if (!d) return; $('d-nombre').textContent = 'Viajando…'; if (misiones.actual) misiones.fin(false, 'te has ido'); await irA(d.x, -d.y, ahora.a); seguir(); aviso(d.n, 3); };
  $('b-gps').onclick = () => { if (!elegido) return; gps.poner(elegido.x, elegido.y, elegido.n); seguir(); aviso(`GPS: ${elegido.n}`, 3); }; $('b-quitar-gps').onclick = () => { gps.quitar(); mapa.ruta = mapa.destino = null; $('b-quitar-gps').hidden = true; mapa.grande(); };
  async function completa() { try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (screen.orientation as unknown as { lock(o: string): Promise<void> }).lock('landscape'); } catch { /* el navegador no lo permite */ } }
  $('b-menu').onclick = verMenu; $('b-cerrar').onclick = $('b-cerrar-mapa').onclick = seguir; $('mini').onclick = verMapa; $('b-mas').onclick = () => { mapa.zoom(1.4); mapa.grande(); }; $('b-menos').onclick = () => { mapa.zoom(1 / 1.4); mapa.grande(); };

  // ------------------------------------------------------------ simulación a paso fijo
  let tGolpe = 0;
  function paso() {
    antes.x = ahora.x; antes.z = ahora.z; antes.a = ahora.a; const [jx, jy] = ent.direccion(), c = N.coche; tGolpe -= PASO; tPoste -= PASO; if (tPoste <= 0) { tPoste = .4; plantarPostes(ahora.x, ahora.z); }
    if (modo === 'coche' && c) { const k = c.c!; k.potencia = c.vida <= 0 ? .3 : .55 + .45 * Math.min(1, c.vida / MODELOS[c.tipo].vida * 1.6); k.paso(muriendo ? { gas: 0, freno: 0, giro: 0, mano: true } : { gas: ent.tecla('gas', 'KeyW', 'ArrowUp') ? 1 : 0, freno: ent.tecla('freno', 'KeyS', 'ArrowDown') ? 1 : 0, giro: jx, mano: ent.tecla('mano', 'Space') }); }
    else if (modo === 'pie') { const f = tumbado > 0 ? 0 : -jy, d = tumbado > 0 ? 0 : jx, q = armas.apunta > 0 && armas.actual > 0 && tumbado <= 0; if (q) pie.ang += vuelta(N.yo.ang - pie.ang) * .25; pie.paso(Math.cos(mira) * f + Math.sin(mira) * d, -Math.sin(mira) * f + Math.cos(mira) * d, ent.tecla('correr', 'ShiftLeft', 'ShiftRight'), !q); }
    trafico.paso(PASO); fisica.step(); flota.golpes();
    if (modo === 'coche' && c) {
      const p = c.cuerpo!.translation(), v = c.cuerpo!.linvel(); ahora.x = c.x = p.x; ahora.z = c.z = p.z; ahora.a = c.ang = angulo(c.cuerpo!.rotation()); N.yo.vx = v.x; N.yo.vz = v.z; N.yo.vel = Math.hypot(v.x, v.z); const g = c.c!.golpe; c.c!.golpe = 0;
      if (g > 2.4 && tGolpe <= 0) { tGolpe = .13; sonido.choque(g); N.danar(c, g, c.c!.gx, c.c!.gz); sacudida = Math.min(.6, g * .04); navigator.vibrate?.(Math.min(90, g * 9)); if (g > 7.5) N.herir((g - 7) * 2.2, 0, 0); const o = flota.cercano(c.x + c.c!.gx * 3, c.z + c.c!.gz * 3, 2, q => !!q.c); if (o) enojo(o, g); }
    } else if (modo === 'pie') { ahora.x = pie.x; ahora.z = pie.z; ahora.a = pie.ang; N.yo.vel = pie.vel; N.yo.vx = Math.cos(pie.ang) * pie.vel; N.yo.vz = -Math.sin(pie.ang) * pie.vel; }
    N.yo.x = ahora.x; N.yo.z = ahora.z; if (armas.apunta <= 0) N.yo.ang = ahora.a;
  }
  const listaCoches = () => { const l: Parameters<Gente['actualizar']>[1] = []; for (const c of flota.coches) if (c.cuerpo && (c.vx || c.vz)) l.push({ x: c.x, z: c.z, ang: c.ang, tipo: c.tipo, vx: c.vx, vz: c.vz, mio: false, c }); const c = N.coche; if (c) l.push({ x: c.x, z: c.z, ang: c.ang, tipo: c.tipo, vx: N.yo.vx, vz: N.yo.vz, mio: true, c }); return l; };

  let ultimo = 0, resto = 0, tHud = 0, tGuardar = 0, fps = 60, sacudida = 0, tHumo = 0, tAtropello = 0; const ojo = new THREE.Vector3(), a3 = new THREE.Vector3();
  function cuadro(t: number) {
    requestAnimationFrame(cuadro); const real = Math.min(1, (t - ultimo) / 1000); ultimo = t; if (pausa || real <= 0) return; const dt = Math.min(.1, real); fps += (1 / real - fps) * .05; if (nivel === 'auto' && regulador.medir(real)) { if (regulador.pixel < .85) sombras(false); medir(); } if (N.coche) flota.visual(N.coche);

    // ---- acciones de una pulsación
    if (modo === 'pie' && !muriendo && tumbado <= 0) {
      { const q = flota.cercano(ahora.x, ahora.z, 1.8); if (q) { cercano = q; tCerca = .6; } else if ((tCerca -= dt) < 0 || !cercano || cercano.quemado || Math.hypot(cercano.x - ahora.x, cercano.z - ahora.z) > 6.5) cercano = null; } if (ent.toque('saltar', 'Space')) pie.saltar(); if (ent.toque('arma', 'KeyQ')) armas.cambiar(); if (ent.toque('KeyR')) armas.recargar(); const g = armas.actualizar(dt, ent.tecla('fuego', 'KeyJ', 'Enter'), mira, alza, yoF); if (g) { gesto = g; tGesto = multitud.dura(yoF, g); yoF.clip = ''; }
      N.yo.apunta = armas.apunta > 0 && armas.actual > 0; if (cercano && ent.toque('coche', 'KeyE', 'KeyF')) robar(cercano);
    } else if (modo === 'coche') { if (!muriendo && ent.toque('bajar', 'KeyE', 'KeyF')) bajar(); if (ent.toque('claxon', 'KeyH')) { sonido.claxon(undefined, undefined, .45); for (const p of gente.lista) if (Math.hypot(p.f.x - ahora.x, p.f.z - ahora.z) < 11 && p.estado === 'anda') { gente.huir(p, ahora.x, ahora.z); p.t = 1.5; } } }
    if (misiones.cerca && ent.toque('mision', 'KeyG')) misiones.empezar(misiones.cerca); if (ent.toque('KeyM')) { verMapa(); return; } if (ent.toque('Escape')) { verMenu(); return; }

    if (modo === 'entrando' && N.coche) {         // el personaje va a la puerta y sube
      tEntrar += dt; const c = N.coche, m = MODELOS[c.tipo], a = c.ang, l = m.ancho / 2 + .35, px = c.x - Math.sin(a) * l, pz = c.z - Math.cos(a) * l, k = suave(9, dt); ahora.x += (px - ahora.x) * k; ahora.z += (pz - ahora.z) * k; ahora.a += vuelta(a - Math.PI / 2 - ahora.a) * k; Object.assign(antes, ahora); if (tEntrar > .55) conducir();
    }
    resto = Math.min(resto + dt, PASO * 5); while (resto >= PASO) { paso(); resto -= PASO; }
    const k = resto / PASO, x = antes.x + (ahora.x - antes.x) * k, z = antes.z + (ahora.z - antes.z) * k, a = antes.a + vuelta(ahora.a - antes.a) * k; ySuelo += (terreno.altura(x, z) - ySuelo) * suave(14, dt); N.yo.y = ySuelo;

    // ---- salud
    if (muriendo) { muriendo -= dt; if (muriendo < 1.2) $('dano').classList.add('fin'); if (muriendo <= 0) { reaparecer(); return; } } else if ((tCura += dt) > 7 && vida < 60) vida = Math.min(60, vida + dt * 6);
    dano = Math.max(vida < 25 && !muriendo ? .35 : 0, dano - dt * 1.5); $('dano').style.opacity = String(muriendo && muriendo < 1.2 ? 1 - Math.max(0, muriendo - .4) : dano); if (tumbado > 0) tumbado -= dt;

    // ---- gente, tráfico, coches rotos
    trafico.personas = gente.lista.filter(p => !p.ko).map(p => [p.f.x, p.f.z]); gente.actualizar(dt, listaCoches()); perros.actualizar(dt); flota.actualizar(dt, x, z); tHumo -= dt; const humea = tHumo <= 0; if (humea) tHumo = .07;
    for (const c of N.coche ? [...flota.coches, N.coche] : flota.coches) if (c.v) { const r = c.vida / MODELOS[c.tipo].vida, l = MODELOS[c.tipo].largo * .32, cx = c.x + Math.cos(c.ang) * l, cz = c.z - Math.sin(c.ang) * l; if (humea && r < .4 && Math.hypot(c.x - x, c.z - z) < 110) { if (r > 0 ? Math.random() < .4 : !c.quemado || Math.random() < .3) efectos.humo(cx, 1, cz, r > 0 ? 1 - r * 2.4 : 1); if (c.fuego > 0) efectos.fuego(cx, .9, cz); } if (c.fuego > 0 && (c.fuego -= dt) <= 0) explotar(c); }
    if (modo === 'pie' && tumbado <= 0 && (tAtropello -= dt) <= 0) for (const p of trafico.pilotos) { const v = Math.hypot(p.c.vx, p.c.vz); if (v > 3 && flota.distancia(p.c, x, z) < .45) { tAtropello = 1; sonido.atropello(x, z); N.herir((v - 2) * 5, p.c.vx / v, p.c.vz / v, true); } }

    let vel = pie.vel; const c = N.coche;
    if (modo === 'coche' && c) { const q = c.c!; vel = Math.abs(q.avance); c.v!.position.set(x, 0, z); c.v!.rotation.y = a; c.v!.animar(dt, q.avance, -q.volante, q.cabeceo, q.balanceo); c.v!.luces(true); }
    else {                                        // el personaje del jugador
      const f = yoF; f.x = x; f.y = ySuelo + pie.salto; f.z = z; f.a = a; tGesto -= dt; const caido = tumbado > .5; f.inc += ((caido ? -1.5 : 0) - f.inc) * suave(9, dt); if (caido) f.y += .12;
      const v = modo === 'entrando' ? 2 : pie.vel; if (caido) multitud.viste(f, 'quieto'); else if (tGesto > 0) { if (f.clip !== gesto) { multitud.viste(f, gesto); f.ph = -SU.uTime.value * f.fps; } } else if (N.yo.apunta) multitud.viste(f, v > .4 ? 'apuntaAnda' : 'apuntar', v); else if (pie.salto > .05) multitud.viste(f, 'correr', 2.2); else multitud.viste(f, v < .25 ? 'quieto' : v < 3.1 ? 'andar' : 'correr', v);
    }

    // ---- cámara
    const sens = 2.6 / pantalla.h; mira -= ent.camara.x * sens; alza = Math.max(-.12, Math.min(1.15, alza + ent.camara.y * sens)); const suelta = performance.now() / 1000 - ent.ultimaCamara > 1.3, enCoche = modo === 'coche';
    if (enCoche && suelta && vel > 1.5) { mira += vuelta(a + (c!.c!.avance < -1.5 ? Math.PI : 0) - mira) * suave(3.2, dt); alza += (.2 - alza) * suave(1.6, dt); } else if (modo === 'pie' && suelta && Math.abs(ent.direccion()[0]) > .3 && !N.yo.apunta) mira -= ent.direccion()[0] * dt * .85;
    if (N.yo.apunta && armas.blanco) { const b = armas.blanco.f; mira += vuelta(Math.atan2(-(b.z - z), b.x - x) - mira) * suave(5, dt); }
    const grande = enCoche ? MODELOS[c!.tipo] : null, meta = grande ? 3.4 + grande.largo * .75 + vel * .055 : N.yo.apunta ? 2.7 : 3.9, alto = grande ? .55 + grande.alto * .62 : 1.55, lado = N.yo.apunta ? .55 : 0; foco.set(x + Math.sin(mira) * lado, ySuelo + alto + pie.salto * .5, z + Math.cos(mira) * lado); a3.set(-Math.cos(mira) * Math.cos(alza), Math.sin(alza), Math.sin(mira) * Math.cos(alza));   // del foco hacia el ojo
    const choque = fisica.castRay(new RAPIER.Ray(foco, a3), meta + .4, true, undefined, GRUPO.rayoMuro), d = choque ? Math.max(.7, choque.timeOfImpact - .35) : meta; dist = d < dist ? d : dist + (d - dist) * suave(4, dt); ojo.copy(foco).addScaledVector(a3, dist); ojo.y = Math.max(ojo.y, ySuelo + .35);
    if (sacudida > .01) { ojo.x += (Math.random() - .5) * sacudida; ojo.y += (Math.random() - .5) * sacudida; sacudida *= Math.exp(-dt * 9); } camara.position.copy(ojo); camara.lookAt(foco.x, foco.y + (enCoche ? .35 : .12), foco.z); const fov = 62 + (enCoche ? Math.min(14, vel * .3) : 0); if (Math.abs(camara.fov - fov) > .1) { camara.fov += (fov - camara.fov) * suave(4, dt); camara.updateProjectionMatrix(); } camara.updateMatrixWorld(); tronco.setFromProjectionMatrix(mp.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));

    // ---- dibujo de personas
    multitud.empezar(); gente.dibujar(ojo.x, ojo.z); const veYo = !enCoche && dist > 1.1; if (veYo) multitud.dibuja(yoF, 0); multitud.acabar(); armas.colocar(yoF, veYo && tumbado <= 0 && tGesto <= 0);
    clima.actualizar(dt, foco, cal.vista); entorno.actualizar(); terreno.actualizar(x, z, cal.vista); efectos.actualizar(dt); misiones.actualizar(dt); gps.actualizar(dt, x, -z, enCoche);
    objetos.actualizar(dt, SU.uTime.value, x, z, modo === 'pie' && !muriendo, q => { if (q < 4) { armas.coger(q); armas.cambiar(q); aviso(`${ARMAS[q].n} · +${ARMAS[q].caja} balas`, 3); } else { if (vida >= 100) return false; vida = 100; aviso('Curado', 2); } sonido.aviso('recoger'); return true; });

    // ---- sonido
    sonido.oido = { x, z, mira }; const lluv = clima.lluvia, noche = SU.uLit.value; sonido.bucle('lluvia', lluv * .16); sonido.bucle('viento', .025 + lluv * .05); sonido.bucle('ciudad', .16 - noche * .08); sonido.bucle('pasos', modo === 'pie' && pie.vel > .5 && pie.salto < .05 && tumbado <= 0 ? .35 : 0, .55 + pie.vel * .13);
    if (enCoche && c) { const v = c.c!.avance, m = Math.min(4, Math.floor(Math.abs(v) / 9)), rev = (Math.abs(v) - m * 9) / 9; sonido.bucle('motor', muriendo ? 0 : .22 + (ent.tecla('gas', 'KeyW', 'ArrowUp') ? .16 : 0), (.55 + rev * .75 + m * .1) * (c.tipo > 5 ? .65 : c.tipo > 2 ? .85 : 1)); sonido.bucle('derrape', Math.abs(c.c!.deriva) > 2.2 ? Math.min(.5, Math.abs(c.c!.deriva) * .07) : 0, .9); } else { sonido.bucle('motor', 0); sonido.bucle('derrape', 0); }
    let cerca = 0, vc = 0; for (const p of trafico.pilotos) { const q = Math.max(0, 1 - Math.hypot(p.c.x - x, p.c.z - z) / 40) ** 2; if (q > cerca) { cerca = q; vc = Math.abs(p.c.c?.avance ?? 0); } } sonido.bucle('motorIA', cerca * .24, .55 + vc * .05);

    // ---- rótulos
    for (const v of voces) { v.t -= dt; const [px, py, ve] = pantallaDe(v.q.x, v.q.y + 2.12, v.q.z); v.e.style.transform = `translate(${px}px,${py}px) translate(-50%,-100%)`; v.e.style.opacity = ve ? String(Math.min(1, v.t * 3)) : '0'; if (v.t <= 0) v.e.remove(); } for (let i = voces.length - 1; i >= 0; i--) if (voces[i].t <= 0) voces.splice(i, 1);
    const b = N.yo.apunta && modo === 'pie' ? armas.blanco : null; $('mirilla').hidden = !b; if (b) { const [px, py] = pantallaDe(b.f.x, b.f.y + 1.2, b.f.z); $('mirilla').style.transform = `translate(${px}px,${py}px)`; }
    if ((tHud -= dt) <= 0) {
      tHud = .1; mapa.ruta = gps.ruta?.pts ?? null; mapa.destino = gps.destino; mapa.marcas = [...misiones.marcas(), ...objetos.marcas()]; mapa.dibujarMini(x, -z, mira, a, enCoche); $('b-coche').hidden = !cercano || modo !== 'pie' || tumbado > 0; $('t-coche').textContent = cercano?.id.startsWith('s') && !cercano.c ? 'Subir' : 'Robar';
      const q = mapa.cercana(x, -z, 22, q => !!q.n); $('calle').textContent = q ? q.c.n : ''; $('kmh').textContent = String(Math.round(vel * 3.6)); if (c) $('modelo').textContent = `${MODELOS[c.tipo].nombre} · ${Math.max(0, Math.round(c.vida / MODELOS[c.tipo].vida * 100))} %`;
      ($('vida').firstElementChild as HTMLElement).style.transform = `scaleX(${vida / 100})`; $('vida').classList.toggle('mal', vida < 35); $('dinero').textContent = `${N.dinero} €`; $('reloj').textContent = clima.reloj;
      const ar = ARMAS[armas.actual]; $('n-arma').textContent = ar.n; $('balas').textContent = armas.actual ? armas.recargando ? 'recargando' : `${armas.cargador[armas.actual]} / ${armas.reserva[armas.actual]}` : 'cambiar'; $('t-fuego').textContent = armas.actual ? 'Disparar' : 'Pegar';
      $('gps').hidden = !gps.destino || !gps.texto; $('t-gps').textContent = gps.texto; $('giro').textContent = gps.giro === 1 ? '↱' : gps.giro === -1 ? '↰' : gps.giro === 2 ? '↶' : '↑'; const mt = misiones.texto; $('mision').hidden = !mt; $('mision').textContent = misiones.reloj > 0 ? `${mt} · ${Math.ceil(misiones.reloj)} s` : mt; $('b-mision').hidden = !misiones.cerca; if (misiones.cerca) $('b-mision').textContent = `Misión: ${misiones.cerca.n}`;
      $('fps').textContent = `${Math.round(fps)} fps · ${render.info.render.calls} dib. · ${Math.round(render.info.render.triangles / 1000)}k tri · ×${render.getPixelRatio().toFixed(2)}`; const [x0, y0, x1, y1] = mundo.zona; if (Math.min(x - x0, x1 - x, -z - y0, y1 + z) < 14) aviso('Aquí acaba la zona hecha');
    }
    if (tAviso > 0 && (tAviso -= dt) <= 0) $('aviso').textContent = ''; if ((tGuardar += dt) > 5) { tGuardar = 0; guardar(); } ent.finDeCuadro(); render.render(escena, camara);
  }

  // ------------------------------------------------------------ inicio
  calidad(nivel); const jugar = $<HTMLButtonElement>('b-jugar'), [x0, y0, x1, y1] = mundo.zona, vale = partida && partida.x > x0 && partida.x < x1 && -partida.z > y0 && -partida.z < y1, s = vale ? partida! : { ...SALIDA, coche: null }, av = (p: number) => prog(.35 + p * .65);
  if (vale && s.coche && MODELOS[s.coche.tipo] && COLORES[s.coche.color] !== undefined) { fijar(s.x, s.z, s.ang); mira = s.ang; await cargar(s.x, s.z, 260, av); subir(nuevoCoche({ id: '', x: s.x, z: s.z, ang: s.ang, tipo: s.coche.tipo, color: s.coche.color })); pie.activar(false); conducir(); } else { await cargar(s.x, s.z, 260, av); await irA(s.x, s.z, s.ang, false); }
  prog(1); jugar.disabled = false; jugar.textContent = vale ? 'Continuar' : 'Jugar';
  jugar.onclick = () => { completa(); void sonido.iniciar(); $('inicio').hidden = true; $('hud').hidden = false; ent.activa = true; medir(); seguir(); if (!vale) aviso('Toca el minimapa para teletransportarte o poner el GPS', 7); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { guardar(); if (!pausa) verMenu(); } });
  requestAnimationFrame(cuadro);
  // el resto de personajes se descarga mientras se juega
  void perros.cargar().catch(e => console.warn('Perros', e));
  (async () => { const n = { auto: 14, baja: 9, media: 14, alta: 24 }[nivel]; for (const id of [...PERSONAS].sort(() => Math.random() - .5).slice(0, n)) if (!multitud.avatares.some(a => a.id === id)) try { await multitud.cargar(id); } catch (e) { console.warn('Personaje', id, e); } })();

  // acceso para las pruebas automáticas (tools/probar.mjs)
  (window as unknown as Record<string, unknown>).__isla = {
    estado: () => ({ modo, x: ahora.x, z: ahora.z, a: ahora.a, vel: modo === 'coche' ? N.coche!.c!.avance : pie.vel, mira, alza, fps, pausa, zonas: terreno.zonas.size, coches: flota.coches.length, robados, calle: $('calle').textContent, draw: render.info.render.calls, tri: render.info.render.triangles, geo: render.info.memory.geometries, tex: render.info.memory.textures, vida, dinero: N.dinero, gente: gente.lista.length, trafico: trafico.pilotos.length, mision: misiones.actual?.id ?? null, texto: misiones.texto, hechas: misiones.hechas.size, gps: gps.texto, ruta: gps.ruta?.pts.length ?? 0, resta: gps.alto, vidaCoche: N.coche?.vida ?? null, atropellos: gente.atropellos, ko: gente.noqueados, disparos: armas.disparos, arma: armas.actual, desmayos }),
    irA, seguir, calidad, mirar: (m: number, a: number, e?: number) => { mira = m; alza = a; ent.ultimaCamara = performance.now() / 1000 + 999; if (e) dist = e; }, coches: () => flota.coches.map(c => [c.x, c.z, c.ang]), invencible: (si: boolean) => { invencible = si; }, clima: (h: number, c: number) => { clima.hora = h; clima.automatico = false; clima.poner(c, true); }, N, gente, perros, trafico, misiones, gps, armas, multitud, explotar, vida: (v: number) => { vida = v; },
    poner: (x: number, z: number, a: number) => { const c = N.coche; if (c) { c.cuerpo!.setTranslation({ x, y: .95, z }, true); c.cuerpo!.setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }, true); c.cuerpo!.setLinvel({ x: 0, y: 0, z: 0 }, true); c.x = x; c.z = z; c.ang = a; fijar(x, z, a); } else { pie.poner(x, z, a); fijar(x, z, a); } },
    coche: (tipo: number, x: number, z: number, a: number) => { soltarCoche(false); subir(nuevoCoche({ id: '', x, z, ang: a, tipo, color: 3 })); pie.activar(false); conducir(); }, pulsar: (b: string, si: boolean) => { if (si) ent.botones.add(b); else ent.botones.delete(b); }, tocar: (b: string) => { ent.pulsados.add(b); }, joy: (x: number, y: number) => { ent.joy.x = x; ent.joy.y = y; }, zona: (x: number, z: number) => { terreno.actualizar(x, z, cal.vista); return terreno.listo(x, z, 120); },
    /** Coste real por paso de CPU, sin contar la GPU. */
    medir: (n: number) => { const t = performance.now(); for (let i = 0; i < n; i++) { paso(); if (i % 4 === 0) gente.actualizar(PASO * 4, listaCoches()); if (i % 15 === 0) flota.actualizar(.31, ahora.x, ahora.z); } return (performance.now() - t) / n; },
  };
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* sin instalación en este visor */ });
arrancar().catch(e => { console.error(e); const b = $<HTMLButtonElement>('b-jugar'); b.textContent = 'Reintentar'; b.disabled = false; b.onclick = () => location.reload(); document.querySelector('#inicio p')!.textContent = `No se ha podido cargar: ${e.message}`; });
