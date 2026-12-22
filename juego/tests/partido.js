// Fuerza en un partido en directo cada suceso y comprueba que el aviso sale con su jugador.  node tests/partido.js [dir]
const { chromium } = require('playwright'), path = require('path'), out = process.argv[2];
(async () => {
  const b = await chromium.launch(), x = await b.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: out ? 2 : 1, hasTouch: true }), p = await x.newPage(), err = []; p.on('pageerror', e => err.push(e.stack)); p.on('dialog', d => d.accept()); p.setDefaultTimeout(9000);
  await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); const c = a => p.locator(`[data-a="${a}"]`).first().click();
  await c('nueva'); await p.fill('#nom', 'Míster'); await c('crear'); await p.waitForSelector('[data-a^=elige]'); await p.locator('[data-a^=elige]', { hasText: 'Real Madrid' }).first().click(); await p.waitForSelector('.m98');
  // foto propia desde la ficha
  const abre = () => p.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'ficha:' + Core.plantilla(Core.G.yo)[0].id; document.body.append(b); b.click(); b.remove(); }); await abre();
  await p.setInputFiles('[data-foto]', { name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="120"><rect width="80" height="120" fill="red"/></svg>') });
  await p.waitForFunction(() => /data:image\/jpeg/.test((document.querySelector('.pf .fo') || { style: {} }).style.backgroundImage)).catch(() => err.push('la foto propia no se guarda')); await p.locator('#modal [data-a=cierra]').first().click();
  await p.evaluate(() => { const P = Core.Partido.prototype, paso = P.paso; P.paso = function () { if (this.auto) return paso.apply(this, arguments); this.ult = []; this.min++; const y = this.eq[0].c === Core.G.yo ? 0 : 1, id = k => this.eq[y].t.xi[k], ev = (t, o) => this.evento(t, y, o);
    if (this.min === 2) ev('amarilla', { p: id(3), txt: 'agarrón' }); if (this.min === 4) ev('anulado', { p: id(10), p2: id(9), tipo: 'jugada', txt: 'fuera de juego', var: 'VAR' }); if (this.min === 6) this.lesion(y); if (this.min === 8) ev('varno', { p: id(10) }); if (this.min === 10) ev('penalti', { p: id(10), p2: this.eq[1 - y].t.xi[2], var: 'VAR' }); if (this.min === 12) this.roja(y, id(2), 'roja'); return this.ult; }; });
  for (let i = 0; i < 12 && !await p.locator('[data-a=ver]').count(); i++) { await c('jugar'); await p.waitForFunction(() => !document.querySelector('.carga')); } await c('ver');
  const v = {}, t0 = Date.now(), falta = () => ['AMARILLA', 'ANULADO', 'REVISIÓN', 'LESIONADO|GOLPE', 'NO HAY PENALTI', '¡PENALTI', 'ROJA'].filter(k => !Object.keys(v).some(q => new RegExp(k).test(q)));
  while (falta().length && Date.now() - t0 < 50000) { const k = await p.evaluate(() => { const a = document.querySelector('.avp.v'); return a && a.innerText.replace(/\s+/g, ' ').toUpperCase(); }); if (k && !v[k]) { v[k] = 1; if (out) { await p.waitForTimeout(220); await p.screenshot({ path: `${out}/s${Object.keys(v).length}.png` }); } } if (await p.locator('[data-a=sigueP]').count()) await c('sigueP').catch(() => {}); await p.waitForTimeout(80); }
  if (falta().length) err.push('no se avisó de: ' + falta()); console.log(Object.keys(v).join('\n')); console.log(err.length ? 'FALLOS\n' + err.join('\n') : 'Partido OK'); await b.close(); process.exit(err.length ? 1 : 0);
})();
