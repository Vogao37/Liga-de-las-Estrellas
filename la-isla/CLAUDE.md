# La Isla

Juego 3D de mundo abierto en San Fernando y Cádiz, original (sin marcas ni recursos de GTA), para un Samsung S24. Uso personal.
El usuario sabe algo de Python: explicaciones cortas. Todo en español (código, comentarios y textos).

## Estado

- [x] **Fase 1**: Calle Real y alrededores (2,5 × 1,5 km): mapa real, andar, robar un coche y conducir.
- [x] **Fase 1 ampliada**: fachadas y suelos nuevos, gente, perros, tráfico, clima y agua de Gaviota, teletransporte y GPS en el mapa, peleas, atropellos, armas, vida, daños del coche, 5 misiones y sonido.
- [ ] Fase 2: San Fernando completo (costa, nadar, puentes elevados).
- [ ] Fase 3: CA-33 y Cádiz.
- [ ] Fase 4: policía (5 niveles) y motos. *(Tráfico, peatones y armas: hechos.)*
- [ ] Fase 5: radio, levante y poniente, persecución policial, carrera San Fernando-Cádiz y final en La Caleta. *(GPS, día/noche, sonido y 5 misiones: hechos.)*
- [ ] Fase 6: fachadas, monumentos (lista en el encargo) y rendimiento.

Al acabar cada fase: probar, commit, push y explicar cómo probarla en el móvil. **Parar y esperar** al usuario.

## Órdenes

```
pip install -r tools/mapa/requirements.txt
python tools/mapa/descargar.py     # OSM + Catastro + PNOA → datos/crudo (no va a git)
python tools/mapa/procesar.py      # → public/mapa/*.json y DUDAS.md (~80 s)
python tools/mapa/verificar.py     # → verificacion/, PUNTOS_CONTROL.md y public/mapa/puntos.json
npm install && npm run dev         # desarrollo
npm run build && npm run probar    # compila en jugar/ y pasa las pruebas en tamaño S24
```

## Mapa

- Ampliar la zona = cambiar `ZONA` en `tools/mapa/config.py` (múltiplos de 250 m) y repetir los tres pasos.
- Coordenadas: metros locales, origen en la Plaza del Rey, proyección propia (error de escala despreciable). En Three.js: x = este, z = −norte; ángulos antihorarios desde el este.
- **No inventar calles.** Lo que falte va a `DUDAS.md`: la parte fija se edita en `tools/mapa/dudas_fijas.md`; el resto lo escribe `procesar.py`.
- No usar datos ni imágenes de Google Maps (solo enlaces para que el usuario compare).
- Catastro: la web de descargas corta la conexión desde la nube; se usa el WFS `ovc.catastro.meh.es`. Overpass tampoco responde; se usa la API de OSM (máx. 50.000 nodos por petición).
- Hosts necesarios en el entorno: `api.openstreetmap.org`, `ovc.catastro.meh.es`, `www.ign.es`.
- El IGN falla con algún recorte de 500 m: `descargar.py` lo pide en cuatro.
- Recintos militares: tapia y volúmenes genéricos, sin calles interiores ni acceso.
- La ortofoto solo sirve para verificar; no va dentro del juego.

## Código (`src/`)

- `main.ts` bucle, cámara, menús y pantalla · `nucleo.ts` lo que comparten los módulos · `mundo.ts` zonas de 250 m y fachadas · `texturas.ts` · `gfx.ts` y `clima.ts` cielo, niebla, agua, lluvia y hora · `entorno.ts` árboles, farolas, maceteros.
- `coches.ts` modelos, daños y conducción · `trafico.ts` · `gente.ts` dibujo de personas · `peatones.ts` comportamiento · `perros.ts` · `jugador.ts` · `armas.ts` · `objetos.ts` cosas que se recogen · `efectos.ts` · `sonido.ts`.
- `mapa.ts` minimapa y mapa · `gps.ts` rutas (respeta sentidos en coche) · `misiones.ts` cada misión es una lista de pasos · `entrada.ts` táctil/teclado · `ajustes.ts` calidad y guardado.
- Cada zona es **una sola malla** con un material: las texturas van en un `DataArrayTexture` y el atributo `capa` elige cuál.
- Terreno plano: calzada a 0 m y aceras a 0,12 m. Física sin gravedad; cada objeto pone su altura con `terreno.altura()`.
- Los edificios son huecos en la física (solo paredes): nunca colocar a nadie sin comprobar que está en una calle.
- El relieve (balcones, cornisas, jarrones) va al final del índice de cada malla (`Pluma.fino`) y no se dibuja a más de 110 m.
- Todo material con niebla debe pasar por `parche()` de `gfx.ts` o llevar `fog: false`.
- Coches: máscara aparte (`*_m.webp`): rojo = pintura, verde = cristal.
- Coches aparcados por instancias; con detalle a menos de 45 m y con física a menos de 55 m.
- Calidad automática: regula la nitidez según los fps y, si no basta, quita las sombras.
- Con el móvil en vertical el juego se gira por CSS; usar siempre `local(e)` para las coordenadas del dedo.
- `npm run probar -- pruebas mandos,pelea` pasa solo esas pruebas (nombres al final de `tools/probar.mjs`).
- `window.__isla` es solo para las pruebas (`tools/probar.mjs`).

## Decisiones

- Vive en `la-isla/`, separado de la web de la liga (`index.html` de la raíz, **no tocar**). El repositorio es público.
- `jugar/` es la versión compilada y se sube a git a propósito, para poder publicarla en GitHub Pages sin instalar nada. Recompilar solo al cerrar una fase.
- Material reutilizado de Gaviota (artifact `b50d6c6e-995d-4b4c-b20d-9e75ad0d4a06`): coches, personas, perros, materiales, hojas, cielo, agua y lluvia. Créditos en `public/LICENCIAS.txt`. **No usar sus edificios de `cadiz.json`: son inventados.** Sus monumentos (`js/ciudades/cadiz.js` y `cadiz2.js`) quedan reservados para la fase 3.
- Sonidos de Kenney (CC0); el resto se sintetiza en `sonido.ts`.
- Referencia de fachadas: fotos libres de Wikimedia Commons, no Google Maps. No hay carpeta `/fotos`.
- Versión privada para probar en el móvil: artifact `d837138e-6699-4d5b-9687-fcc7d1a15f64` (contenido de `jugar/` sin `sw.js`, `workbox-*` ni manifest; ahí no se instala ni funciona sin conexión). Actualizarla al cerrar cada fase.
