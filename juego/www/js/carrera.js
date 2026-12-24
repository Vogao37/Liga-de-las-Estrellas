/* Pantallas del lado humano (cómo se siente cada uno, prensa, charlas) y de la carrera del mánager (misiones, álbum, logros, penaltis).
   Recibe de ui.js las piezas comunes y devuelve trozos de HTML y las acciones de sus botones. */
(function (root) {
'use strict';
const Carrera = x => {
  const { K, J, C, eur, esc, num, btn, b98, panel, tabs, foto, nb, escudo, abre, cierra, aviso, $, yo, corto, mira } = x, A = K.A, R = K.R, vivo = () => x.vivo(), cl = v => v > 62 ? '#39d353' : v > 42 ? '#ffcf33' : '#ff5a4d', linea = (v, c) => `<span class="lin"><i style="width:${Math.max(3, Math.round(v))}%;background:${c || cl(v)}"></i></span>`;

  /* ---------- ficha ---------- */
  const rasgosH = p => `<div class="ras">${A.rasgos(p).map(r => `<span><b>${r.n}</b><small>${r.d}</small></span>`).join('')}</div>`;
  const sienteH = p => p.c !== K.G.yo || p.ced !== undefined && p.c !== K.G.yo ? '' : `<div class="p mt" id="siente"><h3><span>Cómo se siente</span><span class="pq">${p.ir ? 'quiere irse' : ''}</span></h3><div>${A.factores(p).map(f => `<div class="fac"><span>${f.n}</span>${linea(f.v)}<small>${esc(f.x)}</small></div>`).join('')}<p class="inte ${['ir', 'harto', 'acaba', 'frio', 'pitos', 'minutos'].includes(A.intencion(p)[0]) ? 'na' : ''}">${esc(A.intencion(p)[1])}</p></div></div>`;
  const charlasH = (p, h) => btn('charla:apoy:' + p.id, 'Apoyarle', 's x', h) + ((p.nc || 0) > 0 || (p.bq || 0) > 1 ? btn('charla:expl:' + p.id, 'Explicarle por qué no juega', 's x', h) : '');

  /* ---------- vestuario ---------- */
  const mini = p => `<span class="mini">${[['Míster', 'cf'], ['Grada', 'gr'], ['Prensa', 'ps']].map(([n, k]) => `<span>${n}${linea(A.val(p, k))}</span>`).join('')}</span>`;
  const diarioH = () => { const G = K.G, l = (G.dia || []).filter(d => J(d.p) && J(d.p).c === G.yo && d.a === G.anyo && G.sem - d.s < 4).slice(0, 7); return l.length ? panel('Lo que pasa en el vestuario', l.map(d => `<div class="fila dice" data-a="ficha:${d.p}">${foto(J(d.p), 36)}<span class="x ${d.d < 0 ? 'na' : ''}">${esc(d.x)}</span></div>`).join('')) : ''; };
  const titulares = () => { const G = K.G, l = (G.pr || []).filter(r => r.a === G.anyo).slice(0, 4); return l.length ? panel('Titulares', l.map(r => `<div class="tit98"><small>${esc(r.d)} · ${esc(r.m)}</small><b>${esc(r.t)}</b></div>`).join(''), 'per') : ''; };

  /* ---------- después del partido ---------- */
  const est = n => n < 0 ? '<b class="ro">✖</b>' : n ? '★'.repeat(n) : '—';
  const prensaH = r => !r ? '' : `<div class="p mt" id="pren"><h3><span>La prensa</span></h3><div class="per"><small>${esc(r.d)}</small><b class="gt">${esc(r.t)}</b>${r.it.map(([i, n, t]) => J(i) ? `<div class="fila">${foto(J(i), 34)}<span class="x"><b>${nb(J(i))}</b> <i>${est(n)}</i><br>${esc(t)}</span></div>` : '').join('')}</div></div>`;
  function emoH(l) {
    if (!l || !l.length) return ''; const q = l.filter(e => J(e[0])), s = q.filter(e => e[1] > 0).slice(0, 4), b = q.filter(e => e[1] < 0).slice(-5).reverse(), f = ([i, d, m]) => `<div class="cal" data-a="ficha:${i}">${foto(J(i), 28)}<span class="x el"><b>${nb(J(i))}</b><br><small>${esc(m)}</small></span><b class="${d > 0 ? 've' : 'ro'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</b></div>`;
    return `<div class="p mt" id="emo"><h3><span>Cómo lo llevan</span><span>moral</span></h3><div class="nx">${s.map(f).join('')}${b.map(f).join('')}</div></div>`;
  }
  const cambios = l => l.length ? `<p class="pq mt">${l.slice(0, 6).map(([i, d]) => `<b class="${d > 0 ? 've' : 'ro'}">${d > 0 ? '▲' : '▼'} ${nb(J(i), corto(J(i).n))}</b>`).join(' ')}${l.length > 6 ? ` y ${l.length - 6} más` : ''}</p>` : '';
  const ruedaH = () => { const r = A.rueda(); return r ? `<div class="p mt" id="rued"><h3><span>Rueda de prensa</span><span>${esc(r.d)}</span></h3><div>${r.p ? `<div class="fila">${foto(r.p, 40)}<p class="x pien">«${esc(r.q)}»</p></div>` : `<p class="pien">«${esc(r.q)}»</p>`}${r.ops.map((o, i) => btn('declara:' + i, esc(o), 'w mt s')).join('')}</div></div>` : ''; };
  const nivelH = () => { const r = R.R(); return `<div class="fila"><b class="niv">${r.nv}</b><span class="x"><small>Nivel de mánager · ${Math.round(r.xp)} de ${R.falta(r.nv)} exp.</small><span class="prg" style="display:block"><i style="width:${r.xp / R.falta(r.nv) * 100}%"></i></span></span></div>`; };
  const elegirH = () => { const o = R.ofrece(), r = R.R(); return o.length ? `<div class="p mt" id="vent"><h3><span>Elige una ventaja</span><span>${r.pts}</span></h3><div>${o.map(k => `<button class="b w mt s" data-a="ventaja:${k}">${R.VENT[k][0]} ${'●'.repeat(R.v(k) + 1)}${'○'.repeat(R.VENT[k][2] - R.v(k) - 1)}<br><small>${R.VENT[k][1]}</small></button>`).join('')}</div></div>` : ''; };
  function premiosH() { const l = R.recoge(), r = R.R(); return `<div class="p mt" id="premi"><h3>Tu carrera</h3><div>${nivelH()}${l.map(a => `<div class="pre pr-${a.k}"><b>${esc(a.t)}</b><small>${esc(a.x)}</small></div>`).join('')}<div class="fila mt">${r.sob ? btn('sobre', `Abrir sobre de cromos (${r.sob})`, 'o x s') : ''}${btn('carrera', 'Misiones y logros', 'x s')}</div></div></div>${elegirH()}`; }

  /* ---------- la carrera ---------- */
  const TABS = [['mis', 'Misiones'], ['alb', 'Álbum'], ['log', 'Logros'], ['rec', 'Récords']]; let pag = 0;
  function vCarrera(sub) {
    const G = K.G, r = R.R(), v = sub.carrera || 'mis'; let h = tabs('carrera', TABS, v); const ms = R.misiones();
    if (v === 'mis') {
      h += panel('Mánager', nivelH() + `<p class="pq gr mt">Ganas experiencia con cada partido, misión y logro. Cada nivel da una ventaja y un sobre.</p>`) + elegirH();
      h += panel('Misiones', ms.map(m => `<div class="mis"><div class="fila"><b class="x">${esc(m.x)}</b><span class="or">${m.h}/${m.n}</span></div><span class="prg" style="display:block"><i style="width:${m.h / m.n * 100}%"></i></span><div class="fila sep"><small>${m.q > 0 ? `Te queda${m.q > 1 ? 'n' : ''} ${m.q} partido${m.q > 1 ? 's' : ''}` : ''} · 25 exp., un sobre y dinero</small>${btn('otramis:' + m.k, 'Cambiar', 's')}</div></div>`).join('')) + (Object.keys(r.v).length ? panel('Tus ventajas', Object.entries(r.v).map(([k, n]) => `<div class="cal"><span class="x"><b>${R.VENT[k][0]}</b><br><small>${R.VENT[k][1]}</small></span><b class="or">${'●'.repeat(n)}${'○'.repeat(R.VENT[k][2] - n)}</b></div>`).join(''), 'nx') : '');
    } else if (v === 'alb') h += albumH();
    else if (v === 'log') { const l = Object.entries(R.LOG), n = Object.keys(r.lo).length; h += panel('Logros', l.sort((a, b) => !!r.lo[b[0]] - !!r.lo[a[0]]).map(([k, [t, d]]) => `<div class="cal log ${r.lo[k] ? 'si' : ''}"><i>${r.lo[k] ? '★' : '☆'}</i><span class="x"><b>${esc(t)}</b><br><small>${esc(d)}</small></span>${r.lo[k] ? `<small>${String(r.lo[k][0]).slice(2)}/${String(r.lo[k][0] + 1).slice(2)}</small>` : ''}</div>`).join(''), 'nx', `${n} de ${l.length}`); }
    else {
      const f = (n, k) => r.rec[k] ? `<div class="cal"><span class="x"><small>${n}</small><br><b>${esc(r.rec[k][1])}</b></span></div>` : '', go = R.goleadores();
      h += panel('Tus números', `<div class="cal"><span class="x">Partidos dirigidos</span><b>${r.n}</b></div><div class="cal"><span class="x">Victorias</span><b>${r.vic}</b></div>${f('Mayor victoria', 'gol')}${f('Peor derrota', 'der')}${f('Mejor racha sin perder', 'inv')}${f('Mejor racha ganando', 'ser')}`, 'nx');
      if (go.length) h += panel('Goleadores contigo', go.map(([, n, g], i) => `<div class="cal"><b style="width:24px">${i + 1}</b><span class="x">${esc(n)}</span><b>${g}</b></div>`).join(''), 'nx'); if ((r.oros || []).length) h += panel('Balón de Oro', r.oros.map(([a, n, c]) => `<div class="cal"><small style="width:46px">${String(a).slice(2)}/${String(a + 1).slice(2)}</small><span class="x"><b>${esc(n)}</b> <small>${esc(c)}</small></span></div>`).join(''), 'nx');
    }
    return h;
  }
  const cromo = (k, cls) => { const a = R.album(), i = a.l[k], n = a.t[k], cl = i < 0, c = cl ? C(-i - 1) : null, p = cl ? null : J(i); return `<div class="cro ${n || cls ? '' : 'no'} ${cl ? 'esc98' : p && p.me > 84 ? 'oro' : ''} ${cls || ''}"${n && p && !cls ? ` data-a="ficha:${i}"` : ''}><span class="im">${cl ? escudo(c, 50) : n || cls ? p ? foto(p, 74) : '' : `<em>${k + 1}</em>`}</span><b class="el">${esc(cl ? a.nom[k] : corto(a.nom[k]))}</b>${p ? `<u>${n || cls ? p.me : '?'}</u>` : ''}${n > 1 && !cls ? `<s>×${n}</s>` : ''}</div>`; };
  function albumH() {
    const a = R.album(), P = R.paginas(), r = R.R(), t = a.t.filter(Boolean).length; pag = Math.max(0, Math.min(P.length - 1, pag)); const p = P[pag], q = R.repes(); let c = ''; for (let i = 0; i < p.n0; i++) c += cromo(p.de + i);
    return panel('Álbum ' + String(a.a).slice(2) + '/' + String(a.a + 1).slice(2), `<div class="fila"><span class="x"><small>${t} de ${a.l.length} cromos · ${q} repetido${q === 1 ? '' : 's'}</small><span class="prg" style="display:block"><i style="width:${t / a.l.length * 100}%"></i></span></span></div><div class="fila mt">${btn('sobre', r.sob ? `Abrir sobre (${r.sob})` : 'No te quedan sobres', 'o x s', !r.sob)}${btn('cambiacr', `Cambiar ${R.CAMBIO} repetidos por uno que falta`, 'x s', q < R.CAMBIO || t === a.l.length)}</div><p class="pq gr mt">Un sobre por cada victoria, misión, logro y nivel, y otro al entrar cada día. Llenar una página da dinero.</p>`)
      + `<div class="fila sep" style="margin-bottom:8px">${btn('pagal:-1', '◀', 's')}<b class="c x el">${esc(p.n)}<br><small class="gr">${p.t} de ${p.n0}</small></b>${btn('pagal:1', '▶', 's')}</div><div class="alb98">${c}</div>`;
  }
  function pSobre(o, t) { abre(t || 'Sobre de cromos', `<div class="alb98 sob">${o.c.map(([k, nu], i) => cromo(k, 'gira').replace('class="cro', `style="animation-delay:${i * .16}s" class="${nu ? 'nue ' : ''}cro`)).join('')}</div>${o.x.map(z => `<div class="pre pr-niv"><b>${esc(z)}</b></div>`).join('')}<p class="c pq mt">${o.c.filter(z => z[1]).length ? `${o.c.filter(z => z[1]).length} nuevo${o.c.filter(z => z[1]).length > 1 ? 's' : ''}` : 'Todos repetidos: guárdalos para cambiarlos'}</p><div class="fila mt">${R.R().sob ? btn('sobre', `Abrir otro (${R.R().sob})`, 'o x') : ''}${btn('album', 'Ver el álbum', 'x')}</div>`); }

  /* ---------- once de la jornada ---------- */
  function onceH() {
    const G = K.G, o = G.once, m = G.jmes; if (!o) return '<p class="c gr" style="padding:14px">Se publica cuando acaba cada jornada de tu liga.</p>'; const l = o.l.filter(q => J(q[0])), li = p => K.LINEA[p.pos], q = [l.filter(z => li(J(z[0])) === 3), l.filter(z => li(J(z[0])) === 2), l.filter(z => li(J(z[0])) === 1).sort((a, b) => ({ 2: 0, 3: 1, 1: 3 }[J(a[0]).pos] - { 2: 0, 3: 1, 1: 3 }[J(b[0]).pos])), l.filter(z => !li(J(z[0])))];
    return panel('Once de la jornada', `<div class="once98">${q.map(f => `<div>${f.map(([i, n]) => `<span data-a="ficha:${i}" class="${J(i).c === G.yo ? 'mio' : ''}">${foto(J(i), 46, 'red')}<b class="el">${esc(corto(J(i).n))}</b><small>${n.toFixed(1)}</small></span>`).join('')}</div>`).join('')}</div>`, 'nx', J(l[0] && l[0][0]) ? 'Semana ' + (o.s + 1) : '') + (m && J(m.id) ? panel('Jugador del mes', `<div class="fila" data-a="ficha:${m.id}">${foto(J(m.id), 50)}<span class="x"><b>${nb(J(m.id))}</b><br><small>${J(m.id).c >= 0 ? C(J(m.id).c).n : ''}</small></span></div>`) : '');
  }

  /* ---------- charla y gritos ---------- */
  function bandaH(v) { const p = v.p, q = v.dicho; return `<div class="p mt" id="banda"><h3><span>${p.min === 45 ? 'Charla del descanso' : 'Grítales desde la banda'}</span></h3><div>${q ? `<p class="pq">${q}</p>` : ''}<div class="gri">${Object.entries(A.GRITOS).map(([k, [n, d]]) => `<button class="b s" data-a="grita:${k}">${n}<small>${d}</small></button>`).join('')}</div></div></div>`; }
  const nomL = l => A.lista(l.slice(0, 5).map(i => corto(J(i).n))) + (l.length > 5 ? ` y ${l.length - 5} más` : '');

  /* ---------- penaltis ---------- */
  const LADO = ['Izquierda', 'Centro', 'Derecha'], camis = c => `<svg viewBox="0 0 60 70"><circle cx="30" cy="11" r="8" fill="#d8a47c"/><path d="M20 20h20l12-15 5 4-13 22v18H16V31L3 9l5-4z" fill="${c}" stroke="#111" stroke-width="1.500"/><path d="M17 49h26l-2 19h-8l-3-11-3 11h-8z" fill="#222"/></svg>`;
  const porteria = (a, col) => `<div class="prt" id="prt"><svg class="red98" viewBox="0 0 300 120" preserveAspectRatio="none"><path d="${Array.from({ length: 19 }, (_, i) => `M${15 + i * 15} 6V120`).join('')}${Array.from({ length: 8 }, (_, i) => `M8 ${14 + i * 14}H292`).join('')}" stroke="#ffffff55" stroke-width="1" fill="none"/><path d="M8 120V6H292V120" stroke="#fff" stroke-width="6" fill="none"/></svg><i class="gk">${camis(col)}</i>${LADO.map((n, i) => `<button data-a="${a}:${i}" aria-label="${n}"><span>${n}</span></button>`).join('')}<i class="bo balon"></i></div><p class="c dic" id="dic"></p>`;
  const elige = (l, id, a) => `<label class="k">Lo tira</label><div class="tir">${l.map(p => `<button class="${p.id === id ? 'on' : ''}" data-a="${a}:${p.id}">${foto(p, 40)}<b class="el">${esc(corto(p.n))}</b><small>Tiro ${p.at[7]}${A.tiene(p, 'hielo') ? ' · sangre fría' : ''}</small></button>`).join('')}</div>`;
  function anima(x, fin) { // el balón y el portero van a su lado; después se dice qué ha pasado
    const d = $('#prt'); if (!d) return fin(); d.classList.add('ya'); const X = [17, 50, 83]; d.querySelector('.gk').style.cssText = `left:${[24, 50, 76][x.pl]}%;transform:translateX(-50%) rotate(${[-62, 0, 62][x.pl]}deg)`; const b = d.querySelector('.bo'), para = !x.gol && !x.fuera; b.style.cssText = x.fuera ? `left:${x.tl === 1 ? 50 : x.tl ? 104 : -4}%;top:${x.tl === 1 ? -12 : 20}%` : `left:${para ? [22, 50, 78][x.pl] : X[x.tl]}%;top:${para ? 46 : x.tl === 1 ? 22 : 34}%`;
    setTimeout(() => { const t = $('#dic'); if (t) { t.textContent = x.gol ? '¡GOL!' : para ? '¡LO PARA!' : '¡FUERA!'; t.className = 'c dic v'; } root.Sonido.suena(x.gol ? 'gol' : 'uy', x.i === vivo().yo); }, 520); setTimeout(fin, 1750);
  }
  function pPenal() {
    const v = vivo(), p = v.p, d = p.pend, mio = d.i === v.yo, r = p.eq[1 - d.i], por = J(r.t.xi[0]); if (v.lz === undefined || !p.eq[d.i].t.xi.includes(v.lz)) v.lz = d.id; const l = mio ? p.eq[d.i].t.xi.filter(i => i >= 0 && i !== p.eq[d.i].t.xi[0]).map(J).sort((a, b) => p.acierto(b.id, por && por.id) - p.acierto(a.id, por && por.id)).slice(0, 4) : [], q = J(d.id); if (mio && !l.includes(q)) l[3] = q;
    abre(mio ? '¡Penalti a favor!' : '¡Penalti en contra!', `<p class="c">Minuto ${p.min} · ${C(p.eq[0].c).n} ${p.eq[0].g}-${p.eq[1].g} ${C(p.eq[1].c).n}</p>${mio ? `<p class="c pq mt">Toca el lado de la portería al que quieres tirar.</p>` : `<p class="c mt">Lo tira <b>${nb(q)}</b>. ¿Hacia dónde se lanza ${por ? nb(por) : 'tu portero'}?</p>`}${porteria('penal', r.c === K.G.yo ? '#f0a020' : '#3fae5a')}${mio ? elige(l, v.lz, 'lanzador') : ''}${btn('sigueP', mio ? 'Que decida él' : 'Que decida el portero', 'w mt')}`);
  }
  const puntos = (n, i) => { const l = n.r[i], t = Math.max(5, l.length + (l.length >= 5 && n.r[1 - i].length > l.length ? 1 : 0)); let h = ''; for (let k = Math.max(0, t - 7); k < t; k++) h += `<i class="${k < l.length ? l[k] ? 'si' : 'no' : ''}"></i>`; return h; };
  function pTanda() {
    const v = vivo(), p = v.p, n = p.tn, u = p.turno(), mio = u.i === v.yo, o = n.o[u.i], k = n.r[u.i].length % o.length, l = o.slice(k, k + 4).map(J), g = i => n.r[i].reduce((s, z) => s + z, 0); if (v.lz === undefined || !l.some(z => z.id === v.lz)) v.lz = u.id;
    abre('Tanda de penaltis', `<div class="tan">${[0, 1].map(i => `<div class="${u.i === i ? 'on' : ''}">${escudo(C(p.eq[i].c), 26)}<span class="x el">${C(p.eq[i].c).n}</span><span class="pts98">${puntos(n, i)}</span><b>${g(i)}</b></div>`).join('')}</div><p class="c mt">${mio ? 'Te toca tirar: elige el lado.' : `Tira <b>${nb(J(u.id))}</b>. ¿Hacia dónde se lanza ${J(u.por) ? nb(J(u.por)) : 'tu portero'}?`}</p>${porteria('penalT', mio ? '#3fae5a' : '#f0a020')}${mio ? elige(l, v.lz, 'lanzador') : ''}${btn('sigueP', 'Resolver la tanda', 'w mt s')}`);
  }

  const acc = {
    carrera: s => { if (vivo()) return; cierra(); x.ir('carrera', { carrera: typeof s === 'string' && s ? s : 'mis' }); }, album: () => acc.carrera('alb'), pagal: d => { const n = R.paginas().length; pag = (pag + +d + n) % n; x.pinta(); },
    sobre: () => { const o = R.abre(); if (!o) return aviso('No te quedan sobres. Gana partidos y misiones para conseguir más.', 1); root.Sonido.suena('caja'); const p = R.paginas().findIndex(q => o.c.some(([k, nu]) => nu && k >= q.de && k < q.de + q.n0)); if (p >= 0) pag = p; x.pinta(); pSobre(o); x.guarda(); }, cambiacr: () => { const o = R.cambia(); if (!o) return; x.pinta(); pSobre(o, 'Cromo cambiado'); x.guarda(); },
    ventaja: k => { if (!R.ofrece().includes(k)) return; R.elige(k); aviso('Nueva ventaja: ' + R.VENT[k][0]); root.Sonido.suena('caja'); const d = $('#vent'); if (d && d.closest('#modal')) d.outerHTML = elegirH(); else x.pinta(); x.guarda(); }, otramis: k => { const e = R.cambiaMision(k); if (e) return aviso(e, 1); x.pinta(); },
    declara: i => { const r = A.responde(+i), d = $('#rued'); if (d) d.innerHTML = `<h3><span>Rueda de prensa</span></h3><div><p>${esc(r.x)}</p>${cambios(r.emo)}</div>`; x.guarda(); },
    grita: k => { const v = vivo(); if (!v) return; const o = A.grita(v.p, k), t = []; if (o.sube.length) t.push(`<b class="ve">▲ Se vienen arriba:</b> ${esc(nomL(o.sube))}.`); if (o.baja.length) t.push(`<b class="ro">▼ Les sienta mal:</b> ${esc(nomL(o.baja))}.`); if (o.nada) t.push('Les has gritado hace nada: casi ni te oyen.'); else if (!t.length) t.push('Te escuchan, pero siguen igual.'); v.dicho = t.join('<br>'); x.pausa(); },
    lanzador: i => { const v = vivo(); if (!v || v.tira) return; v.lz = +i; v.p.pend ? pPenal() : pTanda(); },
    penal: i => { const v = vivo(); if (!v || v.tira || !v.p.pend) return; const mio = v.p.pend.i === v.yo; v.tira = 1; const r = v.p.lanzaPen(mio ? +i : undefined, mio ? undefined : +i, mio ? v.lz : undefined); anima(r, () => { v.tira = 0; if (vivo() !== v) return; delete v.lz; cierra(); v.pausa = false; v.campo.quieto = false; x.cuenta(r.ev); }); },
    penalT: i => { const v = vivo(); if (!v || v.tira || !v.p.pideTanda) return; const mio = v.p.turno().i === v.yo; v.tira = 1; const r = v.p.lanzaTanda(mio ? +i : undefined, mio ? undefined : +i, mio ? v.lz : undefined); anima(r, () => { v.tira = 0; if (vivo() !== v) return; delete v.lz; if (!r.fin) return pTanda(); cierra(); v.pausa = false; v.campo.quieto = false; x.cuenta(v.p.ult); }); }
  };
  return { rasgosH, sienteH, charlasH, mini, diarioH, titulares, prensaH, emoH, ruedaH, premiosH, vCarrera, onceH, bandaH, pPenal, pTanda, TABS, acc };
};
root.Carrera = Carrera;
})(window);
