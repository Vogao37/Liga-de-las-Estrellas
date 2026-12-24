/* El alma de los jugadores: rasgos de personalidad, lo que les pesa (minutos, míster, grada, prensa, compañeros, contrato, ambición)
   y lo que deciden por su cuenta. Todo es inventado por el juego: no describe cómo son los futbolistas reales.
   p.cf confianza en el míster · p.gr cariño de la grada · p.ps trato de la prensa (0 a 100) · p.mn parte de los minutos que juega (0 a 1)
   p.nc convocatorias seguidas fuera de la lista · p.ir ha pedido salir · p.an chispa en el partido que se está jugando (-2 a 2) */
(function (root) {
'use strict';
const Alma = d => {
  const { J, C, rnd, pick, lim, edad, animo, recuerda, noticia, plantilla, caracter, disponible, sueldoRef, rango, POS, LINEA, el, del } = d, g = () => d.G(), red = x => Math.round(x * 10) / 10;
  const RASGOS = {
    hielo: ['Sangre fría', 'Ni los pitos ni los penaltis le alteran'], prensa: ['Lee todo lo que dicen de él', 'Lo que escriben los periódicos le afecta el doble'], sordo: ['No lee la prensa', 'Las críticas y los elogios le resbalan'],
    grada: ['Vive de la grada', 'Con el estadio a favor vuela; con pitos se encoge'], orgullo: ['Orgulloso', 'Si le dejas fuera se enfada, y al volver sale a demostrarlo'], fiel: ['Siente los colores', 'Le cuesta marcharse y perdona antes'],
    miras: ['Quiere lo más alto', 'Si el club se le queda pequeño, buscará otro'], tiro: ['Siempre busca el gol', 'Chuta más y pasa menos'], socio: ['Piensa en los demás', 'Prefiere dar el pase bueno'],
    grande: ['Crece en los días grandes', 'Rinde más en derbis, eliminatorias y ante rivales fuertes'], chispa: ['Alegra el vestuario', 'A su lado todos están de mejor humor'], casta: ['Nunca se rinde', 'Cuando vais perdiendo tira de los demás'], curro: ['El primero en llegar', 'Entrena más que nadie y recupera antes la forma'] };
  const NO = [['prensa', 'sordo'], ['hielo', 'grada'], ['tiro', 'socio'], ['fiel', 'miras']], K = Object.keys(RASGOS), pares = l => { const o = []; l.forEach((a, i) => l.slice(i + 1).forEach(b => { if (!NO.some(n => n.includes(a) && n.includes(b))) o.push([a, b]); })); return o; };
  const PC = pares(K), PP = pares(K.filter(k => k !== 'tiro' && k !== 'socio'));
  const claves = p => { const l = p.pos === 0 ? PP : PC; return l[(Math.imul(p.id + 101, 1597334677) >>> 8) % l.length]; }, tiene = (p, k) => { const r = claves(p); return r[0] === k || r[1] === k; };
  const rasgos = p => claves(p).map(k => ({ k, n: RASGOS[k][0], d: RASGOS[k][1] })), CAR = ['Ambicioso', 'Profesional', 'Temperamental', 'Tranquilo', 'Líder', 'Sensible'], es = (p, ...l) => l.includes(caracter(p).n);
  const mios = () => plantilla(g().yo), club = () => C(g().yo), lista = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || '';

  /* ---------- lo que siente ---------- */
  const BASE = { cf: () => 55, gr: p => 50 + (p.mi !== undefined ? 12 : 0) + (p.c >= 0 && rango(p) < 3 ? 8 : 0), ps: () => 52 }, val = (p, k) => p[k] === undefined ? BASE[k](p) : p[k];
  const da = (p, k, v) => { const x = val(p, k); p[k] = red(lim(x + v * (v > 0 ? lim((100 - x) / 35, .1, 1) : lim(x / 35, .1, 1)), 0, 100)); };
  const puestoFijo = p => p.pos === 0 ? mios().some(x => x.pos === 0 && x.id !== p.id && x.me > p.me) ? 25 : 0 : rango(p); // el segundo portero ya sabe lo que hay
  const espera = p => { const r = puestoFijo(p), e = edad(p); return lim((r < 11 ? .8 : r < 16 ? .5 : r < 22 ? .22 : .06) + (tiene(p, 'orgullo') || es(p, 'Ambicioso') ? .06 : 0) - (e > 33 ? .12 : e < 20 ? .08 : 0), .02, .9); };
  const juega = p => p.mn === undefined ? espera(p) : p.mn, kGrada = p => (tiene(p, 'grada') ? 1.8 : tiene(p, 'hielo') ? .3 : 1) * (es(p, 'Sensible') ? 1.3 : es(p, 'Tranquilo') ? .6 : 1), kPrensa = p => tiene(p, 'prensa') ? 2 : tiene(p, 'sordo') ? .2 : es(p, 'Sensible') ? 1.3 : es(p, 'Tranquilo') ? .6 : 1;
  const media = l => l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0;
  function factores(p, mo) { // cada cosa que le importa, de 0 a 100, con su peso y una explicación
    const G = g(), c = club(), es_ = espera(p), j = juega(p), am = J(p.ami), ro = J(p.roz), r = p.su / Math.max(1, sueldoRef(p)), fin = p.ced === undefined && p.ct === G.anyo + 1 && G.sem > 8, dc = c.f0 - p.me, m = mo === undefined ? media(mios().map(x => x.mo)) : mo;
    return [
      { k: 'min', n: 'Minutos', w: 3 * Math.sqrt(caracter(p).bq), v: 58 + (j - es_) * 80 - (p.nc > 1 ? p.nc * 4 : 0), x: p.nc > 1 ? `Lleva ${p.nc} listas seguidas fuera` : j < es_ - .3 ? 'Cree que debería jugar mucho más' : j < es_ - .1 ? 'Le gustaría jugar más' : j > es_ + .15 ? 'Juega más de lo que esperaba' : 'Juega lo que esperaba' },
      { k: 'mis', n: 'El míster', w: 1.5, v: val(p, 'cf'), x: ['No se fía de ti', 'Duda de ti', 'Te respeta', 'Confía en ti', 'Se tiraría a un pozo por ti'][tramo(val(p, 'cf'))] },
      { k: 'gra', n: 'La grada', w: kGrada(p), v: val(p, 'gr'), x: ['El estadio le pita', 'La gente le mira con lupa', 'Tiene el respeto del estadio', 'Es querido por la afición', 'Es el ídolo de la grada'][tramo(val(p, 'gr'))] },
      { k: 'pre', n: 'La prensa', w: .8 * kPrensa(p), v: val(p, 'ps'), x: ['Los periódicos le machacan', 'Le critican a menudo', 'Le tratan sin más', 'Hablan bien de él', 'Es portada cada semana'][tramo(val(p, 'ps'))] },
      { k: 'com', n: 'Los compañeros', w: 1, v: 56 + (am ? 12 : 0) - (ro ? 24 : 0) + (m - 60) * .4, x: ro ? `No se habla con ${ro.n}` : am ? `Tiene a ${am.n} de confidente` : m > 65 ? 'Hay buen ambiente' : m < 45 ? 'El vestuario está tocado' : 'Se lleva bien con todos' },
      { k: 'con', n: 'El contrato', w: .8, v: 55 + (r - 1) * 55 - (fin ? 18 : 0), x: fin ? 'Acaba en junio y no sabe nada' : r < .8 ? 'Cree que cobra poco' : r > 1.25 ? 'Está muy bien pagado' : 'Lo ve justo' },
      { k: 'amb', n: 'El proyecto', w: tiene(p, 'miras') ? 1.8 : tiene(p, 'fiel') ? .5 : 1, v: 56 + dc * 3.5 + (G.racha || 0) * 4, x: dc < -5 ? 'El club se le queda pequeño' : (G.racha || 0) > 2 ? 'Cree que podéis hacer algo grande' : (G.racha || 0) < -2 ? 'Los resultados le preocupan' : dc > 4 ? 'Está en un club mejor de lo que soñaba' : 'Está donde le corresponde' }
    ].map(f => Object.assign(f, { v: Math.round(lim(f.v, 0, 100)) }));
  }
  const tramo = v => v < 25 ? 0 : v < 42 ? 1 : v < 62 ? 2 : v < 82 ? 3 : 4;
  const satisfecho = (p, mo) => { let s = 0, w = 0; factores(p, mo).forEach(f => { s += f.v * f.w; w += f.w; }); return s / w; };
  /* Hacia dónde tiende su moral: el psicólogo ayuda, pero manda cómo le va de verdad */
  const animoBase = (p, mo) => lim(62 + (d.v ? d.v('izqd') * 2 : 0) + club().emp.psico.niv * 3 + (satisfecho(p, mo) - 56) * 1.35, 12, 96);
  function intencion(p) { // lo que hará si nada cambia; sus decisiones de cada semana salen de aquí
    const G = g(), s = satisfecho(p), j = juega(p), e = espera(p), fin = p.ced === undefined && p.ct === G.anyo + 1;
    if (p.ir) return ['ir', 'Quiere marcharse. Solo jugar más y sentirse valorado le haría cambiar de idea.']; if (s < 38 && p.mo < 42) return ['harto', 'Si nada cambia, te pedirá salir del club.']; if (e > .3 && j < e - .3) return ['minutos', 'Está a punto de pedirte explicaciones por los minutos.'];
    if (fin && s > 57) return ['renueva', 'Aceptaría renovar: es buen momento para hablarlo.']; if (fin && s < 47) return ['acaba', 'Piensa dejar correr el contrato y marcharse gratis.']; if (val(p, 'gr') < 30) return ['pitos', 'Prefiere jugar fuera de casa a oír los pitos.']; if (val(p, 'cf') < 30) return ['frio', 'Cumple, pero ha dejado de creer en ti.'];
    if (s > 68 && es(p, 'Líder')) return ['lider', 'Tira del vestuario cuando hace falta.']; if (s > 68) return ['feliz', 'No piensa en otro equipo.']; return ['normal', 'Está centrado en lo suyo.'];
  }

  /* ---------- lo que dice: una voz por carácter, en el orden de CAR ---------- */
  const VOZ = {
    fuera: ['Yo no he venido aquí a ver los partidos por la tele.', 'No entré en la lista. Toca entrenar el doble.', '¿Fuera de la lista? Que alguien me lo explique.', 'No me convocaste. Ya entraré en la próxima.', 'Respeto la lista, pero quiero estar con los míos.', 'Vi la lista, no estaba… y me quedé sin palabras.'],
    pitos: ['Me pitan porque esperan mucho de mí. Se van a callar.', 'La grada paga y tiene derecho a pitar. Yo, a trabajar.', 'Que piten, que piten. Ya vendrán a pedirme la camiseta.', 'Los pitos se los lleva el viento.', 'Prefiero que me piten a mí antes que a un chaval.', 'Anoche no dormí. Aún oigo los pitos.'],
    corean: ['Que coreen mi nombre es para lo que juego.', 'Ese cariño obliga a seguir trabajando.', '¡Oír mi nombre en el estadio me pone a mil!', 'Es bonito que la gente te quiera.', 'Cuando la grada aprieta, somos doce.', 'Se me saltaron las lágrimas al oír mi nombre.'],
    malpre: ['Que escriban lo que quieran. Yo hablo en el campo.', 'He leído la crítica. Algo de razón tienen.', 'El que ha escrito eso no ha tocado un balón en su vida.', 'Hoy, periódico; mañana, papel de envolver.', 'Si hay que señalar a alguien, que me señalen a mí.', 'Mi madre ha leído lo que han puesto de mí…'],
    buepre: ['Ya era hora de que lo escribieran.', 'Los elogios debilitan. A entrenar.', '¿Has visto la portada? ¡Enmárcala!', 'Bien está, pero mañana toca otra vez.', 'La portada es del equipo entero.', 'He guardado el recorte del periódico.'],
    enfado: ['Me quitaste cuando mejor estaba.', 'No me gustó el cambio, pero mandas tú.', '¡Si es que estaba haciendo un partidazo!', 'El cambio… en fin, ya está olvidado.', 'Quería acabar el partido con mis compañeros.', 'Al verme en la pizarra pensé: ¿qué he hecho mal?'],
    banco: ['Llevo # partidos sin jugar. ¿Qué más tengo que hacer?', 'Llevo # partidos sin jugar. Seguiré trabajando.', '¡# partidos en el banquillo! Esto no hay quien lo aguante.', '# partidos sin jugar. Paciencia.', 'Desde el banquillo también se ayuda, pero ya van # partidos.', '# partidos sin jugar… ¿ya no cuentas conmigo?'],
    fe: ['Contigo voy a llegar donde quiero.', 'Trabajamos bien juntos, míster.', '¡Por ti, a la guerra!', 'Se está tranquilo cuando el míster confía.', 'El vestuario está contigo. Y yo, el primero.', 'Gracias por creer en mí cuando nadie lo hacía.'],
    sinfe: ['Necesito un entrenador que apueste por mí.', 'Cumplo mi contrato. Nada más.', 'Tú y yo no hablamos el mismo idioma.', 'Ya no espero gran cosa.', 'Un vestuario nota cuando el míster no cuenta con él.', 'Siento que no te caigo bien.'],
    ambi: ['Quiero ganar títulos. ¿Aquí se puede?', 'Doy el máximo aquí, pero me gustaría jugar más arriba.', '¡Este club se me queda pequeño!', 'Algún día probaré en un sitio más grande.', 'Quiero hacer grande a este club, si el club quiere serlo.', 'A veces sueño con noches de Champions.'] };
  const di = (k, p, n) => VOZ[k][CAR.indexOf(caracter(p).n)].replace('#', n);
  function voz(p) { // lo último que le ha marcado; nada si no hay nada fresco
    const G = g(), h = (p.hm || [])[0], hoy = h && h[0] === G.anyo && G.sem - h[1] < 3 ? h[2] : '', t = { fuec: 'fuera', pitos: 'pitos', corea: 'corean', pmal: 'malpre', pbue: 'buepre', enfa: 'enfado' }[hoy]; if (t) return di(t, p);
    if ((p.nc || 0) > 1 && espera(p) > .15) return di('fuera', p); if ((p.bq || 0) >= 4 && edad(p) <= 32) return di('banco', p, p.bq); if (val(p, 'cf') < 27) return di('sinfe', p); if (val(p, 'gr') < 27) return di('pitos', p); if (val(p, 'cf') > 82 && p.id % 2) return di('fe', p); if (tiene(p, 'miras') && club().f0 < p.me - 4 && p.id % 3) return di('ambi', p); return '';
  }

  /* ---------- durante el partido ---------- */
  const DERBIS = [['Real Madrid', 'Barcelona'], ['Real Madrid', 'Atlético de Madrid'], ['Sevilla', 'Betis'], ['Athletic Club', 'Real Sociedad'], ['Barcelona', 'Espanyol'], ['Valencia', 'Levante'], ['Celta', 'Deportivo'], ['Sporting', 'Real Oviedo'], ['Las Palmas', 'Tenerife'], ['Alavés', 'Athletic Club'], ['Zaragoza', 'Huesca'], ['Málaga', 'Granada'], ['Elche', 'Hércules'], ['Murcia', 'Cartagena'], ['Cádiz', 'Xerez'], ['Castellón', 'Villarreal'], ['Racing', 'Sporting'], ['Osasuna', 'Real Sociedad'], ['Valladolid', 'Burgos'], ['Córdoba', 'Sevilla'],
    ['Manchester United', 'Manchester City'], ['Manchester United', 'Liverpool'], ['Liverpool', 'Everton'], ['Arsenal', 'Tottenham'], ['Chelsea', 'Tottenham'], ['Newcastle', 'Sunderland'], ['Inter', 'Milan'], ['Roma', 'Lazio'], ['Juventus', 'Torino'], ['Juventus', 'Inter'], ['Genoa', 'Sampdoria'], ['Bayern', 'Dortmund'], ['Dortmund', 'Schalke'], ['Hamburg', 'Bremen'], ['Köln', 'gladbach'], ['Paris', 'Marseille'], ['Lyon', 'Saint-Étienne'], ['Benfica', 'Sporting CP'], ['Benfica', 'Porto'], ['Ajax', 'Feyenoord'], ['Ajax', 'PSV'], ['Anderlecht', 'Brugge'], ['Galatasaray', 'Fenerbah'], ['Celtic', 'Rangers'], ['Al Nassr', 'Al Hilal'], ['Boca', 'River'], ['Racing Club', 'Independiente'], ['América', 'Guadalajara']];
  const derbi = (a, b) => { const x = C(a).n, y = C(b).n, si = (n, q) => n === q || n.startsWith(q + ' ') || n.endsWith(' ' + q) || n.includes(q) && q.length > 5; return C(a).p === C(b).p && DERBIS.some(([m, n]) => si(x, m) && si(y, n) || si(x, n) && si(y, m)); };
  const grande = q => q.derbi || q.m.ko || q.comp.tipo === 'euro' ? 2 : C(q.eq[1 - q.mio].c).f0 > club().f0 + 4 ? 1 : 0; // 2 noche grande · 1 rival mejor
  const chispa = (p, v) => { p.an = lim((p.an || 0) + v, -2, 2); };
  const dice = (q, k, id, txt, o) => q.evento('alma', q.mio, Object.assign({ k, p: id, txt }, o));
  function empieza(q) { // con qué ánimo salta cada uno
    q.mio = q.eq.findIndex(e => e.c === g().yo); if (q.mio < 0) return; const e = q.eq[q.mio], casa = q.mio === 0 && !q.neutral; e.pit = {}; e.ova = {}; e.enf = {}; q.cola = []; q.derbi = derbi(q.m.h, q.m.a); mios().forEach(p => { delete p.an; });
    e.t.xi.forEach(id => { if (id >= 0) sale(q, J(id), casa); });
  }
  function sale(q, p, casa) {
    const v = (p.bq || 0) + (p.nc || 0); let a = 0, x = '';
    if (v >= 3) { a += tiene(p, 'orgullo') || es(p, 'Ambicioso', 'Temperamental') ? .9 : es(p, 'Sensible') ? -.2 : .4; if (a > .5) x = `${p.n} vuelve con ganas de reivindicarse.`; }
    const gd = grande(q); if (gd) { a += tiene(p, 'grande') ? (gd > 1 ? .8 : .4) : es(p, 'Sensible') && !tiene(p, 'hielo') ? -.3 : 0; if (gd > 1 && tiene(p, 'grande')) x = x || `A ${p.n} se le ve enchufado: estos partidos son los suyos.`; }
    if (p.exc !== undefined && q.eq[1 - q.mio].c === p.exc) { a += .6; x = `${p.n} se enfrenta a su antiguo equipo.`; } if (casa && val(p, 'gr') < 32) { a -= .5 * kGrada(p); x = x || `Murmullos en la grada cuando la megafonía nombra a ${p.n}.`; }
    if (edad(p) < 20 && !p.pj && !(p.car || []).length) { a += rnd() - .4; x = `Debuta ${p.n}, con ${edad(p)} años.`; } if (a) chispa(p, a); if (x && q.cola && q.cola.length < 2 && !q.comp.muda) q.cola.push([q.min + 2 + q.cola.length * 4, p.id, x]);
  }
  const vt = k => d.v ? d.v(k) : 0;
  const kEst = (q, id) => { const e = q.eq[q.mio]; return (e.not[id] || 0) + (val(J(id), 'gr') - 52) / 45; };
  function minuto(q) {
    if (q.mio < 0) return; const e = q.eq[q.mio], r = q.eq[1 - q.mio], casa = q.mio === 0 && !q.neutral, l = e.t.xi.filter(i => i >= 0); if (!l.length) return;
    if (q.cola.length && q.min >= q.cola[0][0]) { const [, id, x] = q.cola.shift(); if (l.includes(id)) dice(q, 'voz', id, x); }
    l.forEach(id => { const p = J(id); if (p.an) p.an *= .988; });
    if (casa && q.min > 14 && rnd() < .055) {
      const o = l.map(id => [id, kEst(q, id)]).sort((a, b) => a[1] - b[1]), [pi, pv] = o[0], [ci, cv] = o[o.length - 1], np = Object.keys(e.pit).length;
      if (pv < (e.g < r.g ? -.08 : e.g === r.g ? -.26 : -.5) && !e.pit[pi] && np < 3 && rnd() < .8) silba(q, J(pi)); else if (cv > .95 && !e.ova[ci] && Object.keys(e.ova).length < 3) { const p = J(ci); e.ova[ci] = 1; chispa(p, .45 * Math.min(1.8, kGrada(p) + .3)); da(p, 'gr', 1.5); dice(q, 'corean', ci, `El estadio corea el nombre de ${p.n}.`); }
    } else if (!casa && !q.neutral && rnd() < .01 && !e.abu) { const p = J(l.slice().sort((a, b) => J(b).me - J(a).me)[0]), k = tiene(p, 'hielo') || tiene(p, 'orgullo') || es(p, 'Temperamental', 'Líder'); e.abu = 1; chispa(p, k ? .5 : -.35 * kGrada(p)); dice(q, k ? 'crece' : 'voz', p.id, k ? `La grada rival pita a ${p.n} cada vez que la toca. Y él se crece.` : `La grada rival pita a ${p.n} y se le nota incómodo.`); }
    if (!e.tira && e.g < r.g && q.min > 25 && rnd() < .035) { const p = l.map(J).filter(x => tiene(x, 'casta') || es(x, 'Líder'))[0]; if (p) { e.tira = 1; l.forEach(i => chispa(J(i), i === p.id ? .7 : .22)); dice(q, 'crece', p.id, `${p.n} pide la pelota, grita a los suyos y tira del equipo.`); } }
    if (q.min > 45 && rnd() < .05) { const p = l.map(J).find(x => x.en < 40 && x.pos !== 0 && !(e.pide || []).includes(x.id)); if (p) { (e.pide = e.pide || []).push(p.id); dice(q, 'pide', p.id, `${p.n} mira al banquillo: no puede más.`); } }
  }
  function silba(q, p) {
    const e = q.eq[q.mio], k = kGrada(p); e.pit[p.id] = 1; da(p, 'gr', -2);
    if ((tiene(p, 'orgullo') || tiene(p, 'hielo') || es(p, 'Líder')) && rnd() < .6) { chispa(p, .5); return dice(q, 'pitos', p.id, `Pitos a ${p.n}. Él aprieta los dientes y pide la pelota.`, { bien: 1 }); }
    chispa(p, -.6 * k); q.nota(e, p.id, -.12 * k); dice(q, 'pitos', p.id, k > 1.2 ? `El estadio pita a ${p.n}, que empieza a esconderse.` : `Pitos a ${p.n} desde la grada.`);
  }
  function marca(q, i, id, as) {
    if (i !== q.mio) { q.eq[q.mio].t.xi.forEach(x => { if (x >= 0) { const p = J(x); chispa(p, tiene(p, 'casta') || es(p, 'Líder') ? .1 : es(p, 'Sensible') ? -.25 : -.1); } }); return; }
    const p = J(id), a = J(as), casa = q.mio === 0 && !q.neutral, gr = val(p, 'gr'); chispa(p, .6); if (a) chispa(a, .3); q.eq[i].t.xi.forEach(x => { if (x >= 0) chispa(J(x), .1); }); if (rnd() < .35) return; let x, k = 'celebra';
    if (p.exc === q.eq[1 - i].c) x = `${p.n} no lo celebra: enfrente están sus antiguos compañeros.`; else if (casa && gr < 36 && (es(p, 'Temperamental') || tiene(p, 'orgullo'))) { x = `${p.n} se lleva la mano a la oreja mirando a la grada que le pitaba.`; da(p, 'gr', -3); q.eq[i].reto = id; } else if (casa && gr < 36) { x = `${p.n} pide perdón a la grada con las manos juntas. Aplausos.`; da(p, 'gr', 7); }
    else if (a && (tiene(p, 'socio') || p.ami === a.id)) x = `${p.n} corre a abrazar a ${a.n}: medio gol es suyo.`; else if (tiene(p, 'fiel') || p.mi !== undefined) { x = `${p.n} se besa el escudo.`; da(p, 'gr', 2.5); } else if (tiene(p, 'grada')) { x = `${p.n} se lanza a celebrarlo con la grada.`; da(p, 'gr', 2); } else if (es(p, 'Líder') && q.eq[i].g <= q.eq[1 - i].g) x = `${p.n} coge el balón y corre al centro del campo: quiere más.`; else return;
    dice(q, k, id, x);
  }
  function cambia(q, i, sal, ent) {
    if (i !== q.mio) return; const e = q.eq[i], p = J(sal), z = J(ent), casa = i === 0 && !q.neutral; if (z) sale(q, z, casa); if (!p || sal < 0) return; const n = e.not[sal] || 0;
    if (casa && (n > .9 || val(p, 'gr') > 84)) { da(p, 'gr', 2); e.ova[sal] = 1; dice(q, 'corean', sal, `Ovación para ${p.n} al marcharse.`); } else if (casa && val(p, 'gr') < 34 && !e.pit[sal]) { e.pit[sal] = 1; da(p, 'gr', -1); dice(q, 'pitos', sal, `${p.n} se va entre pitos.`); }
    if (q.min < 64 && n > -.35 && p.en > 50 && !p.les && (tiene(p, 'orgullo') || es(p, 'Ambicioso', 'Temperamental'))) { e.enf[sal] = 1; dice(q, 'enfado', sal, `${p.n} se sienta en el banquillo sin mirar a nadie. No le ha gustado el cambio.`); }
  }
  /* Charla del descanso y gritos desde la banda. Cada uno reacciona a su manera */
  const GRITOS = { calma: ['Calma', 'Frena a los nerviosos y protege la ventaja'], animo: ['¡Vamos, vamos!', 'Levanta a los que están tocados'], bronca: ['¡Más intensidad!', 'Despierta a los duros, hunde a los sensibles'], confia: ['Confío en vosotros', 'Vale lo que valga tu crédito con ellos'] };
  function grita(q, k) {
    const e = q.eq[q.mio], r = q.eq[1 - q.mio], dif = e.g - r.g, reciente = q.gr !== undefined && q.min - q.gr < 18 ? .25 : 1, o = { sube: [], baja: [], nada: reciente < 1 }; q.gr = q.min;
    e.t.xi.forEach(id => {
      if (id < 0) return; const p = J(id), c = caracter(p), y = (p.an || 0); let v = 0;
      if (k === 'animo') v = .3 + (dif < 0 ? .15 : 0) + (es(p, 'Sensible') ? .3 : 0) + (y < 0 ? .25 : 0) - (dif > 1 ? .3 : 0); if (k === 'bronca') v = dif > 0 ? (c.ex > 1 ? .1 : -.4) : .45 * c.ex + (tiene(p, 'orgullo') ? .25 : 0);
      if (k === 'calma') v = dif > 0 ? .3 : dif < 0 ? -.2 : .1; if (k === 'calma' && (es(p, 'Temperamental') || e.am[id])) v += .35; if (k === 'confia') v = (val(p, 'cf') - 45) / 50 + (tiene(p, 'fiel') ? .15 : 0); v *= reciente * (q.min === 45 ? 1.25 : .8) * (v > 0 ? 1 + vt('moti') * .2 : 1);
      chispa(p, v); if (v > .18) o.sube.push(id); else if (v < -.12) { o.baja.push(id); if (k === 'bronca') da(p, 'cf', -1.5); } });
    q.calcula(); return o;
  }

  /* ---------- después del partido ---------- */
  const PAPELES = ['El Banderín', 'Gol y Punto', 'La Pizarra'];
  function despues(q, dif, casa) { // q ya tiene las notas finales; e.m0 guarda la moral con la que llegaron
    const G = g(), e = q.eq[q.mio], r = q.eq[1 - q.mio], por = {}, amis = q.comp.tipo === 'torneo', di_ = (p, x) => { (por[p.id] = por[p.id] || []).push(x); }; delete G.rueda;
    mios().forEach(p => {
      const id = p.id, tit = e.xi0.includes(id), jug = e.jug.has(id), n = e.not[id], w = espera(p), bq = caracter(p).bq, puede = disponible(p, q.comp.id) || jug; delete p.an; if (amis) return;
      if (puede) p.mn = red2((p.mn === undefined ? w : p.mn) * .84 + .16 * (tit ? e.enf[id] ? .7 : 1 : jug ? .4 : 0));
      if (jug) {
        p.nc = 0; da(p, 'cf', tit ? .9 : .3); const k = kGrada(p), gl = (e.goles || {})[id] || 0; da(p, 'gr', (n - 6.05) * (casa ? 1.9 : 1.1) + gl * 2.2 - ((e.rojas || []).some(x => x[0] === id) ? 4 : 0));
        if (gl) di_(p, gl > 1 ? `${gl} goles` : 'Su gol'); if (e.ova[id]) { animo(p, 3 * Math.min(1.8, k + .3), 1); recuerda(p, 'corea'); di_(p, 'La grada coreó su nombre'); } if (e.pit[id]) { animo(p, -4.5 * k, 1); recuerda(p, 'pitos'); di_(p, 'Los pitos del estadio'); }
        if (e.enf[id]) { animo(p, -4); da(p, 'cf', -4); recuerda(p, 'enfa'); di_(p, 'El cambio no le gustó'); } if (n >= 7.6 && !gl) di_(p, 'Su partidazo'); if (n < 4.7) di_(p, 'Su mal partido'); if (!tit && !gl && w > .6) { animo(p, -1.2, bq); di_(p, 'Esperaba ser titular'); }
      } else if (puede && e.t.sup.includes(id)) { p.nc = 0; if (w > .3) { da(p, 'cf', -(w > .6 ? 1.8 : .8) * bq); di_(p, p.bq > 1 ? `${p.bq} partidos sin jugar` : 'No salió del banquillo'); } }
      else if (puede) { // disponible y fuera de la lista
        p.nc = (p.nc || 0) + 1; const v = (w > .6 ? 5.5 : w > .35 ? 3.5 : w > .12 ? 1.4 : .35) * (p.nc > 6 ? .7 : Math.min(1.6, .75 + p.nc * .25)) * (tiene(p, 'orgullo') ? 1.3 : 1); animo(p, -v, bq); da(p, 'cf', -v * .55 * bq); if (w > .12) { if (w > .35 || p.nc % 3 === 0) recuerda(p, 'fuec', p.nc); di_(p, p.nc > 1 ? `${p.nc} listas seguidas fuera` : 'Fuera de la convocatoria'); }
        if (tiene(p, 'curro') || es(p, 'Profesional')) p.fo = red2(lim((p.fo || 0) + .15, -3, 3));
      }
    });
    if (amis) return; prensa(q, dif, por, di_); G.rueda = pregunta(q, dif) || undefined; if (!G.rueda) delete G.rueda;
    e.emo = mios().map(p => [p.id, Math.round(p.mo - (e.m0[p.id] === undefined ? p.mo : e.m0[p.id])), (por[p.id] || [])[0] || (dif > 0 ? 'La victoria' : dif < 0 ? 'La derrota' : 'El empate')]).filter(x => Math.abs(x[1]) > 1).sort((a, b) => b[1] - a[1]);
  }
  const red2 = x => Math.round(x * 100) / 100;
  function prensa(q, dif, por, di_) {
    const G = g(), e = q.eq[q.mio], r = q.eq[1 - q.mio], v = l => l[Math.floor(rnd() * l.length)], l = [...e.jug].map(J).filter(p => p && p.c === G.yo && e.not[p.id] !== undefined).sort((a, b) => e.not[b.id] - e.not[a.id]); if (!l.length) return;
    const a = l[0], z = l[l.length - 1], m = Math.abs(e.g - r.g), riv = C(r.c), yo = club(), mar = `${e.g}-${r.g}`, gl = (e.goles || {})[a.id] || 0, sorpresa = riv.f0 - yo.f0; let t;
    if (q.derbi) t = dif > 0 ? v([`El derbi es ${del(yo)}`, `${a.n} decide el derbi`, `La ciudad se tiñe de los colores ${del(yo)}`]) : dif < 0 ? v(['Un derbi para olvidar', `El derbi se lo lleva ${el(riv)}`]) : 'Un derbi sin dueño';
    else if (dif > 0) t = gl > 2 ? `${a.n} se lleva el balón a casa` : m > 2 ? v(['Un vendaval', `Exhibición ante ${el(riv)}`, 'Goleada para soñar']) : sorpresa > 5 ? v(['¡La gran sorpresa!', `David tumba ${d.al(riv)}`]) : G.racha > 3 ? v(['No hay quien les pare', 'Y van… y siguen contando']) : gl ? v([`${a.n} da los tres puntos`, `${a.n}, héroe del partido`]) : v(['Victoria con oficio', 'Tres puntos de los que valen', 'Triunfo trabajado']);
    else if (dif < 0) t = m > 2 ? v(['Un desastre sin paliativos', 'Naufragio total', `${riv.n} saca los colores a los nuestros`]) : sorpresa < -5 ? v(['Batacazo inesperado', 'Nadie lo entiende']) : G.racha < -3 ? v(['¿Hasta cuándo?', 'La crisis no toca fondo', 'El banquillo empieza a arder']) : v(['Una derrota que escuece', 'Faltó pegada', 'Castigo a los errores']);
    else t = e.g + r.g > 3 ? v(['Empate loco', 'Goles, ocasiones y reparto']) : e.g ? v(['Un punto que sabe a poco', 'Reparto de puntos']) : v(['Ni frío ni calor', 'Bostezo sin goles']);
    const est = n => n >= 7.9 ? 3 : n >= 6.6 ? 2 : n >= 5.2 ? 1 : 0, it = [], bien = p => e.not[p.id] >= 7, sab = p => LINEA[p.pos] === 0 ? 'por' : LINEA[p.pos] === 1 ? 'def' : LINEA[p.pos] === 2 ? 'med' : 'del';
    const FB = { por: ['Un muro. Nos salvó dos veces.', 'Seguro por alto y por bajo.'], def: ['No le ganaron un duelo.', 'Impecable al corte.'], med: ['Mandó en el centro del campo.', 'Todo pasó por sus botas.'], del: ['Un dolor de muelas para la defensa.', 'Peligro cada vez que la tocó.'] }, FM = { por: ['Pudo hacer más en los goles.', 'Inseguro toda la tarde.'], def: ['Le superaron una y otra vez.', 'Tarde y mal en las marcas.'], med: ['Perdió demasiados balones.', 'Desaparecido.'], del: ['No le salió nada.', 'Una isla. Ni un remate claro.'] };
    if (bien(a)) { it.push([a.id, est(e.not[a.id]), gl > 1 ? `${gl} goles y un partido para enmarcar.` : v(FB[sab(a)])]); da(a, 'ps', 6); animo(a, 2.2 * kPrensa(a), 1); if (e.not[a.id] >= 7.8) { recuerda(a, 'pbue'); di_(a, `${PAPELES[0]} le pone por las nubes`); } }
    if (z !== a && e.not[z.id] < 5.2) { it.push([z.id, est(e.not[z.id]), e.pit[z.id] ? 'La grada le señaló y no levantó cabeza.' : v(FM[sab(z)])]); const kp = 1 - vt('pren') * .3; da(z, 'ps', -7 * kp); animo(z, -2.8 * kPrensa(z) * kp, 1); if (e.not[z.id] < 4.6) recuerda(z, 'pmal'); di_(z, 'La crítica de los periódicos'); if (tiene(z, 'prensa')) z.fo = red2(lim((z.fo || 0) - .25, -3, 3)); }
    l.forEach(p => { if (p !== a && p !== z) da(p, 'ps', (e.not[p.id] - 6) * 1.1); });
    const f = mios().find(p => !e.jug.has(p.id) && disponible(p) && espera(p) > .6 && (p.bq || 0) + (p.nc || 0) > 1); if (f && dif < 1) { it.push([f.id, -1, f.nc > 1 ? '¿Por qué ni siquiera va convocado?' : '¿Por qué no juega?']); da(f, 'ps', 3); animo(f, 1); G.conf = lim(G.conf - .5, 0, 100); }
    if (e.reto !== undefined) it.push([e.reto, -1, 'Su gesto a la grada trae cola.']);
    e.prensa = { d: PAPELES[(G.sem + 9) % 3], t, it, m: `${C(q.eq[0].c).n} ${q.eq[0].g}-${q.eq[1].g} ${C(q.eq[1].c).n}` }; (G.pr = G.pr || []).unshift({ s: G.sem, a: G.anyo, t, d: e.prensa.d, m: e.prensa.m, i: it[0] ? it[0][0] : -1 }); if (G.pr.length > 12) G.pr.length = 12;
  }

  /* ---------- rueda de prensa: una pregunta como mucho por partido ---------- */
  const todos = (v, f) => mios().forEach(p => { if (!f || f(p)) animo(p, v, 1); }), conf = v => { g().conf = lim(g().conf + v, 0, 100); }, rivalPuesto = p => mios().filter(x => x.id !== p.id && x.pos === p.pos && !x.les).sort((a, b) => b.me - a.me)[0];
  const RUEDA = {
    culpa: { q: () => 'Otra derrota. ¿De quién es la culpa?', op: () => [['Mía. Yo hago el equipo', () => { conf(-1.5); mios().forEach(p => { da(p, 'cf', 5); animo(p, 2, 1); }); return 'El vestuario agradece que des la cara. A la directiva le gusta menos.'; }], ['De los jugadores: no han corrido', () => { conf(1); mios().forEach(p => { const k = caracter(p).ex > 0; da(p, 'cf', k ? -1.5 : -6); animo(p, k ? 1 : -4, 1); if (k) p.fo = red2(lim((p.fo || 0) + .3, -3, 3)); }); return 'Unos aprietan los dientes. Otros no te lo perdonan.'; }], ['Del árbitro', () => { todos(1.5); d.gasto('multas', d.redondea(Math.max(600, club().f0 > 74 ? 12000 : 1500))); return 'Los tuyos sonríen. El comité te multa.'; }]] },
    malo: { p: 1, q: p => `${p.n} ha tenido un mal día. ¿Se equivocó usted al ponerle?`, op: p => [['Es de los míos y volverá a jugar', () => { animo(p, 8, 1); da(p, 'cf', 9); da(p, 'ps', 3); return `${p.n} te manda un mensaje: «Gracias, míster. No lo olvidaré».`; }], ['Tiene que dar mucho más', () => { const k = caracter(p).ex > 0; animo(p, k ? 2 : -8, 1); da(p, 'cf', k ? 0 : -7); if (k) p.fo = red2(lim((p.fo || 0) + .6, -3, 3)); return k ? `${p.n} se lo toma como un reto.` : `${p.n} se entera por la prensa y se hunde.`; }], ['Hay otros esperando su sitio', () => { const o = rivalPuesto(p); animo(p, -5, 1); da(p, 'cf', -5); if (o) { animo(o, 7, 1); da(o, 'cf', 4); } return o ? `${o.n} toma nota: huele la titularidad.` : `${p.n} se da por avisado.`; }]] },
    crack: { p: 1, q: p => `Partidazo de ${p.n}. ¿Es el mejor de la liga?`, op: p => [['No lo cambio por nadie', () => { animo(p, 7, 1); da(p, 'cf', 8); da(p, 'gr', 3); mios().filter(x => x.id !== p.id && es(x, 'Ambicioso') && rango(x) < 8).forEach(x => animo(x, -2, 1)); return `${p.n} está en una nube. Alguno se pone celoso.`; }], ['El mérito es de todo el equipo', () => { todos(2, x => x.id !== p.id); const k = tiene(p, 'socio') || es(p, 'Líder', 'Profesional'); animo(p, k ? 3 : -2, 1); return k ? `${p.n} asiente: piensa lo mismo.` : `El equipo lo agradece. ${p.n} esperaba otra cosa.`; }], ['Que no se relaje', () => { const k = caracter(p).ex > 0; if (k) p.fo = red2(lim((p.fo || 0) + .4, -3, 3)); else { animo(p, -5, 1); da(p, 'cf', -3); } return k ? `${p.n} sonríe: le va la marcha.` : `${p.n} no entiende qué más tiene que hacer.`; }]] },
    fuera: { p: 1, q: p => `La gente pregunta por ${p.n}. ¿Por qué no juega?`, op: p => [['Va a tener su oportunidad', () => { if (!p.prom) p.prom = { j: 0, q: 5, n: 2 }; animo(p, 9, 1); da(p, 'cf', 5); return `Lo has dicho en público: ${p.n} espera jugar 2 de los próximos 5 partidos.`; }], ['Otros lo están haciendo mejor', () => { const k = es(p, 'Profesional', 'Tranquilo', 'Líder'); animo(p, k ? -1 : -6, 1); da(p, 'cf', k ? 2 : -6); const o = rivalPuesto(p); if (o) animo(o, 4, 1); return k ? `${p.n} valora que seas claro.` : `${p.n} lo lee y se enfada.`; }], ['Eso se queda en el vestuario', () => { da(p, 'cf', 1); conf(-.5); return 'Los periodistas se quedan con las ganas.'; }]] },
    pitos: { p: 1, q: p => `El estadio ha pitado a ${p.n}. ¿Qué le parece?`, op: p => [['Injusto. Pido apoyo para él', () => { animo(p, 9, 1); da(p, 'cf', 8); const k = rnd() < .6; da(p, 'gr', k ? 9 : -2); return k ? `La afición recoge el guante: ${p.n} será recibido con aplausos.` : `${p.n} te lo agradece. A la grada no le ha gustado.`; }], ['La grada siempre tiene razón', () => { da(p, 'cf', -9); animo(p, -7 * Math.max(.5, kGrada(p)), 1); conf(1.5); return `La afición aplaude. ${p.n}, no tanto.`; }], ['Contestará con goles y fútbol', () => { const k = tiene(p, 'orgullo') || tiene(p, 'hielo') || es(p, 'Líder', 'Ambicioso', 'Temperamental'); if (k) p.fo = red2(lim((p.fo || 0) + .7, -3, 3)); else animo(p, -3, 1); return k ? `${p.n} ya está contando las horas para el próximo partido.` : `Has puesto más presión sobre ${p.n}.`; }]] },
    racha: { q: () => 'Están imparables. ¿Pelean por todo?', op: () => [['Sí. Vamos a por todas', () => { mios().forEach(p => animo(p, es(p, 'Ambicioso') || tiene(p, 'miras') ? 5 : 2, 1)); conf(1.5); return 'Los ambiciosos se frotan las manos. Ahora toca cumplir.'; }], ['Partido a partido', () => { mios().forEach(p => { if (es(p, 'Profesional', 'Tranquilo', 'Líder')) da(p, 'cf', 3); }); return 'Los veteranos asienten.'; }], ['Todavía no hemos ganado nada', () => { mios().forEach(p => { if (caracter(p).ex > 0) p.fo = red2(lim((p.fo || 0) + .25, -3, 3)); else animo(p, -1.5, 1); }); return 'Nadie se relaja. Alguno lo lleva peor.'; }]] },
    crisis: { q: () => 'Los resultados no llegan. ¿Teme por su puesto?', op: () => [['Tengo fuerzas y al vestuario conmigo', () => { const m = media(mios().map(p => val(p, 'cf'))); conf(m > 54 ? 3 : -2); todos(m > 54 ? 2.5 : -1); return m > 54 ? 'El vestuario cierra filas contigo. La directiva espera.' : 'Alguien del vestuario filtra que no es verdad.'; }], ['Necesito refuerzos', () => { conf(-2); mios().forEach(p => da(p, 'cf', rango(p) > 10 ? -4 : -1)); return 'A la directiva no le gusta que pidas en público. A los suplentes, tampoco.'; }], ['De esta salimos trabajando', () => { mios().forEach(p => { if (tiene(p, 'curro') || es(p, 'Profesional', 'Líder')) p.fo = red2(lim((p.fo || 0) + .35, -3, 3)); }); return 'Esta semana nadie llega tarde al entrenamiento.'; }]] },
    derbi: { q: () => '¿Qué significa ganar un derbi así?', op: () => [['Se lo dedico a la afición', () => { mios().forEach(p => da(p, 'gr', 2)); conf(2.5); return 'La ciudad entera te invita a cenar.'; }], ['Son tres puntos más', () => { conf(-.5); mios().forEach(p => { if (es(p, 'Profesional')) da(p, 'cf', 2); }); return 'Frío como un témpano.'; }], ['Se ha visto quién manda aquí', () => { todos(3); conf(1); g().pica = 1; return 'Los tuyos se ríen. El rival ha tomado nota para la próxima.'; }]] },
    joven: { p: 1, q: p => `Con ${edad(p)} años, ${p.n} ha estado de sobresaliente. ¿Hasta dónde puede llegar?`, op: p => [['Hasta donde quiera', () => { animo(p, 8, 1); da(p, 'cf', 7); da(p, 'ps', 4); return `${p.n} no para de sonreír.`; }], ['Hay que dejarle crecer tranquilo', () => { da(p, 'cf', 5); p.fo = red2(lim((p.fo || 0) + .2, -3, 3)); return 'Su familia te lo agradece.'; }], ['Todavía le falta mucho', () => { const k = caracter(p).ex > 0; animo(p, k ? 1 : -6, 1); return k ? 'El chico se queda entrenando una hora más.' : 'El chico baja la cabeza.'; }]] }
  };
  function pregunta(q, dif) {
    const G = g(), e = q.eq[q.mio], l = [...e.jug].map(J).filter(p => p && p.c === G.yo && e.not[p.id] !== undefined).sort((a, b) => e.not[b.id] - e.not[a.id]), o = []; if (!l.length) return null; const a = l[0], z = l[l.length - 1], pi = Object.keys(e.pit).map(Number).filter(i => J(i) && J(i).c === G.yo)[0];
    if (q.derbi && dif > 0) o.push(['derbi', undefined, 6]); if (pi !== undefined) o.push(['pitos', pi, 5]); if (dif < 0 && G.racha < -1) o.push(['crisis', undefined, 3]); if (dif < 0) o.push(['culpa', undefined, 2]); if (dif > 0 && G.racha > 2.4) o.push(['racha', undefined, 2]);
    if (e.not[z.id] < 4.8) o.push(['malo', z.id, 3]); if (e.not[a.id] >= 7.8) o.push([edad(a) < 21 ? 'joven' : 'crack', a.id, 3]); const f = mios().find(p => !e.jug.has(p.id) && disponible(p) && espera(p) > .45 && (p.bq || 0) > 1); if (f) o.push(['fuera', f.id, 3]);
    const no = G.rul || [], c = o.filter(x => !no.includes(x[0])); if (!c.length || rnd() > .62) return null; let t = rnd() * c.reduce((s, x) => s + x[2], 0); const x = c.find(y => (t -= y[2]) <= 0) || c[0]; G.rul = [x[0], ...no].slice(0, 2); return x[1] === undefined ? { k: x[0] } : { k: x[0], p: x[1] };
  }
  const rueda = () => { const r = g().rueda; if (!r) return null; const R = RUEDA[r.k], p = R.p ? J(r.p) : null; if (R.p && (!p || p.c !== g().yo)) { delete g().rueda; return null; } return { d: PAPELES[(g().sem + 11) % 3], q: R.q(p), p, ops: R.op(p).map(x => x[0]) }; };
  function responde(i) { const r = g().rueda, R = RUEDA[r.k], p = R.p ? J(r.p) : null, m0 = {}; mios().forEach(x => { m0[x.id] = x.mo; }); const x = R.op(p)[i][1](); delete g().rueda; return { x, emo: mios().map(q => [q.id, Math.round(q.mo - m0[q.id])]).filter(q => q[1]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])) }; }

  /* ---------- la semana en el vestuario: cada uno decide por su cuenta ---------- */
  const DIA = (p, x, s) => { const G = g(); (G.dia = G.dia || []).unshift({ s: G.sem, a: G.anyo, p: p.id, x, d: s }); if (G.dia.length > 30) G.dia.length = 30; };
  const ACTOS = [ // [peso según cómo esté, qué hace → lo que se cuenta, 1 bueno · -1 malo · 0 neutro]
    [p => (tiene(p, 'curro') ? 3 : es(p, 'Profesional') ? 1.5 : tiene(p, 'orgullo') && p.bq > 1 ? 2 : .4) * (p.les ? 0 : 1), p => { p.fo = red2(lim((p.fo || 0) + .35, -3, 3)); p.en = Math.max(35, p.en - 5); return [pick([`${p.n} se queda una hora más al acabar el entrenamiento.`, `${p.n} trae a su propio preparador para llegar mejor al partido.`, `${p.n} ensaya ${['salidas por alto', 'anticipaciones', 'cambios de juego', 'disparos'][LINEA[p.pos]]} hasta que se hace de noche.`, `${p.n} repasa en vídeo sus fallos del último partido.`, `${p.n} llega el primero y abre el gimnasio.`, `${p.n} cambia la dieta: dice que nota las piernas más ligeras.`]), 1]; }],
    [p => es(p, 'Líder') || tiene(p, 'chispa') ? 2.5 : p.mo > 65 ? .6 : 0, p => { const o = mios().filter(x => x.id !== p.id && x.id !== p.roz && x.mo < 48).sort((a, b) => a.mo - b.mo)[0]; if (!o) return null; animo(o, 7, 1); recuerda(o, 'vid', [`${p.n} le animó en un mal momento`, 1]); return [pick([`${p.n} se lleva a cenar a ${o.n}, que está bajo de ánimo.`, `${p.n} se sienta en el autobús con ${o.n} y le hace reír todo el viaje.`, `${p.n} defiende a ${o.n} delante del grupo.`]), 1]; }],
    [p => p.mo < 32 && !p.les ? 3 : 0, p => { p.fo = red2(lim((p.fo || 0) - .4, -3, 3)); return [pick([`${p.n} entrena sin ganas y se va el primero.`, `A ${p.n} se le ve solo y callado en el comedor.`, `${p.n} no se quita los cascos en todo el día. No quiere hablar con nadie.`, `${p.n} ha quitado el nombre del club de su perfil.`]), -1]; }],
    [p => edad(p) < 23 && p.mo > 40 ? 1.2 : 0, p => { const o = mios().find(x => edad(x) > 29 && LINEA[x.pos] === LINEA[p.pos] && x.id !== p.roz); if (!o) return null; p.fr = red2((p.fr || 0) + .15); animo(o, 1.5, 1); return [pick([`${p.n} le pide consejos a ${o.n} después de cada entrenamiento.`, `${o.n} le enseña a ${p.n} dónde colocarse en cada jugada.`]), 1]; }],
    [p => p.mo < 40 && rango(p) < 16 && !p.les && es(p, 'Ambicioso', 'Temperamental') ? 3 : 0, p => { da(p, 'cf', -4); g().conf = lim(g().conf - 1.2, 0, 100); da(p, 'gr', val(p, 'gr') > 60 ? 2 : -4); const x = val(p, 'gr') > 60; noticia('vest', `${p.n} en la radio: «${espera(p) - juega(p) > .2 ? 'No entiendo por qué no juego' : 'Aquí hay cosas que no se hacen bien'}».`); return [`${p.n} se queja en la radio. ${x ? 'La afición le da la razón.' : 'A la afición no le gusta.'}`, -1]; }],
    [p => p.mo > 72 && val(p, 'cf') > 60 ? 1.2 : 0, p => { da(p, 'gr', 5); todos(.8); return [pick([`${p.n} en una entrevista: «Quiero estar aquí muchos años».`, `${p.n} se para a firmar autógrafos a todos los niños que esperan en la puerta.`]), 1]; }],
    [p => val(p, 'gr') < 34 ? 1.6 : 0, p => { if (tiene(p, 'orgullo') || es(p, 'Líder', 'Profesional')) { da(p, 'gr', 6); return [`${p.n} invita a la peña más crítica a un entrenamiento y habla con ellos.`, 1]; } animo(p, -2, 1); return [`${p.n} evita salir a la calle: cree que todos le miran mal.`, -1]; }],
    [p => !p.les && p.fo > 1 ? 1 : 0, p => { const o = rivalPuesto(p); if (!o || o.id === p.ami) return null; o.fo = red2(lim((o.fo || 0) + .3, -3, 3)); return [`Pique sano entre ${p.n} y ${o.n} por el puesto de ${POS[p.pos]}: ninguno afloja.`, 1]; }]
    ,[p => p.exc === undefined && p.hm && p.hm[0] && p.hm[0][2] === 'corea' ? 1.5 : 0, p => { animo(p, 2, 1); return [`${p.n} se ha hecho enmarcar la camiseta del día que corearon su nombre.`, 1]; }],
    [p => p.nc > 2 && !p.les ? 2 : 0, p => { if (es(p, 'Profesional', 'Líder') || tiene(p, 'curro')) { p.fo = red2(lim((p.fo || 0) + .3, -3, 3)); return [`${p.n} no va convocado, pero entrena como si jugara la final.`, 1]; } da(p, 'cf', -3); return [`${p.n} ve la lista de convocados, no está, y se marcha sin ducharse.`, -1]; }],
    [p => p.les > 3 ? 1.5 : 0, p => { animo(p, 3, 1); return [`Los compañeros van a ver a ${p.n} a la clínica y se llevan una pizarra llena de firmas.`, 1]; }],
    [p => p.roz !== undefined && J(p.roz) ? 2 : 0, p => { const o = J(p.roz); if (rnd() < .4) { delete p.roz; delete p.rozS; delete o.roz; delete o.rozS; animo(p, 3, 1); animo(o, 3, 1); return [`${p.n} y ${o.n} hacen las paces delante de todos.`, 1]; } animo(p, -1, 1); return [`${p.n} y ${o.n} se evitan hasta en los rondos.`, -1]; }]
  ];
  function semana() {
    const G = g(), l = mios(), mo = media(l.map(p => p.mo));
    l.forEach(p => {
      if (!disponible(p) && p.les) da(p, 'gr', .4); ['cf', 'gr', 'ps'].forEach(k => { if (p[k] !== undefined) p[k] = red(p[k] + (BASE[k](p) - p[k]) * .02); }); if (tiene(p, 'curro') && p.fo < 0) p.fo = red2(p.fo * .85);
      if (p.ir && (p.mo > 63 || p.c !== G.yo)) { delete p.ir; if (p.tv === 1) p.tv = 0; recuerda(p, 'vid', ['Cambió de idea y quiere quedarse', 1]); noticia('vest', `${p.n} cambia de idea: ya no quiere marcharse.`); DIA(p, `${p.n} te dice que se queda. Vuelve a creer en el proyecto.`, 1); }
    });
    l.filter(p => tiene(p, 'chispa') && p.mo > 50).slice(0, 2).forEach(p => todos(.5, x => x.id !== p.id));
    if (mo < 46) { const p = l.filter(x => es(x, 'Líder') && x.mo > 38).sort((a, b) => b.me - a.me)[0]; if (p && G.reun !== G.anyo * 100 + G.sem - 1) { G.reun = G.anyo * 100 + G.sem; todos(4); DIA(p, `${p.n} reúne a los jugadores a puerta cerrada para levantar el ánimo.`, 1); noticia('vest', `Reunión de jugadores: ${p.n} pide unidad.`); } }
    let n = 0; l.map(p => [rnd(), p]).sort((a, b) => a[0] - b[0]).forEach(([, p]) => { if (n >= 3 || rnd() > .2) return; const o = ACTOS.map(a => [a, a[0](p)]).filter(x => x[1] > 0); let t = rnd() * o.reduce((s, x) => s + x[1], 0); const a = o.find(x => (t -= x[1]) <= 0); const r = a && a[0][1](p); if (r) { DIA(p, r[0], r[1]); n++; } });
  }
  /* Al marcharse un ídolo, la grada lo nota */
  function seva(p) { if (val(p, 'gr') > 76 && p.gr !== undefined) { const G = g(); G.conf = lim(G.conf - 2.5, 0, 100); noticia('club', `La afición no entiende la marcha de ${p.n}.`); } ['cf', 'gr', 'ps', 'mn', 'nc', 'ir', 'an'].forEach(k => delete p[k]); }
  /* Explicarle por qué no juega: siempre es mejor que el silencio */
  function explica(p) { const k = es(p, 'Profesional', 'Tranquilo', 'Líder') || tiene(p, 'fiel'), o = rivalPuesto(p); animo(p, k ? 6 : 2, 1); da(p, 'cf', k ? 9 : 5); p.nc = 0; return { ok: k, x: k ? 'Gracias por decírmelo a la cara. Seguiré empujando.' : o ? `¿Me estás diciendo que ${o.n} es mejor que yo? En fin… al menos me lo cuentas.` : 'No lo comparto, pero gracias por explicármelo.' }; }
  function apoya(p) { const k = kGrada(p) + kPrensa(p); animo(p, 3 + 2.5 * k, 1); da(p, 'cf', 7); p.fo = red2(lim((p.fo || 0) + .25, -3, 3)); return { ok: 1, x: es(p, 'Sensible') ? 'No sabes cuánto lo necesitaba, míster.' : es(p, 'Temperamental') ? val(p, 'gr') < 42 ? '¡Se van a tragar los pitos! Gracias, míster.' : '¡Así da gusto! Voy a muerte contigo.' : 'Gracias. Con tu apoyo se lleva mejor.' }; }
  return { RASGOS, rasgos, tiene, factores, satisfecho, animoBase, intencion, voz, espera, juega, val, da, derbi, grande, empieza, minuto, marca, cambia, GRITOS, grita, despues, rueda, responde, semana, seva, explica, apoya, lista, PAPELES };
};
if (typeof module !== 'undefined') module.exports = Alma; else root.Alma = Alma;
})(typeof window !== 'undefined' ? window : globalThis);
