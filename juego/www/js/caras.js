/* Caras dibujadas: cada jugador tiene siempre la misma, con rasgos variados según su país. No son retratos. */
(function (root) {
'use strict';
const PIEL = ['#fbe0cd', '#f3cdb0', '#e6b38e', '#cf9468', '#ab7148', '#80502f', '#5a3621'], SOM = ['#e6bfa5', '#dcab8a', '#c9916b', '#b0764c', '#8b5836', '#633c22', '#432716'];
const PELO = { negro: '#17130f', moreno: '#2e1f14', castano: '#5a3a20', claro: '#8a6236', rubio: '#d3a552', platino: '#ecd9a0', rojo: '#a8461c', cano: '#a7a7a5' };
/* [tonos de piel 0-6, colores de pelo, liso | ondulado | rizado | afro, ojos rasgados] : son pesos, dentro de cada país hay de todo */
const Z = {
  norte: [[34, 40, 8, 3, 4, 7, 4], { rubio: 34, claro: 22, castano: 24, moreno: 10, platino: 5, rojo: 5 }, [60, 26, 12, 2], 0],
  este: [[24, 52, 18, 4, 1, 1, 0], { rubio: 14, claro: 24, castano: 36, moreno: 23, negro: 3 }, [62, 28, 10, 0], 0],
  mezcla: [[12, 24, 14, 10, 13, 17, 10], { rubio: 14, claro: 14, castano: 28, moreno: 26, negro: 15, rojo: 3 }, [50, 28, 17, 5], 0],
  sur: [[6, 34, 40, 13, 3, 3, 1], { castano: 34, moreno: 38, negro: 14, claro: 9, rubio: 5 }, [46, 36, 17, 1], 0],
  arabe: [[1, 8, 32, 38, 15, 5, 1], { negro: 58, moreno: 36, castano: 6 }, [26, 36, 36, 2], 0],
  africa: [[0, 0, 0, 2, 12, 42, 44], { negro: 88, moreno: 12 }, [0, 2, 38, 60], 0],
  caribe: [[0, 1, 4, 14, 25, 34, 22], { negro: 78, moreno: 22 }, [2, 8, 42, 48], 0],
  brasil: [[4, 14, 20, 20, 18, 16, 8], { negro: 40, moreno: 34, castano: 18, claro: 5, rubio: 3 }, [30, 30, 28, 12], 0],
  andes: [[1, 6, 22, 38, 24, 7, 2], { negro: 66, moreno: 30, castano: 4 }, [66, 22, 10, 2], .25],
  plata: [[10, 38, 34, 13, 3, 1, 1], { castano: 34, moreno: 34, negro: 14, claro: 11, rubio: 7 }, [48, 36, 16, 0], 0],
  oriente: [[6, 46, 38, 10, 0, 0, 0], { negro: 80, moreno: 16, castano: 4 }, [88, 10, 2, 0], 1],
  sudeste: [[0, 8, 30, 40, 20, 2, 0], { negro: 84, moreno: 16 }, [76, 18, 6, 0], .6]
};
const DE = {}; Object.entries({
  norte: 'Dinamarca Escocia Finlandia Islandia Irlanda Irlanda_del_Norte Islas_Feroe Noruega Suecia Gales Australia Nueva_Zelanda', este: 'Bielorrusia Chequia Eslovaquia Eslovenia Estonia Hungría Letonia Lituania Moldavia Polonia Rusia Ucrania Rumanía Croacia Serbia Bosnia Montenegro Austria',
  mezcla: 'Alemania Bélgica Canadá Estados_Unidos Francia Inglaterra Luxemburgo Países_Bajos Suiza', sur: 'Albania Andorra Armenia Bulgaria Chipre España Georgia Grecia Israel Italia Kosovo Macedonia_del_Norte Malta Portugal Turquía Azerbaiyán',
  arabe: 'Arabia_Saudí Argelia Egipto Emiratos_Árabes Irak Irán Jordania Líbano Libia Marruecos Palestina Qatar Siria Túnez Yemen', africa: 'Angola Benín Burkina_Faso Burundi Camerún República_Centroafricana Chad Comoras Congo Costa_de_Marfil Gabón Gambia Ghana Guinea Guinea_Ecuatorial Guinea-Bisáu Kenia Liberia Malaui Mali Mauritania Mozambique Namibia Niger Nigeria RD_Congo Ruanda Senegal Sierra_Leona Sudáfrica Tanzania Togo Uganda Zambia Zimbabue Madagascar Cabo_Verde',
  caribe: 'Antigua_y_Barbuda Barbados Curaçao Granada Guyana Haití Jamaica Santa_Lucía Surinam Trinidad_y_Tobago Nueva_Caledonia', brasil: 'Brasil Colombia Venezuela República_Dominicana Panamá Puerto_Rico Ecuador', andes: 'Bolivia Perú México Guatemala Honduras El_Salvador Costa_Rica Paraguay Chile', plata: 'Argentina Uruguay', oriente: 'China Corea_del_Sur Japón Kazajistán Uzbekistán', sudeste: 'Filipinas Indonesia Tailandia'
}).forEach(([z, l]) => l.split(' ').forEach(n => { DE[n.replace(/_/g, ' ')] = z; }));
const zona = n => DE[n] || 'mezcla';
function dado(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const saca = (r, l) => { let t = l.reduce((a, b) => a + b[1], 0) * r; for (const [k, w] of l) if ((t -= w) <= 0) return k; return l[0][0]; };
/* Peinados: [detrás de la cabeza, encima]. La cara ocupa x 21-59, y 14-64; el nacimiento del pelo queda hacia y=27 */
const LISO = [
  () => ['', 'M21 34c-2-16 6-24 19-24s21 8 19 24c-2-6-4-9-7-11-8 2-17 2-24 0-3 2-5 5-7 11z'], // corto
  () => ['', 'M20 35c-3-19 8-27 21-27 14 0 21 9 18 27-2-5-3-8-5-10-10 1-20-2-26-6 1 4-3 8-8 16z'], // raya al lado
  () => ['', 'M22 32c-1-7 0-12 3-14 1-8 9-12 18-11 9 0 15 6 14 12 2 3 2 8 1 13-2-5-4-8-6-9H28c-3 1-4 4-6 9z'], // tupé
  () => ['M18 32c-1 14-1 22 2 28h40c3-6 3-14 2-28z', 'M19 40c-4-22 8-31 21-31s25 9 21 31c-3-7-5-13-8-17-7 3-19 3-26 0-3 4-5 10-8 17z'], // melena
  () => ['', 'M21 36c-3-18 6-26 19-26s22 8 19 26c-1-4-2-6-4-7-3 1-5-2-7 0s-5-2-8 0-5-2-8 0-4-1-7 0c-2 1-3 3-4 7z'], // flequillo
  () => ['M34 4c0-5 12-5 12 0 0 4-2 6-6 6s-6-2-6-6z', 'M21 32c-1-15 7-22 19-22s20 7 19 22c-3-8-8-11-19-11s-16 3-19 11z'], // moño
  () => ['', 'M30 25c-2-10 0-19 10-19s12 9 10 19c-6-2-14-2-20 0z', 1] // cresta con los lados rapados
], ONDA = [
  () => ['', 'M20 35c-3-6-2-11 1-14 0-7 7-12 13-11 6-4 15-1 17 4 7 1 10 9 8 21-2-5-3-9-6-11-4 3-8 0-12 2-5-3-10 1-14-2-4 2-5 6-7 11z'],
  () => ['M17 34c-2 12 0 21 4 27h38c4-6 6-15 4-27z', 'M18 42c-5-14-1-22 4-25 3-8 12-11 19-9 8-1 15 3 17 10 5 5 7 14 4 24-3-6-4-14-8-18-5 3-10 0-14 2-5-2-11 1-15-1-3 4-4 11-7 17z']
];
const puntos = (l, r) => l.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
const RIZO = [[22, 31], [21, 26], [23, 21], [27, 16], [33, 13], [40, 12], [47, 13], [53, 16], [57, 21], [59, 26], [58, 31], [29, 21], [35, 18], [41, 18], [47, 19], [52, 23]];
function dibuja(sem, pais, edad, c1, c2) {
  const r = dado(sem), z = Z[zona(pais)], t = saca(r(), z[0].map((w, i) => [i, w])), osc = t >= 5; let co = saca(r(), Object.entries(z[1])); const tip0 = saca(r(), z[2].map((w, i) => [i, w])), ras = r() < z[3];
  let tip = osc && tip0 < 2 ? 2 + (r() < .5 ? 1 : 0) : t < 3 && tip0 === 3 ? 2 : tip0; if (osc && !['negro', 'moreno'].includes(co)) co = 'negro';
  const cano = edad > 34 && r() < (edad - 33) * .11, h = PELO[cano ? 'cano' : co], rubia = ['rubio', 'platino', 'claro', 'rojo'].includes(co), ce = cano ? '#77746f' : co === 'platino' || co === 'rubio' ? '#a97d3c' : h, P = PIEL[t], S = SOM[t];
  const an = (r() - .5) * 4, me = r() * 5, lar = (r() - .5) * 4, cal = r() < (edad > 30 ? .13 : .025), rap = !cal && r() < (osc ? .26 : .1), n = r();
  // cráneo y mandíbula
  const x0 = 21 - an / 2, x1 = 59 + an / 2, yb = 63 + lar, cara = `M${x0} 32C${x0} 17 29 12 40 12S${x1} 17 ${x1} 32c0 9-1 ${15 + me * .4}-5 ${20 + me * .5}C${53} ${yb - 4} ${46} ${yb} 40 ${yb}S27 ${yb - 4} 26 ${52 + me * .5}c-4-5-5-11-5-20z`;
  let atras = '', arriba = '';
  if (cal) arriba = `<path fill="${h}" d="M${x0 - .6} 41c-2-9 0-15 2-18 1 5 1 11 1 17zM${x1 + .6} 41c2-9 0-15-2-18-1 5-1 11-1 17z"/>`;
  else if (rap) arriba = `<path fill="${h}" opacity="${osc ? .55 : .4}" d="M${x0} 33C${x0 - 1} 17 29 11 40 11s${x1 - 39} 6 ${x1 - 40} 22c-2-7-5-10-9-11-7-1-15-1-22 0-4 1-7 4-9 11z"/>`;
  else if (tip < 2) { const L = tip ? ONDA.concat(LISO.slice(0, 3)) : LISO, U = tip ? [0, 0, 1, 1, 2, 3, 4] : [0, 0, 0, 1, 1, 1, 2, 2, 3, 4, 4, 5, 6], [a, b, lad] = L[U[Math.floor(n * U.length)]](); if (a) atras = `<path fill="${h}" d="${a}"/>`; arriba = `${lad ? `<path fill="${h}" opacity=".4" d="M${x0} 33C${x0 - 1} 17 29 11 40 11s${x1 - 39} 6 ${x1 - 40} 22c-2-7-5-10-9-11-7-1-15-1-22 0-4 1-7 4-9 11z"/>` : ''}<path fill="${h}" d="${b}"/><path fill="#fff" opacity=".1" d="M28 17c5-5 14-6 19-3-6 0-13 1-19 3z"/>`; }
  else if (tip === 2) { const alto = n > .55; arriba = `<g fill="${h}"><path d="M21 33c-1-13 6-20 19-20s20 7 19 20c-3-7-7-10-19-10s-16 3-19 10z"/>${puntos(alto ? RIZO.map(([x, y]) => [x, y - 2]) : RIZO.slice(1, 10), alto ? 4.6 : 3.4)}</g>`; }
  else if (n < .4) arriba = `<path fill="${h}" d="M20 34C16 14 27 5 40 5s24 9 20 29c-2-7-4-10-7-12-8-2-18-2-26 0-3 2-5 5-7 12z"/>`; // afro medio
  else if (n < .55) { atras = `<circle cx="40" cy="24" r="25" fill="${h}"/>`; arriba = `<path fill="${h}" d="M20 34c-2-16 6-23 20-23s22 7 20 23c-3-7-8-10-20-10s-17 3-20 10z"/>`; } // afro grande
  else if (n < .8) arriba = `<path fill="${h}" d="M22 31c0-14 6-19 18-19s18 5 18 19c-2-6-4-8-6-9H28c-2 1-4 3-6 9z"/><path fill="${h}" d="M26 22V12c4-5 24-5 28 0v10z"/>`; // plano con degradado
  else { atras = `<g stroke="${h}" stroke-width="4" stroke-linecap="round" fill="none"><path d="M21 26c-4 8-4 18-2 26M25 24c-5 12-4 24-3 33M59 26c4 8 4 18 2 26M55 24c5 12 4 24 3 33"/></g>`; arriba = `<path fill="${h}" d="M20 34c-2-17 7-24 20-24s22 7 20 24c-3-8-8-11-20-11s-17 3-20 11z"/><path stroke="${P}" stroke-width=".7" opacity=".6" d="M30 22l2-9M37 21l1-9M44 21l-1-9M51 22l-2-9"/>`; } // trenzas
  // barba
  const b = (edad < 20 ? 0 : r()) * (['oriente', 'sudeste'].includes(zona(pais)) ? .62 : 1), bc = edad > 34 && cano ? '#9a9894' : ce; let barba = '';
  if (b > .87 || b > .7 && zona(pais) === 'arabe') barba = `<path fill="${bc}" d="M${x0 + .6} 40c1 5 2 9 5 13 3 6 8 ${yb - 52} 14 ${yb - 52}s11-${yb - 58} 14-${yb - 53}c3-4 4-8 5-13-2 4-4 7-6 8-4-2-9-3-13-3s-9 1-13 3c-2-1-4-4-6-8zM33.500 53.500c4-1.800 9-1.800 13 0-1 3.500-3 4.500-6.500 4.500s-5.500-1-6.500-4.500z" fill-rule="evenodd"/>`;
  else if (b > .5) barba = `<path fill="${bc}" opacity=".32" d="M${x0 + .8} 42c1 5 2 8 5 12 3 5 8 ${yb - 53} 14 ${yb - 53}s11-4 14-9c3-4 4-7 5-12-3 4-6 6-8 6-4-1-7-1-11-1s-7 0-11 1c-2 0-5-2-8-6z"/>`;
  else if (b > .4) barba = `<path fill="${bc}" d="M35 57c3 1.500 7 1.500 10 0 0 4-2 ${yb - 58} -5 ${yb - 57}s-5-2-5-6z"/><path fill="${bc}" d="M33 50.500c4-2.500 10-2.500 14 0-4-.8-10-.8-14 0z"/>`;
  else if (b > .36) barba = `<path fill="${bc}" d="M32.500 51.500c3-3.500 12-3.500 15 0-4-1-11-1-15 0z"/>`;
  // ojos, cejas, nariz y boca
  const ey = 37 + (r() - .5) * 2, ex = 9 + (r() - .5) * 1.6, iris = rubia && r() < .6 || t < 2 && r() < .3 ? ['#4b7fae', '#5a8a5c', '#6b8fa3'][Math.floor(r() * 3)] : ['#3a2415', '#4e321c', '#241710'][Math.floor(r() * 3)], gr = 1.5 + r() * 1.3, inc = (r() - .4) * 2.4, nz = 2.6 + (osc ? 1.4 : 0) + r() * 1.4, lb = osc || t === 4 ? '#8a4a3c' : '#b96a5b', gros = osc ? 2.6 : 1.7, son = r();
  const ojo = d => { const x = 40 + d * ex; return ras ? `<path d="M${x - 4} ${ey + .4}q4-3.400 8 0q-4 2.400-8 0z" fill="#fff"/><circle cx="${x}" cy="${ey}" r="1.500" fill="${iris}"/><path d="M${x - 4.300} ${ey + .4}q4.300-3.800 8.600 0" fill="none" stroke="#1a120c" stroke-width="1"/>` : `<ellipse cx="${x}" cy="${ey}" rx="3.900" ry="2.300" fill="#fff"/><circle cx="${x}" cy="${ey}" r="1.900" fill="${iris}"/><circle cx="${x + .6}" cy="${ey - .7}" r=".5" fill="#fff"/><path d="M${x - 4.100} ${ey - .3}q4.100-3.900 8.200 0" fill="none" stroke="#2a1b12" stroke-width=".9"/>`; };
  const ceja = d => `<path d="M${40 + d * (ex - 4.600)} ${ey - 5 + inc * .4}q${d * 4}-${2.200} ${d * 9} ${.8 - inc * .4}" fill="none" stroke="${ce}" stroke-width="${gr}" stroke-linecap="round"/>`;
  const boca = son < .3 ? `<path d="M34 53.500q6 4.600 12 0z" fill="#fff" stroke="${lb}" stroke-width="1"/>` : `<path d="M${34.500 - r()} 54q${5.500 + r()} ${son < .75 ? 2.200 : .3} ${11 + r()} 0" fill="none" stroke="${lb}" stroke-width="${gros}" stroke-linecap="round"/>`;
  const arr = edad > 31 ? `<path d="M31 30.500q9-1.600 18 0M${40 - ex - 6.500} ${ey + 3}l-1.500 1.200M${40 + ex + 6.500} ${ey + 3}l1.500 1.200" stroke="${S}" stroke-width=".8" fill="none"/>` : '', pecas = t < 2 && (co === 'rojo' || r() < .08) ? `<g fill="${S}">${puntos([[28, 44], [31, 45.500], [30, 42.500], [49, 45.500], [52, 44], [50, 42.500]], .6)}</g>` : '', cinta = tip < 2 && !cal && !rap && r() < .05 ? '<path d="M21 26c10-5 28-5 38 0" stroke="#f4f4f4" stroke-width="2.200" fill="none"/>' : '';
  return `<svg viewBox="0 0 80 80" class="cr"><path fill="#9db4d6" d="M0 0h80v80H0z"/><path fill="#b9cbe6" d="M0 0h80v34L0 62z"/>${atras}<path fill="${S}" d="M31 52h18v15H31z"/><path fill="${P}" d="M32 58h16v11H32z"/><path fill="${c1}" d="M6 80c1-11 11-15 25-17 3 6 15 6 18 0 14 2 24 6 25 17z"/><path fill="none" stroke="${c2}" stroke-width="2.200" d="M30.500 63.500c3 7 16 7 19 0"/><ellipse cx="${x0}" cy="40" rx="3.400" ry="5.200" fill="${S}"/><ellipse cx="${x1}" cy="40" rx="3.400" ry="5.200" fill="${S}"/><path fill="${P}" d="${cara}"/><path fill="${S}" opacity=".35" d="M${x1} 34c0 9-1 14-5 19-3 5-8 ${yb - 54} -14 ${yb - 53} 8-4 13-14 13-30z"/>${barba}${arriba}${cinta}${ceja(-1)}${ceja(1)}${ojo(-1)}${ojo(1)}<path d="M${40 - nz} 47q${nz} 2.600 ${nz * 2} 0M41.500 40q1.800 3.500 .6 5.500" fill="none" stroke="${S}" stroke-width="1.300" stroke-linecap="round"/>${boca}${arr}${pecas}</svg>`;
}
const memo = new Map();
/* Cara de un jugador (o de cualquiera con nombre y país). `v` cambia al pulsar «Otra cara» */
function cara(n, pais, edad, c1, c2, v) { const e = edad < 20 ? 18 : edad < 31 ? 25 : edad, k = [n, pais, e, c1, c2, v || 0].join('|'); let s = memo.get(k); if (!s) { if (memo.size > 1500) memo.clear(); s = dibuja(n + '#' + pais + '#' + (v || 0), pais, e, c1, c2); memo.set(k, s); } return s; }
root.Caras = { cara, zona, sinZona: l => l.filter(n => !DE[n]) };
})(typeof window === 'undefined' ? globalThis : window);
