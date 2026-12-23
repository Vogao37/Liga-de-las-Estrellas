// Un solo toque en «Seguir» lleva siempre al siguiente partido o al cierre de temporada.  node tests/seguir.js [dir]
const { chromium } = require('playwright'), path = require('path'), out = process.argv[2];
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: out ? 2 : 1, hasTouch: true })).newPage(), err = []; p.on('pageerror', e => err.push(e.stack)); p.on('dialog', d => d.accept()); p.setDefaultTimeout(15000); const foto = n => out && p.screenshot({ path: `${out}/${n}.png` });
  await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.click('[data-a=nueva]'); await p.fill('#nom', 'M'); await p.click('[data-a=crear]'); await p.waitForSelector('[data-a^=elige]'); await p.locator('[data-a^=elige]', { hasText: process.argv[3] || 'Barcelona' }).first().click(); await p.waitForSelector('.m98');
  let part = 0, copas = 0, mx = 0, fin = false; const cop = async () => { while (await p.locator('.cam98').count()) { copas++; await p.locator('.cam98 [data-a=cierra]').click(); await p.waitForFunction(() => !document.querySelector('.carga')); } };
  while (!fin && part < 90 && err.length < 3) {
    if (!await p.locator('#modal.v').count()) { const t = Date.now(); const j = p.locator('[data-a=jugar]'); await j.click({ clickCount: 3, delay: 20 }); await p.waitForFunction(() => !document.querySelector('.carga') && document.querySelector('#modal.v,[data-a^=cambia]')).catch(() => err.push('un toque no basta en la semana ' + part)); mx = Math.max(mx, Date.now() - t); }
    await cop(); await p.waitForFunction(() => document.querySelector('#modal.v')).catch(() => err.push('tras los carteles no sigue'));
    if (/^Temporada/i.test(await p.locator('#modal h2').innerText())) { fin = true; await foto('cierre'); break; }
    if (!await p.locator('[data-a=directo]').count()) { err.push('no abre el partido: ' + (await p.locator('#modal').innerText()).slice(0, 80)); break; }
    part++; if (part === 1 || part === 20) await foto('previa' + part); await p.click('[data-a=directo]'); await p.waitForSelector('text=espectadores'); await p.evaluate(() => { Core.G.conf = 70; delete Core.G.despido; }); await p.locator('#modal [data-a=cierra]').last().click(); await cop();
  }
  if (!fin) err.push('no llega al cierre'); console.log(`${part} partidos, ${copas} carteles, espera máxima ${mx} ms`); console.log(err.length ? 'FALLOS\n' + err.join('\n') : 'Seguir OK'); await b.close(); process.exit(err.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
