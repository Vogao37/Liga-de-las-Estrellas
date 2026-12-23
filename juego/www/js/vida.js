/* Vida de los jugadores: asuntos personales, metas de la temporada, amistades y declaraciones.
   Todo es inventado por el juego. Los asuntos más delicados (llegar tarde, trasnochar) solo les pasan a jugadores inventados, nunca a futbolistas reales. */
(function (root) {
'use strict';
const Vida = d => {
  const { J, C, L, DATA, POS, LINEA, rnd, pick, lim, ri, redondea, eur, edad, animo, recuerda, noticia, plantilla, caracter, disponible, sueldoRef, rango, nivLiga, PLAZAS, gasto, ingreso, sube, FOCOS } = d, g = () => d.G();
  const REALES = DATA.jug.reduce((s, l) => s + l.length, 0), inventado = p => !!p.inv || p.id >= REALES;
  const HISP = ['España', 'Argentina', 'Uruguay', 'Chile', 'Colombia', 'México', 'Perú', 'Ecuador', 'Paraguay', 'Venezuela', 'Bolivia', 'Costa Rica', 'Panamá', 'Honduras'];
  const nac = p => DATA.nac[p.nac], yo = () => C(g().yo), pais = () => yo().p === 'EE. UU.' ? 'Estados Unidos' : yo().p, fuera = p => nac(p) !== pais(), nuevo = p => (p.hm || []).some(h => h[2] === 'fich' && h[0] === g().anyo), lengua = p => fuera(p) && !(HISP.includes(nac(p)) && HISP.includes(pais()));
  const equipo = p => plantilla(g().yo).filter(x => x.id !== p.id), azar = (p, k) => { let h = p.id * 131 + 7; for (const c of k) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return (h >>> 7) % 1000 / 1000; };
  const cuesta = (p, f) => redondea(Math.max(400, p.su * f)), bien = (p, v) => animo(p, v), duro = p => caracter(p).ex > 0, com = (p, f) => equipo(p).filter(f).sort((a, b) => azar(a, 'x' + p.id) - azar(b, 'x' + p.id))[0], nota = (p, x, s) => recuerda(p, 'vid', [x, s]);
  const paisano = p => com(p, x => x.nac === p.nac && x.id !== p.roz), libre = (p, n) => { p.per = Math.max(p.per || 0, n); };
  /* w peso · si cuándo puede pasar · o con quién · x lo que cuenta · op [texto del botón, qué ocurre → respuesta, 1 si sale bien] */
  const ASUNTOS = {
    tierra: { w: 3, t: 'Echa de menos su tierra', si: p => fuera(p) && edad(p) < 30 && (!p.cas || p.id % 3), o: paisano, x: p => `Míster, llevo días dándole vueltas a la cabeza. Echo mucho de menos a los míos.`, op: (p, o) => [
      ['Que pase esta semana en casa', () => { libre(p, 1); bien(p, 14); nota(p, 'Le dejaste ir a ver a los suyos', 1); return ['Mil gracias. Vuelvo con las pilas cargadas.', 1]; }],
      o ? [`Pedir a ${o.n} que le arrope`, () => { bien(p, 9); bien(o, 2); amigos(p, o); nota(p, `${o.n} le ayudó a sentirse en casa`, 1); return [`Me vendrá bien. ${o.n} es de los míos.`, 1]; }] : [`Traer a su familia (${eur(cuesta(p, .01))})`, () => { gasto('atencion', cuesta(p, .01)); bien(p, 11); nota(p, 'Trajiste a su familia', 1); return ['No sé cómo agradecértelo.', 1]; }],
      ['Pedirle que se centre', () => { const k = duro(p); bien(p, k ? 1 : -9); nota(p, 'Le pediste que se centrara', k ? 0 : -1); return [k ? 'Tienes razón, míster.' : 'Pensaba que lo entenderías…', k]; }]] },
    idioma: { w: 4, t: 'Le cuesta el idioma', si: p => lengua(p) && nuevo(p) && !p.idi, o: p => com(p, x => caracter(x).n === 'Líder' || caracter(x).n === 'Tranquilo'), x: () => 'Todavía no entiendo bien las charlas ni las bromas del vestuario.', op: (p, o) => [
      [`Ponerle un profesor (${eur(cuesta(p, .004))})`, () => { gasto('atencion', cuesta(p, .004)); p.idi = 1; bien(p, 9); nota(p, 'Le pusiste un profesor', 1); return ['Gracias, míster. Poco a poco.', 1]; }],
      o && [`Que le traduzca ${o.n}`, () => { p.idi = 1; bien(p, 6); bien(o, -1); amigos(p, o); return ['Con él me entiendo bien.', 1]; }],
      ['Ya lo irá aprendiendo', () => { bien(p, -6); return ['Vale… lo intentaré.', 0]; }]] },
    casa: { w: 3, t: 'La mudanza le agobia', si: p => nuevo(p) && !p.cas, x: () => 'Sigo en un hotel y no encuentro casa. No descanso bien.', op: p => [
      [`Que se encargue el club (${eur(cuesta(p, .012))})`, () => { gasto('atencion', cuesta(p, .012)); bien(p, 11); nota(p, 'El club le buscó casa', 1); return ['Qué peso me quitáis de encima.', 1]; }],
      ['Darle dos tardes libres', () => { p.en = Math.max(30, p.en - 10); bien(p, 5); return ['Con eso me apaño.', 1]; }], ['Que lo resuelva él', () => { bien(p, -6); return ['Entendido.', 0]; }]] },
    familia: { w: 2, t: 'Un asunto familiar', si: p => !p.les, x: () => 'Tengo un asunto familiar y me gustaría estar unos días con los míos.', op: p => [
      ['Darle la semana', () => { libre(p, 1); bien(p, 16); nota(p, 'Le diste la semana cuando la necesitaba', 1); return ['No lo olvidaré, míster.', 1]; }], ['Un día y a entrenar', () => { bien(p, 2); return ['Algo es algo.', 1]; }],
      ['Ahora te necesito aquí', () => { bien(p, -14); nota(p, 'No le dejaste ir con su familia', -1); return ['Esto es más importante que un partido.', 0]; }]] },
    roce: { w: 3, t: 'Roce en el vestuario', si: p => !p.roz && !!com(p, x => !x.roz && x.id !== p.ami && LINEA[x.pos] === LINEA[p.pos]), o: p => com(p, x => !x.roz && x.id !== p.ami && LINEA[x.pos] === LINEA[p.pos]), x: (p, o) => `He discutido con ${o.n} en el entrenamiento. No nos hablamos.`, op: (p, o) => [
      ['Reunirlos a los dos', () => { if (rnd() < .5 + yo().emp.psico.niv * .09) { bien(p, 5); bien(o, 5); nota(p, `Hizo las paces con ${o.n}`, 1); return ['Asunto arreglado. Nos hemos dado la mano.', 1]; } pelea(p, o); return ['Ni con esas. Sigue sin mirarme.', 0]; }],
      [`Darle la razón a ${p.n}`, () => { bien(p, 8); bien(o, -9); nota(o, `Te pusiste de parte de ${p.n}`, -1); return ['Gracias por apoyarme.', 1]; }], ['Que lo arreglen entre ellos', () => { pelea(p, o); return ['Pues habrá que aguantarse.', 0]; }]] },
    prensa: { w: 3, t: 'La prensa le critica', si: p => (p.fo || 0) < -.4 && p.pj > 2, x: () => 'Los periódicos me ponen verde cada lunes y me está afectando.', op: p => [
      ['Defenderle en público', () => { bien(p, 11); p.fo = lim((p.fo || 0) + .3, -3, 3); nota(p, 'Diste la cara por él ante la prensa', 1); return ['Ver que me defiendes me da la vida.', 1]; }], ['Que conteste en el campo', () => { const k = duro(p); bien(p, k ? 4 : -6); if (k) p.fo = lim((p.fo || 0) + .7, -3, 3); return [k ? 'El domingo hablo yo, pero con el balón.' : 'Para ti es fácil decirlo.', k]; }], ['Que no lea los periódicos', () => { bien(p, 2); return ['Lo intentaré.', 1]; }]] },
    agente: { w: 3, t: 'Su agente mueve ficha', si: p => p.ced === undefined && rango(p) < 9 && p.ct - g().anyo <= 3 && !p.tv, x: () => 'Mi agente dice que hay equipos preguntando por mí. ¿Qué planes tienes conmigo?', op: p => [
      ['Eres intocable', () => { const k = p.mo > 45; bien(p, k ? 8 : -4); nota(p, 'Le dijiste que es intocable', 1); return [k ? 'Eso quería oír. Me quedo tranquilo.' : 'Pues no me siento así.', k]; }], ['Mejorarle el contrato', () => { bien(p, 5); return ['Hablemos. Mi agente te espera.', 1, 'renovar']; }], ['Escuchar ofertas', () => { p.tv = 1; bien(p, caracter(p).n === 'Ambicioso' ? 4 : -7); return ['Bien, que cada uno mire por lo suyo.', 0]; }]] },
    sueldo: { w: 3, t: 'Cree que cobra poco', si: p => p.ced === undefined && p.su < sueldoRef(p) * .8 && p.pj > 4, x: p => `Cobro ${eur(p.su)} y hay suplentes que ganan más. No me parece justo.`, op: p => [
      [`Subirle a ${eur(redondea(p.su * 1.2))}`, () => { p.su = redondea(p.su * 1.2); bien(p, 14); nota(p, 'Le subiste el sueldo', 1); return ['Así da gusto trabajar.', 1]; }], ['Lo hablamos en verano', () => { bien(p, duro(p) ? 0 : -4); return ['Te tomo la palabra.', 1]; }], ['Cobras lo que toca', () => { bien(p, -10); nota(p, 'Le negaste una subida de sueldo', -1); return ['Ya veremos dónde juego el año que viene.', 0]; }]] },
    negocio: { w: 2, t: 'Un proyecto fuera del fútbol', si: p => edad(p) > 25, x: p => `Me han propuesto ${['abrir un restaurante', 'montar una escuela de fútbol', 'entrar en un gimnasio', 'poner una tienda de ropa'][p.id % 4]} con unos amigos. ¿Cómo lo ves?`, op: p => [
      ['Adelante, te lo mereces', () => { bien(p, 9); p.fo = lim((p.fo || 0) - .4, -3, 3); return ['¡Estáis todos invitados a la inauguración!', 1]; }], ['Mejor cuando acabe la liga', () => { const k = caracter(p).dn < 1; bien(p, k ? 2 : -5); return [k ? 'Sí, lo primero es el equipo.' : 'Bueno… perderé la oportunidad.', k]; }]] },
    solidario: { w: 2, t: 'Una visita solidaria', si: () => true, x: () => 'Me gustaría visitar el hospital infantil con unas camisetas. ¿Te parece bien?', op: p => [
      ['Vamos todo el equipo', () => { plantilla(g().yo).forEach(x => { bien(x, 2); x.en = Math.max(30, x.en - 4); }); yo().soc = Math.round(yo().soc * 1.004); nota(p, 'Fuisteis todos al hospital infantil', 1); return ['Ha sido el mejor día del año.', 1]; }], ['Ve tú con el club', () => { bien(p, 7); return ['Les va a encantar.', 1]; }], ['Ahora no es momento', () => { bien(p, -5); return ['Era solo una mañana…', 0]; }]] },
    anuncio: { w: 2, t: 'Le ofrecen un anuncio', si: p => rango(p) < 4 && p.pj > 3, x: () => 'Una marca quiere que grabe un anuncio. El club se lleva una parte.', op: p => [
      [`Grabarlo (+${eur(cuesta(p, .02))})`, () => { ingreso('publicidad', cuesta(p, .02)); p.en = Math.max(30, p.en - 14); bien(p, 7); return ['Prometo no perder la concentración.', 1]; }], ['Nada de distracciones', () => { const k = caracter(p).n === 'Profesional'; bien(p, k ? 1 : -6); return [k ? 'Lo entiendo. Primero, el fútbol.' : 'Era una buena oportunidad.', k]; }]] },
    cumple: { w: 40, t: 'Es su cumpleaños', si: p => cumple(p), x: p => `Míster, esta semana cumplo ${edad(p) + (haCumplido(p) ? 0 : 1)}. ¿Me dejas invitar a los compañeros?`, op: p => [
      [`Paga el club la comida (${eur(cuesta(p, .001))})`, () => { gasto('atencion', cuesta(p, .001)); plantilla(g().yo).forEach(x => bien(x, 2)); bien(p, 6); nota(p, 'Celebrasteis juntos su cumpleaños', 1); return ['¡Gracias a todos!', 1]; }], ['Tarta y a entrenar', () => { bien(p, 4); return ['¡Con vela y todo!', 1]; }]] },
    mentor: { w: 3, t: 'Quiere ayudar a un joven', si: p => edad(p) > 30 && p.mo > 45 && !!joven(p), o: p => joven(p), x: (p, o) => `${o.n} tiene mucho dentro. Si quieres, me quedo con él después de entrenar.`, op: (p, o) => [
      ['Buena idea', () => { o.tut = 14; o.tutor = p.id; bien(p, 6); bien(o, 7); amigos(p, o); nota(o, `${p.n} le enseña después de entrenar`, 1); return ['Este chico va a llegar lejos.', 1]; }], ['Mejor descansa', () => { bien(p, -3); return ['Como quieras.', 0]; }]] },
    recupera: { w: 9, t: 'Lleva mal la recuperación', si: p => p.les > 4, x: p => `Me quedan ${p.les} semanas y se me cae la casa encima.`, op: p => [
      ['Ir a verle', () => { bien(p, 12); nota(p, 'Fuiste a verle durante su lesión', 1); return ['Gracias por venir. Lo necesitaba.', 1]; }], ['Acelerar la vuelta', () => { const k = rnd() < .55 + yo().emp.fisio.niv * .07; p.les = Math.max(1, p.les + (k ? -2 : 2)); bien(p, k ? 8 : -8); return [k ? 'Voy mejor de lo previsto.' : 'He recaído. Había que esperar.', k]; }], ['Pedirle paciencia', () => { bien(p, -2); return ['Qué remedio.', 0]; }]] },
    cansado: { w: 6, t: 'Está fundido', si: p => p.en < 66 && p.pj > 6 && !p.les, x: () => 'Tengo las piernas muy cargadas y duermo fatal. ¿Puedo parar esta semana?', op: p => [
      ['Descansa', () => { libre(p, 1); p.en = lim(p.en + 25, 0, 100); bien(p, 7); return ['Volveré como un tiro.', 1]; }], ['Aguanta un poco más', () => { const k = duro(p); bien(p, k ? 2 : -7); return [k ? 'Por el equipo, lo que haga falta.' : 'Luego no digas que no te avisé.', k]; }]] },
    puesto: { w: 6, t: 'Incómodo en su puesto', si: p => Object.values(p.ap || {}).some(n => n > 1) && (p.fo || 0) < 1, x: p => `Míster, yo soy ${POS[p.pos]}. Ahí donde me pones no doy lo mejor de mí.`, op: p => [
      ['Es por el bien del equipo', () => { const k = ['Profesional', 'Líder', 'Tranquilo'].includes(caracter(p).n); bien(p, k ? 3 : -7); if (k) Object.keys(p.ap).forEach(s => { p.ap[s] = Math.min(17, p.ap[s] + 3); }); return [k ? 'Entonces lo aprenderé cuanto antes.' : 'El equipo ganaría conmigo en mi sitio.', k]; }], ['Volverás a tu sitio', () => { bien(p, 7); nota(p, 'Le dijiste que volvería a su puesto', 0); return ['Eso espero.', 1]; }]] },
    examen: { w: 4, t: 'Tiene exámenes', si: p => inventado(p) && edad(p) < 21, x: () => 'Esta semana tengo los finales y no llego a todo.', op: p => [
      ['Primero los estudios', () => { libre(p, 1); bien(p, 12); nota(p, 'Le dejaste hacer sus exámenes', 1); return ['¡Mi madre te manda un abrazo!', 1]; }], ['Repartir las horas', () => { bien(p, 3); p.en = Math.max(30, p.en - 8); return ['Dormiré menos, pero llego.', 1]; }], ['Elige: libros o balón', () => { bien(p, -9); return ['No es justo, míster.', 0]; }]] },
    tarde: { w: 4, t: 'Llega tarde a entrenar', si: p => inventado(p) && edad(p) < 27, x: p => p.id % 2 ? 'Lo siento, míster. Se me han vuelto a pegar las sábanas.' : 'Me han visto de noche por ahí, ya lo sé. No volverá a pasar.', op: p => [
      ['Multa y a correr', () => { const k = duro(p); bien(p, k ? -2 : -9); p.fo = lim((p.fo || 0) + (k ? .6 : 0), -3, 3); return [k ? 'Me lo he ganado.' : '¡Tampoco es para tanto!', k]; }], ['Hablarlo a solas', () => { bien(p, 4); return ['Gracias por no montar un numerito.', 1]; }], ['Dejarlo pasar', () => { bien(p, 2); plantilla(g().yo).forEach(x => { if (['Profesional', 'Líder'].includes(caracter(x).n)) bien(x, -2); }); return ['Eres un crack, míster.', 0]; }]] }
  };
  const joven = p => com(p, x => edad(x) < 22 && LINEA[x.pos] === LINEA[p.pos] && x.me < x.pot - 2 && !x.tut);
  const fechaDob = p => [Math.floor(p.dob / 100) % 100, p.dob % 100];
  const cumple = p => { const f = d.fechaDe(g().sem), [m, x] = fechaDob(p), t = new Date(f.getFullYear(), m - 1, x), k = (t - f) / 864e5; return k >= -1 && k < 6; }, haCumplido = p => { const f = d.fechaDe(g().sem), [m, x] = fechaDob(p); return f >= new Date(f.getFullYear(), m - 1, x); };
  const amigos = (a, b) => { if (a.ami === undefined) a.ami = b.id; if (b.ami === undefined) b.ami = a.id; }, pelea = (a, b) => { a.roz = b.id; b.roz = a.id; a.rozS = b.rozS = 8; animo(a, -3); animo(b, -3); nota(a, `No se habla con ${b.n}`, -1); nota(b, `No se habla con ${a.n}`, -1); };

  /* ---------- asuntos ---------- */
  function abiertos() { return plantilla(g().yo).filter(p => p.vi); }
  function asunto(p) { const v = p.vi, a = ASUNTOS[v.k], o = v.o === undefined ? undefined : J(v.o), l = a.op(p, o).filter(Boolean); return { t: a.t, x: a.x(p, o), o, s: v.s, ops: l.map(x => x[0]) }; }
  function resuelve(id, i) { const p = J(id), v = p.vi; if (!v) return { x: '', ok: 1 }; const a = ASUNTOS[v.k], o = v.o === undefined ? undefined : J(v.o), r = a.op(p, o).filter(Boolean)[i][1](); delete p.vi; p.viu = [g().anyo, g().sem]; return { x: r[0], ok: !!r[1], ir: r[2] }; }
  function nace(k, p) { const a = ASUNTOS[k]; if (!a.si(p)) return false; const o = a.o && a.o(p); p.vi = { k, s: 3 }; if (o) p.vi.o = o.id; return true; }
  function semana() {
    const G = g(), l = plantilla(G.yo);
    l.forEach(p => {
      if (p.per) p.per--; if (p.rozS && !--p.rozS) { delete p.roz; delete p.rozS; }
      if (p.tut) { p.tut--; if (p.me < p.pot && rnd() < .13) { sube(p, 1); recuerda(p, 'sube', p.me); } if (!p.tut) delete p.tutor; }
      const v = p.vi; if (!v) return; if (v.o !== undefined && (!J(v.o) || J(v.o).c !== G.yo) || v.k === 'recupera' && !p.les) { delete p.vi; return; }
      if (--v.s <= 0) { const psi = C(G.yo).emp.psico.niv; delete p.vi; p.viu = [G.anyo, G.sem]; if (psi >= 3) { recuerda(p, 'vid', ['El psicólogo del club le echó una mano', 0]); } else { animo(p, -7); recuerda(p, 'vid', ['Quiso hablar contigo y no le atendiste', -1]); noticia('vest', `${p.n} esperaba hablar contigo y no le has atendido.`); } }
    });
    if (abiertos().length >= 2 || rnd() > .5) return; const c = [];
    l.forEach(p => { if (p.vi || p.per || p.viu && p.viu[0] === G.anyo && G.sem - p.viu[1] < 9) return; for (const k in ASUNTOS) { const a = ASUNTOS[k]; if (a.si(p)) c.push([k, p, a.w * (.25 + 1.75 * azar(p, k) ** 2)]); } });
    let t = rnd() * c.reduce((s, x) => s + x[2], 0); const x = c.find(y => (t -= y[2]) <= 0); if (x) { nace(x[0], x[1]); noticia('voz', `${x[1].n} quiere hablar contigo.`); }
  }

  /* ---------- metas de la temporada ---------- */
  const jugados = () => Object.values(g().comp).reduce((s, c) => s + c.p.filter(m => m.gh !== undefined && (m.h === g().yo || m.a === g().yo)).length, 0);
  const METAS = {
    titular: { x: () => 'Ser titular', v: p => [p.pj, Math.max(10, Math.round(jugados() * .6))], fin: p => p.pj >= Math.max(10, jugados() * .6) }, goles: { x: m => `Marcar ${m.n} goles`, v: (p, m) => [p.g, m.n], ya: 1 }, asist: { x: m => `Dar ${m.n} asistencias`, v: (p, m) => [p.as, m.n], ya: 1 }, cero: { x: m => `Dejar la portería a cero ${m.n} partidos`, v: (p, m) => [p.pc || 0, m.n], ya: 1 },
    media: { x: m => `Llegar a una media de ${m.n}`, v: (p, m) => [p.me, m.n], ya: 1 }, titulo: { x: () => 'Ganar un título', fin: (p, m, r) => r.tit }, europa: { x: () => 'Clasificarse para Europa', fin: (p, m, r) => r.eur }, ascenso: { x: () => 'Subir de categoría', fin: (p, m, r) => r.mov > 0 }, salvar: { x: () => 'No descender', fin: (p, m, r) => !(r.mov < 0) }, renovar: { x: () => 'Retirarse en este club', v: null, ya: 1, fin: (p, m) => p.ct > m.n }
  };
  function ponMeta(p) {
    const G = g(), c = C(G.yo), e = edad(p), r = rango(p), ln = LINEA[p.pos], q = G.obj ? G.obj.pos : 10, niv = nivLiga(c.l), l = [];
    if (e > 33 && p.ct <= G.anyo + 1) l.push(['renovar', p.ct, 3]); if (e < 23 && p.pot - p.me > 3) l.push(['media', p.me + ri(2, 3), 3]); if (r > 8) l.push(['titular', 0, 3]);
    if (r < 14) { if (p.pos === 11) l.push(['goles', Math.round(ri(9, 15) * (r < 5 ? 1.25 : .9)), 5]); else if (ln === 3 || p.pos === 6) l.push(['goles', ri(6, 10), 2], ['asist', ri(5, 8), 2]); else if (ln === 2) l.push(['asist', ri(4, 7), 2]); if (ln === 0) l.push(['cero', ri(9, 14), 5]); }
    l.push([niv === 1 ? q <= 2 ? 'titulo' : q <= 6 ? 'europa' : 'salvar' : q <= 6 ? 'ascenso' : 'salvar', 0, 1.5]);
    let t = rnd() * l.reduce((s, x) => s + x[2], 0); const x = l.find(y => (t -= y[2]) <= 0) || l[0]; p.meta = { k: x[0], n: x[1] };
  }
  function meta(p) { const m = p.meta; if (!m) return null; const a = METAS[m.k]; return { x: a.x(m), v: a.v ? a.v(p, m) : null, ok: !!m.ok }; }
  function miraMeta(p) { const m = p.meta; if (!m || m.ok) return; const a = METAS[m.k]; if (!a.ya) return; const v = a.v && a.v(p, m); if (v ? v[0] < v[1] : !a.fin(p, m)) return; m.ok = 1; animo(p, 14, 1); recuerda(p, 'vid', [`Cumplió su meta: ${a.x(m).toLowerCase()}`, 1]); noticia('vest', `${p.n} cumple su meta de la temporada: ${a.x(m).toLowerCase()}.`); }
  function balance(res) { // al cerrar la temporada, antes de renovar plantillas
    const G = g(), c = C(G.yo), pl = PLAZAS[c.l], r = { tit: G.pal.some(x => x.t === res.t && x.c === G.yo), eur: nivLiga(c.l) === 1 && res.pos <= (pl || 1) * 2, mov: res.mov || 0 }, o = [];
    plantilla(G.yo).forEach(p => { const m = p.meta; if (!m) return; const a = METAS[m.k], ok = m.ok || !!(a.fin && a.fin(p, m, r)); if (!m.ok) { animo(p, ok ? 14 : m.k === 'titular' || m.k === 'titulo' ? -10 : -5, 1); recuerda(p, 'vid', [`${ok ? 'Cumplió' : 'No cumplió'} su meta: ${a.x(m).toLowerCase()}`, ok ? 1 : -1]); } o.push([p.n, a.x(m), ok ? 1 : 0]); delete p.meta; }); return o;
  }

  /* ---------- amistades ---------- */
  function amista(p) { if (p.ami !== undefined && J(p.ami) && J(p.ami).c === p.c) return; delete p.ami; if (azar(p, 'solo') > .62) return; const o = equipo(p).filter(x => x.ami === undefined && x.id !== p.roz && (x.nac === p.nac || Math.abs(edad(x) - edad(p)) < 3)).sort((a, b) => (b.nac === p.nac) - (a.nac === p.nac) || azar(a, 'a' + p.id) - azar(b, 'a' + p.id))[0]; if (o) { p.ami = o.id; o.ami = p.id; } }
  function llega(p) { delete p.vi; delete p.roz; delete p.per; ponMeta(p); amista(p); }
  function adios(p) { equipo(p).forEach(x => { if (x.ami === p.id) { delete x.ami; animo(x, -9); recuerda(x, 'vid', [`Se marchó su amigo ${p.n}`, -1]); } if (x.roz === p.id) { delete x.roz; delete x.rozS; animo(x, 4); } }); ['vi', 'roz', 'rozS', 'per', 'tut', 'tutor', 'ami', 'meta', 'viu'].forEach(k => delete p[k]); }
  function arranca() { plantilla(g().yo).forEach(p => { if (!p.meta) ponMeta(p); amista(p); }); }

  /* Tras el partido hablan uno o dos de los tuyos */
  function declara(e, r) {
    const l = Object.keys(e.not).map(i => J(+i)).filter(p => p && p.c === g().yo && e.jug.has(p.id)).sort((a, b) => e.not[b.id] - e.not[a.id]), dif = Math.sign(e.g - r.g), o = []; if (!l.length) return o; const a = l[0], z = l[l.length - 1], c = p => caracter(p).n, v = (p, x) => x[(p.id + g().sem + 9) % x.length], gl = e.goles && e.goles[a.id];
    o.push([a.id, gl > 2 ? '¡Me llevo el balón a casa!' : gl && dif > 0 ? v(a, ['El gol es de todos. Seguimos.', 'Cuando el equipo juega así, marcar es fácil.', 'Se lo dedico a la afición.']) : gl ? v(a, ['Marcar así no sabe a nada.', 'Cambio el gol por los tres puntos.']) : dif > 0 ? v(a, ['Hemos sido mejores de principio a fin.', 'Este es el camino.', 'Tres puntos y a pensar en el siguiente.']) : dif < 0 ? v(a, ['Hay que levantarse. No queda otra.', 'Hoy no hemos estado a la altura.', 'La afición merece más.']) : v(a, ['Un punto que sabe a poco.', 'Hemos tenido ocasiones para ganar.'])]);
    if (z !== a && e.not[z.id] < 5) o.push([z.id, c(z) === 'Temperamental' ? 'No quiero hablar. Mañana será otro día.' : c(z) === 'Líder' || c(z) === 'Profesional' ? 'Asumo mi parte. Esta semana trabajaré el doble.' : c(z) === 'Sensible' ? 'Me voy fastidiado. Siento haber fallado.' : 'No ha sido mi mejor partido.']);
    else { const b = plantilla(g().yo).filter(p => !e.jug.has(p.id) && p.bq > 3 && disponible(p) && ['Ambicioso', 'Temperamental'].includes(c(p)))[0]; if (b) o.push([b.id, `Llevo ${b.bq} partidos en el banquillo. Que cada uno saque sus conclusiones.`]); }
    return o;
  }
  return { ASUNTOS, asunto, resuelve, nace, abiertos, semana, meta, ponMeta, miraMeta, balance, llega, adios, arranca, declara, inventado };
};
if (typeof module !== 'undefined') module.exports = Vida; else root.Vida = Vida;
})(typeof window !== 'undefined' ? window : globalThis);
