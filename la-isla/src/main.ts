import * as THREE from 'three';
import { CALIDADES, Regulador, guardarPartida, leerPartida, type Calidad, type Nivel } from './ajustes';
import { COLORES, CocheVisual, Conduccion, Flota, MODELOS, angulo, crearCuerpo, type Coche } from './coches';
import { Entorno } from './entorno';
import { Entrada, pantalla } from './entrada';
import { GRUPO, PASO, RAPIER, crearFisica } from './fisica';
import { APie, Muneco } from './jugador';
import { Mapa } from './mapa';
import { Terreno } from './mundo';
import { crearMaterial, crearTexturas } from './texturas';
import type { Mundo, Punto } from './tipos';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const app = $('app');
const suave = (k: number, dt: number) => 1 - Math.exp(-k * dt);
const vuelta = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Punto de salida: Calle Real, junto a la Plaza del Rey. */
const SALIDA = { x: 3, z: -28, ang: Math.PI * .3 };

async function arrancar() {
  const json = async <T>(u: string): Promise<T> => { const r = await fetch(u); if (!r.ok) throw new Error(`No se pudo leer ${u} (${r.status})`); return r.json(); };
  const [mundo, puntos, fisica] = await Promise.all([json<Mundo>('mapa/mundo.json'), json<Punto[]>('mapa/puntos.json'), crearFisica()]);

  // ------------------------------------------------------------ gráficos
  const render = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('escena'), antialias: true, powerPreference: 'high-performance' });
  render.shadowMap.type = THREE.PCFShadowMap;
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(62, 1, .3, 1500);
  const terreno = new Terreno(mundo, escena, fisica, crearMaterial(crearTexturas(render)));
  const entorno = new Entorno(escena, mundo), flota = new Flota(escena, fisica, terreno);
  terreno.alCambiar = () => { flota.rehacer(); entorno.plantar(terreno); };

  // ------------------------------------------------------------ estado
  const partida = leerPartida();
  let nivel: Nivel = partida?.nivel ?? 'auto', cal: Calidad = CALIDADES.media, regulador = new Regulador(2);
  let modo: 'pie' | 'entrando' | 'coche' = 'pie', pausa = true, robados = partida?.robados ?? 0;
  const pie = new APie(fisica), muneco = new Muneco(); escena.add(muneco);
  let coche: { v: CocheVisual; c: Conduccion; cuerpo: RAPIER.RigidBody; tipo: number; color: number } | null = null;
  let tEntrar = 0, cercano: Coche | null = null;
  let mira = 0, alza = .2, dist = 5;                    // cámara: hacia dónde mira, inclinación y distancia
  const antes = { x: 0, z: 0, a: 0 }, ahora = { x: 0, z: 0, a: 0 }, foco = new THREE.Vector3();
  let ySuelo = 0;

  const mapa = new Mapa(mundo, $<HTMLCanvasElement>('mini'));
  const ent = new Entrada($('toque'), $('joy'), $('palo'));
  for (const b of ['correr', 'saltar', 'coche', 'gas', 'freno', 'mano', 'bajar']) ent.boton($('b-' + b), b);

  function medir() {
    pantalla.girada = innerHeight > innerWidth && matchMedia('(pointer: coarse)').matches;
    pantalla.w = pantalla.girada ? innerHeight : innerWidth; pantalla.h = pantalla.girada ? innerWidth : innerHeight;
    app.classList.toggle('girada', pantalla.girada);
    render.setPixelRatio(Math.min(devicePixelRatio, nivel === 'auto' ? regulador.pixel : cal.pixel)); render.setSize(pantalla.w, pantalla.h, false);
    camara.aspect = pantalla.w / pantalla.h; camara.updateProjectionMatrix();
    if (!$('plano').hidden) mapa.grande();
  }
  function calidad(n: Nivel) {
    nivel = n; cal = n === 'auto' ? { vista: 520, pixel: 2, sombras: true } : CALIDADES[n]; regulador = new Regulador(cal.pixel);
    sombras(cal.sombras); medir();
  }
  function sombras(si: boolean) { if (render.shadowMap.enabled !== si) { render.shadowMap.enabled = entorno.sol.castShadow = si; escena.traverse(o => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) m.needsUpdate = true; }); } }
  addEventListener('resize', medir);

  // ------------------------------------------------------------ acciones
  let tAviso = 0;
  const aviso = (t: string, s = 2.5) => { $('aviso').textContent = t; tAviso = s; };
  const fijar = (x: number, z: number, a: number) => { antes.x = ahora.x = x; antes.z = ahora.z = z; antes.a = ahora.a = a; };
  function subir(tipo: number, color: number, x: number, z: number, ang: number) {
    const cuerpo = crearCuerpo(fisica, { id: '', x, z, ang, tipo, color }, true), v = new CocheVisual(tipo, color);
    v.position.set(x, 0, z); v.rotation.y = ang; escena.add(v);
    coche = { v, cuerpo, c: new Conduccion(tipo, cuerpo), tipo, color };
  }
  function robar(c: Coche) {
    flota.sacar(c); subir(c.tipo, c.color, c.x, c.z, c.ang); pie.activar(false); modo = 'entrando'; tEntrar = 0; robados++;
  }
  function conducir() { modo = 'coche'; muneco.visible = false; const p = coche!.cuerpo.translation(); fijar(p.x, p.z, angulo(coche!.cuerpo.rotation())); botones(); aviso(MODELOS[coche!.tipo].nombre); }
  function libre(x: number, z: number) {
    const forma = new RAPIER.Capsule(.5, .32);
    return !fisica.intersectionWithShape({ x, y: 1, z }, { x: 0, y: 0, z: 0, w: 1 }, forma, undefined, GRUPO.persona);
  }
  function bajar() {
    if (!coche) return; if (Math.abs(coche.c.avance) > 4) { aviso('Frena antes de bajar'); return; }
    const p = coche.cuerpo.translation(), a = angulo(coche.cuerpo.rotation()), m = MODELOS[coche.tipo], l = m.ancho / 2 + .55, f = m.largo / 2 + .6;
    // puerta izquierda, derecha, detrás y delante: la primera que esté libre
    const sitios = [[0, -l], [0, l], [-1.2, -l], [-1.2, l], [-f, 0], [f, 0]].map(([d, s]) => [p.x + Math.cos(a) * d + Math.sin(a) * s, p.z - Math.sin(a) * d + Math.cos(a) * s]);
    const llega = (x: number, z: number) => { const d = Math.hypot(x - p.x, z - p.z); return !fisica.castRay(new RAPIER.Ray({ x: p.x, y: 1, z: p.z }, { x: (x - p.x) / d, y: 0, z: (z - p.z) / d }), d + .3, true, undefined, GRUPO.rayoMuro); };
    const s = sitios.find(([x, z]) => libre(x, z) && llega(x, z)); if (!s) { aviso('No hay sitio para bajar'); return; }
    soltarCoche(true); modo = 'pie'; pie.activar(true); pie.poner(s[0], s[1], a); muneco.visible = true; fijar(s[0], s[1], a); botones();
  }
  function soltarCoche(dejarlo: boolean) {
    if (!coche) return; const p = coche.cuerpo.translation(), a = angulo(coche.cuerpo.rotation());
    fisica.removeRigidBody(coche.cuerpo); escena.remove(coche.v); coche.v.soltar();
    if (dejarlo) flota.dejar({ id: '', x: p.x, z: p.z, ang: a, tipo: coche.tipo, color: coche.color }); coche = null;
  }
  const botones = () => { $('pie').hidden = modo !== 'pie'; $('volante').hidden = modo !== 'coche'; $('hud').classList.toggle('coche', modo === 'coche'); };
  /** Lleva al jugador a pie a un punto; lo acerca a la calle más próxima y espera a que cargue la zona. */
  async function irA(x: number, z: number, ang = 0, alPaso = true) {
    pausa = true; soltarCoche(false); modo = 'pie'; pie.activar(true); muneco.visible = true;
    // Candidatos: el punto exacto de la calle más próxima y, si no vale, los cruces y curvas de alrededor.
    // Siempre sobre una calle: los edificios son huecos y no se puede aparecer dentro.
    const [zx0, zy0, zx1, zy1] = mundo.zona, enZona = (px: number, pz: number) => px > zx0 + 12 && px < zx1 - 12 && -pz > zy0 + 12 && -pz < zy1 - 12;
    const sitios: [number, number][] = [];
    if (alPaso) { const c = mapa.cercana(x, -z, 60, k => k.v === 0 && k.h !== 'steps') ?? mapa.cercana(x, -z, 60, () => true); if (c) sitios.push([c.x, -c.y]); } else sitios.push([x, z]);
    const nodos: [number, number][] = []; for (let i = 0; i < mundo.nodos.length; i += 2) nodos.push([mundo.nodos[i], -mundo.nodos[i + 1]]);
    sitios.push(...nodos.sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z)).slice(0, 400));
    const validos = sitios.filter(([a, b]) => enZona(a, b)); [x, z] = validos[0];
    pie.poner(x, z, ang); fijar(x, z, ang); mira = ang; botones(); await cargar(x, z, 180);
    const s = validos.slice(0, 40).find(([a, b]) => libre(a, b)); if (s) { pie.poner(s[0], s[1], ang); fijar(s[0], s[1], ang); }
  }
  async function cargar(x: number, z: number, radio: number, avance?: (p: number) => void) {
    const t0 = performance.now();
    while (terreno.listo(x, z, radio) < 1) {
      terreno.actualizar(x, z, Math.max(radio, cal.vista)); avance?.(terreno.listo(x, z, radio)); await new Promise(r => setTimeout(r, 8));
      if (performance.now() - t0 > 45000) throw new Error('El mapa tarda demasiado en cargar');
    }
    flota.actualizar(1, x, z); fisica.step(); fisica.step();
  }
  function guardar() {
    if (!coche && modo !== 'pie') return;
    guardarPartida({ v: 1, x: ahora.x, z: ahora.z, ang: ahora.a, coche: modo === 'coche' && coche ? { tipo: coche.tipo, color: coche.color } : null, nivel, robados });
  }

  // ------------------------------------------------------------ menús
  const abrir = (id: string) => { pausa = true; ent.soltarTodo(); $(id).hidden = false; guardar(); };
  const seguir = () => { $('menu').hidden = $('plano').hidden = true; pausa = false; ultimo = performance.now(); };
  function verMenu() {
    abrir('menu'); const c = $('cuerpo'); c.replaceChildren();
    const h = (t: string) => { const e = document.createElement('h3'); e.textContent = t; c.append(e); }, fila = () => { const e = document.createElement('div'); e.className = 'fila'; c.append(e); return e; };
    const boton = (en: HTMLElement, t: string, f: () => void, si = false) => { const b = document.createElement('button'); b.textContent = t; b.classList.toggle('si', si); b.onclick = f; en.append(b); return b; };
    const parrafo = (html: string) => { const e = document.createElement('p'); e.innerHTML = html; c.append(e); };
    let f = fila(); boton(f, 'Ver el mapa', () => { $('menu').hidden = true; verMapa(); }); boton(f, 'Pantalla completa', completa);
    boton(f, 'Volver a la Plaza del Rey', async () => { await irA(SALIDA.x, SALIDA.z, SALIDA.ang, false); seguir(); });
    h('Calidad gráfica'); f = fila();
    for (const [n, t] of [['auto', 'Automática'], ['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta']] as [Nivel, string][]) boton(f, t, () => { calidad(n); const y = c.scrollTop; verMenu(); c.scrollTop = y; }, n === nivel);
    boton(f, $('fps').hidden ? 'Mostrar fps' : 'Ocultar fps', () => { $('fps').hidden = !$('fps').hidden; verMenu(); });
    h('Puntos de control'); parrafo('Pulsa uno para ir allí y compáralo con Google Maps (la lista con enlaces está en PUNTOS_CONTROL.md).');
    for (const p of puntos) {
      const b = document.createElement('button'), n = document.createElement('b'), t = document.createElement('span'); b.className = 'punto'; n.textContent = String(p.k); t.textContent = p.d.join(' · '); b.append(n, t);
      b.onclick = async () => { b.disabled = true; await irA(p.x, -p.y); seguir(); aviso(`Punto ${p.k}: ${p.n}`, 5); }; c.append(b);
    }
    h('Fuentes del mapa');
    parrafo('Calles, sentidos y nombres: © colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, licencia ODbL.');
    parrafo('Edificios y plantas: © Dirección General del Catastro (servicio INSPIRE), datos transformados para el juego.');
    parrafo('Contraste: ortofoto PNOA, © Instituto Geográfico Nacional de España, CC BY 4.0.');
    parrafo('Motor: Three.js y Rapier. Modelos, texturas y personajes propios. Las alturas en metros, los coches aparcados y parte de los árboles son aproximados.');
  }
  function verMapa() { abrir('plano'); mapa.abrir($<HTMLCanvasElement>('grande'), ahora.x, -ahora.z, ahora.a, puntos); }
  async function completa() {
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (screen.orientation as unknown as { lock(o: string): Promise<void> }).lock('landscape'); } catch { /* el navegador no lo permite */ }
  }
  $('b-menu').onclick = verMenu; $('b-cerrar').onclick = $('b-cerrar-mapa').onclick = seguir; $('mini').onclick = verMapa;
  $('b-mas').onclick = () => { mapa.zoom(1.4); mapa.grande(); }; $('b-menos').onclick = () => { mapa.zoom(1 / 1.4); mapa.grande(); };

  // ------------------------------------------------------------ simulación a paso fijo
  function paso() {
    antes.x = ahora.x; antes.z = ahora.z; antes.a = ahora.a;
    const [jx, jy] = ent.direccion();
    if (modo === 'coche' && coche) {
      const teclaGas = ent.tecla('KeyW', 'ArrowUp'), teclaFreno = ent.tecla('KeyS', 'ArrowDown');
      coche.c.paso({ gas: ent.tecla('gas') || teclaGas ? 1 : 0, freno: ent.tecla('freno') || teclaFreno ? 1 : 0, giro: jx, mano: ent.tecla('mano', 'Space') });
    } else if (modo === 'pie') {
      const f = -jy, d = jx;                    // adelante y derecha respecto a la cámara
      pie.paso(Math.cos(mira) * f + Math.sin(mira) * d, -Math.sin(mira) * f + Math.cos(mira) * d, ent.tecla('correr', 'ShiftLeft', 'ShiftRight'));
    }
    fisica.step();
    if (modo === 'coche' && coche) { const p = coche.cuerpo.translation(); ahora.x = p.x; ahora.z = p.z; ahora.a = angulo(coche.cuerpo.rotation()); }
    else if (modo === 'pie') { ahora.x = pie.x; ahora.z = pie.z; ahora.a = pie.ang; }
  }

  let ultimo = 0, resto = 0, tHud = 0, tGuardar = 0, fps = 60, sacudida = 0;
  const ojo = new THREE.Vector3(), a3 = new THREE.Vector3();
  function cuadro(t: number) {
    requestAnimationFrame(cuadro);
    const real = Math.min(1, (t - ultimo) / 1000); ultimo = t; if (pausa || real <= 0) return;
    const dt = Math.min(.1, real); fps += (1 / real - fps) * .05;
    if (nivel === 'auto' && regulador.medir(real)) { if (regulador.pixel < .85) sombras(false); medir(); }

    // acciones de una pulsación
    if (modo === 'pie') {
      cercano = flota.cercano(ahora.x, ahora.z, 1.7);
      if (ent.toque('saltar', 'Space')) pie.saltar();
      if (cercano && ent.toque('coche', 'KeyE', 'KeyF')) robar(cercano);
    } else if (modo === 'coche' && ent.toque('bajar', 'KeyE', 'KeyF')) bajar();
    if (ent.toque('KeyM')) { verMapa(); return; } if (ent.toque('Escape')) { verMenu(); return; }

    if (modo === 'entrando' && coche) {         // el personaje va a la puerta y sube
      tEntrar += dt; const m = MODELOS[coche.tipo], a = angulo(coche.cuerpo.rotation()), p = coche.cuerpo.translation(), l = m.ancho / 2 + .35;
      const px = p.x - Math.sin(a) * l, pz = p.z - Math.cos(a) * l, k = suave(9, dt);
      ahora.x += (px - ahora.x) * k; ahora.z += (pz - ahora.z) * k; ahora.a += vuelta(a - Math.PI / 2 - ahora.a) * k; Object.assign(antes, ahora);
      if (tEntrar > .55) conducir();
    }
    resto = Math.min(resto + dt, PASO * 5); while (resto >= PASO) { paso(); resto -= PASO; }
    const k = resto / PASO, x = antes.x + (ahora.x - antes.x) * k, z = antes.z + (ahora.z - antes.z) * k, a = antes.a + vuelta(ahora.a - antes.a) * k;
    ySuelo += (terreno.altura(x, z) - ySuelo) * suave(14, dt);

    let vel = pie.vel;
    if (modo === 'coche' && coche) {
      const c = coche.c; vel = Math.abs(c.avance); coche.v.position.set(x, ySuelo, z); coche.v.rotation.y = a; coche.v.animar(dt, c.avance, -c.volante, c.cabeceo, c.balanceo);
      if (c.golpe > 3.5 && sacudida < .1) { sacudida = Math.min(.5, c.golpe * .04); navigator.vibrate?.(Math.min(90, c.golpe * 9)); }
    } else {
      muneco.position.set(x, ySuelo + pie.salto, z); muneco.rotation.y = a; muneco.animar(dt, modo === 'entrando' ? 2 : pie.vel, pie.salto > .05);
      if (coche) coche.v.position.y = terreno.altura(coche.v.position.x, coche.v.position.z);
    }
    flota.actualizar(dt, x, z);

    // ---- cámara
    const sens = 2.6 / pantalla.h; mira -= ent.camara.x * sens; alza = Math.max(-.12, Math.min(1.15, alza + ent.camara.y * sens));
    const suelta = performance.now() / 1000 - ent.ultimaCamara > 1.3;
    if (modo === 'coche' && suelta && vel > 1.5) { const atras = coche!.c.avance < -1.5; mira += vuelta(a + (atras ? Math.PI : 0) - mira) * suave(3.2, dt); alza += (.2 - alza) * suave(1.6, dt); }
    else if (modo === 'pie' && suelta && Math.abs(ent.direccion()[0]) > .3) mira -= ent.direccion()[0] * dt * .85;      // acompaña el giro andando
    const enCoche = modo === 'coche', meta = enCoche ? 6.4 + vel * .055 : 3.9, alto = enCoche ? 1.45 : 1.55; foco.set(x, ySuelo + alto + pie.salto * .5, z);
    a3.set(-Math.cos(mira) * Math.cos(alza), Math.sin(alza), Math.sin(mira) * Math.cos(alza));                         // del foco hacia el ojo
    const choque = fisica.castRay(new RAPIER.Ray(foco, a3), meta + .4, true, undefined, GRUPO.rayoMuro), d = choque ? Math.max(.7, choque.timeOfImpact - .35) : meta;
    dist = d < dist ? d : dist + (d - dist) * suave(4, dt);
    ojo.copy(foco).addScaledVector(a3, dist); ojo.y = Math.max(ojo.y, ySuelo + .35);
    if (sacudida > .01) { ojo.x += (Math.random() - .5) * sacudida; ojo.y += (Math.random() - .5) * sacudida; sacudida *= Math.exp(-dt * 9); }
    camara.position.copy(ojo); camara.lookAt(foco.x, foco.y + (enCoche ? .35 : .12), foco.z);
    muneco.visible = !enCoche && dist > 1.1;
    const fov = 62 + (enCoche ? Math.min(14, vel * .3) : 0); if (Math.abs(camara.fov - fov) > .1) { camara.fov += (fov - camara.fov) * suave(4, dt); camara.updateProjectionMatrix(); }
    entorno.actualizar(foco, cal.vista); terreno.actualizar(x, z, cal.vista);

    // ---- rótulos
    if ((tHud -= dt) <= 0) {
      tHud = .1; mapa.dibujarMini(x, -z, mira, a, enCoche); $('b-coche').hidden = !cercano || modo !== 'pie';
      const c = mapa.cercana(x, -z, 22, q => !!q.n); $('calle').textContent = c ? c.c.n : ''; $('kmh').textContent = String(Math.round(vel * 3.6));
      if (coche) $('modelo').textContent = MODELOS[coche.tipo].nombre; $('fps').textContent = `${Math.round(fps)} fps · ${render.info.render.calls} dib. · ${Math.round(render.info.render.triangles / 1000)}k tri · ×${render.getPixelRatio().toFixed(2)}`;
      const [x0, y0, x1, y1] = mundo.zona; if (Math.min(x - x0, x1 - x, -z - y0, y1 + z) < 14) aviso('Aquí acaba la fase 1');
    }
    if (tAviso > 0 && (tAviso -= dt) <= 0) $('aviso').textContent = '';
    if ((tGuardar += dt) > 5) { tGuardar = 0; guardar(); }
    ent.finDeCuadro(); render.render(escena, camara);
  }

  // ------------------------------------------------------------ inicio
  calidad(nivel);
  const barra = $('barra').firstElementChild as HTMLElement, jugar = $<HTMLButtonElement>('b-jugar');
  const [x0, y0, x1, y1] = mundo.zona, vale = partida && partida.x > x0 && partida.x < x1 && -partida.z > y0 && -partida.z < y1;
  const s = vale ? partida! : { ...SALIDA, coche: null };
  if (vale && s.coche && MODELOS[s.coche.tipo] && COLORES[s.coche.color] !== undefined) {
    fijar(s.x, s.z, s.ang); mira = s.ang; await cargar(s.x, s.z, 260, p => { barra.style.transform = `scaleX(${p})`; });
    subir(s.coche.tipo, s.coche.color, s.x, s.z, s.ang); pie.activar(false); conducir();
  } else { await cargar(s.x, s.z, 260, p => { barra.style.transform = `scaleX(${p})`; }); await irA(s.x, s.z, s.ang, false); }
  barra.style.transform = 'scaleX(1)'; jugar.disabled = false; jugar.textContent = vale ? 'Continuar' : 'Jugar';
  jugar.onclick = () => { completa(); $('inicio').hidden = true; $('hud').hidden = false; ent.activa = true; medir(); seguir(); if (!vale) aviso('Acércate a un coche y pulsa Robar', 6); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { guardar(); if (!pausa) verMenu(); } });
  render.compile(escena, camara); requestAnimationFrame(cuadro);

  // acceso para las pruebas automáticas (tools/probar.mjs)
  (window as unknown as Record<string, unknown>).__isla = {
    estado: () => ({ modo, x: ahora.x, z: ahora.z, a: ahora.a, vel: modo === 'coche' ? coche!.c.avance : pie.vel, mira, alza, fps, pausa, zonas: terreno.zonas.size, coches: flota.coches.length, robados, calle: $('calle').textContent, draw: render.info.render.calls, tri: render.info.render.triangles, geo: render.info.memory.geometries }),
    irA, seguir, calidad, mirar: (m: number, a: number, e?: number) => { mira = m; alza = a; ent.ultimaCamara = performance.now() / 1000 + 999; if (e) dist = e; }, cercanoA: (r: number) => flota.cercano(ahora.x, ahora.z, r), coches: () => flota.coches.map(c => [c.x, c.z, c.ang]),
    poner: (x: number, z: number, a: number) => { if (coche) { coche.cuerpo.setTranslation({ x, y: .95, z }, true); coche.cuerpo.setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }, true); coche.cuerpo.setLinvel({ x: 0, y: 0, z: 0 }, true); } else pie.poner(x, z, a); },
    coche: (tipo: number, x: number, z: number, a: number) => { soltarCoche(false); subir(tipo, 3, x, z, a); pie.activar(false); conducir(); }, pulsar: (b: string, si: boolean) => { if (si) ent.botones.add(b); else ent.botones.delete(b); }, joy: (x: number, y: number) => { ent.joy.x = x; ent.joy.y = y; }, zona: (x: number, z: number) => { terreno.actualizar(x, z, cal.vista); return terreno.listo(x, z, 120); },
    /** Coste real por cuadro de CPU, sin contar la GPU. */
    medir: (n: number) => { const t = performance.now(); for (let i = 0; i < n; i++) { paso(); if (i % 15 === 0) flota.actualizar(.31, ahora.x, ahora.z); } return (performance.now() - t) / n; },
  };
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* sin instalación en este visor */ });
arrancar().catch(e => { console.error(e); const b = $<HTMLButtonElement>('b-jugar'); b.textContent = 'Reintentar'; b.disabled = false; b.onclick = () => location.reload(); document.querySelector('#inicio p')!.textContent = `No se ha podido cargar: ${e.message}`; });
