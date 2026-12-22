// Simula temporadas completas y comprueba que todo es coherente.  node tests/sim.js [temporadas] [club]
const K = require('../www/js/core.js'), assert = require('assert');
const N = +process.argv[2] || 3, club = process.argv[3] || 'Málaga', sem = +process.argv[4] || 7;
K.nueva({ modo: 'manager', nombre: 'Test', semilla: sem });
K.asume(K.G.clubes.find(c => c.n === club).id);
const tam = {}; K.G.ligas.forEach(l => tam[l.id] = K.L(l.id).eq.length);
let goles = 0, part = 0, casa = 0, emp = 0, rojas = 0, am = 0, les = 0, t0 = Date.now();
for (let t = 0; t < N; t++) {
  const G = K.G; let mx = 0;
  while (G.sem <= K.FIN) {
    const a = Date.now();
    K.juegaJornada().forEach(p => { part++; goles += p.eq[0].g + p.eq[1].g; casa += p.eq[0].g > p.eq[1].g; emp += p.eq[0].g === p.eq[1].g; p.ev.forEach(e => { rojas += e.t === 'roja'; am += e.t === 'amarilla'; les += e.t === 'lesion'; }); });
    mx = Math.max(mx, Date.now() - a);
    G.idx.forEach((l, c) => { assert(l.length >= 11, 'plantilla corta ' + K.C(c).n); l.forEach(i => assert(K.J(i).c === c)); });
    G.jug.forEach(p => p && assert(p.me > 0 && isFinite(p.en) && isFinite(p.mo) && p.at.every(isFinite), JSON.stringify(p)));
    assert(isFinite(K.C(G.yo).caja)); delete G.despido;
  }
  G.ligas.forEach(l => { assert(K.L(l.id).p.every(m => m.gh !== undefined), 'partidos sin jugar ' + l.id); const n = K.L(l.id).tab.map(f => f.pj); assert(Math.min(...n) === Math.max(...n)); });
  ['CH', 'EL', 'CO'].forEach(c => assert(K.L(c).campeon !== undefined, 'sin campeón ' + c));
  const e = K.ordena(K.L('ES1'));
  console.log(`\n${G.anyo}:`, e.slice(0, 4).map(f => `${K.C(f.c).n} ${f.pt}`).join(', '), '...', e.slice(-3).map(f => `${K.C(f.c).n} ${f.pt}`).join(', '), '| CH', K.C(K.L('CH').campeon).n, '| Copa', K.C(K.L('CO').campeon).n);
  const pi = Object.entries(K.L('ES1').gol).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => K.J(+x[0]).n + ' ' + x[1]).join(', ');
  const mio = K.C(G.yo), caja = mio.caja, r = K.cierraTemporada();
  console.log('Pichichi', pi, '| turno máx', mx, 'ms');
  console.log(club, r.liga, r.pos + 'º obj', r.obj.pos, 'caja', K.eur(caja), 'ING', Object.entries(r.fin.ing).map(x => x[0] + ' ' + K.eur(x[1])).join(', '), 'GAS', Object.entries(r.fin.gas).map(x => x[0] + ' ' + K.eur(x[1])).join(', '));
  console.log('Suben', r.sube.length, 'bajan', r.baja.length, r.sube.slice(0, 7).join(', '), '| jugadores', G.jug.filter(Boolean).length, 'guardado', Math.round(JSON.stringify(G).length / 1024), 'KB', 'media ES1', G.fl.ES1.toFixed(1));
  G.ligas.forEach(l => assert.equal(K.L(l.id).eq.length, tam[l.id], 'tamaño ' + l.id));
  G.clubes.forEach(c => { if (c.padre >= 0 && ['ES1', 'ES2'].includes(c.l)) assert(K.nivLiga(K.C(c.padre).l) < K.nivLiga(c.l), 'filial ' + c.n); });
  if (r.fuera) { console.log('despedido →', K.C(G.ofM[0]).n); K.cambiaClub(G.ofM[0]); }
}
console.log(`\ngoles/partido ${(goles / part).toFixed(2)}, casa ${(casa / part * 100).toFixed(0)}%, empate ${(emp / part * 100).toFixed(0)}%, amarillas ${(am / part).toFixed(1)}, rojas ${(rojas / part).toFixed(2)}, lesiones ${(les / part).toFixed(2)}, ${Date.now() - t0} ms`);
