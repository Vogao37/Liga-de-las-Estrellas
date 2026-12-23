#!/usr/bin/env python3
"""Fotos de jugadores con licencia libre (Wikimedia Commons) para el juego.

    pip install "opencv-python-headless<5" pillow requests
    python3 fotos.py empareja --tm carpeta_transfermarkt --trabajo carpeta     # jugador -> archivo de Commons
    python3 fotos.py descarga --trabajo carpeta                                # licencias, miniaturas y recorte
    python3 fotos.py repasa   --trabajo carpeta                                # pip install onnxruntime; mtcnn-onnxruntime descomprimido en PYTHONPATH
    python3 fotos.py monta    --trabajo carpeta                                # www/fotos/*.webp y www/js/fotos.js

El emparejamiento usa el identificador de Transfermarkt de Wikidata (P2446), más fecha de nacimiento y
nombre; nunca el parecido. El detector de caras solo sirve para centrar el recorte.
"""
import argparse, csv, html, json, re, sys, time, unicodedata, urllib.parse
from collections import defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent / "www"
UA = {"User-Agent": "football-game-build/1.0 (offline thumbnails)"}
LIBRES = re.compile(r"^(cc0|cc[ -]by(-sa)?[ -]|public domain|pd|no restrictions|attribution|gfdl|dl-de|ogl|kogl|fal)", re.I)
csv.field_size_limit(10 ** 8)


def norm(t):
    t = "".join(c for c in unicodedata.normalize("NFD", t.lower().replace("ø", "o").replace("ı", "i").replace("ł", "l")) if unicodedata.category(c) != "Mn")
    return set(re.sub(r"[^a-z ]", " ", t.replace("-", " ").replace("'", "")).split())


def datos():
    t = (RAIZ / "js/data.js").read_text(encoding="utf-8")
    return json.loads(t[t.index("{"):t.rindex("}") + 1])


def empareja(ar):
    fotos = {}
    for f in csv.DictReader(open(ar.trabajo / "wd.csv", encoding="utf-8")):
        fotos.setdefault(f["tm"], urllib.parse.unquote(f["img"].rsplit("/", 1)[1]))
    por_dia = defaultdict(list)
    for x in csv.DictReader(open(ar.tm / "player_profiles/player_profiles.csv", encoding="utf-8")):
        if x["player_id"] in fotos and x["date_of_birth"]:
            n = norm(x["player_name"].rsplit(" (", 1)[0]) | norm(x["name_in_home_country"] or "") | norm(x["player_slug"])
            por_dia[x["date_of_birth"].replace("-", "")].append((x["player_id"], n))
    d, sal, i, lig = datos(), {}, 0, defaultdict(lambda: [0, 0])
    for c, js in enumerate(d["jug"]):
        for j in js:
            n = {p for p in norm(j[0]) if len(p) > 1}
            cand = [k for k, m in por_dia.get(str(j[2]), []) if n and (n <= m or len({p for p in n & m if len(p) > 3}) >= 1)]
            q = lig[d["clubes"][c][1] or "resto"]; q[1] += 1
            if len(set(cand)) == 1:
                sal[i] = [c, j[0], fotos[cand[0]]]; q[0] += 1
            i += 1
    (ar.trabajo / "pares.json").write_text(json.dumps(sal, ensure_ascii=False))
    print(len(sal), "de", i, dict(lig))


def descarga(ar):
    """Una petición cada vez, sin prisa y respetando Retry-After. Se puede parar y seguir otro día."""
    import cv2, numpy as np, requests
    d = datos(); orden = {l["id"]: i for i, l in enumerate(d["ligas"])}; pares = json.loads((ar.trabajo / "pares.json").read_text())
    s = requests.Session(); s.headers.update(UA); fin = time.time() + ar.segundos
    lic_f = ar.trabajo / "licencias.json"; lic = json.loads(lic_f.read_text()) if lic_f.exists() else {}
    car = ar.trabajo / "caras"; car.mkdir(exist_ok=True)

    def pide(f, *a, **k):
        for _ in range(8):
            r = f(*a, timeout=60, **k); time.sleep(ar.pausa)
            if r.status_code not in (429, 503): return r
            e = int(r.headers.get("retry-after", 30)) + 2; print("esperando", e, "s ·", r.url[:60], re.sub(r"<[^>]+>|\s+", " ", r.text)[-300:], flush=True); time.sleep(e)
            if time.time() > fin: break
        sys.exit("límite de peticiones: vuelve a intentarlo más tarde")

    def lote(l, ancho=500):          # anchos estándar: los originales tienen un límite mucho más estricto
        q = pide(s.post, "https://commons.wikimedia.org/w/api.php", data=dict(action="query", format="json", formatversion=2, prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=ancho, iiextmetadatafilter="Artist|LicenseShortName", titles="|".join("File:" + x for x in l))).json()["query"]
        vuelta = {x["to"]: x["from"] for x in q.get("normalized", [])}
        for p in q["pages"]:
            if p.get("imageinfo"):
                ii = p["imageinfo"][0]; m = ii.get("extmetadata", {}); v = lambda k: html.unescape(re.sub(r"\s+", " ", re.sub("<[^>]+>", " ", str(m.get(k, {}).get("value", ""))))).strip()
                lic[vuelta.get(p["title"], p["title"])[5:]] = [v("LicenseShortName"), v("Artist")[:70], ii.get("thumburl")]
        for x in l: lic.setdefault(x, ["", "", None])
        lic_f.write_text(json.dumps(lic, ensure_ascii=False))

    det = [cv2.CascadeClassifier(cv2.data.haarcascades + x) for x in ("haarcascade_frontalface_default.xml", "haarcascade_frontalface_alt2.xml")]
    def recorta(b):
        im = cv2.imdecode(np.frombuffer(b, np.uint8), 1)
        if im is None: return "formato"
        if im.shape[1] > 700: im = cv2.resize(im, (600, im.shape[0] * 600 // im.shape[1]), interpolation=cv2.INTER_AREA)
        g = cv2.equalizeHist(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY))
        A, B = (list(x.detectMultiScale(g, 1.08, m, minSize=(28, 28))) for x, m in zip(det, (6, 3)))
        ok = sorted((x for x in A if any(abs(x[0] + x[2] / 2 - y[0] - y[2] / 2) < x[2] * .3 and abs(x[1] + x[3] / 2 - y[1] - y[3] / 2) < x[2] * .3 for y in B)), key=lambda x: -x[2])
        if not ok or len(ok) > 1 and ok[1][2] > ok[0][2] * .7: return "sin cara clara"       # varias personas: no se sabe quién es
        x, y, w, _ = ok[0]; t = int(w * 1.6); x0 = int(x + w / 2 - t / 2); y0 = int(y + w / 2 - t * .5)
        p = cv2.copyMakeBorder(im, t, t, t, t, cv2.BORDER_REPLICATE)[y0 + t:y0 + 2 * t, x0 + t:x0 + 2 * t]
        return cv2.imencode(".webp", cv2.resize(p, (96, 96), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 80])[1].tobytes()

    of = ar.trabajo / "orden.json"; me = json.loads(of.read_text()) if of.exists() else {}                # opcional: {jugador: prioridad}
    cola = sorted(((-me.get(k, 0), orden.get(d["clubes"][c][1], 99), int(k), n, f) for k, (c, n, f) in pares.items()))
    cola = [x for x in cola if not (car / f"{x[2]}.webp").exists() and not (car / f"{x[2]}.no").exists()]
    for i in range(0, len(cola), 50):
        l = cola[i:i + 50]; falta = sorted({x[4] for x in l} - set(lic))
        if falta: lote(falta)
        chicas = sorted({x[4] for x in l if (lic[x[4]][2] or "/thumb/").find("/thumb/") < 0})       # original de menos de 500 px
        if chicas: lote(chicas, 250)
        for _, _, k, n, f in l:
            if time.time() > fin: return print("tiempo agotado")
            L = lic[f]
            if not LIBRES.match(L[0]) or not L[2]: (car / f"{k}.no").write_text("licencia " + L[0]); continue
            if "/thumb/" not in L[2]: (car / f"{k}.no").write_text("pequeña"); continue
            r = pide(s.get, L[2]); q = recorta(r.content) if r.status_code == 200 else str(r.status_code)
            (car / f"{k}.no").write_text(q) if isinstance(q, str) else (car / f"{k}.webp").write_bytes(q)
        print(i + len(l), "de", len(cola), "· fotos", len(list(car.glob("*.webp"))), flush=True)


def repasa(ar):
    """Segundo detector (MTCNN) sobre los recortes: retira los que no tienen una cara centrada."""
    import types, cv2, numpy as np
    cv2.cv2 = cv2; sys.modules.setdefault("imghdr", types.ModuleType("imghdr"))           # el paquete es anterior a Python 3.13
    from mtcnn_ort import MTCNN
    det, car, hecho = MTCNN(min_face_size=30), ar.trabajo / "caras", ar.trabajo / "repasadas.json"
    ya = set(json.loads(hecho.read_text())) if hecho.exists() else set(); fuera = []
    for x in sorted(car.glob("*.webp")):
        if x.stem in ya: continue
        im = cv2.copyMakeBorder(cv2.cvtColor(cv2.imread(str(x)), cv2.COLOR_BGR2RGB), 24, 24, 24, 24, cv2.BORDER_REPLICATE)
        im = cv2.resize(im, (288, 288), interpolation=cv2.INTER_CUBIC)
        try: caras = det.detect_faces(im)
        except Exception: caras = []
        if any(q["confidence"] > .9 and abs(q["box"][0] + q["box"][2] / 2 - 144) < 45 and abs(q["box"][1] + q["box"][3] / 2 - 144) < 50 and q["box"][3] > 60 for q in caras): ya.add(x.stem)
        else: fuera.append(x.stem); (ar.trabajo / "fuera").mkdir(exist_ok=True); x.with_suffix(".no").write_text("sin cara en el repaso"); x.rename(ar.trabajo / "fuera" / x.name)
    hecho.write_text(json.dumps(sorted(ya))); print("bien", len(ya), "· retiradas", len(fuera))


def monta(ar):
    """Una lámina por club (8 columnas de 96 px) y el índice con autor y licencia."""
    from PIL import Image
    d = datos(); pares = json.loads((ar.trabajo / "pares.json").read_text()); lic = json.loads((ar.trabajo / "licencias.json").read_text())
    dst = RAIZ / "fotos"; dst.mkdir(exist_ok=True); [x.unlink() for x in dst.glob("*.webp")]
    club, i = {}, 0
    for c, js in enumerate(d["jug"]):
        for _ in js: club[i] = c; i += 1
    grupos = defaultdict(list)
    for x in list((ar.trabajo / "caras").glob("*.webp")): grupos[club[int(x.stem)]].append(int(x.stem))
    propias = {int(x.stem): x for x in (ar.trabajo / "propias").glob("*.png")} if (ar.trabajo / "propias").exists() else {}
    for k in propias:
        if k not in grupos[club[k]]: grupos[club[k]].append(k)
    ind, cred = {}, []
    for c, l in sorted(grupos.items()):
        l.sort(); im = Image.new("RGB", (768, 96 * -(-len(l) // 8)), "#8fa3c4")
        for n, k in enumerate(l):
            im.paste(Image.open(propias.get(k) or ar.trabajo / "caras" / f"{k}.webp").convert("RGB").resize((96, 96)), (n % 8 * 96, n // 8 * 96))
            if k not in propias: _, nom, f = pares[str(k)]; cred.append([nom, lic[f][1], lic[f][0], f])
        im.save(dst / f"{c}.webp", quality=78, method=6); ind[c] = l
    dors = json.loads((ar.trabajo / "dorsales.json").read_text()) if (ar.trabajo / "dorsales.json").exists() else {}
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    (RAIZ / "js/fotos.js").write_text(f"/* Generado por tools/fotos.py */\nvar FOTOS={j(ind)};\nvar DORSALES={j(dors)};\nvar CREDITOS={j(cred)};\n", encoding="utf-8")
    print(sum(map(len, ind.values())), "fotos,", sum(x.stat().st_size for x in dst.glob("*.webp")) // 1024, "KB")


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("paso", choices=["empareja", "descarga", "repasa", "monta"]); a.add_argument("--tm", type=Path); a.add_argument("--trabajo", type=Path, required=True); a.add_argument("--segundos", type=int, default=3600); a.add_argument("--pausa", type=float, default=1.0)
    ar = a.parse_args(); {"empareja": empareja, "descarga": descarga, "repasa": repasa, "monta": lambda x: monta(x)}[ar.paso](ar)
