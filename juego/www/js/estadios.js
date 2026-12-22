/* Modelos 3D de los estadios. Cada ficha describe la forma real del campo; lo no indicado se deduce del aforo.
   r radio de esquina (20 recto · 60 ovalado)   t anfiteatros   esq esquinas: 1 cerradas, 0 abiertas
   h altura relativa [tribuna, preferencia, fondo izq., fondo dcho.]   m separación grada-campo   pista atletismo
   techo 'todo' | [tribuna, preferencia, fondo izq., fondo dcho.] | 0    cub fracción de grada cubierta   ct color techo
   fach tipo de fachada   cf [color1, color2]   panza curvatura de la piel   as colores de los asientos
   torres | mastiles | vigas | arcos | membrana | onda | marcador360   ent entorno: ciudad, mar, monte, campo */
(function (root) {
'use strict';
const F = {
/* --- Primera --- */
'Real Madrid': { r: 30, t: 4, techo: 'todo', cub: .97, ct: '#d9dde1', fach: 'lamas', cf: ['#c9ced3', '#8d949b'], panza: 8, as: ['#1d3f91', '#f2f4f8'], pend: 1.25, marcador360: 1, ent: 'ciudad', torresCiudad: 4 },
'Barcelona': { r: 62, t: 3, h: [1.12, 1, 1, 1], techo: 0, fach: 'terrazas', cf: ['#d8d2c4', '#5c6a78'], as: ['#a50044', '#004d98'], m: 9, ent: 'ciudad' },
'Atlético de Madrid': { r: 58, t: 3, h: [1.2, .95, .98, .98], techo: 'todo', cub: .95, ct: '#f7f8fa', membrana: 1, onda: 7, fach: 'hormigon', cf: ['#b9b4ac', '#8c2430'], as: ['#c8202f', '#f0f0f2', '#1f3a7a'], ent: 'campo' },
'Athletic Club': { r: 24, t: 3, techo: 'todo', cub: .95, ct: '#eef0f2', fach: 'aletas', cf: ['#f5f6f7', '#c9ced4'], as: ['#c41627', '#c41627', '#e9e9ea'], pend: 1.1, ent: 'ria' },
'Valencia': { r: 21, t: 3, techo: [1, 0, 0, 0], cub: .75, ct: '#d5d8da', fach: 'hormigon', cf: ['#e08a2c', '#2a2a2c'], as: ['#ef7d1a', '#ef7d1a', '#1a1a1a'], pend: 1.35, m: 5, ent: 'ciudad' },
'Betis': { r: 22, t: 3, h: [.8, 1.05, 1.05, 1.05], techo: [1, 0, 0, 0], cub: .8, fach: 'hormigon', cf: ['#f3f4f2', '#0a8f4e'], as: ['#0b9c55', '#0b9c55', '#ffffff'], ent: 'ciudad' },
'Sevilla': { r: 34, t: 2, techo: [1, 0, 0, 0], cub: .8, ct: '#e9e9e9', fach: 'paneles', cf: ['#b5121f', '#8f0e19'], as: ['#d4021d', '#d4021d', '#ffffff'], pend: 1.1, ent: 'ciudad' },
'Real Sociedad': { r: 48, t: 2, techo: 'todo', cub: .92, ct: '#e8edf2', fach: 'etfe', cf: ['#5fa6dc', '#d7ebfa'], as: ['#0f5fb4', '#0f5fb4', '#ffffff'], ent: 'monte' },
'Espanyol': { r: 20, t: 2, techo: 'todo', cub: .95, ct: '#eceff2', fach: 'paneles', cf: ['#1585c9', '#f1f4f6'], as: ['#0f7dc2', '#0f7dc2', '#ffffff'], ent: 'campo' },
'Villarreal': { r: 18, t: 2, h: [1.15, 1, .95, .95], techo: 'todo', cub: .92, ct: '#f0e9cf', fach: 'escamas', cf: ['#f6cf1c', '#e2b600'], as: ['#ffe03a', '#ffe03a', '#1f4e8c'], ent: 'pueblo' },
'Celta': { r: 18, t: 2, h: [1.1, 1, .8, .8], esq: 0, techo: 'todo', cub: .92, ct: '#dfe9f0', fach: 'aletas', cf: ['#8fc6ea', '#e8f3fa'], as: ['#74b4e0', '#74b4e0', '#ffffff'], ent: 'ciudad' },
'Deportivo': { r: 20, t: 2, techo: 'todo', cub: .93, ct: '#dfe4e8', fach: 'cristal', cf: ['#e6eaee', '#1b5fae'], as: ['#1c63b7', '#1c63b7', '#ffffff'], torres: 1, ent: 'mar' },
'Málaga': { r: 24, t: 2, h: [1.1, 1.05, .9, .9], techo: [1, 1, 0, 0], cub: .8, ct: '#f0f2f4', fach: 'arcadas', cf: ['#f2f5f7', '#4aa0d8'], as: ['#3f9bd6', '#ffffff'], ent: 'ria' },
'Racing de Santander': { r: 20, t: 2, h: [1.05, 1, 1, 1], techo: [1, 0, 0, 0], cub: .9, ct: '#e6ebe8', fach: 'hormigon', cf: ['#eef1ef', '#127a43'], as: ['#118049', '#118049', '#ffffff'], pend: 1.1, ent: 'mar' },
'Elche': { r: 44, t: 2, h: [1.1, 1.05, .95, .95], techo: [1, 0, 0, 0], cub: .75, ct: '#eef0ee', fach: 'arcadas', cf: ['#efeee8', '#0c7a3e'], as: ['#0c7a3e', '#ffffff'], ent: 'palmeras' },
'Osasuna': { r: 18, t: 2, techo: 'todo', cub: .95, ct: '#3b3e43', fach: 'aletas', cf: ['#c1121f', '#8b0d17'], as: ['#c8102e', '#c8102e', '#14234f'], pend: 1.3, m: 4, ent: 'ciudad' },
'Alavés': { r: 15, t: 2, h: [1.05, 1, .95, .95], techo: 'todo', cub: .95, ct: '#dfe3e8', fach: 'paneles', cf: ['#1a57a8', '#e9edf2'], as: ['#1257a6', '#1257a6', '#ffffff'], ent: 'ciudad' },
'Levante': { r: 20, t: 2, techo: 'todo', cub: .95, ct: '#f3f5f7', membrana: 1, fach: 'paneles', cf: ['#10409a', '#9e1038'], as: ['#0f4fa8', '#a3103a'], ent: 'ciudad' },
'Getafe': { r: 17, t: 1, h: [1.25, 1.1, .85, .85], techo: [1, 0, 0, 0], cub: .85, ct: '#e6e9ee', fach: 'paneles', cf: ['#1b51a4', '#dfe5ee'], as: ['#1a56b0', '#1a56b0', '#ffffff'], ent: 'campo' },
'Rayo Vallecano': { r: 14, t: 1, h: [1.1, 1.05, 1.1, 0], esq: 0, techo: [1, 1, 0, 0], cub: .9, ct: '#d8dbde', fach: 'ladrillo', cf: ['#b5674a', '#e6e2da'], as: ['#e53027', '#ffffff', '#e53027'], m: 4, ent: 'ciudad' },
/* --- Segunda --- */
'Ceuta': { r: 14, t: 1, h: [1.4, 1, .7, .7], esq: 0, techo: [1, 0, 0, 0], as: ['#ffffff', '#1a1a1a'], ent: 'mar' },
'Albacete': { r: 32, t: 1, h: [1.2, 1, .9, .9], techo: [1, 0, 0, 0], fach: 'arcadas', cf: ['#f0eee9', '#a6192e'], as: ['#ffffff', '#c01f34'], ent: 'campo' },
'Burgos': { r: 14, t: 1, h: [1.2, 1.1, .9, .9], esq: 0, techo: 'todo', ct: '#2d2f33', fach: 'paneles', cf: ['#26282c', '#eceded'], as: ['#ffffff', '#1a1a1a'], ent: 'ria' },
'Castellón': { r: 16, t: 1, h: [1.3, 1, .95, .95], techo: [1, 0, 0, 0], fach: 'hormigon', cf: ['#f2f2f0', '#1a1a1a'], as: ['#1d1d1f', '#ffffff'], ent: 'ciudad' },
'Eldense': { r: 14, t: 1, h: [1.4, 1, .5, .5], esq: 0, techo: [1, 0, 0, 0], as: ['#1c3f94', '#c8102e'], ent: 'monte' },
'Leganés': { r: 15, t: 1, h: [1.25, 1.1, .9, .9], esq: 0, techo: [1, 0, 0, 0], fach: 'paneles', cf: ['#f0f2f4', '#1c5fa8'], as: ['#1c63b0', '#ffffff'], ent: 'campo' },
'Tenerife': { r: 18, t: 2, h: [1.1, 1, .95, .95], techo: [1, 0, 0, 0], fach: 'hormigon', cf: ['#eceeef', '#14387f'], as: ['#1a4a9c', '#ffffff'], ent: 'ciudad' },
'Sabadell': { r: 34, t: 1, h: [1.2, 1, .8, .8], techo: [1, 0, 0, 0], fach: 'hormigon', cf: ['#dcdad4', '#1d86c4'], as: ['#1d9ad6', '#ffffff'], ent: 'campo' },
'Celta Fortuna': { r: 14, t: 1, h: [1.3, 1, 0, 0], esq: 0, techo: [1, 0, 0, 0], as: ['#8ac3ee', '#ffffff'], ent: 'monte' },
'Cádiz': { r: 22, t: 2, h: [1.1, 1.05, .95, .95], techo: [1, 0, 0, 0], ct: '#f4f0d8', fach: 'cristal', cf: ['#f0d23a', '#1650a8'], as: ['#fdd116', '#fdd116', '#1650a8'], ent: 'mar' },
'Córdoba': { r: 18, t: 2, h: [1.1, 1.1, .85, .85], techo: [1, 0, 0, 0], fach: 'hormigon', cf: ['#eceee9', '#0b8a42'], as: ['#0b8a42', '#ffffff'], ent: 'ria' },
'FC Andorra': { r: 14, t: 1, h: [1.4, 1, 0, 0], esq: 0, techo: [1, 0, 0, 0], as: ['#1b3f94', '#ffd100'], ent: 'monte' },
'Girona': { r: 14, t: 1, h: [1.2, 1.15, .95, .95], esq: 0, techo: [1, 0, 0, 0], fach: 'andamio', cf: ['#cfd2d6', '#cd2534'], as: ['#cd2534', '#ffffff'], ent: 'monte' },
'Granada': { r: 26, t: 1, h: [1.15, 1.05, 1, 1], techo: [1, 0, 0, 0], fach: 'arcadas', cf: ['#f0ece6', '#b5162a'], as: ['#c8102e', '#ffffff'], ent: 'monte' },
'Real Oviedo': { r: 18, t: 2, techo: 'todo', cub: .95, ct: '#dfe5ec', vigas: '#e8ebef', fach: 'hormigon', cf: ['#e8ebee', '#1a4fa0'], as: ['#1a55ad', '#1a55ad', '#ffffff'], ent: 'monte' },
'Sporting de Gijón': { r: 17, t: 2, techo: 'todo', cub: .95, ct: '#e4e7ea', fach: 'paneles', cf: ['#c5202c', '#2456a5', '#e8b820', '#2d8a4a'], as: ['#d8121b', '#ffffff'], ent: 'ria' },
'Real Valladolid': { r: 30, t: 2, h: [1.15, 1, .95, .95], techo: [1, 0, 0, 0], fach: 'hormigon', cf: ['#dcdcda', '#5d2e8c'], as: ['#6a35a0', '#ffffff'], ent: 'campo' },
'Mallorca': { r: 24, t: 2, h: [1.2, 1.05, .85, .85], techo: [1, 1, 0, 0], ct: '#f1f3f4', fach: 'paneles', cf: ['#eceef0', '#c5141d'], as: ['#d8121b', '#d8121b', '#1a1a1a'], ent: 'campo' },
'Real Sociedad B': { r: 14, t: 1, h: [1.5, 0, 0, 0], esq: 0, techo: [1, 0, 0, 0], as: ['#0f5fb4', '#ffffff'], ent: 'monte' },
'Eibar': { r: 13, t: 1, h: [1.2, 1.1, .9, .9], esq: 0, techo: 'todo', ct: '#2c3140', fach: 'paneles', cf: ['#1b3f94', '#a4123f'], as: ['#a4123f', '#1b3f94'], m: 4, ent: 'monte' },
'Almería': { r: 46, t: 1, h: [1.4, 1.1, .8, .8], techo: [1, 0, 0, 0], cub: .7, fach: 'hormigon', cf: ['#eae6de', '#c5141d'], as: ['#d8121b', '#ffffff'], ent: 'mar' },
'Las Palmas': { r: 42, t: 2, h: [1.25, 1, .95, .95], techo: [1, 0, 0, 0], cub: .7, fach: 'hormigon', cf: ['#e9e7df', '#f2cf14'], as: ['#ffe400', '#1a4fa0'], ent: 'monte' },
/* --- 1ª RFEF --- */
'Real Zaragoza': { r: 34, t: 2, h: [1.1, 1, 1, 1], techo: [1, 1, 0, 0], cub: .6, ct: '#eef0f2', fach: 'hormigon', cf: ['#e6e3dc', '#1c4fa0'], as: ['#1c4fa0', '#ffffff'], ent: 'ciudad' },
'Real Murcia': { r: 40, t: 2, techo: [1, 0, 0, 0], cub: .7, fach: 'hormigon', cf: ['#d9d3c7', '#c5141d'], as: ['#c5141d', '#c5141d', '#ffffff'], ent: 'campo' },
'Hércules': { r: 24, t: 2, h: [1.1, 1.05, 1, 1], techo: [1, 0, 0, 0], cub: .7, fach: 'arcadas', cf: ['#eeeae0', '#23539c'], as: ['#23539c', '#ffffff'], ent: 'monte' },
'Cartagena': { r: 17, t: 1, h: [1.2, 1.05, .95, .95], techo: [1, 0, 0, 0], as: ['#1a1a1a', '#ffffff'], ent: 'campo' },
'Huesca': { r: 14, t: 1, h: [1.25, 1.1, .9, .9], esq: 0, techo: 'todo', ct: '#24305c', fach: 'paneles', cf: ['#1d2a5c', '#b01c33'], as: ['#1d3a80', '#b01c33'], ent: 'monte' },
'Mirandés': { r: 13, t: 1, h: [1.2, 1.1, .85, .85], esq: 0, techo: [1, 1, 0, 0], as: ['#c8102e', '#1a1a1a'], ent: 'campo' },
'Cultural Leonesa': { r: 18, t: 1, h: [1.2, 1.1, .95, .95], techo: 'todo', ct: '#e6e9ec', fach: 'paneles', cf: ['#eef0f1', '#c5141d'], as: ['#d8d9dc', '#c5141d'], ent: 'ria' },
'Racing de Ferrol': { r: 16, t: 1, h: [1.2, 1.1, .9, .9], techo: [1, 1, 0, 0], as: ['#0f7a4c', '#ffffff'], ent: 'mar' },
'Ponferradina': { r: 14, t: 1, h: [1.2, 1.1, .9, .9], esq: 0, techo: [1, 1, 0, 0], as: ['#1f4e9b', '#ffffff'], ent: 'monte' },
'Gimnàstic de Tarragona': { r: 18, t: 1, h: [1.3, 1, .95, .95], techo: [1, 0, 0, 0], as: ['#b5122a', '#ffffff'], ent: 'campo' },
'UD Logroñés': { r: 18, t: 1, h: [1.2, 1.1, 1, 1], techo: [1, 1, 0, 0], as: ['#c5141d', '#ffffff'], ent: 'campo' },
'Lugo': { r: 14, t: 1, h: [1.2, 1.1, .8, .8], esq: 0, techo: [1, 1, 0, 0], as: ['#c5141d', '#ffffff'], ent: 'ria' },
'Pontevedra': { r: 15, t: 1, h: [1.1, 1.1, 1, 1], techo: 'todo', as: ['#8a1c2e', '#1d3a80'], ent: 'ria' },
'Real Madrid Castilla': { r: 14, t: 1, h: [1.6, .8, 0, 0], esq: 0, techo: [1, 1, 0, 0], as: ['#1d3f91', '#ffffff'], ent: 'campo' },
'Mérida': { r: 34, t: 1, h: [1.3, 1, .9, .9], techo: [1, 0, 0, 0], as: ['#1a1a1a', '#ffffff'], ent: 'campo' },
'Real Jaén': { r: 16, t: 1, h: [1.2, 1.1, 1, 1], techo: [1, 0, 0, 0], as: ['#5b2c83', '#ffffff'], ent: 'monte' },
'Extremadura': { r: 16, t: 1, h: [1.3, 1, .9, .9], techo: [1, 0, 0, 0], ent: 'campo' },
'Teruel': { r: 14, t: 1, h: [1.4, .7, 0, 0], esq: 0, techo: [1, 0, 0, 0], pista: 1, ent: 'monte' },
'Bilbao Athletic': { r: 14, t: 1, h: [1.5, 0, .6, 0], esq: 0, techo: [1, 0, 0, 0], arcos: 1, as: ['#c41627', '#ffffff'], ent: 'monte' },
/* --- Inglaterra --- */
'Manchester United': { r: 17, t: 3, h: [.8, 1.25, 1, 1], techo: 'todo', ct: '#e9ebee', vigas: '#ffffff', fach: 'ladrillo', cf: ['#8f3a2c', '#c9d2da'], as: ['#d01f26', '#d01f26', '#ffffff'], ent: 'ciudad' },
'Liverpool': { r: 14, t: 3, h: [1.35, .95, 1.05, 1], esq: .5, techo: 'todo', ct: '#cfd4d8', vigas: '#d8dcdf', fach: 'ladrillo', cf: ['#a04a38', '#c8102e'], as: ['#c8102e'], ent: 'ciudad' },
'Arsenal': { r: 52, t: 3, techo: 'todo', cub: .95, onda: -4, ct: '#eef0f2', fach: 'cristal', cf: ['#c8d2da', '#db0007'], as: ['#db0007'], ent: 'ciudad' },
'Tottenham': { r: 40, t: 4, h: [1, 1, .95, 1.15], techo: 'todo', cub: .95, ct: '#dfe3e7', fach: 'lamas', cf: ['#d6dade', '#7d868f'], panza: 4, as: ['#132257'], ent: 'ciudad' },
'Manchester City': { r: 54, t: 3, h: [1.05, 1.05, 1.1, 1.1], techo: 'todo', onda: 5, ct: '#e9eef2', mastiles: ['#e8ecef', 12], fach: 'terrazas', cf: ['#dfe5e9', '#6cabdd'], as: ['#6cabdd'], ent: 'ciudad' },
'Chelsea': { r: 15, t: 3, h: [1.25, 1.1, .85, .9], techo: 'todo', ct: '#d3d9de', fach: 'ladrillo', cf: ['#b9876a', '#034694'], as: ['#034694'], ent: 'ciudad' },
'Newcastle': { r: 16, t: 3, h: [1.45, .75, 1.4, .75], techo: 'todo', ct: '#eef2f4', vigas: '#ffffff', fach: 'cristal', cf: ['#cfd6da', '#8c969c'], as: ['#3b3f44', '#8d9196'], ent: 'ciudad' },
'West Ham': { r: 60, t: 2, m: 18, techo: 'todo', cub: .9, ct: '#f0f1f2', membrana: 1, vigas: '#ffffff', fach: 'andamio', cf: ['#eceef0', '#7a263a'], as: ['#7a263a', '#ffffff'], ent: 'ciudad' },
'Everton': { r: 16, t: 3, h: [1, 1, 1, 1.15], techo: 'todo', panza: 5, ct: '#6d757c', fach: 'ladrillo', cf: ['#8c4a38', '#7f8a93'], as: ['#003399'], ent: 'mar' },
'Aston Villa': { r: 14, t: 3, esq: 0, techo: 'todo', fach: 'ladrillo', cf: ['#8f3b2f', '#670e36'], as: ['#670e36', '#95bfe5'], ent: 'ciudad' },
'Leeds United': { r: 16, t: 2, h: [.85, 1.45, .95, .95], techo: 'todo', vigas: '#d8dde2', fach: 'ladrillo', cf: ['#8d5a48', '#e8eaee'], as: ['#1d428a', '#ffffff'], ent: 'ciudad' },
'Fulham': { r: 13, t: 2, h: [.65, 1.4, .95, .95], esq: 0, techo: 'todo', fach: 'ladrillo', cf: ['#9b5240', '#e8e6e2'], as: ['#ffffff', '#1a1a1a'], ent: 'ria' },
'Sunderland': { r: 20, t: 2, h: [1.2, 1, 1.2, .95], techo: 'todo', vigas: '#eceef0', fach: 'cristal', cf: ['#d5dade', '#d8202c'], as: ['#d8202c'], ent: 'ria' },
/* --- Italia --- */
'Milan': { r: 18, t: 3, techo: 'todo', cub: .97, ct: '#cfc9bd', vigas: '#b3261e', vigasG: 1, fach: 'rampas', cf: ['#cbc4b6', '#8f897d'], torres: 4, pend: 1.25, as: ['#c02a2a', '#e0852a', '#2b8a4a', '#2b5fb0'], ent: 'campo' },
'Roma': { r: 60, t: 2, pista: 1, techo: 'todo', cub: .9, ct: '#f8f8f6', membrana: 1, vigas: '#f0f0ee', fach: 'terrazas', cf: ['#e8e4da', '#9d968a'], as: ['#5a92c8', '#5a92c8', '#d9dde0'], pend: .8, ent: 'monte' },
'Juventus': { r: 34, t: 2, techo: 'todo', cub: .95, onda: 4, ct: '#eceff1', mastiles: ['#f2f3f4', 4], fach: 'escamas', cf: ['#dfe2e5', '#7f868c'], as: ['#ffffff', '#1a1a1a'], ent: 'campo' },
'Napoli': { r: 58, t: 2, pista: 1, techo: 'todo', cub: .85, ct: '#cfd6da', vigas: '#9aa6ad', fach: 'terrazas', cf: ['#c9c4ba', '#77808a'], as: ['#12a0d7'], ent: 'ciudad' },
'Fiorentina': { r: 44, t: 1, m: 14, h: [1.2, .95, 1, 1], techo: [1, 0, 0, 0], cub: .7, fach: 'terrazas', cf: ['#e6e0d3', '#592c82'], as: ['#592c82', '#592c82', '#ffffff'], obelisco: 1, ent: 'monte' },
'Genoa': { r: 13, t: 2, techo: 'todo', cub: .9, ct: '#b9b2a8', vigas: '#d9d4cb', torres: 4, torreCuadrada: 1, fach: 'ladrillo', cf: ['#a8402f', '#8f3324'], as: ['#1c4f9c', '#c4232f'], pend: 1.2, ent: 'monte' },
/* --- Alemania --- */
'Bayern Múnich': { r: 44, t: 3, techo: 'todo', cub: .95, ct: '#f3f4f5', fach: 'rombos', cf: ['#e3202f', '#f6f1f2'], panza: 9, as: ['#c9ccd0', '#dc052d'], ent: 'campo' },
'Borussia Dortmund': { r: 17, t: 2, h: [1, 1, 1, 1.25], techo: 'todo', cub: .97, ct: '#3b3e42', mastiles: ['#fde100', 8], fach: 'andamio', cf: ['#d9dbdc', '#fde100'], as: ['#fde100', '#fde100', '#1a1a1a'], pend: 1.2, ent: 'ciudad' },
'Hertha BSC': { r: 60, t: 2, pista: 1, techo: 'todo', cub: .92, ct: '#eef0ef', membrana: 1, fach: 'columnas', cf: ['#cdc3ae', '#8f866f'], as: ['#b9bcbf'], pend: .75, ent: 'campo' },
'Schalke 04': { r: 34, t: 2, techo: 'todo', cub: 1, ct: '#e9ecee', membrana: 1, fach: 'cristal', cf: ['#b8c8d6', '#004d9d'], as: ['#004d9d'], ent: 'campo' },
'Colonia': { r: 15, t: 2, techo: 'todo', cub: .97, ct: '#d8dcdf', torres: 4, torreLuz: 1, fach: 'cristal', cf: ['#cfd5d9', '#8a9399'], as: ['#ed1c24', '#ffffff'], ent: 'campo' },
'Eintracht Frankfurt': { r: 30, t: 2, techo: 'todo', cub: .97, ct: '#eceef0', membrana: 1, fach: 'cristal', cf: ['#c5ccd1', '#e1000f'], as: ['#1a1a1a', '#e1000f'], ent: 'campo' },
'Stuttgart': { r: 58, t: 2, techo: 'todo', cub: .97, ct: '#f7f5ee', membrana: 1, onda: 3, fach: 'hormigon', cf: ['#dcdcd8', '#e32219'], as: ['#e32219', '#ffffff'], ent: 'ciudad' },
/* --- Francia, Portugal, resto de Europa --- */
'Paris Saint-Germain': { r: 46, t: 2, techo: 'todo', cub: .95, ct: '#d6d2c8', fach: 'costillas', cf: ['#cfc9bc', '#8b867b'], as: ['#0a2f5c', '#0a2f5c', '#c4222f'], ent: 'ciudad' },
'Olympique de Marsella': { r: 40, t: 2, h: [1.15, 1.1, .95, .95], techo: 'todo', cub: 1, onda: 9, ct: '#f8fafb', membrana: 1, fach: 'etfe', cf: ['#eef2f5', '#cfdde6'], panza: 5, as: ['#ffffff', '#2faee0'], ent: 'ciudad' },
'Olympique de Lyon': { r: 40, t: 3, techo: 'todo', cub: 1, ct: '#f4f5f6', membrana: 1, vuelo: 8, fach: 'columnas', cf: ['#e3e6e8', '#8d959b'], as: ['#ffffff', '#1a3f8f', '#da001a'], ent: 'campo' },
'Lille': { r: 40, t: 3, techo: 'todo', cub: 1, ct: '#cfd6db', fach: 'etfe', cf: ['#aebfcd', '#e4ecf2'], panza: 4, as: ['#c81e2a', '#8f9aa3'], ent: 'campo' },
'Niza': { r: 34, t: 3, techo: 'todo', cub: .95, onda: 6, ct: '#eef3f5', fach: 'escamas', cf: ['#d5e0e6', '#9db3be'], panza: 5, as: ['#cd2034', '#1a1a1a'], ent: 'monte' },
'Mónaco': { r: 20, t: 1, h: [1.1, 1, .9, .9], pista: 1, techo: 'todo', ct: '#e8e2d4', fach: 'arcadas', cf: ['#e6d9bf', '#c9b48e'], as: ['#f2c430', '#e63031'], ent: 'mar' },
'Lens': { r: 14, t: 2, esq: 0, techo: 'todo', cub: .95, vigas: '#d9dde0', fach: 'cristal', cf: ['#d6dadd', '#c4232f'], as: ['#ec1c24', '#fff200'], ent: 'ciudad' },
'Benfica': { r: 40, t: 3, techo: 'todo', cub: .9, onda: 6, ct: '#f4f6f7', arcos: 4, colorArco: '#d6202b', fach: 'terrazas', cf: ['#e9ebec', '#c9222d'], as: ['#e02129'], ent: 'ciudad' },
'Oporto': { r: 26, t: 2, h: [1.15, 1.15, .8, .8], techo: 'todo', cub: .92, onda: 5, ct: '#e6edf2', membrana: 1, fach: 'cristal', cf: ['#dbe3e8', '#00428c'], as: ['#1a5bab', '#ffffff'], ent: 'ciudad' },
'Sporting de Portugal': { r: 38, t: 2, techo: 'todo', cub: .95, ct: '#e8ebea', mastiles: ['#f1c61b', 16], fach: 'paneles', cf: ['#0b7a4c', '#f1c61b', '#e6e9ea'], as: ['#0b8450', '#f1c61b', '#ffffff'], ent: 'ciudad' },
'Sporting de Braga': { r: 13, t: 2, h: [1.4, 1.4, 0, 0], esq: 0, techo: [1, 1, 0, 0], cub: .85, ct: '#c9c7c1', fach: 'hormigon', cf: ['#bdb9b0', '#8f8b83'], as: ['#c9ccd0'], cantera: 1, cables: 1, ent: 'monte' },
'Ajax': { r: 44, t: 2, techo: 'todo', cub: 1, ct: '#e3e8eb', arcos: 2, colorArco: '#eceff1', fach: 'cristal', cf: ['#c6d0d6', '#8b979f'], panza: 4, as: ['#d2122e', '#ffffff'], ent: 'ciudad' },
'Feyenoord': { r: 40, t: 2, techo: 'todo', cub: .85, ct: '#c9cdd0', fach: 'andamio', cf: ['#dfe2e4', '#7c858b'], as: ['#9b9fa3', '#ed1c24'], ent: 'ria' },
'PSV Eindhoven': { r: 16, t: 2, techo: 'todo', torres: 4, fach: 'paneles', cf: ['#dfe1e3', '#ed1c24'], as: ['#ed1c24', '#ffffff'], ent: 'ciudad' },
'Celtic': { r: 16, t: 2, h: [.7, 1.2, 1.2, 1.2], techo: 'todo', vigas: '#ffffff', fach: 'cristal', cf: ['#dfe5e1', '#0b8a42'], as: ['#0b8a42'], ent: 'ciudad' },
'Rangers': { r: 14, t: 3, h: [1.1, 1, 1, 1], techo: 'todo', fach: 'ladrillo', cf: ['#963d2c', '#c7a27c'], as: ['#1b458f'], ent: 'ciudad' },
'Galatasaray': { r: 40, t: 3, techo: 'todo', cub: .97, ct: '#dfe2e4', fach: 'lamas', cf: ['#cfd3d6', '#a90432'], panza: 4, as: ['#a90432', '#fdb912'], ent: 'ciudad' },
'Fenerbahçe': { r: 15, t: 2, techo: 'todo', torres: 4, vigas: '#eceef0', fach: 'cristal', cf: ['#dde2e6', '#163962'], as: ['#163962', '#ffed00'], ent: 'ciudad' },
'Beşiktaş': { r: 34, t: 2, techo: 'todo', cub: .95, ct: '#f3f4f4', membrana: 1, fach: 'columnas', cf: ['#dcdedd', '#9ea3a4'], as: ['#1a1a1a', '#d9dadb'], ent: 'mar' },
/* --- América --- */
'Boca Juniors': { r: 15, t: 3, h: [.42, 1.15, 1.15, 1.15], m: 3, pend: 1.55, techo: 0, fach: 'paneles', cf: ['#fcb514', '#0b3d91'], as: ['#0b3d91', '#fcb514'], ent: 'ciudad' },
'River Plate': { r: 60, t: 3, m: 8, techo: 0, fach: 'terrazas', cf: ['#eceae5', '#d8202c'], as: ['#d8dadd', '#e2001a'], ent: 'ciudad' },
'Racing Club': { r: 62, t: 2, m: 10, techo: 'todo', cub: .8, ct: '#dfe6ea', fach: 'hormigon', cf: ['#75c5f0', '#ffffff'], as: ['#75c5f0', '#ffffff'], ent: 'ciudad' },
'América': { r: 50, t: 3, techo: 'todo', cub: .85, ct: '#dcdcd6', fach: 'columnas', cf: ['#cfc9bc', '#8f8a7e'], as: ['#d8202c', '#e8902a', '#ffe400'], ent: 'ciudad' },
'Guadalajara (Chivas)': { r: 52, t: 2, techo: 'todo', cub: .95, ct: '#f5f6f6', membrana: 1, vuelo: 14, fach: 'talud', cf: ['#5d8a45', '#4b7437'], as: ['#d8121b', '#ffffff'], ent: 'campo' }
};
['Inter', 'Lazio', 'Sampdoria'].forEach((n, i) => { F[n] = Object.assign({}, F[['Milan', 'Roma', 'Genoa'][i]]); });

function semilla(t) { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
/* Completa la ficha de un club; `real` indica si está documentada a mano */
function ficha(c, aforo) {
  const r = semilla(c.n), d = F[c.n] || {}, chico = aforo < 9000, medio = aforo < 24000;
  const g = { r: chico ? 14 : medio ? 16 + r() * 14 : 20 + r() * 24, t: aforo > 42000 ? 3 : aforo > 15000 ? 2 : 1, esq: chico ? 0 : medio ? +(r() > .4) : 1, h: chico ? [1.45, r() > .3 ? 1 : .6, r() > .5 ? .6 : 0, r() > .5 ? .6 : 0] : [1.2, 1.05, .9, .9], m: 6, techo: chico ? [1, 0, 0, 0] : r() > (medio ? .55 : .35) ? 'todo' : [1, 1, 0, 0], cub: .88, ct: '#dfe3e7', fach: ['hormigon', 'paneles', 'cristal', 'ladrillo', 'arcadas'][Math.floor(r() * 5)], cf: ['#e4e4e0', c.c1], as: [c.c1, c.c1, c.c2], pend: 1, panza: 0, ent: ['campo', 'ciudad', 'campo', 'monte'][Math.floor(r() * 4)] };
  return Object.assign(g, d, { real: !!F[c.n] });
}
root.Estadios = { ficha, F, semilla };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.Estadios;
