# Liga de las Estrellas 26/27

Mánager de fútbol para Android inspirado en los clásicos españoles de los 90. Funciona sin internet y sin permisos.

**Instalar:** copia `LigaDeLasEstrellas.apk` al móvil, ábrelo y permite «instalar apps desconocidas».
También se juega en el ordenador abriendo `www/index.html`.

| Carpeta | Contenido |
|---|---|
| `www/js/core.js` | Motor: partidos, calendario, fichajes, economía, cantera |
| `www/js/ui.js`, `match.js`, `music.js` | Pantallas, partido en directo, música sintetizada |
| `www/js/data.js`, `escudos.js` | Generados por los scripts de `tools/`: no editar a mano |
| `tools/build_data.py`, `clubes.txt` | Python: crea la base de datos; nombres, colores y estadios editables |
| `tools/recorta_escudos.py` | Python: recorta los escudos del cartel |
| `android/compilar.sh` | Genera el APK sin Android Studio |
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

Terceros: three.js (licencia MIT) y la fuente Michroma (OFL, `www/fonts/OFL-michroma.txt`).
