"""Descarga OpenStreetMap, Catastro INSPIRE y ortofoto PNOA de la ZONA de config.py.

Uso:  python tools/mapa/descargar.py
Lo ya descargado se reutiliza: si se corta, vuelve a lanzarlo.
"""
import sys, time
from concurrent.futures import ThreadPoolExecutor
import requests
from config import CRUDO, ZONA, UTM, local_a_lonlat, local_a_utm

MARGEN = 60     # m extra alrededor, para que los bordes salgan completos
S = requests.Session()
S.headers["User-Agent"] = "la-isla-mapa/0.1"

def bajar(url, params, destino, comprobar):
    if destino.exists():
        return "ya estaba"
    destino.parent.mkdir(parents=True, exist_ok=True)
    error = None
    for intento in range(3):
        try:
            r = S.get(url, params=params, timeout=120)
            r.raise_for_status()
            if not comprobar(r):
                raise ValueError("respuesta inesperada: " + r.text[:200])
            destino.write_bytes(r.content)
            return f"{len(r.content) / 1e6:.1f} MB"
        except Exception as e:
            error = e
            time.sleep(3 * 2 ** intento)
    raise RuntimeError(f"{destino.name}: {error}")

def rejilla(paso):
    x0, y0, x1, y1 = ZONA
    for x in range(x0, x1, paso):
        for y in range(y0, y1, paso):
            yield x, y, min(x + paso, x1), min(y + paso, y1)

def tareas():
    # Calles, parques, agua, árboles...: API oficial de OSM (máx. 50.000 nodos por petición)
    for x0, y0, x1, y1 in rejilla(1000):
        esquinas = [local_a_lonlat(x, y) for x in (x0 - MARGEN, x1 + MARGEN) for y in (y0 - MARGEN, y1 + MARGEN)]
        lon, lat = zip(*esquinas)
        yield ("https://api.openstreetmap.org/api/0.6/map",
               {"bbox": f"{min(lon):.6f},{min(lat):.6f},{max(lon):.6f},{max(lat):.6f}"},
               CRUDO / "osm" / f"osm_{x0}_{y0}.osm", lambda r: b"</osm>" in r.content[-50:])
    # Edificios: servicio WFS INSPIRE de Catastro. BuildingPart = plantas; Building = uso y año
    for x0, y0, x1, y1 in rejilla(500):
        esquinas = [local_a_utm(x, y) for x in (x0, x1) for y in (y0, y1)]
        e, n = zip(*esquinas)
        for tipo in ("BuildingPart", "Building"):
            yield ("https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx",
                   {"service": "WFS", "version": "2.0.0", "request": "GetFeature", "typenames": f"bu:{tipo}",
                    "srsname": "urn:ogc:def:crs:EPSG::25829",
                    "bbox": f"{min(e):.0f},{min(n):.0f},{max(e):.0f},{max(n):.0f}"},
                   CRUDO / "catastro" / f"{tipo}_{x0}_{y0}.gml", lambda r: b"FeatureCollection>" in r.content[-200:])
    # Ortofoto PNOA (25 cm/píxel) solo para verificar; no se incluye en el juego
    yield from orto(500)

def orto(paso):
    for x0, y0, x1, y1 in rejilla(paso):
        e0, n0 = local_a_utm(x0, y0); e1, n1 = local_a_utm(x1, y1)
        m = 40 if paso == 500 else 15
        e0, n0 = e0 - m, n0 - m; e1, n1 = e1 + m, n1 + m
        yield ("https://www.ign.es/wms-inspire/pnoa-ma",
               {"service": "WMS", "version": "1.3.0", "request": "GetMap", "layers": "OI.OrthoimageCoverage",
                "styles": "", "crs": UTM, "bbox": f"{e0:.2f},{n0:.2f},{e1:.2f},{n1:.2f}",
                "width": round((e1 - e0) * 4), "height": round((n1 - n0) * 4), "format": "image/jpeg"},
               CRUDO / "pnoa" / f"pnoa_{x0}_{y0}_{e0:.2f}_{n0:.2f}_{e1:.2f}_{n1:.2f}.jpg",
               lambda r: r.content[:2] == b"\xff\xd8")

def main():
    fallos = 0
    with ThreadPoolExecutor(4) as grupo:        # pocas a la vez, por respeto a los servidores
        futuros = [(t[2].name, grupo.submit(bajar, *t)) for t in tareas()]
        for nombre, f in futuros:
            try:
                print(f"{nombre:45s} {f.result()}", flush=True)
            except Exception as e:
                if nombre.startswith("pnoa"):       # el IGN falla a veces con recortes grandes: se pide en cuatro
                    _, tx, ty, *_ = nombre.split("_")
                    trozos = [t for t in orto(250) if 0 <= int(t[2].name.split("_")[1]) - int(tx) < 500 and 0 <= int(t[2].name.split("_")[2]) - int(ty) < 500]
                    try:
                        for t in trozos: bajar(*t)
                        print(f"{nombre:45s} en 4 partes"); continue
                    except Exception as e2: e = e2
                fallos += 1
                print(f"{nombre:45s} FALLO {e}", flush=True)
    sys.exit(1 if fallos else 0)

if __name__ == "__main__":
    main()
