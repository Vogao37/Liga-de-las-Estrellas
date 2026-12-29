// Prueba automática en un navegador con el tamaño del S24 en horizontal (780×360, táctil).
// Uso:  npm run build && npm run probar        (necesita Playwright; en Claude Code ya viene instalado)
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
const cargar = r => { try { return createRequire(r)('playwright'); } catch { return null; } };
const pw = cargar(import.meta.url) ?? cargar('/'); if (!pw) { console.error('Falta Playwright: npm i --no-save playwright && npx playwright install chromium'); process.exit(1); }
const DIR = process.argv[2] ?? 'pruebas'; mkdirSync(DIR, { recursive: true });
const srv = await preview({ preview: { port: 4188, strictPort: false }, logLevel: 'silent' }), URL = srv.resolvedUrls.local[0];
const nav = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let mal = 0; const errores = [];
const ver = (que, ok, dato = '') => { if (!ok) mal++; console.log(`${ok ? '✔' : '✘'} ${que}${dato !== '' ? `  (${dato})` : ''}`); };
const S24 = { viewport: { width: 780, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' };
async function abrir(ctx) {
  const p = await ctx.newPage(); p.on('pageerror', e => errores.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) errores.push(m.text()); });
  await p.goto(URL); await p.waitForFunction(() => !document.getElementById('b-jugar').disabled, null, { timeout: 50000 }); return p;
}
const centro = async (p, id) => { const b = await p.locator(id).boundingBox(); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]; };
const est = p => p.evaluate(() => __isla.estado()), esperar = (p, f, ms = 8000) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);

async function mandos() {                       // recorrido completo con el dedo
  const ctx = await nav.newContext(S24), p = await abrir(ctx), cdp = await ctx.newCDPSession(p);
  const dedo = (type, ...q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q.map(([x, y, id]) => ({ x, y, id })) });
  await p.evaluate(() => __isla.calidad('baja')); await p.tap('#b-jugar'); await p.waitForTimeout(400);
  const a = await est(p); await dedo('touchStart', [120, 250, 0]); await dedo('touchMove', [120, 195, 0]); await p.waitForTimeout(1200); await p.evaluate(q => new Promise(f => { const t0 = Date.now(), k = () => { const e = __isla.estado(); Math.hypot(e.x - q.x, e.z - q.z) > 2 || Date.now() - t0 > 7000 ? f() : setTimeout(k, 50); }; k(); }), a);
  const b = await est(p); ver('Andar con el joystick', Math.hypot(b.x - a.x, b.z - a.z) > 1.5 && b.vel < 4, b.vel.toFixed(1) + ' m/s');
  await dedo('touchStart', [120, 195, 0], [...await centro(p, '#b-correr'), 1]); ver('Correr con el segundo dedo', await esperar(p, () => __isla.estado().vel > 5.5)); await dedo('touchEnd');
  const m0 = (await est(p)).mira; await dedo('touchStart', [450, 150, 0]); await dedo('touchMove', [350, 150, 0]); await p.waitForTimeout(150); await dedo('touchEnd');
  ver('Girar la cámara', Math.abs((await est(p)).mira - m0) > .4);
  await p.evaluate(() => { const e = __isla.estado(), k = __isla.coches().map(c => [Math.hypot(c[0] - e.x, c[1] - e.z), ...c]).sort((a, b) => a[0] - b[0])[0]; __isla.poner(k[1] - Math.sin(k[3]) * 1.5, k[2] - Math.cos(k[3]) * 1.5, 0); });
  ver('Aparece el botón Robar', await esperar(p, () => !document.getElementById('b-coche').hidden)); await p.screenshot({ path: DIR + '/robar.png' });
  await p.tap('#b-coche'); ver('Robar el coche', await esperar(p, () => __isla.estado().modo === 'coche'));
  await p.evaluate(async () => { const x = -345, z = 640; await __isla.irA(x, z, 0); __isla.coche(1, __isla.estado().x, __isla.estado().z, 0); __isla.seguir(); });
  await dedo('touchStart', [...await centro(p, '#b-gas'), 1]); const g = await esperar(p, () => Math.abs(__isla.estado().vel) > 3, 6000); ver('Acelerar', g, ((await est(p)).vel * 3.6).toFixed(0) + ' km/h'); await dedo('touchEnd'); await p.screenshot({ path: DIR + '/conducir.png' });
  await p.waitForTimeout(500); await p.evaluate(() => { const e = __isla.estado(); __isla.poner(e.x, e.z, e.a); }); await p.waitForTimeout(150); await p.tap('#b-bajar');
  ver('Bajar del coche', await esperar(p, () => __isla.estado().modo === 'pie'));
  await p.tap('#mini'); await p.waitForTimeout(250); ver('Abrir el mapa', await p.isVisible('#plano')); await p.screenshot({ path: DIR + '/mapa.png' }); await p.tap('#b-cerrar-mapa');
  await p.tap('#b-menu'); ver('20 puntos de control en el menú', await p.locator('.punto').count() === 20); await p.locator('.punto').nth(6).tap(); ver('Ir a un punto', await esperar(p, () => !__isla.estado().pausa));
  await p.waitForTimeout(300); await p.tap('#b-menu'); const c = await est(p), q = await abrir(ctx), d = await est(q); ver('Guardado automático', Math.hypot(c.x - d.x, c.z - d.z) < 1 && await q.textContent('#b-jugar') === 'Continuar');
  await ctx.close();
}
async function choques(semilla) {               // conducción y carreras al azar: nadie atraviesa edificios
  const ctx = await nav.newContext(S24), p = await abrir(ctx); await p.evaluate(() => { __isla.calidad('baja'); __isla.invencible(true); });
  const r = await p.evaluate(async semilla => {
    const M = await (await fetch('mapa/mundo.json')).json(); let s = semilla; const az = () => (s = s * 16807 % 2147483647) / 2147483647;
    const cajas = M.plano.edificios.map(q => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < q[0].length; i += 2) { a = Math.min(a, q[0][i]); c = Math.max(c, q[0][i]); b = Math.min(b, q[0][i + 1]); d = Math.max(d, q[0][i + 1]); } return [a, b, c, d]; });
    const dentro = (x, y) => M.plano.edificios.some((q, k) => { const c = cajas[k]; if (x < c[0] || x > c[2] || y < c[1] || y > c[3]) return false; let n = false, borde = 9; for (const r of q) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const X = r[i], Y = r[i + 1], U = r[j], V = r[j + 1]; if ((Y > y) !== (V > y) && x < (U - X) * (y - Y) / (V - Y) + X) n = !n; const t = Math.max(0, Math.min(1, ((x - X) * (U - X) + (y - Y) * (V - Y)) / ((U - X) ** 2 + (V - Y) ** 2 || 1))); borde = Math.min(borde, Math.hypot(x - X - (U - X) * t, y - Y - (V - Y) * t)); } return n && borde > .9; });
    const vias = M.calles.filter(c => c.v && c.h === 'residential' && c.p.length > 1), Z = M.zona; let malos = [], km = 0, vmax = 0, coste = 0, n = 0;
    for (let k = 0; k < 14; k++) {
      const c = vias[az() * vias.length | 0], i = c.p[0], j = c.p[1], x = (M.nodos[2 * i] + M.nodos[2 * j]) / 2, y = (M.nodos[2 * i + 1] + M.nodos[2 * j + 1]) / 2, a = Math.atan2(M.nodos[2 * j + 1] - M.nodos[2 * i + 1], M.nodos[2 * j] - M.nodos[2 * i]);
      if (x < Z[0] + 30 || x > Z[2] - 30 || y < Z[1] + 30 || y > Z[3] - 30 || dentro(x, y)) continue;
      if (__isla.N.coche) __isla.N.coche.vida = 900; await __isla.irA(x, -y, a); const enCoche = k % 3 !== 2; if (enCoche) __isla.coche(k % 8, x, -y, a);
      __isla.pulsar('gas', true); __isla.pulsar('correr', true); let e = __isla.estado();
      for (let t = 0; t < 40; t++) {
        __isla.joy(az() < .5 ? 0 : az() * 2 - 1, enCoche ? 0 : -1); __isla.pulsar('mano', az() < .1); coste += __isla.medir(20); n++;
        const f = __isla.estado(); km += Math.hypot(f.x - e.x, f.z - e.z) / 1000; vmax = Math.max(vmax, Math.abs(f.vel)); e = f;
        while (__isla.zona(f.x, f.z) < 1) await new Promise(r => setTimeout(r, 5));
        if (dentro(f.x, -f.z) || f.x < Z[0] || f.x > Z[2] || -f.z < Z[1] || -f.z > Z[3]) { malos.push([enCoche ? 'coche' : 'pie', f.x.toFixed(1), (-f.z).toFixed(1), Math.abs(f.vel).toFixed(1)].join(' ')); break; }
      }
      for (const b of ['gas', 'correr', 'mano']) __isla.pulsar(b, false); __isla.joy(0, 0);
    }
    return { malos, km, vmax, ms: coste / n };
  }, semilla);
  ver(`Choques al azar (${semilla}): nada atraviesa paredes`, r.malos.length === 0, r.malos.length ? r.malos.join(' | ') : `${r.km.toFixed(1)} km, hasta ${(r.vmax * 3.6).toFixed(0)} km/h, física ${r.ms.toFixed(2)} ms`);
  await ctx.close();
}
async function mapaGps() {                      // tocar el mapa: teletransporte, GPS y buscador; nada se tapa en pantalla
  const ctx = await nav.newContext(S24), p = await abrir(ctx); await p.evaluate(() => __isla.calidad('baja')); await p.tap('#b-jugar'); await p.waitForTimeout(500);
  const tapados = () => p.evaluate(() => { const v = [...document.querySelectorAll('#hud button, #mini, #calle, #gps, #mision, #estado, #marcador')].filter(e => e.offsetParent && !e.hidden && getComputedStyle(e).visibility !== 'hidden').map(e => [e.id, e.getBoundingClientRect()]).filter(q => q[1].width > 2), m = []; for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) { const [a, A] = v[i], [b, B] = v[j]; if (A.left < B.right - 3 && B.left < A.right - 3 && A.top < B.bottom - 3 && B.top < A.bottom - 3) m.push(a + '/' + b); } for (const [a, A] of v) if (A.left < 0 || A.top < 0 || A.right > innerWidth || A.bottom > innerHeight) m.push(a + ' se sale'); return m; });
  const a = await est(p); await p.tap('#mini'); await p.waitForTimeout(400); await p.touchscreen.tap(560, 120); await p.waitForTimeout(300); ver('Tocar el mapa ofrece ir allí', await p.isVisible('#b-tele') && await p.isVisible('#b-gps'), await p.textContent('#d-nombre')); await p.screenshot({ path: DIR + '/destino.png' });
  await p.tap('#b-tele'); await esperar(p, () => !__isla.estado().pausa, 15000); await p.waitForTimeout(600); const b = await est(p); ver('Teletransporte', Math.hypot(a.x - b.x, a.z - b.z) > 40, Math.hypot(a.x - b.x, a.z - b.z).toFixed(0) + ' m, ' + await p.textContent('#calle'));
  await p.tap('#mini'); await p.waitForTimeout(400); await p.fill('#q-calle', 'pastora'); await p.waitForTimeout(300); const n = await p.locator('#hallazgos button').count(); ver('Buscador de calles', n > 0, n + ' resultados'); if (n) await p.locator('#hallazgos button').first().tap(); await p.waitForTimeout(300); await p.tap('#b-gps');
  ver('GPS con indicaciones', await esperar(p, () => __isla.estado().ruta > 1 && __isla.estado().gps), (await est(p)).gps); const T = await tapados(); ver('A pie: ningún botón se tapa', !T.length, T.join(' '));
  // seguir la ruta de verdad: el destino se acerca y al llegar avisa
  const r0 = await est(p); await p.evaluate(async () => { const I = __isla, r = I.gps.ruta.pts, q = r[Math.floor(r.length * .6)]; I.coche(0, q[0], -q[1], 0); }); await esperar(p, `__isla.estado().resta < ${r0.resta * .8}`, 20000); const r1 = await est(p); ver('El GPS descuenta metros', r1.resta < r0.resta * .8, `${r0.resta | 0} → ${r1.resta | 0} m, ${r1.modo}, ruta ${r1.ruta}, pausa ${r1.pausa}, ${r1.gps}, en ${r1.x | 0},${r1.z | 0} desde ${r0.x | 0},${r0.z | 0}`); const U = await tapados(); ver('En coche: ningún botón se tapa', !U.length, U.join(' ')); await p.screenshot({ path: DIR + '/gps.png' });
  await p.evaluate(() => { const d = __isla.gps.destino; __isla.poner(d.x, -d.y, 0); }); ver('El GPS avisa al llegar', await esperar(p, () => !__isla.gps.destino, 6000)); await ctx.close();
}
async function pelea() {                        // peatones, atropello, armas y daños
  const ctx = await nav.newContext(S24), p = await abrir(ctx); await p.evaluate(() => __isla.calidad('baja')); await p.tap('#b-jugar');
  ver('Hay gente y tráfico', await esperar(p, () => __isla.estado().gente >= 12 && __isla.estado().trafico >= 3, 25000), await p.evaluate(() => `${__isla.estado().gente} personas, ${__isla.estado().trafico} coches`));
  await p.evaluate(() => { const I = __isla, e = I.estado(); window.P = I.gente.crear(e.x + 1, e.z, 0, { salud: 200 }); I.mirar(0, .1); }); await p.waitForTimeout(300); await p.tap('#b-fuego'); ver('Pegar enfada al vecino', await esperar(p, () => P.salud < 200, 4000));
  await p.evaluate(() => __isla.gente.enfadar(P)); ver('El vecino enfadado te quita vida', await esperar(p, () => __isla.estado().vida < 100, 15000), 'vida ' + ((await est(p)).vida | 0));
  await p.evaluate(() => { const I = __isla; I.vida(100); I.invencible(true); I.armas.coger(1); I.armas.cambiar(1); P.salud = 40; }); await p.waitForTimeout(200); const q = await centro(p, '#b-fuego'), cdp = await ctx.newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q[0], y: q[1] }] });
  ver('Disparar con apuntado asistido', await esperar(p, () => P.ko, 12000), (await est(p)).disparos + ' disparos'); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.evaluate(async () => { const I = __isla, c = I.N.mapa.cercana(500, 350, 300, c => c.v && c.h === 'tertiary' || c.v && c.h === 'secondary'); await I.irA(c.x, -c.y, c.ang); I.coche(1, c.x, -c.y, c.ang); I.seguir(); I.invencible(false); I.vida(100); const e = I.estado(); for (let i = 0; i < 5; i++) I.gente.crear(e.x + Math.cos(e.a) * (12 + i * 3), e.z - Math.sin(e.a) * (12 + i * 3), 0); I.pulsar('gas', true); });
  ver('Atropellar', await esperar(p, () => __isla.estado().atropellos > 0, 12000), (await est(p)).atropellos + ' por el aire'); await p.screenshot({ path: DIR + '/atropello.png' });
  ver('El coche se daña al chocar', await p.evaluate(async () => { const I = __isla, c = I.N.coche, v = c.vida; for (let i = 0; i < 80 && c.vida > v - 4; i++) { I.joy(.6, 0); I.pulsar('gas', true); await new Promise(r => setTimeout(r, 150)); } I.joy(0, 0); I.pulsar('gas', false); return c.vida < v; }), await p.evaluate(() => 'queda ' + (__isla.N.coche?.vida | 0)));
  await p.evaluate(() => { const I = __isla; I.invencible(false); I.vida(1); I.explotar(I.N.coche); }); ver('Desmayo y vuelta a la vida', await esperar(p, () => __isla.estado().desmayos > 0 && __isla.estado().vida > 50, 20000)); await ctx.close();
}
/** Juega una misión entera poniendo al jugador donde toca en cada paso. */
async function mision(id) {
  const ctx = await nav.newContext(S24), p = await abrir(ctx); await p.evaluate(() => { __isla.calidad('baja'); __isla.invencible(true); }); await p.tap('#b-jugar'); await esperar(p, () => __isla.estado().gente > 0, 20000);
  const r = await p.evaluate(async id => {
    const I = __isla, m = I.misiones, M = m.lista.find(q => q.id === id), w = t => new Promise(r => setTimeout(r, t)); let fin = null; const o = m.alAcabar; m.alAcabar = (...a) => { fin = [a[0], a[2]]; o?.(...a); }; await I.irA(M.x, -M.y, 0); I.seguir(); I.poner(M.x, -M.y, 0); const bm = document.getElementById('b-mision'); for (let i = 0; i < 40 && bm.hidden; i++) await w(100); const boton = bm.hidden; m.empezar(M); const t0 = Date.now(); let pasos = 0, ult = '';
    while (!fin && Date.now() - t0 < 70000) {
      const e = I.estado(), q = m.pasos[m.i], t = m.texto; if (t.replace(/\d+ %/, '') !== ult) { ult = t.replace(/\d+ %/, ''); pasos++; }
      if (!I.N.coche && /coche/.test(t) && /Acércate|onsigue/.test(t)) { I.coche(1, e.x, e.z, 0); I.seguir(); } else if (/Bajar|Baja y/.test(t) && I.N.coche) { I.poner(e.x, e.z, 0); await w(200); I.N.coche.vx = 0; I.tocar('bajar'); } else if (/del ladrón/.test(t) && m.pil[0]) { const c = m.pil[0].c; I.poner(c.x + 6, c.z, 0); I.N.danar(c, 12, 1, 0); }
      else if (q?.meta) { if (I.N.coche) I.poner(q.meta[0], -q.meta[1], 0); else { await I.irA(q.meta[0], -q.meta[1], 0); I.seguir(); } } else { const k = m.mios.find(k => !k.ko); if (k) { k.salud = 1; I.gente.onda(k.f.x, k.f.z, 2, 50); } } await w(500);
    }
    return { fin, pasos, ult, boton, dinero: I.estado().dinero };
  }, id);
  ver(`Misión «${id}»`, r.fin?.[0] === true && r.dinero > 0 && !r.boton, r.fin?.[0] ? `${r.pasos} pasos, ${r.dinero} €` : `${r.fin?.[1] ?? 'atascada en'} ${r.ult}`); await ctx.close();
}
async function saltos() {                       // teletransporte a cientos de sitios: siempre en la calle
  const ctx = await nav.newContext(S24), p = await abrir(ctx); await p.evaluate(() => __isla.calidad('baja'));
  const r = await p.evaluate(async () => {
    const I = __isla, E = (await (await fetch('mapa/mundo.json')).json()).plano.edificios; let s = 99, n = 0; const az = () => (s = s * 16807 % 2147483647) / 2147483647, mal = [], t0 = Date.now();
    const casa = (x, y) => E.some(q => { let n = false; for (const r of q) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) n = !n; return n; });
    while (Date.now() - t0 < 25000) { const x = az() * 2400 - 1450, y = az() * 1400 - 950; for (let k = 0; k < 12; k++) { await I.irA(x + az() * 200 - 100, -(y + az() * 200 - 100), 0); const e = I.estado(); n++; if (casa(e.x, -e.z)) mal.push(`${e.x | 0},${-e.z | 0}`); } }
    return { n, mal };
  });
  ver('Teletransporte: nunca dentro de un edificio', r.n > 100 && !r.mal.length, r.mal.length ? r.mal.slice(0, 5).join(' ') : r.n + ' saltos'); await ctx.close();
}
async function vertical() {
  const ctx = await nav.newContext({ ...S24, viewport: { width: 360, height: 780 } }), p = await abrir(ctx), cdp = await ctx.newCDPSession(p);
  await p.evaluate(() => __isla.calidad('baja')); await p.tap('#b-jugar'); await p.waitForTimeout(300); const a = await est(p);
  // con el móvil en vertical el juego se gira: "arriba" en el juego es hacia la derecha de la pantalla
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 110, y: 120 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 165, y: 120 }] }); await p.evaluate(q => new Promise(f => { const t0 = Date.now(), k = () => { const e = __isla.estado(); Math.hypot(e.x - q.x, e.z - q.z) > 1.3 || Date.now() - t0 > 8000 ? f() : setTimeout(k, 50); }; k(); }), a); await p.waitForTimeout(1000);
  const b = await est(p), av = (b.x - a.x) * Math.cos(a.mira) - (b.z - a.z) * Math.sin(a.mira); ver('Móvil en vertical: se gira y el joystick responde', av > 1, av.toFixed(1) + ' m'); await p.screenshot({ path: DIR + '/vertical.png' }); await ctx.close();
}
async function sinRed() {
  const ctx = await nav.newContext({ ...S24, serviceWorkers: 'allow' }), p = await abrir(ctx);
  const listo = await p.evaluate(async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 200; i++) { const n = (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0); if (n > 65) return n; await new Promise(r => setTimeout(r, 100)); } return 0; });
  await ctx.setOffline(true); let ok = true; try { await p.reload(); await p.waitForFunction(() => !document.getElementById('b-jugar').disabled && __isla, null, { timeout: 20000 }); await p.evaluate(() => __isla.irA(800, 600)); } catch { ok = false; }
  ver('Arranca y carga otra zona sin conexión', ok, listo + ' ficheros guardados'); await ctx.close();
}
// por tandas de cuatro para no ahogar el procesador; `npm run probar -- pruebas mandos,pelea` pasa solo esas
const T = { mandos, mapaGps, pelea, saltos, sinRed, choques1: () => choques(11), choques2: () => choques(77), choques3: () => choques(5003), vertical, ...Object.fromEntries(['bienvenida', 'reparto', 'ladron', 'carrera', 'cuentas'].map(id => [id, () => mision(id)])) };
const cola = (process.argv[3]?.split(',') ?? Object.keys(T)).map(k => [k, T[k]]), obrero = async () => { for (let t; (t = cola.shift());) await t[1]().catch(e => ver(`Error en «${t[0]}»`, false, e.message.slice(0, 300))); };
await Promise.all([1, 2, 3, 4].map(obrero));
ver('Sin errores en consola', errores.length === 0, [...new Set(errores)].slice(0, 3).join(' | '));
await nav.close(); await srv.close?.(); process.exit(mal ? 1 : 0);
