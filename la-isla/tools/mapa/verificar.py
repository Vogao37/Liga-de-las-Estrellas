"""Superpone el mapa DEL JUEGO (public/mapa) a la ortofoto PNOA y elige 20 puntos de control.

Uso:  python tools/mapa/verificar.py
Salida: verificacion/superposicion.jpg, verificacion/puntos/*.jpg, PUNTOS_CONTROL.md
        y public/mapa/puntos.json (para ir a cada punto desde el menú del juego).
"""
import json, math
from collections import defaultdict
from PIL import Image, ImageDraw, ImageFont
from config import CRUDO, SALIDA, VERIF, ZONA, local_a_lonlat, local_a_utm

M = json.loads((SALIDA / "mundo.json").read_text())
PX = 4                                          # píxeles por metro de la ortofoto
fuente = lambda t: ImageFont.truetype("DejaVuSans-Bold.ttf", t) if _hay() else ImageFont.load_default(t)
def _hay():
    try: ImageFont.truetype("DejaVuSans-Bold.ttf", 10); return True
    except OSError: return False

# --- mosaico de la ortofoto en UTM
esq = [local_a_utm(x, y) for x in (ZONA[0], ZONA[2]) for y in (ZONA[1], ZONA[3])]
E0, N1 = min(e for e, _ in esq), max(n for _, n in esq)
E1, N0 = max(e for e, _ in esq), min(n for _, n in esq)
foto = Image.new("RGB", (int((E1 - E0) * PX), int((N1 - N0) * PX)), "#777")
for f in (CRUDO / "pnoa").glob("*.jpg"):
    e0, n0, e1, n1 = map(float, f.stem.split("_")[3:])
    foto.paste(Image.open(f), (round((e0 - E0) * PX), round((N1 - n1) * PX)))
def px(x, y):
    e, n = local_a_utm(x, y)
    return (e - E0) * PX, (N1 - n) * PX

nodo = lambda i: (M["nodos"][2 * i], M["nodos"][2 * i + 1])
capa = Image.new("RGBA", foto.size, (0, 0, 0, 0)); d = ImageDraw.Draw(capa)
for p in M["plano"]["edificios"]:
    for anillo in p:
        q = [px(anillo[k], anillo[k + 1]) for k in range(0, len(anillo), 2)]
        d.line(q, fill=(0, 230, 255, 255), width=2)
COLOR = {"pedestrian": (255, 90, 200), "footway": (170, 255, 120), "path": (170, 255, 120), "steps": (170, 255, 120), "cycleway": (120, 160, 255), "track": (190, 160, 90)}
for c in M["calles"]:
    pts = [px(*nodo(i)) for i in c["p"]]
    col = COLOR.get(c["h"], (255, 60, 40) if c["o"] else (255, 220, 0))
    if c["v"]: d.line(pts, fill=(*col, 70), width=max(2, int(c["w"] * PX)), joint="curve")
    d.line(pts, fill=(*col, 255), width=5 if c["v"] else 3, joint="curve")
    if c["o"] and c["v"]:                       # flecha de sentido
        for a, b in zip(pts, pts[1:]):
            L = math.dist(a, b)
            if L < 70: continue
            if c["o"] < 0: a, b = b, a
            ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            d.polygon([(mx + ux * 16, my + uy * 16), (mx - ux * 9 - uy * 11, my - uy * 9 + ux * 11), (mx - ux * 9 + uy * 11, my - uy * 9 - ux * 11)], fill=(255, 255, 255, 255), outline=(180, 0, 0, 255))
junto = Image.alpha_composite(foto.convert("RGBA"), capa)

# --- 20 cruces con nombre, repartidos por la zona
en_nodo = defaultdict(list)
for c in M["calles"]:
    for i in c["p"]: en_nodo[i].append(c)
cand = []
for i, cs in en_nodo.items():
    nombres = sorted({c["n"] for c in cs if c["n"]}); x, y = nodo(i)
    if len(nombres) >= 2 and ZONA[0] + 40 < x < ZONA[2] - 40 and ZONA[1] + 40 < y < ZONA[3] - 40 and any(c["v"] for c in cs):
        cand.append((x, y, nombres, cs, i))
real = lambda c: "Calle Real" in c[2]
elegidos = [min((c for c in cand if real(c)), key=lambda c: math.hypot(c[0], c[1]))]
while len(elegidos) < 20:                       # el más alejado de los ya elegidos; primero 6 en la Calle Real
    grupo = [c for c in cand if real(c)] if len(elegidos) < 6 else cand
    elegidos.append(max(grupo, key=lambda c: min(math.dist(c[:2], e[:2]) for e in elegidos)))
elegidos.sort(key=lambda c: c[0])

RUMBOS = ["este", "nordeste", "norte", "noroeste", "oeste", "suroeste", "sur", "sureste"]
def rumbo(c, i):
    k = c["p"].index(i); a, b = nodo(c["p"][max(k - 1, 0)]), nodo(c["p"][min(k + 1, len(c["p"]) - 1)])
    if c["o"] < 0: a, b = b, a
    return RUMBOS[round(math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) / 45) % 8]
(VERIF / "puntos").mkdir(parents=True, exist_ok=True)
for f in (VERIF / "puntos").glob("*.jpg"): f.unlink()
di = ImageDraw.Draw(junto); filas, puntos = [], []
recortes = []
for k, (x, y, nombres, cs, i) in enumerate(elegidos, 1):
    X, Y = px(x, y); lon, lat = local_a_lonlat(x, y)
    lado = 240
    recortes.append((k, (int(X - lado), int(Y - lado), int(X + lado), int(Y + lado))))
    det = []
    for n in nombres:
        tr = [c for c in cs if c["n"] == n]
        s = " / ".join(dict.fromkeys(("peatonal" if c["h"] == "pedestrian" else "a pie" if not c["v"] else f"sentido único hacia el {rumbo(c, i)}" if c["o"] else "doble sentido") for c in tr))
        det.append(f"{n}: {s}")
    puntos.append({"k": k, "x": x, "y": y, "n": " / ".join(nombres), "d": det})
    filas.append(f"| {k} | {'<br>'.join(det)} | [{lat:.6f}, {lon:.6f}](https://www.google.com/maps/@{lat:.6f},{lon:.6f},80m/data=!3m1!1e3) | [ver](la-isla/verificacion/puntos/p{k:02d}.jpg) | |".replace("la-isla/", ""))
for k, caja in recortes:
    junto.crop(caja).convert("RGB").save(VERIF / "puntos" / f"p{k:02d}.jpg", quality=85)
for p in puntos:
    X, Y = px(p["x"], p["y"])
    di.ellipse((X - 60, Y - 60, X + 60, Y + 60), outline=(255, 255, 255), width=10)
    di.text((X + 64, Y - 70), str(p["k"]), font=fuente(110), fill=(255, 255, 255), stroke_width=9, stroke_fill=(0, 0, 0))
fin = junto.convert("RGB"); fin = fin.resize((fin.width // 2, fin.height // 2), Image.LANCZOS)
dd = ImageDraw.Draw(fin)
ley = [("Sentido único", COLOR.get("x", (255, 60, 40))), ("Doble sentido", (255, 220, 0)), ("Peatonal", COLOR["pedestrian"]), ("A pie", COLOR["footway"]), ("Carril bici", COLOR["cycleway"]), ("Edificios (Catastro)", (0, 230, 255))]
dd.rectangle((20, 20, 640, 90 + 48 * len(ley)), fill=(20, 24, 30))
for n, (t, c) in enumerate(ley):
    dd.line((40, 55 + 48 * n, 110, 55 + 48 * n), fill=c, width=12); dd.text((130, 36 + 48 * n), t, font=fuente(30), fill="white")
dd.text((40, 44 + 48 * len(ley)), "Ortofoto PNOA © IGN · © OpenStreetMap · Catastro", font=fuente(20), fill="white")
fin.save(VERIF / "superposicion.jpg", quality=80)
(SALIDA / "puntos.json").write_text(json.dumps(puntos, ensure_ascii=False, separators=(",", ":")))
(VERIF.parent / "PUNTOS_CONTROL.md").write_text(f"""# 20 puntos para comparar en Google Maps

Abre cada enlace (vista satélite) y compáralo con el recorte. En el juego: menú ☰ → **Puntos de control** te lleva a cada uno.
Comprueba tres cosas: que el cruce exista, que los nombres coincidan y que el sentido sea el indicado.
Si algo no cuadra, dime el número. La vista general está en [superposicion.jpg](verificacion/superposicion.jpg).

| Nº | Qué debe haber (según OpenStreetMap) | Google Maps | Recorte | ¿Bien? |
|---|---|---|---|---|
""" + "\n".join(filas) + "\n")
print(fin.size, "puntos:", len(puntos))
