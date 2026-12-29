"""Convierte los datos crudos en los ficheros del juego (public/mapa) y anota lo dudoso.

Uso:  python tools/mapa/procesar.py
Entrada: datos/crudo (creada por descargar.py). Todo se calcula en metros locales.
"""
import json, math, random, re
from collections import Counter, defaultdict
import numpy as np
import mapbox_earcut
from lxml import etree
from shapely.ops import nearest_points
from shapely import STRtree, make_valid, prepare, set_precision
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely import union_all
from shapely.ops import polygonize
from config import CRUDO, SALIDA, VERIF, TROZO, ZONA, lonlat_a_local, utm_a_local

X0, Y0, X1, Y1 = ZONA
ZONA_P = box(*ZONA)
AMPLIA = ZONA_P.buffer(60, join_style="mitre")

# Tipos de vía por los que se puede conducir: (carriles si es de doble sentido, ancho de carril)
RODADO = {"motorway": (2, 3.5), "motorway_link": (1, 4.0), "trunk": (2, 3.5), "trunk_link": (1, 4.0),
          "primary": (2, 3.4), "primary_link": (1, 3.8), "secondary": (2, 3.3), "secondary_link": (1, 3.8),
          "tertiary": (2, 3.2), "tertiary_link": (1, 3.6), "unclassified": (2, 3.0), "residential": (2, 3.0),
          "living_street": (2, 2.8), "service": (2, 2.4), "busway": (1, 3.5)}
PRINCIPAL = {"motorway", "motorway_link", "trunk", "trunk_link", "primary", "secondary", "tertiary", "primary_link",
             "secondary_link", "tertiary_link"}
A_PIE = {"pedestrian": 6.0, "footway": 2.0, "path": 1.6, "steps": 2.0, "cycleway": 2.2, "track": 2.8}

dudas = defaultdict(list)
unary_union = lambda g, grid_size=None: union_all(g if isinstance(g, list) else [g], grid_size=grid_size)

# ---------------------------------------------------------------- lectura
def leer_osm():
    nodos, vias, rels = {}, {}, {}
    for f in sorted((CRUDO / "osm").glob("*.osm")):
        raiz = etree.parse(str(f)).getroot()
        tags = lambda e: {t.get("k"): t.get("v") for t in e.iterfind("tag")}
        for n in raiz.iterfind("node"):
            nodos[n.get("id")] = (float(n.get("lon")), float(n.get("lat")), tags(n))
        for w in raiz.iterfind("way"):
            vias[w.get("id")] = (tags(w), [x.get("ref") for x in w.iterfind("nd")])
        for r in raiz.iterfind("relation"):
            rels[r.get("id")] = (tags(r), [(m.get("type"), m.get("ref"), m.get("role")) for m in r.iterfind("member")])
    ids = list(nodos)
    xs, ys = lonlat_a_local([nodos[i][0] for i in ids], [nodos[i][1] for i in ids])
    pos = {i: (x, y) for i, x, y in zip(ids, xs, ys)}
    return {i: n[2] for i, n in nodos.items()}, pos, vias, rels

def leer_catastro():
    """Devuelve [(refcat, plantas, polígono)] y {refcat: (uso, año, estado)}."""
    ns = lambda e: etree.QName(e).localname
    def anillo(e):
        v = np.array(e.text.split(), float).reshape(-1, 2)
        x, y = utm_a_local(v[:, 0], v[:, 1])
        return list(zip(x, y))
    partes, info = {}, {}
    for f in sorted((CRUDO / "catastro").glob("*.gml")):
        es_parte = f.name.startswith("BuildingPart")
        for m in etree.parse(str(f)).getroot():
            for b in m:
                if not isinstance(b.tag, str) or ns(b) not in ("Building", "BuildingPart"):
                    continue
                ident = next(e.text for e in b.iter() if isinstance(e.tag, str) and ns(e) == "localId")
                campos = defaultdict(list)
                for e in b.iter():
                    if isinstance(e.tag, str):
                        campos[ns(e)].append(e)
                if not es_parte:
                    uso = next((e.text for e in campos["currentUse"] if e.text), None)
                    fin = next((e.text for e in campos["end"] if e.text), None) or \
                          next((e.text for e in campos["beginning"] if e.text), None)
                    est = next((e.text for e in campos["conditionOfConstruction"] if e.text), "")
                    info[ident] = (uso.split("_")[-1] if uso else None, int(fin[:4]) if fin else None, est)
                    continue
                if ident in partes:
                    continue
                n = next((int(e.text) for e in campos["numberOfFloorsAboveGround"] if e.text), None)
                trozos = []
                for parche in campos["PolygonPatch"] + campos["Polygon"]:
                    ext, huecos = None, []
                    for lado in parche:
                        a = [anillo(p) for p in lado.iter() if isinstance(p.tag, str) and ns(p) == "posList"]
                        if ns(lado) == "exterior": ext = a[0]
                        elif ns(lado) == "interior": huecos += a
                    if ext and len(ext) > 3:
                        trozos.append(make_valid(Polygon(ext, [h for h in huecos if len(h) > 3])))
                if trozos:
                    partes[ident] = (ident.split("_")[0], n, unary_union(trozos))
    return list(partes.values()), info

def poligonos(g):
    """Aplana cualquier geometría a una lista de polígonos."""
    if g.is_empty: return []
    if g.geom_type == "Polygon": return [g]
    return [p for h in getattr(g, "geoms", []) for p in poligonos(h)]

def limpio(g):
    """Solo polígonos válidos, redondeados al centímetro (evita fallos numéricos)."""
    g = set_precision(make_valid(g), .01)
    return unary_union(poligonos(g), grid_size=.01) if not g.is_empty else Polygon()

def lineas(g):
    if g.is_empty: return []
    if g.geom_type in ("LineString", "LinearRing"): return [g]
    return [l for h in getattr(g, "geoms", []) for l in lineas(h)]

print("Leyendo datos…")
ntags, pos, vias, rels = leer_osm()
partes, info = leer_catastro()

def areas(prueba):
    """Polígonos de OSM (vías cerradas y multipolígonos) cuyas etiquetas cumplen `prueba`."""
    sal = []
    for i, (t, n) in vias.items():
        if prueba(t) and len(n) > 3 and n[0] == n[-1] and all(k in pos for k in n):
            sal.append((t, make_valid(Polygon([pos[k] for k in n])), "way/" + i))
    for i, (t, m) in rels.items():
        if t.get("type") == "multipolygon" and prueba(t):
            faltan = [r for tipo, r, _ in m if tipo == "way" and r not in vias]
            if faltan:
                dudas["Áreas de OSM incompletas en la zona descargada (no dibujadas)"].append(
                    f"relation/{i} {t.get('name', '')}: faltan {len(faltan)} vías")
                continue
            def une(rol):
                ls = [LineString([pos[k] for k in vias[r][1]]) for tipo, r, ro in m if tipo == "way" and (ro == "inner") == rol]
                return unary_union(list(polygonize(unary_union(ls)))) if ls else Polygon()
            sal.append((t, make_valid(une(False).difference(une(True))), "relation/" + i))
    return [(t, p, i) for t, p, i in sal if p.intersects(AMPLIA)]

# ---------------------------------------------------------------- recintos militares
militares = unary_union([p for t, p, _ in areas(lambda t: t.get("landuse") == "military")] or [Polygon()])
prepare(militares)

# ---------------------------------------------------------------- edificios (Catastro)
print("Edificios…")
# Pasajes: donde una calle real atraviesa un edificio se deja un hueco de 4 m para que no quede cortada
pasajes = []
for wid, (t, ids) in vias.items():
    if t.get("highway") in RODADO and t["highway"] != "service" and t.get("tunnel") != "yes" and t.get("area") != "yes":
        q = [pos[i] for i in ids if i in pos]
        if len(q) > 1: pasajes.append(LineString(q).buffer(2, cap_style="flat"))
arbol_pasajes = STRtree(pasajes)
por_ref = defaultdict(list)
sin_plantas = 0
for ref, n, g in partes:
    if not g.intersects(AMPLIA) or n == 0:      # 0 plantas = solo sótano, patio o piscina
        continue
    if n is None:
        sin_plantas += 1; n = 1
    por_ref[ref, n].append(g)

edif = []       # dict: g, n, ref
for (ref, n), gs in por_ref.items():
    for p in poligonos(unary_union(gs).buffer(0.02, join_style="mitre").buffer(-0.02, join_style="mitre").simplify(0.12)):
        cruza = [pasajes[i] for i in arbol_pasajes.query(p, "intersects")]
        for q in poligonos(limpio(p.difference(unary_union(cruza)))) if cruza else [p]:
            if q.area > 3: edif.append({"g": q, "n": n, "ref": ref})
if sin_plantas:
    dudas["Edificios de Catastro sin número de plantas (puestos a 1)"].append(str(sin_plantas))

# Iglesias y similares: Catastro cuenta 1-2 plantas aunque la nave sea alta
altos = [(t, p) for t, p, _ in areas(lambda t: t.get("building") in ("church", "cathedral", "chapel")
         or t.get("amenity") in ("place_of_worship", "theatre", "townhall"))]
for e in edif:
    uso, anyo, _ = info.get(e["ref"], (None, None, ""))
    n = e["n"]
    c = e["g"].representative_point()
    e["mil"] = militares.contains(c)
    e["alto"] = 0
    if n >= 4: estilo = 2                                                  # bloque moderno
    elif uso in ("industrial", "agriculture") or (uso in ("publicServices", "office") and (anyo or 0) > 1940): estilo = 3
    elif anyo and anyo <= 1940: estilo = 0                                 # casco antiguo
    else: estilo = 1                                                       # casa blanca
    if e["mil"]: estilo = 3
    for t, p in altos:
        if p.contains(c) and (n <= 3 or t.get("amenity") == "townhall") and e["g"].area > 120 and not e["mil"]:
            try: h = float(t.get("height", ""))
            except ValueError: h = 0
            e["alto"] = h or (14 if t.get("amenity") == "townhall" else 11)
            estilo = 0
            if not h:
                dudas["Altura estimada en 11 m, y 14 m el Ayuntamiento (Catastro no da altura de naves; se afinará en la fase 6)"].append(t.get("name", "sin nombre"))
    e["estilo"] = estilo
    e["anyo"] = anyo
for k in list(dudas): dudas[k] = sorted(set(dudas[k]))

arbol = STRtree([e["g"] for e in edif])
geo = [e["g"] for e in edif]
original = limpio(unary_union([g for _, n, g in partes if n != 0 and g.intersects(AMPLIA)]))
prepare(original)
union_edif = limpio(unary_union(geo, grid_size=.01))

def libre(p, dx, dy, maximo=16):
    """Distancia desde p hasta la primera fachada en la dirección dada (None = abierto)."""
    rayo = LineString([p, (p[0] + dx * maximo, p[1] + dy * maximo)])
    d = [rayo.intersection(geo[i]).distance(Point(p)) for i in arbol.query(rayo, "intersects")]
    return min(d) if d else None

# ---------------------------------------------------------------- calles
print("Calles…")
calles, rodadas, peatonal, paseo, bici = [], [], [], [], []
uso_nodo = Counter()
tapadas = []
def trocear(ids):
    """Parte una vía en tramos con nodos conocidos y cerca de la zona."""
    tramo = []
    for i in ids:
        if i in pos and AMPLIA.contains(Point(pos[i])): tramo.append(i)
        else:
            if len(tramo) > 1: yield tramo
            tramo = []
    if len(tramo) > 1: yield tramo

for wid, (t, ids) in vias.items():
    h = t.get("highway")
    if h not in RODADO and h not in A_PIE: continue
    if t.get("tunnel") == "yes" or t.get("area") == "yes" or t.get("indoor") == "yes": continue
    for tramo in trocear(ids):
        ls = LineString([pos[i] for i in tramo])
        if militares.intersection(ls).length > 0.5 * ls.length: continue   # interior militar: no se representa
        # ancho libre real entre fachadas (Catastro), medido cada 8 m
        anchos, lados = [], []
        for d in np.arange(4, max(ls.length, 5), 8):
            a, b = ls.interpolate(d - 1), ls.interpolate(d + 1)
            L = math.hypot(b.x - a.x, b.y - a.y) or 1
            nx, ny = -(b.y - a.y) / L, (b.x - a.x) / L
            c = ls.interpolate(d).coords[0]
            i, dr = libre(c, nx, ny), libre(c, -nx, -ny)
            if i is not None and dr is not None and i > 0.3 and dr > 0.3: anchos.append(i + dr); lados.append(min(i, dr))
        W = float(np.median(anchos)) if len(anchos) >= max(1, ls.length / 8 * 0.4) else None
        cerca = float(np.percentile(lados, 20)) if W else None
        sentido = {"yes": 1, "1": 1, "true": 1, "-1": -1}.get(t.get("oneway"), 0)
        if t.get("junction") in ("roundabout", "circular") or h == "motorway": sentido = sentido or 1
        c = {"id": wid, "h": h, "n": t.get("name", ""), "o": sentido, "nodos": tramo, "ls": ls, "p": 0, "W": W, "t": t}
        if h in RODADO:
            carr, ac = RODADO[h]
            if sentido and h not in ("motorway",): carr = 1
            try: carr = int(t["lanes"])
            except (KeyError, ValueError): pass
            ancho = carr * ac + (0.6 if carr == 1 and h != "service" else 0)
            if t.get("service") == "parking_aisle": ancho = 5
            aparca = h in ("residential", "living_street", "unclassified", "tertiary") and t.get("junction") != "roundabout" and ls.length > 25
            if W:
                hueco = W - 2 * 1.3 - ancho                                # lo que sobra tras dos aceras de 1,3 m
                if aparca and "bridge" not in t: c["p"] = 2 if hueco >= 4.6 else 1 if hueco >= 2.1 else 0
                ancho = max(2.7, min(ancho + 2.1 * c["p"], W - 2 * 0.9, 2 * cerca - 0.8))
                if ancho < carr * 2.4: c["p"] = 0
            elif aparca and h == "residential": c["p"] = 1; ancho += 2.1
            try: ancho = float(re.sub(r"[^\d.]", "", t["width"]))
            except (KeyError, ValueError): pass
            c["w"] = round(ancho, 1); c["v"] = 1; c["carr"] = carr
            rodadas.append(c)
            for i in tramo: uso_nodo[i] += 1
            for i in (tramo[0], tramo[-1]): uso_nodo[i] += 0
            roto = ls.intersection(original) if h != "service" else LineString()
            if roto.length > 1.5:
                m = roto.representative_point()
                tapadas.append((t.get("name") or "sin nombre", wid, m, roto.length))
        else:
            c["w"] = round(min(W + 1.5, 18) if (h == "pedestrian" and W) else A_PIE[h], 1); c["v"] = 0; c["carr"] = 0
            (peatonal if h == "pedestrian" else bici if h == "cycleway" else paseo).append(c)
        calles.append(c)

for nombre, wid, m, largo in tapadas:
    dudas["Calles de OSM que pisan un edificio de Catastro (se abre un hueco de 4 m; revisar si es pasaje, garaje o error)"].append(
        f"{nombre} (way/{wid}), {largo:.0f} m en x={m.x:.0f}, y={m.y:.0f}")

buf = lambda c, extra=0, cap="round": c["ls"].buffer(c["w"] / 2 + extra, cap_style=cap, join_style="round", quad_segs=4)
paso = unary_union([c["ls"].buffer(1.5, cap_style="flat") for c in rodadas if c["h"] != "service"] or [Polygon()])     # nunca se tapa una calle real
aparcamientos = unary_union([p for t, p, _ in areas(lambda t: t.get("amenity") == "parking" and t.get("parking", "surface") in ("surface", "street_side", "lane"))] or [Polygon()])
calzada_bruta = unary_union([buf(c) for c in rodadas])
calzada_bruta = calzada_bruta.buffer(1.6, quad_segs=3).buffer(-1.6, quad_segs=3)        # redondea esquinas de los cruces
calzada = unary_union([calzada_bruta, aparcamientos]).difference(union_edif.buffer(0.7, join_style="mitre")).union(paso)
calzada = calzada.difference(militares).buffer(-0.15).buffer(0.15, quad_segs=2).simplify(0.06)

# ---------------------------------------------------------------- suelo por capas (cada una tapa a las siguientes)
print("Suelo…")
def capa(prueba): return unary_union([p for t, p, _ in areas(prueba)] or [Polygon()])
def agua():
    a = capa(lambda t: t.get("natural") == "water" or t.get("landuse") in ("basin", "salt_pond") or t.get("waterway") == "riverbank")
    # costa: el mar queda a la derecha del sentido de la vía
    costa = [LineString([pos[i] for i in n if i in pos]) for t, n in vias.values() if t.get("natural") == "coastline" and sum(i in pos for i in n) > 1]
    costa = [c for c in costa if c.intersects(ZONA_P)]
    if costa:
        trozos = polygonize(unary_union(costa + [LineString(AMPLIA.exterior.coords)]))
        for p in trozos:
            r = p.representative_point()
            c = min(costa, key=r.distance); d = c.project(r)
            q, s = c.interpolate(max(d - .5, 0)), c.interpolate(d + .5)
            if (s.x - q.x) * (r.y - q.y) - (s.y - q.y) * (r.x - q.x) < 0: a = a.union(p)
    anchos = {"river": 12, "canal": 5}
    ll = [LineString([pos[i] for i in n if i in pos]).buffer(anchos[t["waterway"]] / 2) for t, n in vias.values()
          if t.get("waterway") in anchos and t.get("tunnel") not in ("yes", "culvert") and sum(i in pos for i in n) > 1]
    return unary_union([a] + ll)

CAPAS = {}      # nombre -> geometría, por orden de prioridad
resto = ZONA_P
def poner(nombre, g):
    global resto
    g = limpio(g).intersection(resto, grid_size=.01)
    CAPAS[nombre] = limpio(g)
    resto = limpio(resto.difference(CAPAS[nombre], grid_size=.01))

tranvia = [LineString([pos[i] for i in tr]) for t, n in vias.values() if t.get("railway") in ("tram", "light_rail") and t.get("tunnel") != "yes" for tr in trocear(n)]
tren = [LineString([pos[i] for i in tr]) for t, n in vias.values() if t.get("railway") == "rail" and t.get("tunnel") != "yes" for tr in trocear(n)]
poner("calzada", calzada)
poner("agua", agua().difference(union_edif))
poner("anden", capa(lambda t: t.get("railway") == "platform"))
poner("carril_bici", unary_union([buf(c, cap="flat") for c in bici] or [Polygon()]))
poner("peatonal", unary_union([buf(c) for c in peatonal] + [capa(lambda t: (t.get("highway") == "pedestrian" and t.get("area") == "yes") or t.get("place") == "square")]).difference(union_edif))
acera = calzada_bruta.buffer(2.4, quad_segs=3).difference(calzada)
poner("acera", acera.difference(militares))
poner("paseo", unary_union([buf(c, cap="flat") for c in paseo] or [Polygon()]))
poner("pista", capa(lambda t: t.get("leisure") in ("pitch", "track", "playground")))
poner("balasto", unary_union([l.buffer(2.4) for l in tren] or [Polygon()]))
poner("arena", capa(lambda t: t.get("natural") in ("beach", "sand")))
verde = capa(lambda t: t.get("leisure") in ("park", "garden", "dog_park") or t.get("landuse") in ("grass", "forest", "recreation_ground", "cemetery", "meadow") or t.get("natural") in ("scrub", "wood", "grassland"))
poner("verde", verde)
poner("marisma", capa(lambda t: t.get("natural") == "wetland"))
poner("suelo", resto)

# ---------------------------------------------------------------- fachadas
print("Fachadas…")
via_publica = unary_union([calzada_bruta.buffer(5), CAPAS["peatonal"].buffer(2.5), CAPAS["acera"]])
prepare(via_publica)
def da_a_calle(x, y, ox, oy, idx):
    """¿Se ve la vía pública desde esta pared, a menos de 16 m y sin edificios en medio?"""
    p = Point(x + ox * .8, y + oy * .8)
    if via_publica.contains(p): return 1
    if via_publica.distance(p) > 16: return 0
    q = nearest_points(p, via_publica)[1]; d = p.distance(q)
    if ((q.x - p.x) * ox + (q.y - p.y) * oy) < .35 * d: return 0
    vista = LineString([p, q])
    return int(not any(geo[j].intersects(vista) for j in arbol.query(vista) if j != idx) and not geo[idx].intersects(vista))
def muros(e, idx):
    """Tramos de pared visibles: [x0,y0,x1,y1, planta desde, 1 si da a la calle]. Quita medianeras tapadas."""
    sal = []
    for p in poligonos(e["g"]):
        for r, anillo in enumerate([p.exterior, *p.interiors]):
            c = list(anillo.coords)
            ccw = anillo.is_ccw
            if ccw != (r == 0): c.reverse()             # interior siempre a la izquierda
            for (ax, ay), (bx, by) in zip(c, c[1:]):
                L = math.hypot(bx - ax, by - ay)
                if L < 0.08: continue
                ux, uy = (bx - ax) / L, (by - ay) / L
                ox, oy = uy, -ux                        # hacia fuera
                fila = LineString([(ax + ox * .22, ay + oy * .22), (bx + ox * .22, by + oy * .22)])
                cortes = [0, L]; tapa = []
                for j in arbol.query(fila, "intersects"):
                    if j == idx: continue
                    for s in lineas(fila.intersection(geo[j])):
                        d = sorted(((q[0] - ax) * ux + (q[1] - ay) * uy) for q in (s.coords[0], s.coords[-1]))
                        if d[1] - d[0] > .15: tapa.append((d[0], d[1], 99 if edif[j]["alto"] else edif[j]["n"])); cortes += d
                cortes = sorted(min(max(k, 0), L) for k in cortes)
                previo = None
                for a, b in zip(cortes, cortes[1:]):
                    if b - a < .1: continue
                    m = (a + b) / 2
                    base = max([n for s, f, n in tapa if s <= m <= f], default=0)
                    if base >= e["n"] and not e["alto"]: previo = None; continue
                    if e["alto"]: base = 0
                    calle = da_a_calle(ax + ux * m, ay + uy * m, ox, oy, idx)
                    if previo and previo[4:] == [base, calle]: previo[2:4] = [ax + ux * b, ay + uy * b]
                    else:
                        previo = [ax + ux * a, ay + uy * a, ax + ux * b, ay + uy * b, base, calle]; sal.append(previo)
    return sal

# ---------------------------------------------------------------- salida por trozos
print("Trozos…")
cm = lambda v: int(round(v * 100))
def triangular(g, ox, oy):
    verts, idx = [], []
    for p in poligonos(g):
        if p.area < .05: continue
        anillos = [list(r.coords)[:-1] for r in [p.exterior, *p.interiors]]
        pts = np.array([q for r in anillos for q in r], float)
        fin = np.cumsum([len(r) for r in anillos]).astype(np.uint32)
        t = mapbox_earcut.triangulate_float64(pts, fin)
        base = len(verts) // 2
        for x, y in pts: verts += [cm(x - ox), cm(y - oy)]
        idx += [int(i) + base for i in t]
    return {"v": verts, "i": idx} if idx else None

rnd = random.Random(1766)
cruces = [Point(pos[i]) for i, k in uso_nodo.items() if k > 1]
arbol_cruces = STRtree(cruces)
pasos = [(pos[i], i) for i, t in ntags.items() if t.get("highway") == "crossing" and i in pos and ZONA_P.contains(Point(pos[i]))]
arbol_pasos = STRtree([Point(p) for p, _ in pasos])
trozos = defaultdict(lambda: defaultdict(list))
clave = lambda x, y: (int((x - X0) // TROZO), int((y - Y0) // TROZO))
def en(lista, x, y, *datos):
    if ZONA_P.contains(Point(x, y)):
        i, j = clave(x, y); trozos[i, j][lista].append([cm(x - X0 - i * TROZO), cm(y - Y0 - j * TROZO), *datos])

# coches aparcados (atrezo): solo donde el ancho real lo permite
ocupados = []
def aparcar(x, y, ang, prob):
    p = Point(x, y)
    if rnd.random() > prob or any((x - a) ** 2 + (y - b) ** 2 < 6.5 for a, b in ocupados[-900:]): return
    if union_dist(p) < 1.3 or not calzada_prep.contains(p.buffer(.8)): return
    ocupados.append((x, y))
    en("coches", x, y, round(math.degrees(ang)) % 360, rnd.choice([0, 0, 0, 1, 1, 2, 3]), rnd.randrange(12))
def union_dist(p):
    k = arbol.nearest(p); return geo[k].distance(p)
calzada_prep = calzada; prepare(calzada_prep)
for c in rodadas:
    if not c["p"]: continue
    lados = [-1, 1] if c["p"] == 2 else [-1]
    for lado in lados:                                  # -1 = derecha
        d = 8.0
        while d < c["ls"].length - 6:
            a, b = c["ls"].interpolate(d - 1), c["ls"].interpolate(d + 1); q = c["ls"].interpolate(d)
            ang = math.atan2(b.y - a.y, b.x - a.x)
            if len(arbol_cruces.query(q, "dwithin", 11)) == 0 and len(arbol_pasos.query(q, "dwithin", 6)) == 0:
                o = lado * (c["w"] / 2 - 1.05)
                sentido = ang if (lado == -1 or c["o"]) else ang + math.pi
                if c["o"] == -1: sentido += math.pi
                aparcar(q.x - math.sin(ang) * o, q.y + math.cos(ang) * o, sentido, .42)
            d += 6.6
for c in rodadas:
    if c["t"].get("service") != "parking_aisle": continue
    d = 2.0
    while d < c["ls"].length - 1:
        a, b = c["ls"].interpolate(max(d - 1, 0)), c["ls"].interpolate(d + 1); q = c["ls"].interpolate(d)
        ang = math.atan2(b.y - a.y, b.x - a.x)
        for lado in (-1, 1):
            x, y = q.x - math.sin(ang) * lado * 5.2, q.y + math.cos(ang) * lado * 5.2
            if len(arbol_cruces.query(Point(x, y), "dwithin", 6)) == 0: aparcar(x, y, ang + lado * math.pi / 2, .45)
        d += 2.8

# marcas viales: flechas de sentido único, eje discontinuo y pasos de peatones reales
for c in rodadas:
    if c["o"] and c["ls"].length > 18:
        k = max(1, int(c["ls"].length // 55))
        for j in range(k):
            d = c["ls"].length * (j + .5) / k
            a, b = c["ls"].interpolate(d - .5), c["ls"].interpolate(d + .5)
            ang = math.atan2(b.y - a.y, b.x - a.x) + (math.pi if c["o"] < 0 else 0)
            o = 1.05 if c["p"] == 1 else 0              # centra la flecha en el carril libre
            q = c["ls"].interpolate(d); s = 1 if c["o"] > 0 else 1
            aa = math.atan2(b.y - a.y, b.x - a.x)
            en("flechas", q.x - math.sin(aa) * o * s, q.y + math.cos(aa) * o * s, round(math.degrees(ang)) % 360)
    elif not c["o"] and c["h"] in PRINCIPAL and c["w"] >= 6:
        d = 5.0
        while d < c["ls"].length - 5:
            a, b = c["ls"].interpolate(d - .5), c["ls"].interpolate(d + .5); q = c["ls"].interpolate(d)
            if len(arbol_cruces.query(q, "dwithin", 7)) == 0:
                en("eje", q.x, q.y, round(math.degrees(math.atan2(b.y - a.y, b.x - a.x))) % 180)
            d += 5
via_de = {}
for c in rodadas:
    for k, i in enumerate(c["nodos"]): via_de.setdefault(i, (c, k))
for (x, y), i in pasos:
    if i not in via_de: continue
    c, k = via_de[i]; n = c["nodos"]
    a, b = pos[n[max(k - 1, 0)]], pos[n[min(k + 1, len(n) - 1)]]
    en("cebras", x, y, round(math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))) % 180, cm(c["w"]))

# árboles: los de OSM y, como adorno, algunos dentro de parques y jardines
reales = 0
for i, t in ntags.items():
    if t.get("natural") == "tree": en("arboles", *pos[i], rnd.randrange(360), 0); reales += 1
decorativos = 0
for t, p, _ in areas(lambda t: t.get("leisure") in ("park", "garden") or t.get("landuse") == "forest"):
    zona_verde = p.intersection(CAPAS["verde"]).difference(union_edif.buffer(2)).buffer(-1)
    if zona_verde.is_empty: continue
    x0, y0, x1, y1 = zona_verde.bounds
    for _ in range(int(zona_verde.area / 110)):
        for _ in range(8):
            x, y = rnd.uniform(x0, x1), rnd.uniform(y0, y1)
            if zona_verde.contains(Point(x, y)) and not militares.contains(Point(x, y)):
                en("arboles", x, y, rnd.randrange(360), rnd.randrange(3)); decorativos += 1; break
dudas["Árboles"] = [f"OSM solo sitúa {reales} árboles; hay {decorativos} más de adorno repartidos por parques y jardines."]

# comercios reales de OSM: solo su sitio y su tipo (el rótulo es genérico, sin marcas)
TIPO_LOCAL = {"clothes": 0, "shoes": 0, "boutique": 0, "fabric": 0, "bar": 1, "pub": 1, "cafe": 2, "ice_cream": 2, "restaurant": 3, "fast_food": 3,
              "food_court": 3, "pharmacy": 4, "chemist": 4, "supermarket": 5, "convenience": 5, "frozen_food": 5, "bakery": 6, "confectionery": 6,
              "hairdresser": 7, "beauty": 7, "bank": 8, "optician": 9, "jewelry": 10, "butcher": 11, "seafood": 11, "greengrocer": 12, "nuts": 12, "farm": 12,
              "books": 13, "stationery": 13, "gift": 13, "hardware": 14, "doityourself": 14, "paint": 14, "furniture": 14, "clinic": 15, "dentist": 15, "veterinary": 15}
muros_calle = {}
puestos = []
for i, t in ntags.items():
    v = t.get("shop") or t.get("amenity")
    if not v or v == "vacant" or ("shop" not in t and v not in TIPO_LOCAL) or i not in pos: continue
    p = Point(pos[i])
    if not ZONA_P.contains(p): continue
    mejor = None
    for k in arbol.query(p, "dwithin", 14):
        if edif[k]["mil"] or edif[k]["alto"]: continue
        for a, b, c2, d, base, calle in muros_calle.setdefault(k, muros(edif[k], k)):
            L = math.hypot(c2 - a, d - b)
            if not calle or base or L < 2.6: continue
            u = max(1.4, min(L - 1.4, ((p.x - a) * (c2 - a) + (p.y - b) * (d - b)) / L)) if L > 2.8 else L / 2
            x, y = a + (c2 - a) * u / L, b + (d - b) * u / L
            q = math.hypot(x - p.x, y - p.y)
            if (mejor is None or q < mejor[0]) and all(math.hypot(x - r, y - s) > 2.9 for r, s in puestos): mejor = (q, x, y, math.atan2(-(c2 - a), d - b), L)
    if mejor and mejor[0] < 14:
        _, x, y, ang, L = mejor; puestos.append((x, y))
        en("locales", x, y, round(math.degrees(ang)) % 360, TIPO_LOCAL.get(v, 16), cm(min(3.6, L - .1)))

# farolas y, en la Calle Real, laureles y maceteros: son adorno repartido con regla fija
luces, raiz = [], unary_union([l.buffer(2.3) for l in tranvia + tren] or [Polygon()])
prepare(raiz)
lejos = lambda lista, x, y, r: all((x - a) ** 2 + (y - b) ** 2 > r * r for a, b in lista)
plantados = []
for c in rodadas + peatonal:
    if c["h"] not in ("residential", "tertiary", "living_street", "pedestrian", "unclassified") or c["ls"].length < 14: continue
    real = c["n"] == "Calle Real"
    d, lado = 7.0, 1
    while d < c["ls"].length - 4:
        a, b, q = c["ls"].interpolate(d - .5), c["ls"].interpolate(d + .5), c["ls"].interpolate(d)
        L = math.hypot(b.x - a.x, b.y - a.y) or 1; nx, ny = -(b.y - a.y) / L * lado, (b.x - a.x) / L * lado
        muro = libre((q.x, q.y), nx, ny)
        o = c["w"] / 2 + .45 if not real else (muro or 9) - 2.2
        pared = muro is not None and muro - o < .75
        if pared: o = muro
        x, y = q.x + nx * o, q.y + ny * o
        if (muro is None or muro > 1.2) and lejos(luces, x, y, 15) and not militares.contains(Point(x, y)) and not raiz.contains(Point(x, y)) and (pared or not calzada_prep.contains(Point(x, y))) and (pared or union_dist(Point(x, y)) > .4):
            luces.append((x, y)); en("farolas", x, y, round(math.degrees(math.atan2(-ny, -nx))) % 360, 1 if pared else 2 if real else 0)
        d += 13 if real else 15; lado = -lado
    if real:
        d = 4.0
        while d < c["ls"].length - 3:
            a, b, q = c["ls"].interpolate(d - .5), c["ls"].interpolate(d + .5), c["ls"].interpolate(d)
            L = math.hypot(b.x - a.x, b.y - a.y) or 1
            for s in (-1, 1):
                nx, ny = -(b.y - a.y) / L * s, (b.x - a.x) / L * s
                muro = libre((q.x, q.y), nx, ny)
                if muro is None or muro < 5.5: continue
                x, y = q.x + nx * (muro - 2.9), q.y + ny * (muro - 2.9); pt = Point(x, y)
                if raiz.contains(pt) or calzada_prep.contains(pt) or union_dist(pt) < 2.2 or not lejos(luces, x, y, 2.4) or not lejos(plantados, x, y, 4.5): continue
                plantados.append((x, y))
                if int(d / 6) % 3 == 2: en("maceteros", x, y)
                else: en("arboles", x, y, rnd.randrange(360), 3)
            d += 6

SALIDA.mkdir(parents=True, exist_ok=True)
for f in SALIDA.glob("*.json"): f.unlink()
muro_mil = militares.boundary.difference(calzada_bruta.buffer(1)).difference(union_edif.buffer(.4))
borde_calzada = CAPAS["calzada"].boundary
borde_agua = CAPAS["agua"].boundary
for k, e in enumerate(edif): e["k"] = k
total = 0
lista_trozos = []
for i in range(int((X1 - X0) / TROZO)):
    for j in range(int((Y1 - Y0) / TROZO)):
        ox, oy = X0 + i * TROZO, Y0 + j * TROZO
        cuadro = box(ox, oy, ox + TROZO, oy + TROZO)
        dentro = cuadro.buffer(-.01, join_style="mitre")
        t = {"capas": {}}
        for nombre, g in CAPAS.items():
            tri = triangular(set_precision(make_valid(g.intersection(cuadro)), .01), ox, oy)
            if tri: t["capas"][nombre] = tri
        poli = lambda g: [[v for x, y in l.coords for v in (cm(x - ox), cm(y - oy))] for l in lineas(g.intersection(dentro).simplify(.03)) if l.length > .1]
        t["bordillos"] = poli(borde_calzada)
        t["orillas"] = poli(borde_agua)
        t["tapias"] = poli(muro_mil)
        t["railes"] = [v for l in tranvia + tren for v in poli(l)]
        t["edificios"] = []
        for k in arbol.query(cuadro):
            e = edif[k]; c = e["g"].centroid
            if not (ox <= c.x < ox + TROZO and oy <= c.y < oy + TROZO) or not ZONA_P.contains(c): continue
            m = [[cm(a - ox), cm(b - oy), cm(c2 - ox), cm(d - oy), int(b0), s] for a, b, c2, d, b0, s in muros(e, k)]
            t["edificios"].append({"n": e["n"], "s": e["estilo"], "c": sum(map(ord, e["ref"])) % 97, "h": e["alto"],
                                   "m": m, "t": triangular(e["g"], ox, oy)})
        for lista in ("coches", "flechas", "eje", "cebras", "arboles", "locales", "farolas", "maceteros"):
            t[lista] = trozos[i, j][lista]
        txt = json.dumps(t, separators=(",", ":"))
        (SALIDA / f"t_{i}_{j}.json").write_text(txt)
        total += len(txt); lista_trozos.append([i, j])

# red de calles: minimapa, nombres, GPS y tráfico
indice, tabla = {}, []
def nodo(i):
    if i not in indice:
        indice[i] = len(indice); tabla.extend((round(pos[i][0], 2), round(pos[i][1], 2)))
    return indice[i]
red = [{"n": c["n"], "h": c["h"], "o": c["o"], "w": c["w"], "v": c["v"], "k": c["carr"], "id": int(c["id"]), "p": [nodo(i) for i in c["nodos"]]} for c in calles]
lugares = []
vistos = set()
for t, p, _ in areas(lambda t: "name" in t and (t.get("amenity") in ("townhall", "theatre", "place_of_worship", "marketplace") or t.get("place") == "square" or t.get("leisure") == "park" or t.get("railway") == "station" or t.get("leisure") == "stadium" or t.get("man_made") == "observatory" or t.get("building") == "stadium")):
    c = p.representative_point()
    if ZONA_P.contains(c) and t["name"] not in vistos:
        vistos.add(t["name"]); lugares.append([t["name"], round(c.x, 1), round(c.y, 1)])
simple = lambda g, tol: [[[round(v, 1) for q in r.coords for v in q] for r in [p.exterior, *p.interiors]] for p in poligonos(g.simplify(tol)) if p.area > 8]
(SALIDA / "mundo.json").write_text(json.dumps({
    "version": 1, "zona": ZONA, "trozo": TROZO, "trozos": lista_trozos, "nodos": tabla, "calles": red, "lugares": lugares,
    "plano": {"edificios": simple(union_edif.buffer(.3).intersection(ZONA_P), .8), "agua": simple(CAPAS["agua"], 1), "verde": simple(CAPAS["verde"], 1)},
}, ensure_ascii=False, separators=(",", ":")))

# ---------------------------------------------------------------- resumen y DUDAS.md
res = {"edificios": len(edif), "parcelas": len({e["ref"] for e in edif}), "plantas": dict(sorted(Counter(e["n"] for e in edif).items())),
       "estilos": dict(sorted(Counter(e["estilo"] for e in edif).items())), "tramos de calle": len(rodadas), "tramos a pie": len(calles) - len(rodadas),
       "calles con nombre": len({c["n"] for c in calles if c["n"]}), "sentido único": sum(1 for c in rodadas if c["o"]),
       "coches aparcados": sum(len(t["coches"]) for t in trozos.values()), "trozos": len(lista_trozos), "MB": round(total / 1e6, 2)}
print(json.dumps(res, ensure_ascii=False, indent=1))
sin_nombre = [c for c in rodadas if not c["n"] and c["h"] not in ("service", "motorway_link", "busway") and c["t"].get("junction") != "roundabout" and c["ls"].length > 20 and c["ls"].intersects(ZONA_P)]
dudas["Calles sin nombre en OpenStreetMap (en el juego salen sin rótulo)"] = [f"way/{c['id']} ({c['h']}, {c['ls'].length:.0f} m) en x={c['ls'].centroid.x:.0f}, y={c['ls'].centroid.y:.0f}" for c in sin_nombre]
sin_ancho = sum("width" not in c["t"] for c in rodadas)
dudas["Anchura de calzada"] = [f"{sin_ancho} de {len(rodadas)} tramos no tienen anchura en OSM: se calcula con la distancia real entre fachadas de Catastro, los carriles y el tipo de vía."]
sin_anyo = sum(e["anyo"] is None for e in edif)
if sin_anyo: dudas["Edificios sin año de construcción en Catastro (estilo por defecto)"] = [str(sin_anyo)]
fijo = (VERIF.parent / "tools" / "mapa" / "dudas_fijas.md")
txt = (fijo.read_text() if fijo.exists() else "# Dudas\n") + "\n## Detectadas al procesar el mapa\n\n_(Esta parte la escribe `procesar.py`; no la edites a mano.)_\n"
for titulo, filas in dudas.items():
    if filas: txt += f"\n### {titulo}\n\n" + "\n".join(f"- {f}" for f in filas) + "\n"
(VERIF.parent / "DUDAS.md").write_text(txt)
