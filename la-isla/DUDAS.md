# Dudas

Cosas que faltan en las fuentes o que he tenido que decidir. Corrígeme lo que no sea así.

## Decisiones que conviene que revises

- **Relieve**: el juego es plano. Ni OSM ni Catastro dan la cota de las calles y las cuestas de San Fernando son suaves.
- **Alturas**: Catastro da plantas, no metros. Uso 3,5 m para la planta baja y 3 m para cada una de las demás.
- **Coches aparcados**: son atrezo. Se colocan solo donde el ancho real entre fachadas deja sitio; no hay datos de aparcamiento.
- **Fachadas**: el estilo sale del año, el uso y las plantas de Catastro. Colores, balcones, cierros y puertas son inventados, con el aire de fotos libres de Wikimedia Commons; no copian cada casa.
- **Comercios**: los rótulos son genéricos (BAR, FARMACIA…) y su sitio es inventado. No son negocios reales.
- **Farolas, laureles y maceteros** de la Calle Real y las plazas: son adorno, repartidos a ojo. Los árboles de parques sí salen de OSM cuando están.
- **Ayuntamiento**: lleva una fachada noble genérica y 14 m de altura estimada; el modelo propio llega en la fase 6.
- **Puentes y pasos elevados** de la CA-33: de momento van a nivel del suelo; se elevan en las fases 2 y 3.
- **Recintos militares**: solo tapia y volúmenes genéricos; sus calles interiores no se representan.
- **Agua**: en la fase 1 no se puede entrar en ella; nadar llega en la fase 2 con la costa completa.
- **Catastro**: su web de descargas corta la conexión desde mi servidor, así que uso su servicio WFS oficial, con los mismos datos.

## Detectadas al procesar el mapa

_(Esta parte la escribe `procesar.py`; no la edites a mano.)_

### Altura estimada en 11 m, y 14 m el Ayuntamiento (Catastro no da altura de naves; se afinará en la fase 6)

- Ayuntamiento de San Fernando
- Capilla de la Divina Pastora
- Iglesia Mayor de San Pedro y San Pablo
- Iglesia de Jesucristo de los Santos de los Ultimos Días
- Iglesia del Carmen
- Parroquia Vaticana y Castrense de San Francisco
- Real Teatro de Las Cortes
- sin nombre

### Calles de OSM que pisan un edificio de Catastro (se abre un hueco de 4 m; revisar si es pasaje, garaje o error)

- Calle  San Agustín (way/117557325), 11 m en x=-832, y=-807
- Calle Poeta Vicente Alexandre (way/158940421), 50 m en x=-798, y=-328
- Calle San Juan de la Cruz (way/227691645), 73 m en x=-832, y=-807
- sin nombre (way/486657168), 126 m en x=-708, y=-262
- sin nombre (way/486657169), 117 m en x=-656, y=-184
- Calle Matrona Ana Mariscal (way/763174633), 43 m en x=-805, y=-576
- Calle Poeta Vicente Alexandre (way/1416922778), 10 m en x=-826, y=-312
- sin nombre (way/98989187), 19 m en x=-897, y=547
- Calle Pizarro (way/100911529), 102 m en x=-239, y=-438
- Calle Condesa de Morales (way/99379999), 52 m en x=-105, y=398

### Árboles

- OSM solo sitúa 23 árboles; hay 670 más de adorno repartidos por parques y jardines.

### Calles sin nombre en OpenStreetMap (en el juego salen sin rótulo)

- way/53537657 (tertiary, 109 m) en x=-1039, y=-24
- way/53537679 (tertiary, 352 m) en x=-919, y=185
- way/91908970 (tertiary, 229 m) en x=-1010, y=-165
- way/91908975 (tertiary, 55 m) en x=-921, y=-131
- way/91908976 (tertiary, 108 m) en x=-980, y=-76
- way/92502921 (tertiary, 179 m) en x=-938, y=53
- way/92502924 (tertiary, 41 m) en x=-1002, y=10
- way/97641773 (tertiary, 401 m) en x=-938, y=167
- way/97641774 (tertiary, 27 m) en x=-1024, y=-26
- way/97641775 (tertiary, 125 m) en x=-1068, y=-322
- way/97641778 (tertiary, 291 m) en x=-813, y=163
- way/98824541 (tertiary, 177 m) en x=-933, y=-19
- way/99963563 (residential, 194 m) en x=-941, y=-102
- way/99963565 (residential, 52 m) en x=-928, y=-87
- way/99963568 (residential, 143 m) en x=-900, y=-94
- way/100911517 (residential, 29 m) en x=-797, y=-834
- way/100911540 (residential, 116 m) en x=-990, y=-661
- way/115665544 (residential, 57 m) en x=-968, y=-964
- way/115665575 (tertiary_link, 65 m) en x=-1447, y=-910
- way/115665588 (residential, 151 m) en x=-1018, y=-1024
- way/153237735 (tertiary, 48 m) en x=-1015, y=9
- way/158940418 (residential, 43 m) en x=-890, y=-523
- way/158940428 (residential, 90 m) en x=-838, y=-518
- way/170762480 (residential, 418 m) en x=-458, y=-60
- way/170762482 (residential, 82 m) en x=-437, y=-69
- way/227691653 (residential, 130 m) en x=-683, y=-584
- way/227692015 (residential, 72 m) en x=-433, y=-526
- way/231716621 (residential, 78 m) en x=-711, y=-576
- way/256760034 (residential, 33 m) en x=-470, y=-279
- way/256819720 (residential, 118 m) en x=-439, y=-136
- way/274757629 (motorway, 1020 m) en x=-1089, y=-256
- way/274757633 (motorway, 1236 m) en x=-1147, y=-300
- way/274757638 (motorway, 129 m) en x=-1444, y=-699
- way/486657168 (residential, 135 m) en x=-691, y=-243
- way/486657169 (residential, 117 m) en x=-685, y=-219
- way/560101585 (residential, 29 m) en x=-1432, y=-874
- way/563600308 (residential, 86 m) en x=-961, y=-196
- way/563600309 (residential, 57 m) en x=-852, y=-142
- way/563600311 (residential, 24 m) en x=-879, y=-572
- way/762034297 (residential, 121 m) en x=-1035, y=-986
- way/770820380 (residential, 38 m) en x=-901, y=-179
- way/1416926645 (residential, 126 m) en x=-703, y=-672
- way/1446714418 (tertiary, 21 m) en x=-892, y=-155
- way/1446714419 (tertiary, 24 m) en x=-894, y=-159
- way/98824532 (tertiary, 33 m) en x=-664, y=391
- way/98956586 (residential, 130 m) en x=-919, y=425
- way/98959147 (residential, 27 m) en x=-794, y=496
- way/98959151 (residential, 73 m) en x=-842, y=494
- way/229636508 (residential, 25 m) en x=-891, y=497
- way/229638132 (residential, 83 m) en x=-1213, y=517
- way/274757631 (motorway, 62 m) en x=-818, y=255
- way/274757632 (motorway, 157 m) en x=-799, y=255
- way/388185824 (residential, 23 m) en x=-888, y=502
- way/441638137 (tertiary, 32 m) en x=-661, y=399
- way/555928016 (residential, 32 m) en x=-779, y=183
- way/555928017 (residential, 25 m) en x=-774, y=191
- way/555928018 (residential, 202 m) en x=-726, y=281
- way/560101582 (tertiary, 23 m) en x=-678, y=386
- way/560101583 (residential, 120 m) en x=-624, y=309
- way/560101584 (residential, 30 m) en x=-720, y=261
- way/560101587 (tertiary, 20 m) en x=-667, y=397
- way/692634850 (residential, 61 m) en x=-883, y=359
- way/1463074906 (motorway, 254 m) en x=-703, y=436
- way/1463528614 (motorway, 171 m) en x=-764, y=359
- way/98243717 (tertiary, 48 m) en x=324, y=-276
- way/98243726 (tertiary, 49 m) en x=332, y=-279
- way/98599924 (tertiary, 279 m) en x=-33, y=-913
- way/98599928 (tertiary, 309 m) en x=-33, y=-925
- way/170762477 (residential, 138 m) en x=-365, y=-33
- way/227692013 (residential, 26 m) en x=-400, y=-531
- way/256760040 (residential, 37 m) en x=-394, y=-330
- way/565112842 (living_street, 123 m) en x=-270, y=-103
- way/772187766 (residential, 76 m) en x=-148, y=-729
- way/772187767 (residential, 61 m) en x=-123, y=-788
- way/1181400425 (residential, 90 m) en x=432, y=52
- way/1533961447 (tertiary, 40 m) en x=-297, y=56
- way/99277050 (tertiary, 26 m) en x=-281, y=331
- way/108517627 (residential, 302 m) en x=573, y=207
- way/256752241 (tertiary, 81 m) en x=-302, y=70
- way/555129525 (residential, 22 m) en x=-196, y=275
- way/108517597 (residential, 151 m) en x=996, y=503
- way/108517608 (residential, 59 m) en x=977, y=435
- way/108517609 (residential, 23 m) en x=747, y=234
- way/108517611 (residential, 129 m) en x=881, y=501
- way/186192952 (tertiary, 29 m) en x=694, y=475
- way/186192964 (tertiary, 29 m) en x=694, y=470
- way/558627584 (residential, 33 m) en x=714, y=440

### Anchura de calzada

- 782 de 782 tramos no tienen anchura en OSM: se calcula con la distancia real entre fachadas de Catastro, los carriles y el tipo de vía.

### Edificios sin año de construcción en Catastro (estilo por defecto)

- 3
