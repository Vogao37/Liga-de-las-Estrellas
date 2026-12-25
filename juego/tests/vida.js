// Asuntos personales, metas, amistades y declaraciones.  node tests/vida.js
const K = require('../www/js/core.js'), assert = require('assert'), V = K.V;
const jugarH = () => { while (K.G.sem <= K.FIN) { delete K.G.despido; K.juegaJornada(); } };
const jugar = n => { while (n-- > 0 && K.G.sem <= K.FIN) { delete K.G.despido; K.juegaJornada(); } };
K.nueva({ modo: 'manager', nombre: 'T', semilla: 8 }); K.asume(K.G.clubes.find(c => c.n === 'Betis').id); const G = K.G, pl = () => K.plantilla(G.yo);
assert(pl().every(p => p.meta && K.V.meta(p).x), 'todos tienen meta'); assert(pl().filter(p => p.ami !== undefined).length > 8, 'pocas amistades'); pl().forEach(p => p.ami === undefined || assert.equal(K.J(p.ami).ami, p.id));
// cada asunto, con cada respuesta, funciona y deja una partida coherente
jugar(24); [0, 1, 2, 3].forEach(l => { const q = pl().filter(p => K.LINEA[p.pos] === l).sort((a, b) => K.edad(a) - K.edad(b)); q[0].dob = 20070101; q[0].pot = q[0].me + 9; q[q.length - 1].dob = 19930101; q[q.length - 1].mo = 80; }); let casos = 0; const visto = {};
for (const k in V.ASUNTOS) for (let i = 0; i < 3; i++) for (const p of pl()) {
  const s = JSON.stringify([p, G.anyo]), prep = { tierra: x => { x.dob = 20030101; }, idioma: x => { x.hm = [[G.anyo, 1, 'fich']]; }, casa: x => { x.hm = [[G.anyo, 1, 'fich']]; }, prensa: x => { x.fo = -1; x.pj = 5; }, sueldo: x => { x.su = 1000; x.pj = 9; }, recupera: x => { x.les = 9; x.lesT = 'esguince'; }, cansado: x => { x.en = 50; x.pj = 9; x.les = 0; }, puesto: x => { x.ap = { 4: 3 }; x.fo = 0; }, examen: x => { x.inv = 1; x.dob = 20080301; }, tarde: x => { x.inv = 1; x.dob = 20050301; }, anuncio: x => { x.pj = 9; }, quedar: x => { Object.assign(x, { mo: 90, cf: 90, gr: 90, ps: 80, mn: .9, nc: 0, bq: 0, ct: G.anyo + 2 }); }, lista: x => { x.nc = 4; }, pitado: x => { x.gr = 20; x.hm = [[G.anyo, G.sem, 'pitos']]; }, minutos: x => { Object.assign(x, { pj: 2, bq: 4, mn: .02, les: 0 }); delete x.prom; }, idea: x => { x.dob = 19940101; G.racha = -1; const t = K.C(G.yo).tac; t.f = '5-4-1'; t.xi = K.alinea(G.yo, t.f).xi; }, cena: x => { pl().filter(y => y !== x).slice(0, 6).forEach(y => { y.mo = 30; }); } }[k];
  if (prep) prep(p); delete p.vi; if (V.nace(k, p)) { const a = V.asunto(p); assert(a.ops.length >= 2 && a.x && !/undefined|NaN/.test(a.t + a.x + a.ops.join()), k + ' ' + JSON.stringify(a)); if (a.ops[i]) { const r = V.resuelve(p.id, i); assert(r.x && !p.vi && p.mo >= 0 && p.mo <= 100, k); casos++; visto[k] = 1; } }
  const q = JSON.parse(s)[0]; Object.keys(p).forEach(x => delete p[x]); Object.assign(p, q); if (visto[k + i]) break; if (casos > 3000) break;
}
assert.deepEqual(Object.keys(V.ASUNTOS).filter(k => !visto[k] && k !== 'cumple'), []);
// los delicados, solo a jugadores inventados
{ const p = pl().find(x => !x.vi), t = K.C(G.yo).tac, f0 = t.f, k0 = t.ment; p.vi = { k: 'idea', s: 3 }; Object.keys(K.FORM).forEach(f => [1, 3, 5].forEach(m => { t.f = f; t.ment = m; t.xi = K.alinea(G.yo, f).xi; assert(V.asunto(p).x.length > 20, 'idea que ya no hace falta'); })); t.f = f0; t.ment = k0; t.xi = K.alinea(G.yo, f0).xi; assert(V.resuelve(p.id, 0).x); }
assert(pl().filter(p => !V.inventado(p)).every(p => { const d = p.dob; p.dob = 20070101; const r = !V.ASUNTOS.tarde.si(p) && !V.ASUNTOS.examen.si(p); p.dob = d; return r; }));
// a lo largo de una temporada: ni agobia ni se queda corto; el permiso quita del once
let n = 0, ant = new Set(), dice = 0, part = 0; G.sem = 5; G.slot = 0; const p0 = pl()[4]; p0.les = 0; p0.san = 0; delete p0.sa; p0.per = 1; assert(!K.disponible(p0)); K.juegaJornada(); K.juegaJornada(); assert(!p0.per);
K.nueva({ modo: 'manager', nombre: 'T', semilla: 9 }); K.asume(K.G.clubes.find(c => c.n === 'Betis').id); const H = K.G, tipos = {};
while (H.sem <= 42) { delete H.despido; const m = K.miPartido(), r = K.juegaJornada(); if (m) { part++; const e = r.find(p => p.m === m[0]).eq.find(x => x.c === H.yo); dice += e.dice.length; e.dice.forEach(([, x]) => assert(x && !/undefined/.test(x))); } V.abiertos().forEach(p => { const id = p.id + '/' + p.vi.k; if (!ant.has(id)) { ant.add(id); n++; tipos[p.vi.k] = (tipos[p.vi.k] || 0) + 1; } if (K.rnd() < .5) V.resuelve(p.id, 0); }); }
console.log(`${n} asuntos en ${part} partidos`, JSON.stringify(tipos)); assert(n > 10 && n < 35); assert(dice >= part);
// vender al amigo duele y se recuerda
const a = K.plantilla(H.yo).find(p => p.ami !== undefined), b = K.J(a.ami), mo = a.mo = 70; assert.equal(K.libera(b.id), ''); assert(a.mo < mo && K.recuerdos(a)[0].x.includes(b.n) && a.ami === undefined);
H.sem = 42; H.slot = 1; jugarH(); const r = K.cierraTemporada(); assert(r.metas.length > 10); const ok = r.metas.filter(x => x[2]).length; console.log('metas cumplidas', ok, 'de', r.metas.length); assert(ok > 2 && ok < r.metas.length); assert(K.plantilla(H.yo).every(p => p.meta));
console.log('Vida OK');
