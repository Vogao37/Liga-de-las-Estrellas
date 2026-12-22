// Mide cuánto cambian los resultados según a quién alineas.  node tests/alineacion.js
const K = require('../www/js/core.js'), assert = require('assert');
K.nueva({ modo: 'manager', nombre: 'T', semilla: 9 }); const id = n => K.G.clubes.find(c => c.n === n).id; const yo = id('Celta'); K.asume(yo);
const liga = K.L('ES1'), r = id('Betis'), t = K.C(yo).tac, orig = JSON.stringify([t.f, t.xi, t.sup]);
function juega(prep, n = 1200) {
  let pt = 0, gf = 0, gc = 0; const [f, xi, sup] = JSON.parse(orig); Object.assign(t, { f, xi, sup, ment: 3 }); prep(t);
  const x0 = t.xi.slice(), s0 = t.sup.slice(); for (let i = 0; i < n; i++) { K.G.jug.forEach(p => { if (p && (p.c === yo || p.c === r)) { p.en = 100; p.les = 0; p.mo = 70; } }); t.xi = x0.slice(); t.sup = s0.slice(); const p = new K.Partido({ h: yo, a: r }, liga); while (!p.fin) { p.paso(); delete p.pausa; } const a = p.eq[0].g, b = p.eq[1].g; gf += a; gc += b; pt += a > b ? 3 : a === b ? 1 : 0; }
  return { pt: +(pt / n).toFixed(2), gf: +(gf / n).toFixed(2), gc: +(gc / n).toFixed(2) };
}
const res = {
  'mejor once': juega(t => Object.assign(t, K.alinea(yo, t.f))),
  'sin la estrella': juega(t => { Object.assign(t, K.alinea(yo, t.f)); const s = t.xi.slice(1).sort((a, b) => K.J(b).me - K.J(a).me)[0], i = t.xi.indexOf(s); t.xi[i] = t.sup.find(x => K.J(x).pos !== 0); t.sup = t.sup.filter(x => x !== t.xi[i]); }),
  'once suplente': juega(t => { const l = K.plantilla(yo).sort((a, b) => a.me - b.me), xi = [l.find(p => p.pos === 0)], q = l.filter(p => p.pos !== 0).slice(0, 10); t.xi = K.recoloca([xi[0].id, ...q.map(p => p.id)], t.f); t.sup = []; }),
  'fuera de su sitio': juega(t => { Object.assign(t, K.alinea(yo, t.f)); t.xi = [t.xi[0], ...t.xi.slice(1).reverse()]; }),
  'portero de delantero': juega(t => { Object.assign(t, K.alinea(yo, t.f)); [t.xi[0], t.xi[10]] = [t.xi[10], t.xi[0]]; })
};
console.table(res); const m = res['mejor once'].pt;
assert(res['sin la estrella'].pt < m + .05); assert(res['once suplente'].pt < m - .4); assert(res['fuera de su sitio'].pt < m - .4); assert(res['portero de delantero'].pt < m - .5); console.log('Alineación OK');
