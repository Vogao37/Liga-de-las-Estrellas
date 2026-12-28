"""Ajustes comunes del mapa. Para ampliar el juego basta con cambiar ZONA."""
from pathlib import Path
from pyproj import Transformer

RAIZ = Path(__file__).resolve().parents[2]      # carpeta la-isla/
CRUDO = RAIZ / "datos" / "crudo"                # descargas originales (no van a git)
SALIDA = RAIZ / "public" / "mapa"               # lo que carga el juego
VERIF = RAIZ / "verificacion"                   # superposición y puntos de control

# Origen de coordenadas del juego: Plaza del Rey (San Fernando).
# 1 unidad del juego = 1 metro real. x = este, y = norte.
LAT0, LON0 = 36.4645, -6.1982
LOCAL = f"+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m +no_defs"
UTM = "EPSG:25829"                              # sistema de Catastro y PNOA en esta zona

TROZO = 250                                     # lado de cada zona de carga (m)
# Fase 1: Calle Real completa y alrededores (x mín, y mín, x máx, y máx), múltiplos de TROZO
ZONA = (-1500, -1000, 1000, 500)

_ll = Transformer.from_crs("EPSG:4326", LOCAL, always_xy=True)
_ll_inv = Transformer.from_crs(LOCAL, "EPSG:4326", always_xy=True)
_utm = Transformer.from_crs(UTM, LOCAL, always_xy=True)
_utm_inv = Transformer.from_crs(LOCAL, UTM, always_xy=True)

def lonlat_a_local(lon, lat): return _ll.transform(lon, lat)
def local_a_lonlat(x, y): return _ll_inv.transform(x, y)
def utm_a_local(e, n): return _utm.transform(e, n)
def local_a_utm(x, y): return _utm_inv.transform(x, y)
