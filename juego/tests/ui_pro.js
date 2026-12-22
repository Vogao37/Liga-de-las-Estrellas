// Prománager, despido, botón «atrás» y partido completo en directo.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: 412, height: 860 } })).newPage(), err = []; p.on('pageerror', e => err.push(e.stack)); p.setDefaultTimeout(8000);
  const irA = async a => { if (!await p.locator(`[data-a="${a}"]`).count()) await p.evaluate(x => { const b = document.createElement('button'); b.dataset.a = x; document.body.append(b); b.click(); b.remove(); }, a); else await p.locator(`[data-a="${a}"]`).first().click(); };
  await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); const c = a => /^ir:/.test(a) ? irA(a) : p.locator(`[data-a="${a}"]`).first().click(), ok = (x, t) => { if (!x) err.push('falla: ' + t); };
  await c('nueva'); await c('modo:pro'); await c('crear'); await p.locator('[data-a^=elige]').first().click(); await p.waitForSelector('.m98');
  ok(await p.evaluate(() => /^ES3/.test(Core.C(Core.G.yo).l)), 'el prománager empieza en 1ª RFEF');
  await c('ir:club'); await c('ir:liga'); ok(await p.evaluate(() => atras() && !!document.querySelector('#est')), 'atrás vuelve a Club');
  await c('opciones'); await c('op:pts'); ok((await p.locator('header').innerText()).includes('pts'), 'pesetas'); await c('op:pts'); ok(await p.evaluate(() => atras() && !document.querySelector('#modal.v')), 'atrás cierra ventana');
  await c('ir:inicio'); for (let i = 0; i < 12 && !await p.locator('[data-a=ver]').count(); i++) { await c('jugar'); await p.waitForFunction(() => !document.querySelector('.carga')); }
  await c('ver'); await c('vel'); if (await p.locator('text=Vel. ×2').count()) await c('vel');
  const t = Date.now(); while (!await p.locator('text=espectadores').count() && Date.now() - t < 60000) { if (await p.locator('[data-a=sigueP]').count()) await c('sigueP').catch(() => {}); await p.waitForTimeout(250); } ok(await p.locator('text=espectadores').count(), 'partido en directo termina solo'); console.log('partido en directo', Date.now() - t, 'ms'); await c('cierra');
  await p.evaluate(() => { Core.G.conf = 0; Core.G.sem = 12; Core.G.despido = 1; }); await c('ir:equipo'); await p.waitForSelector('[data-a^=cambia]'); await c('cierra'); const v = await p.evaluate(() => Core.G.yo); await p.locator('[data-a^=cambia]').first().click(); await p.waitForSelector('.m98'); ok(await p.evaluate(x => Core.G.yo !== x && !Core.G.despido && isFinite(Core.C(Core.G.yo).caja), v), 'nuevo club tras el despido'); for (const x of ['equipo', 'fichajes', 'club', 'liga', 'inicio']) await c('ir:' + x);
  await b.close(); console.log(err.length ? 'ERRORES:\n' + err.join('\n') : 'Prománager OK'); process.exit(err.length ? 1 : 0);
})().catch(e => { console.error(String(e).slice(0, 900)); process.exit(1); });
