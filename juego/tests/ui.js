// Recorre el juego en un móvil simulado (412x915, como el S24) y falla ante cualquier error.
const { chromium } = require('playwright'), path = require('path'), out = process.argv[2] || '/tmp';
(async () => {
  const b = await chromium.launch(), x = await b.newContext({ viewport: { width: 412, height: 860 }, hasTouch: true }), p = await x.newPage(), err = [];
  p.on('pageerror', e => err.push(e.stack)); p.on('console', m => m.type() === 'error' && err.push(m.text())); p.on('dialog', d => d.accept()); p.setDefaultTimeout(8000);
  await p.goto('file://' + path.resolve(__dirname, '../www/index.html'));
  const c = a => p.locator(`[data-a="${a}"]`).first().click(), foto = n => p.screenshot({ path: `${out}/${n}.png` });
  const ancho = async n => { const w = await p.evaluate(() => Math.max(...[...document.querySelectorAll('main,.m')].map(e => e.scrollWidth - e.clientWidth), 0)); if (w > 1) err.push(`desborde horizontal ${w}px en ${n}`); };
  await foto('01portada'); await c('nueva'); await foto('02nueva'); await p.fill('#nom', 'Míster <b>'); await c('crear'); await p.waitForSelector('[data-a^="elige"]', { timeout: 20000 }); await foto('03elige');
  await p.locator('[data-a^="elige"]', { hasText: 'Racing de Santander' }).click(); await p.waitForSelector('nav'); await foto('04inicio');
  for (const [s, l] of Object.entries({ equipo: ['once', 'campo', 'tactica', 'entreno', 'datos'], fichajes: ['buscar', 'ofertas', 'segui', 'mios', 'not'], club: ['estadio', 'emp', 'merch', 'tv', 'cantera', 'caja', 'pal'], liga: ['clas', 'jor', 'gol', 'cal'] })) { await c('ir:' + s); for (const t of l) { await c(`tab:${s}:${t}`); await foto(`${s}-${t}`); await ancho(s + t); } }
  // tácticas e intercambio
  await c('ir:equipo'); await c('tab:equipo:once'); const f = p.locator('[data-a^="toca"]'); const n1 = await f.nth(9).innerText(); await f.nth(9).click(); await f.nth(12).click(); if (await f.nth(9).innerText() === n1) err.push('no intercambia'); await c('auto');
  // contratos, obras, cantera, empleados
  await c('ir:club'); await c('tab:club:tv'); await c('firmac:tv:0'); await c('firmac:cam:1'); await c('firmac:val:2'); await c('tab:club:estadio'); await c('grn:500'); await c('grada:0'); await c('tab:club:emp'); await c('empl:fisio'); await c('contr:fisio:4'); await c('tab:club:cantera'); await c('capta:0');
  // fichaje completo
  await c('ir:fichajes'); await c('tab:fichajes:buscar'); await p.selectOption('[data-f=pos]', '11'); await p.selectOption('[data-f=val]', '1000000'); await c('fmi'); await p.locator('main [data-a^=ficha]').first().click(); await foto('05ficha'); await ancho('ficha'); await p.locator('[data-a^=oferta]').click(); await foto('06oferta'); await p.locator('[data-a^=ofcl]').click(); await foto('07contrato');
  const antes = await p.evaluate(() => Core.plantilla(Core.G.yo).length); for (let i = 0; i < 5 && await p.locator('[data-a^="firma:"]').count(); i++) await p.locator('[data-a^="firma:"]').click(); const desp = await p.evaluate(() => Core.plantilla(Core.G.yo).length); if (desp !== antes + 1) err.push(`fichaje no completado ${antes}→${desp}`);
  // pretemporada y primer partido en directo
  await c('ir:inicio'); for (let i = 0; i < 12 && !await p.locator('[data-a=ver]').count(); i++) { await c('jugar'); await p.waitForFunction(() => !document.querySelector('.carga')); }
  await foto('08previa'); await c('ver'); await p.waitForTimeout(2500); await c('vel'); await p.waitForTimeout(1800); await foto('09partido'); await c('pausa'); await p.waitForTimeout(200); await foto('10pausa'); await ancho('pausa');
  const tp = p.locator('[data-a^="tp:"]'); await tp.nth(9).click(); await tp.nth(13).click(); if (!(await p.locator('#modal').innerText()).includes('1/5')) err.push('cambio no hecho'); await c('tac:ment:5'); await p.selectOption('[data-c=formaP]', '4-3-3'); await c('sigueP'); await p.waitForTimeout(700); await c('fin'); await p.waitForSelector('text=espectadores'); await foto('11resumen'); await ancho('resumen'); await c('cierra');
  // guardar, salir y cargar
  const k = await p.evaluate(() => Core.G.sem + '/' + Core.yo + Core.C(Core.G.yo).caja); await c('opciones'); await c('salir'); await c('cargar'); await p.waitForSelector('[data-a="carga:1"]'); await c('carga:1'); await p.waitForSelector('nav'); if (await p.evaluate(() => Core.G.sem + '/' + Core.yo + Core.C(Core.G.yo).caja) !== k) err.push('la carga no coincide');
  // resto de la temporada en «solo resultado»
  const t0 = Date.now(); let n = 0; while (await p.evaluate(() => Core.G.anyo) === 2026 && n++ < 90) { await c('jugar'); await p.waitForFunction(() => !document.querySelector('.carga')); if (await p.locator('[data-a=directo]').count()) { await c('directo'); await p.waitForSelector('text=espectadores'); await c('cierra'); } if (n === 40) { await c('ir:inicio'); await foto('12media'); await c('ir:liga'); await c('tab:liga:clas'); await foto('13clas'); await p.selectOption('[data-c=comp]', 'CH'); await foto('14champions'); await c('ir:club'); await c('tab:club:caja'); await foto('15caja'); await c('ir:inicio'); } if (await p.locator('[data-a^=cambia]').count()) { await foto('16despido'); await p.locator('[data-a^=cambia]').first().click(); } }
  await foto('17cierre'); console.log('temporada', await p.evaluate(() => Core.G.anyo), 'pasos', n, Date.now() - t0, 'ms');
  await b.close(); console.log(err.length ? 'ERRORES:\n' + [...new Set(err)].join('\n') : 'Interfaz OK'); process.exit(err.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
