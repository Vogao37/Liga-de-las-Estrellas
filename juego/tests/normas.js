// Comprueba tarjetas, sanciones, lesiones, VAR y calendario.  node tests/normas.js [semilla]
const K = require('../www/js/core.js'), A = require('assert'); K.nueva({ modo: 'manager', nombre: 'T', semilla: +process.argv[2] || 3 }); K.asume(K.G.clubes.find(c => c.n === 'Real Madrid').id); const G = K.G;
const cu = (pa, a, l, j) => Array.from({ length: 20 }, (_, i) => K.castigo(pa, a, i + 1, l, j)).map((x, i) => x ? `${i + 1}:${x}` : '').filter(Boolean).join(' ');
A.equal(cu('España', 'L', 'ES1', 10), '5:1 10:1 15:1 20:1'); A.equal(cu('España', 'C', 'ES1', 0), '3:1 6:1 9:1 12:1 15:1 18:1'); A.equal(cu('España', 'E', 'ES1', 0), '4:1 6:1 8:1 10:1 12:1 14:1 16:1 18:1 20:1'); A.equal(cu('Inglaterra', 'L', 'EN1', 10), '5:1 10:2 15:3'); A.equal(cu('Inglaterra', 'L', 'EN1', 25), '10:2 15:3'); A.equal(cu('Italia', 'L', 'IT1', 9), '5:1 10:1 14:1 17:1 19:1 20:1');
const n = {}, tl = {}, du = {}; let part = 0, mios = {}; const pend = {}; let cumplidas = 0, copa = 0, ch = 0;
while (G.sem <= K.FIN) {
  const fecha = new Set(), sancAntes = {}; Object.values(G.comp).forEach(c => c.p.forEach(m => { if (m.w === G.sem && m.s === G.slot && m.gh === undefined) [m.h, m.a].forEach(x => { A(!fecha.has(x), `${K.C(x).n} juega dos partidos en ${G.sem}/${G.slot} (${c.id})`); fecha.add(x); }); }));
  G.jug.forEach(p => { if (p && p.sa) sancAntes[p.id] = Object.assign({}, p.sa); });
  K.juegaJornada().forEach(p => { part++; const a = K.ambito(p.comp); p.eq.forEach((e, i) => { const mio = e.c === G.yo; if (mio) mios[p.comp.n] = (mios[p.comp.n] || 0) + 1;
    e.jug.forEach(id => { A(!(sancAntes[id] && sancAntes[id][a]), 'juega un sancionado'); }); Object.entries(sancAntes).forEach(([id, s]) => { if (K.J(+id) && K.J(+id).c === e.c && s[a]) cumplidas++; });
    (e.rojas || []).forEach(([id]) => { if (K.J(id).c === e.c) A(!K.disponible(K.J(id), p.comp.id), 'expulsado que podría jugar'); }); });
    p.ev.forEach(e => { n[e.t] = (n[e.t] || 0) + 1; if (e.var) n['·' + e.var] = (n['·' + e.var] || 0) + 1; if (e.t === 'lesion') { tl[e.txt] = (tl[e.txt] || 0) + 1; A(e.sem >= 1); } }); A.equal(p.eq[0].g + p.eq[1].g, p.ev.filter(e => e.t === 'gol').length, 'los anulados no suman'); });
  if (G.sem === 20 && G.slot === 0) { const u = new Set(); K.plantilla(G.yo).forEach(p => { const d = K.dorsal(p); A(!u.has(d)); u.add(d); }); console.log('bajas del equipo en enero', K.plantilla(G.yo).filter(p => p.les).map(p => `${p.n}: ${p.lesT} ${p.les}`)); }
  delete G.despido;
}
['CH', 'EL', 'CO'].forEach(c => { const k = K.L(c); A(k.campeon !== undefined, c); A.equal(k.rondas[k.rondas.length - 1].length, 1); }); K.L('CH').tab.forEach(f => A.equal(f.pj, 8));
console.log('partidos', part, Object.fromEntries(Object.entries(n).map(([k, v]) => [k, +(v / part).toFixed(3)]))); console.log('sanciones cumplidas', cumplidas, '| tipos de lesión', Object.keys(tl).length, '| mis partidos', mios, '| campeón CH', K.C(K.L('CH').campeon).n); console.log('Normas OK');
