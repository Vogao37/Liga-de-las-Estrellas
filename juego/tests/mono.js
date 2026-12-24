// Un «mono» toca botones, listas y deslizadores al azar y avisa de errores, textos rotos (NaN, undefined…) y pantallas que se salen a lo ancho.
// node tests/mono.js [semilla] [segundos] [club[@liga]]
const { chromium } = require('playwright'), path = require('path'), [, , sem = '1', seg = '50', club = 'Betis'] = process.argv;
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 360, height: 740 } })).newPage(), err = new Map(), pon = (t, x) => err.set(t, (err.get(t) || 0) + 1) && err.get(t) === 1 && console.log('·', t, x || ''); let hist = [];
  p.on('pageerror', e => pon('ERROR ' + e.stack.split('\n').slice(0, 3).join(' | ').slice(0, 420), '<- ' + hist.slice(-5).join(' > '))); p.on('dialog', d => d.accept());
  await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await p.click('[data-a=nueva]'); await p.fill('#nom', 'Mono'); await p.click('[data-a=crear]'); await p.waitForSelector('[data-a^=elige]'); const [cl, lg] = club.split('@'); if (lg) await p.click(`[data-a="lig:${lg}"]`); await p.locator('[data-a^=elige]', { hasText: cl }).first().click(); await p.waitForSelector('.m98');
  await p.evaluate(s => { let x = s * 7919 + 13; window.azar = () => { x = Math.imul(x ^ x >>> 15, x | 1); x ^= x + Math.imul(x ^ x >>> 7, x | 61); return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }, +sem);
  const t0 = Date.now(); let n = 0, sinJugar = 0; const visto = new Set();
  while (Date.now() - t0 < +seg * 1000) {
    const r = await p.evaluate(({ forzar }) => {
      const m = document.querySelector('#modal'), en = m.classList.contains('v') ? m : document.querySelector('#app'), no = /^(borra|salir|nueva|cargar|carga|cancion|vel|creditos|cambia|quitac)$/;
      let l = [...en.querySelectorAll('[data-a]')].filter(e => !e.disabled && e.offsetParent && !no.test(e.dataset.a.split(':')[0])); const sel = [...en.querySelectorAll('select')], ran = [...en.querySelectorAll('input[type=range]')];
      if (azar() < .12 && sel.length) { const s = sel[Math.floor(azar() * sel.length)]; s.selectedIndex = Math.floor(azar() * s.options.length); s.dispatchEvent(new Event('change', { bubbles: true })); s.dispatchEvent(new Event('input', { bubbles: true })); return 'select ' + JSON.stringify(s.dataset); }
      if (azar() < .3 && ran.length) { const s = ran[Math.floor(azar() * ran.length)]; s.value = Math.floor(azar() * 101); s.dispatchEvent(new Event('input', { bubbles: true })); return 'range ' + s.dataset.r; }
      if (!l.length) { const c = document.querySelector('[data-a=cierra]'); if (c) { c.click(); return 'cierra'; } return ''; }
      const pr = forzar && l.find(e => ['jugar', 'directo', 'cierra', 'sigueP', 'fin'].includes(e.dataset.a)), e = pr || l[Math.floor(azar() * l.length)], a = e.dataset.a; e.click(); return a;
    }, { forzar: ++sinJugar % 9 === 0 }); n++; hist.push(r); if (hist.length > 12) hist.shift(); visto.add(r.split(':')[0]);
    await p.waitForTimeout(/^(jugar|directo|fin|penal|penalT|ver|resum)/.test(r) ? 350 : 12);
    const m = await p.evaluate(() => { const o = [], t = document.body.innerText, x = t.match(/.{0,40}\b(NaN|undefined|null|Infinity|\[object)\b.{0,30}/); if (x) o.push('TEXTO ' + x[0].replace(/\n/g, ' ')); document.querySelectorAll('main,.m').forEach(e => { if (e.scrollWidth > e.clientWidth + 1) { const c = [...e.querySelectorAll('*')].filter(z => z.getBoundingClientRect().right > innerWidth + 1 && !z.closest('.tabs,.led,.alt')).pop(); o.push('ANCHO ' + (c ? c.outerHTML.slice(0, 120).replace(/\d+/g, '#') : e.className)); } }); return o; });
    m.forEach(x => pon(x, '<- ' + hist.slice(-3).join(' > ')));
  }
  const f = await p.evaluate(() => { const G = Core.G, l = Core.plantilla(G.yo); return { sem: G.sem, anyo: G.anyo, plantilla: l.length, malos: G.jug.filter(q => q && ['mo', 'en', 'me', 'cf', 'gr', 'ps', 'su', 'cl'].some(k => q[k] !== undefined && q[k] !== null && !Number.isFinite(q[k]))).length, xi: Core.C(G.yo).tac.xi.length }; });
  if (f.malos) pon('JUGADORES CON NÚMEROS ROTOS ' + f.malos); console.log(`mono ${sem}: ${n} toques, ${visto.size} botones distintos,`, JSON.stringify(f), err.size ? `${err.size} FALLOS` : 'Mono OK'); await b.close(); process.exit(err.size ? 1 : 0);
})().catch(e => { console.log('CAÍDA', e.message.slice(0, 500)); process.exit(1); });
