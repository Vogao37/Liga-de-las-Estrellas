#!/usr/bin/env python3
"""Recorta los escudos del cartel de LaLiga 26/27 y los guarda en www/js/escudos.js.

Uso: python3 recorta_escudos.py cartel.jpg     (necesita: pip install pillow numpy)
"""
import base64, io, json, sys
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

EQUIPOS = [["Athletic Club", "Atlético de Madrid", "Osasuna", "Alavés", "Elche"],
           ["Barcelona", "Getafe", "Levante", "Rayo Vallecano", "Celta"],
           ["Espanyol", "Betis", "Real Madrid", "Real Sociedad", "Sevilla"],
           ["Valencia", "Villarreal", "Racing de Santander", "Deportivo", "Málaga"]]
# Casillas medidas sobre un cartel de 736x974
COLS = [(26, 148), (165, 286), (302, 421), (438, 566), (582, 705)]
FILAS = [(262, 398), (444, 573), (618, 747), (791, 914)]


def sin_fondo(im):
    """Vuelve transparente el gris que se alcanza desde el borde (los blancos del escudo se conservan)."""
    a = np.asarray(im.convert("RGB")).astype(int)
    h, w, _ = a.shape
    gris = (a.max(2) - a.min(2) < 22) & (a.min(2) > 178) & (a.max(2) < 236)
    fuera = np.zeros((h, w), bool)
    cola = deque((y, x) for y in range(h) for x in range(w) if y in (0, h - 1) or x in (0, w - 1))
    while cola:
        y, x = cola.popleft()
        if 0 <= y < h and 0 <= x < w and not fuera[y, x] and gris[y, x]:
            fuera[y, x] = True
            cola.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    # conserva solo la pieza más grande: así desaparecen las motas sueltas
    vista, mejor = fuera.copy(), []
    for y0, x0 in zip(*np.where(~fuera)):
        if vista[y0, x0]:
            continue
        pieza, cola = [], deque([(y0, x0)])
        vista[y0, x0] = True
        while cola:
            y, x = cola.popleft()
            pieza.append((y, x))
            for v, u in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= v < h and 0 <= u < w and not vista[v, u]:
                    vista[v, u] = True
                    cola.append((v, u))
        mejor = max(mejor, pieza, key=len)
    fuera[:] = True
    fuera[tuple(zip(*mejor))] = False
    return Image.fromarray(np.dstack([a, np.where(fuera, 0, 255)]).astype("uint8"), "RGBA")


def main():
    cartel = Image.open(sys.argv[1])
    ex, ey = cartel.width / 736, cartel.height / 974
    sal = {}
    for (y0, y1), nombres in zip(FILAS, EQUIPOS):
        for (x0, x1), nombre in zip(COLS, nombres):
            e = sin_fondo(cartel.crop((round(x0 * ex), round(y0 * ey), round(x1 * ex), round(y1 * ey))))
            e = e.crop(e.getchannel("A").point(lambda v: 255 if v else 0).getbbox())
            e.thumbnail((120, 138), Image.LANCZOS)
            lienzo = Image.new("RGBA", (120, 138))
            lienzo.paste(e, ((120 - e.width) // 2, (138 - e.height) // 2))
            b = io.BytesIO()
            lienzo.save(b, "WEBP", quality=88)
            sal[nombre] = "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()
    f = Path(__file__).parent.parent / "www/js/escudos.js"
    f.write_text("var ESCUDOS=" + json.dumps(sal, ensure_ascii=False, indent=0) + ";\n", encoding="utf-8")
    print(len(sal), "escudos,", f.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
