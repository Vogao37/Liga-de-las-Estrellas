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
const est = p => p.evaluate(() => __isla.estado()), esperar = (p, f, ms = 8000) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);

async function mandos() {                       // recorrido completo con el dedo
  const ctx = await nav.newContext(S24), p = await abrir(ctx), cdp = await ctx.newCDPSession(p);
  const dedo = (type, ...q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q.map(([x, y, id]) => ({ x, y, id })) });
  await p.evaluate(() => __isla.calidad('baja')); await p.tap('#b-jugar'); await p.waitForTimeout(400);
  const a = await est(p); await dedo('touchStart', [120, 250, 0]); await dedo('touchMove', [120, 195, 0]); await p.waitForTimeout(1200);
  const b = await est(p); ver('Andar con el joystick', Math.hypot(b.x - a.x, b.z - a.z) > 1.5 && b.vel < 4, b.vel.toFixed(1) + ' m/s');
  await dedo('touchStart', [120, 195, 0], [712, 293, 1]); ver('Correr con el segundo dedo', await esperar(p, () => __isla.estado().vel > 5.5)); await dedo('touchEnd');
  const m0 = (await est(p)).mira; await dedo('touchStart', [450, 150, 0]); await dedo('touchMove', [350, 150, 0]); await p.waitForTimeout(150); await dedo('touchEnd');
  ver('Girar la cámara', Math.abs((await est(p)).mira - m0) > .4);
  await p.evaluate(() => { const e = __isla.estado(), k = __isla.coches().map(c => [Math.hypot(c[0] - e.x, c[1] - e.z), ...c]).sort((a, b) => a[0] - b[0])[0]; __isla.poner(k[1] - Math.sin(k[3]) * 1.5, k[2] - Math.cos(k[3]) * 1.5, 0); });
  ver('Aparece el botón Robar', await esperar(p, () => !document.getElementById('b-coche').hidden)); await p.screenshot({ path: DIR + '/robar.png' });
  await p.tap('#b-coche'); ver('Robar el coche', await esperar(p, () => __isla.estado().modo === 'coche'));
  await p.evaluate(async () => { const x = -345, z = 640; await __isla.irA(x, z, 0); __isla.coche(1, __isla.estado().x, __isla.estado().z, 0); __isla.seguir(); });
  await dedo('touchStart', [727, 283, 1]); const g = await esperar(p, () => Math.abs(__isla.estado().vel) > 3, 6000); ver('Acelerar', g, ((await est(p)).vel * 3.6).toFixed(0) + ' km/h'); await dedo('touchEnd'); await p.screenshot({ path: DIR + '/conducir.png' });
  await p.waitForTimeout(500); await p.evaluate(() => { const e = __isla.estado(); __isla.poner(e.x, e.z, e.a); }); await p.waitForTimeout(150); await p.tap('#b-bajar');
  ver('Bajar del coche', await esperar(p, () => __isla.estado().modo === 'pie'));
  await p.tap('#mini'); await p.waitForTimeout(250); ver('Abrir el mapa', await p.isVisible('#plano')); await p.screenshot({ path: DIR + '/mapa.png' }); await p.tap('#b-cerrar-mapa');
  await p.tap('#b-menu'); ver('20 puntos de control en el menú', await p.locator('.punto').count() === 20); await p.locator('.punto').nth(6).tap(); ver('Ir a un punto', await esperar(p, () => !__isla.estado().pausa));
  await p.waitForTimeout(300); await p.tap('#b-menu'); const c = await est(p), q = await abrir(ctx), d = await est(q); ver('Guardado automático', Math.hypot(c.x - d.x, c.z - d.z) < 1 && await q.textContent('#b-jugar') === 'Continuar');
  await ctx.close();
}
async function choques(semilla) {               // conducción y carreras al azar: nadie atraviesa edificios
  const ctx = await nav.newContext(S24), p = await abrir(ctx); await p.evaluate(() => __isla.calidad('baja'));
  const r = await p.evaluate(async semilla => {
    const M = await (await fetch('mapa/mundo.json')).json(); let s = semilla; const az = () => (s = s * 16807 % 2147483647) / 2147483647;
    const cajas = M.plano.edificios.map(q => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < q[0].length; i += 2) { a = Math.min(a, q[0][i]); c = Math.max(c, q[0][i]); b = Math.min(b, q[0][i + 1]); d = Math.max(d, q[0][i + 1]); } return [a, b, c, d]; });
    const dentro = (x, y) => M.plano.edificios.some((q, k) => { const c = cajas[k]; if (x < c[0] || x > c[2] || y < c[1] || y > c[3]) return false; let n = false, borde = 9; for (const r of q) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const X = r[i], Y = r[i + 1], U = r[j], V = r[j + 1]; if ((Y > y) !== (V > y) && x < (U - X) * (y - Y) / (V - Y) + X) n = !n; const t = Math.max(0, Math.min(1, ((x - X) * (U - X) + (y - Y) * (V - Y)) / ((U - X) ** 2 + (V - Y) ** 2 || 1))); borde = Math.min(borde, Math.hypot(x - X - (U - X) * t, y - Y - (V - Y) * t)); } return n && borde > .9; });
    const vias = M.calles.filter(c => c.v && c.h === 'residential' && c.p.length > 1), Z = M.zona; let malos = [], km = 0, vmax = 0, coste = 0, n = 0;
    for (let k = 0; k < 14; k++) {
      const c = vias[az() * vias.length | 0], i = c.p[0], j = c.p[1], x = (M.nodos[2 * i] + M.nodos[2 * j]) / 2, y = (M.nodos[2 * i + 1] + M.nodos[2 * j + 1]) / 2, a = Math.atan2(M.nodos[2 * j + 1] - M.nodos[2 * i + 1], M.nodos[2 * j] - M.nodos[2 * i]);
      if (x < Z[0] + 30 || x > Z[2] - 30 || y < Z[1] + 30 || y > Z[3] - 30 || dentro(x, y)) continue;
      await __isla.irA(x, -y, a); const enCoche = k % 3 !== 2; if (enCoche) __isla.coche(k % 4, x, -y, a);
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
async function vertical() {
  const ctx = await nav.newContext({ ...S24, viewport: { width: 360, height: 780 } }), p = await abrir(ctx), cdp = await ctx.newCDPSession(p);
  await p.evaluate(() => __isla.calidad('baja')); await p.tap('#b-jugar'); await p.waitForTimeout(300); const a = await est(p);
  // con el móvil en vertical el juego se gira: "arriba" en el juego es hacia la derecha de la pantalla
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 110, y: 120 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 165, y: 120 }] }); await p.waitForTimeout(1000);
  const b = await est(p), av = (b.x - a.x) * Math.cos(a.mira) - (b.z - a.z) * Math.sin(a.mira); ver('Móvil en vertical: se gira y el joystick responde', av > 1, av.toFixed(1) + ' m'); await p.screenshot({ path: DIR + '/vertical.png' }); await ctx.close();
}
async function sinRed() {
  const ctx = await nav.newContext({ ...S24, serviceWorkers: 'allow' }), p = await abrir(ctx);
  const listo = await p.evaluate(async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 200; i++) { const n = (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0); if (n > 65) return n; await new Promise(r => setTimeout(r, 100)); } return 0; });
  await ctx.setOffline(true); let ok = true; try { await p.reload(); await p.waitForFunction(() => !document.getElementById('b-jugar').disabled && __isla, null, { timeout: 20000 }); await p.evaluate(() => __isla.irA(800, 600)); } catch { ok = false; }
  ver('Arranca y carga otra zona sin conexión', ok, listo + ' ficheros guardados'); await ctx.close();
}
await Promise.all([sinRed(), mandos(), choques(11), choques(77), choques(5003)].concat(vertical()).map(t => t.catch(e => ver('Error en la prueba', false, e.message.slice(0, 300)))));
ver('Sin errores en consola', errores.length === 0, [...new Set(errores)].slice(0, 3).join(' | '));
await nav.close(); await srv.close?.(); process.exit(mal ? 1 : 0);
