# PC FURGOL

Mánager de fútbol para Android inspirado en los clásicos españoles de los 90. Funciona sin internet y sin permisos.

**En el móvil:** copia `PC-FURGOL.apk`, ábrelo y permite «instalar apps desconocidas». Se instala encima de la versión anterior sin perder las partidas.

**En el ordenador:** `python3 tools/pc.py` crea `PC-FURGOL.html`, un solo archivo con todo dentro. Se abre con doble clic en Chrome o Edge.
Las partidas se guardan en el navegador. También se puede abrir `www/index.html` directamente.

| Carpeta | Contenido |
|---|---|
| `www/js/core.js` | Motor: partidos, calendario, fichajes, economía, cantera |
| `www/js/ui.js`, `match.js`, `music.js` | Pantallas, partido en directo, música |
| `www/js/data.js`, `escudos.js` | Generados por los scripts de `tools/`: no editar a mano |
| `tools/build_data.py`, `clubes.txt` | Python: crea la base de datos; nombres, colores y estadios editables |
| `www/escudos/` | Escudos por índice de club (104×120 px) |
| `android/compilar.sh` | Genera el APK sin Android Studio |
| `tools/pc.py` | Genera la versión de ordenador en un solo archivo |
| `tests/` | `node tests/sim.js` (temporadas completas), `node tests/ui.js`, `node tests/ui_pro.js` |

## Datos
- Ligas y jugadores: `LakshmiKanth11/EA_FC_ANALYSIS` (FC 27, 12-9-2026).
- 1ª RFEF: nombres de `nandounir/con-quien-te-quedas` (nov. 2026); edad y valor de `salimt/football-datasets`
  cuando el jugador aparece allí (algo más de la mitad). Las medias son **estimadas**.
- 2ª RFEF (solo clubes que suben de relleno): plantillas de la 25/26.
- Potencial, sueldos, contratos y cláusulas son inventados por el juego.
- Participantes europeos de la primera temporada: elegidos por nivel, no por la clasificación real.

Proyecto personal sin ánimo de lucro. Los nombres, datos y escudos pertenecen a sus dueños: no publicar en tiendas.
La firma `android/debug.keystore` es de pruebas y su contraseña es pública; sirve para actualizar sin perder partidas.

## Novedades de la versión 2.0

- **Menú principal** de cuatro cuadrantes al estilo de los mánager de los 90 (`www/js/arte.js` dibuja los iconos).
- **Estadios en 3D** que se giran con el dedo. `www/js/estadios.js` tiene una ficha por campo (forma, anfiteatros, techo, fachada, entorno); `estadio3d.js` la convierte en modelo. Los clubes sin ficha usan un modelo genérico según su aforo. Para ver varios: `node tests/galeria.js carpeta "Real Madrid" "Betis"`.
- **Alineación**: el juego muestra el efecto de cada cambio en defensa, medio, ataque y portería, y la compenetración. `node tests/alineacion.js` mide cuánto cambian los resultados según el once.
- **Medias**: suben ▲ o bajan ▼ por décimas tras cada partido según la nota (`rendimiento` en `core.js`).

## Novedades de la versión 3.0

- **Aspecto de los 90** en Alineación, Táctica, Comprar jugador, Clasificación, Final de partido y Remodelación del estadio.
- **Partido**: dorsal y nombre junto a cada ficha, balón que rueda, y avisos con foto de tarjetas, fueras de juego, goles anulados, VAR, penaltis, lesiones y cambios.
- **Fotos**: `tools/fotos.py` las baja de Wikimedia Commons (solo licencias libres) y monta `www/fotos/`. Los créditos se ven en Opciones. Desde la ficha de un jugador se puede poner otra foto, que solo se guarda en el móvil. Las del Real Madrid salen de un cartel del club: no son libres.
- **Disciplina** por competición (`castigo` y `ROJAS` en `core.js`), 30 lesiones de 1 a 36 semanas (`LESIONES`) y pestaña Lesionados.
- **Champions y Europa League** con fase liga de 36 equipos, y Copa con semifinales a doble partido.
- `node tests/normas.js` comprueba sanciones y calendario; `node tests/partido.js`, los avisos en directo.

Terceros: three.js y las banderas de flag-icons (licencia MIT) y la fuente Michroma (OFL, `www/fonts/OFL-michroma.txt`).

## Novedades de la versión 6.1

- Fuera los sobres de cromos y el álbum. Misiones, niveles, logros y récords siguen igual.

## Novedades de la versión 6.0

- **Nuevo nombre e icono:** PC FURGOL.
- **Cada punto del campo cuenta:** en Equipo → Campo, al tocar a un jugador sale su mapa (verde, le favorece; rojo, le perjudica) y una ★ en su mejor sitio.
  Se mueve arrastrándolo o con las flechas, y se ve al momento qué gana y qué pierde el equipo. Dos jugadores muy juntos se estorban, y se pagan las bandas vacías y jugar con un solo central.
- **Mi música** (portada): se añaden canciones propias y se elige si suenan siempre, en los menús o en los partidos. Se guardan solo en el aparato.
- **En el ordenador:** pantalla ancha a dos columnas, teclado (Intro o espacio, flechas, Esc, 1 a 5, F para pantalla completa) y arrastrar canciones o partidas a la ventana.
- **Llevar la partida de un aparato a otro:** botón ⇩ en «Cargar partida» y «Traer partida» en el otro.
- **Arreglado:** el panel «Fuerza del equipo» salía aplastado, y el juego se atascaba si un veterano proponía una idea y se cambiaba la táctica antes de hablar con él.

## Novedades de la versión 5.1

- **Precios al día:** valores de noviembre de 2026 en las cinco grandes ligas y de junio de 2026 en el resto; ya no hereda el precio de otro quien solo comparte con él la fecha de nacimiento y el nombre de pila.
- **Sin repetidos:** 14 jugadores salían en dos plantillas a la vez, casi todos en el primer equipo y en el filial (`dobles` en `core.js`). Se nota al empezar una partida nueva.

## Novedades de la versión 5.0

- **Jugadores con alma** (`www/js/alma.js`): cada uno tiene dos rasgos, confianza, relación con la grada y con la prensa, y siete motivos que explican cómo está («Cómo se siente» en su ficha). Le afectan los minutos, quedarse fuera de la lista, los pitos y ovaciones, los titulares, las promesas, los compañeros y el contrato, y eso cambia su nota, su forma y lo que decide (renovar, pedir irse, dejar correr el contrato). Son reglas del motor, no un modelo de lenguaje, y los rasgos y titulares son inventados.
- **Prensa y rueda de prensa:** crónica con nota y titular tras cada partido, y preguntas con tres respuestas que mueven al vestuario, a la grada y al señalado.
- **Desde la banda:** gritos en la pausa; penaltis a favor y en contra, y tandas, tocando el lado de la portería. Si repites lado, los porteros lo aprenden.
- **Carrera del mánager** (`www/js/retos.js`, pantallas en `carrera.js`): nivel y ventajas, tres misiones a la vez, logros, récords, once de la jornada, jugador del mes y Balón de Oro. No hay compras.
- **Precios de Transfermarkt** (`tools/valores_tm.py` baja los datos y `tools/precios.py` genera `precios.js`): valores del 19-11-2026 en las cinco grandes ligas ([minmaxxxer en Hugging Face](https://huggingface.co/datasets/minmaxxxer/transfermarkt-player-market-values-2026-11), CC BY 4.0), de junio de 2026 en el resto (`dcaribou/transfermarkt-datasets`) y de diciembre de 2026, publicados en prensa, para algunas estrellas. Donde no hay dato reciente se pone al día el de 2025 (`salimt/football-datasets`) o se estima por media, edad y liga. Los clubes piden cerca de ese precio, y en junio la directiva se queda la mitad del beneficio que no inviertas.
- **Caras** para quien no tiene foto (`tools/rostros.py` monta `www/rostros/`): hechas con IA (StyleGAN2 de NVIDIA, pesos de uso no comercial). Son personas que no existen, no retratos. El aspecto se elige por país y nombre y puede no coincidir con el real; en la ficha se cambia por otra o por una foto propia. Los dibujos de `caras.js` quedan de repuesto.

Pruebas: `node tests/v5.js [motor|ui|pen]` y `node tests/mono.js [semilla] [segundos] [club[@liga]]`, que toca botones al azar buscando fallos.

## Novedades de la versión 4.1

- **Cómo mejorar** (menú y Opciones): puesto de cada línea en tu liga y lista de consejos por urgencia, cada uno con su botón. Tras cada partido, «Por qué ha pasado» da los motivos y qué hacer.
- **Dificultad**: fácil, normal o difícil, al empezar o en Opciones. Cambia las ocasiones de gol, la paciencia de la directiva y los precios.
- **Dibujo propio**: en «Campo» (y en la pausa del partido) se arrastra a cada jugador; las zonas se colorean según lo que rinde en ellas. Hay topes por zona para que ningún dibujo sea tramposo.
- **Caras** dibujadas para quien no tiene foto (`www/js/caras.js`), variadas y acordes a cada país. Son inventadas, no retratos. En la ficha, «Otra cara».
- **Banderas** junto a cada nombre: `tools/banderas.js` monta la lámina `www/banderas.webp`.
- De PC Fútbol 6 y 7: torneo de verano, trabajo individual del segundo entrenador, despejes, palmarés de cada jugador y búsqueda por nacionalidad.

Prueba: `node tests/v41.js [motor|ui]`.

## Novedades de la versión 4.0

- **Vida personal** (`www/js/vida.js`): 18 asuntos con respuestas y consecuencias (nostalgia, casa, familia, roces, prensa, representante…), amistades y enemistades, aprendizaje con un veterano, metas para el año y declaraciones tras el partido. Todo es inventado; los temas delicados (llegar tarde, exámenes) solo les pasan a jugadores inventados.
- **Rivales con plan** (`plan`): salen a encerrarse, a presionar o a la contra según el rival, y el informe previo lo cuenta. El estilo propio depende de los jugadores (`perfil`): pase y calidad para el toque, velocidad para la contra. Ninguna táctica gana siempre.
- **Empleados que aconsejan** (`consejos`): cambios, táctica, renovaciones, moral, cantera y tienda, con un botón que lo hace.
- **Alineación:** «Automática» repite el once y toca como mucho a dos (`alineaSuave`). El once completo (`alinea`), también el de los rivales, ya no deja en el banquillo a quien mejoraría un puesto. Lanzadores de penaltis, faltas y córners, y capitán.
- **Fichajes:** encargos al secretario técnico, intercambios, rivales que pujan, cesiones con precio, y contrato con papel prometido, casa, coche y cláusula. Trayectoria de cada jugador en su ficha.
- **Partido:** primas por ganar y modo Resumen, que lo cuenta por escrito en medio minuto.
- **Música:** ocho temas originales. Las partituras están en `music.js` y `node tools/musica.js` las graba en `www/musica/` (necesita Playwright y ffmpeg).
- **Equilibrio:** medias que ya no se inflan, menos cracks gratis, masa social con tope, suplentes que se quejan, sin reventa rápida de jugadores y clubes que piden más a quien le sobra el dinero.

Pruebas: `vida.js`, `asuntos.js`, `manager.js`, `novedades.js [dir]`, `musica.js` y `tema.js`, en `tests/`.

## Novedades de la versión 3.5

- **Seguir:** un solo toque avanza hasta el siguiente partido y lo abre, con un resumen de lo ocurrido entre medias (`jugar` en `ui.js`). Prueba: `node tests/seguir.js [dir] [club]`.

## Novedades de la versión 3.4

- **Puestos:** la alineación marca en rojo a quien juega fuera de su sitio, con su media real ahí. Eso baja también su nota. Con 18 partidos en un puesto, lo aprende.
- **Memoria y carácter:** seis caracteres, forma según las últimas notas, recuerdos, lo que piensa cada jugador y charlas (felicitar, exigir, prometer minutos) con consecuencias. Son reglas del motor (`vive`, `piensa` y `charla` en `core.js`), no un modelo de lenguaje.
- **Lesiones:** a partir de la segunda semana hacen perder media; casi toda se recupera jugando.
- **Cantera:** botón propio en el menú, búsqueda por línea y destino, progreso semanal por décimas, plan de trabajo por juvenil, aviso cuando está listo y vuelta a la cantera hasta los 21 años.

Pruebas: `node tests/memoria.js` y `node tests/vestuario.js [dir]`.

## Novedades de las versiones 3.1 a 3.3
- **Escudos** de 461 de los 510 clubes. Primera y Segunda, de los carteles 26/27; el resto, de los repositorios públicos `luukhopman/football-logos`, `diegosy12/Escudos_Futbol_2025-26`, `juanmaioli/EscudosDeFutbol` y `FCLOGO/fclogo.top`, y dos de Wikimedia Commons. Los que faltan (casi todos de 1ª y 2ª RFEF) usan un escudo dibujado con sus colores.
- **Fotos**: `tools/fotos.py repasa` retira los recortes en los que no hay una cara.
- El aviso de lesión de un jugador propio se ve entero antes de abrir el menú de cambios.
- **Gestión de la plantilla**, cartel de campeón con la copa y rótulo del jugador que lleva el balón, al estilo de PC Fútbol 6.
- **Tu música** (Opciones): se eligen canciones del móvil y suenan en lugar de las del juego. Se guardan solo en el dispositivo.
