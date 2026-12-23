#!/usr/bin/env python3
"""Genera www/js/data.js (clubes y jugadores reales 2026/27).

Uso:
    python3 build_data.py --fc27 players.csv --rfef data.js --tm carpeta_transfermarkt

Fuentes (repositorios públicos de GitHub):
  --fc27  LakshmiKanth11/EA_FC_ANALYSIS          .../data/players.csv   (12-09-2026)
  --rfef  nandounir/con-quien-te-quedas          data.js                (nov-2026)
  --tm    salimt/football-datasets               datalake/transfermarkt (edades, 2ª RFEF)
"""
import argparse, colorsys, csv, json, math, random, unicodedata, zlib
from collections import defaultdict
from pathlib import Path

AQUI = Path(__file__).parent
ATRIBUTOS = ["VE", "RE", "AG", "CA", "RM", "RG", "PA", "TI", "EN", "PO"]
POS = ["GK", "RB", "LB", "CB", "CDM", "CM", "CAM", "RM", "LM", "RW", "LW", "ST"]

# código, liga en los datos, nombre, país, nivel
LIGAS = [
    ("ES1", "LALIGA EA SPORTS", "Primera División", "España", 1),
    ("ES2", "LALIGA HYPERMOTION", "Segunda División", "España", 2),
    ("ES3A", None, "1ª RFEF Grupo 1", "España", 3),
    ("ES3B", None, "1ª RFEF Grupo 2", "España", 3),
    ("EN1", "Premier League", "Premier League", "Inglaterra", 1),
    ("EN2", "EFL Championship", "Championship", "Inglaterra", 2),
    ("IT1", "Serie A Enilive", "Serie A", "Italia", 1),
    ("IT2", "Serie BKT", "Serie B", "Italia", 2),
    ("DE1", "Bundesliga", "Bundesliga", "Alemania", 1),
    ("DE2", "Bundesliga 2", "2. Bundesliga", "Alemania", 2),
    ("FR1", "Ligue 1 McDonald's", "Ligue 1", "Francia", 1),
    ("FR2", "Ligue 2 BKT", "Ligue 2", "Francia", 2),
    ("PT1", "Liga Portugal", "Liga Portugal", "Portugal", 1),
    ("NL1", "Eredivisie", "Eredivisie", "Países Bajos", 1),
    ("BE1", "1A Pro League", "Pro League", "Bélgica", 1),
    ("TR1", "Trendyol Süper Lig", "Süper Lig", "Turquía", 1),
    ("SC1", "Scottish Premiership", "Premiership", "Escocia", 1),
    ("SA1", "ROSHN Saudi League", "Saudi Pro League", "Arabia Saudí", 1),
    ("AR1", "LPF", "Liga Profesional", "Argentina", 1),
    ("US1", "MLS", "MLS", "EE. UU.", 1),
    ("MX1", "Liga BBVA MX", "Liga MX", "México", 1),
]
# Clubes sin liga jugable: mercado de fichajes y rivales europeos
MUNDO = {"Hellas Liga": "Grecia", "Česká Liga": "Chequia", "Ukrayina Liha": "Ucrania",
         "Liga Hrvatska": "Croacia", "Liga Cyprus": "Chipre", "Magyar Liga": "Hungría",
         "Liga Azerbaijan": "Azerbaiyán", "Liga Bulgaria": "Bulgaria", "Liga do Brasil": "Brasil",
         "CONMEBOL Libertadores": "Sudamérica", "CONMEBOL Sudamericana": "Sudamérica"}
SUELTOS = {"RB Salzburg": "Austria", "SK Sturm Graz": "Austria", "BSC Young Boys": "Suiza",
           "FC Basel 1893": "Suiza", "FK Bodø/Glimt": "Noruega", "Viking FK": "Noruega",
           "Malmö FF": "Suecia", "Lech Poznań": "Polonia", "Legia Warszawa": "Polonia",
           "Jagiellonia": "Polonia", "FCSB": "Rumanía"}
# Cantera de reserva: clubes que esperan en 2ª RFEF para sustituir a los descendidos
RESERVA = ["Sevilla Atlético", "CD Arenteiro", "Ourense CF", "Marbella FC", "FC Barcelona Atlètic",
           "SD Logroñés", "CA Osasuna Promesas", "SD Amorebieta", "Gimnástica Segoviana CF",
           "Sestao River", "SD Tarazona", "CD Calahorra", "CD Guadalajara", "Atlético Sanluqueño CF",
           "Recreativo Huelva", "UCAM Murcia CF", "Linares Deportivo", "CF Intercity",
           "Betis Deportivo Balompié", "Recreativo Granada", "Xerez CD", "CF Talavera de la Reina",
           "CD Numancia", "UD Melilla"]
FILIALES = {"Celta Fortuna": "Celta", "Real Sociedad B": "Real Sociedad", "Bilbao Athletic": "Athletic Club",
            "Atlético Madrileño": "Atlético de Madrid", "Deportivo Fabril": "Deportivo",
            "Real Madrid Castilla": "Real Madrid", "Villarreal B": "Villarreal",
            "Sevilla Atlético": "Sevilla", "FC Barcelona Atlètic": "Barcelona",
            "CA Osasuna Promesas": "Osasuna", "Betis Deportivo Balompié": "Betis",
            "Recreativo Granada": "Granada"}
# Nombre del club en Transfermarkt, para completar plantillas cortas de los recién ascendidos
RELLENO = {"Sabadell": "CE Sabadell FC", "Eldense": "CD Eldense", "Celta Fortuna": "RC Celta Fortuna"}
PAISES = {}
for _l in """England=Inglaterra;Germany=Alemania;Spain=España;France=Francia;Italy=Italia;Holland=Países Bajos
Netherlands=Países Bajos;Brazil=Brasil;United States=Estados Unidos;Norway=Noruega;Sweden=Suecia;Denmark=Dinamarca
Korea Republic=Corea del Sur;Republic of Ireland=Irlanda;Saudi Arabia=Arabia Saudí;Belgium=Bélgica;Poland=Polonia
China PR=China;Mexico=México;Romania=Rumanía;Turkey=Turquía;Türkiye=Turquía;Scotland=Escocia;Switzerland=Suiza
Morocco=Marruecos;Croatia=Croacia;Wales=Gales;Côte d'Ivoire=Costa de Marfil;Cote d'Ivoire=Costa de Marfil;Japan=Japón
Greece=Grecia;Canada=Canadá;Czech Republic=Chequia;Ukraine=Ucrania;Peru=Perú;Northern Ireland=Irlanda del Norte
Cameroon=Camerún;Finland=Finlandia;Bosnia and Herzegovina=Bosnia;Bosnia-Herzegovina=Bosnia;Hungary=Hungría;Algeria=Argelia
New Zealand=Nueva Zelanda;Iceland=Islandia;Slovakia=Eslovaquia;Congo DR=RD Congo;DR Congo=RD Congo;Slovenia=Eslovenia
Cape Verde Islands=Cabo Verde;Cape Verde=Cabo Verde;Tunisia=Túnez;Cyprus=Chipre;Suriname=Surinam;South Africa=Sudáfrica
Panama=Panamá;Guinea-Bissau=Guinea-Bisáu;North Macedonia=Macedonia del Norte;Iraq=Irak;Russia=Rusia;Haiti=Haití
Luxembourg=Luxemburgo;Thailand=Tailandia;Egypt=Egipto;Kenya=Kenia;Comoros=Comoras;Sierra Leone=Sierra Leona
Moldova=Moldavia;Gabon=Gabón;Azerbaijan=Azerbaiyán;Zimbabwe=Zimbabue;United Arab Emirates=Emiratos Árabes;Syria=Siria
Dominican Republic=República Dominicana;Equatorial Guinea=Guinea Ecuatorial;Iran=Irán;Lithuania=Lituania;Latvia=Letonia
Belarus=Bielorrusia;Jordan=Jordania;Philippines=Filipinas;Uzbekistan=Uzbekistán;Benin=Benín
Antigua and Barbuda=Antigua y Barbuda;Central African Republic=República Centroafricana;Faroe Islands=Islas Feroe;Grenada=Granada;Kazakhstan=Kazajistán;Lebanon=Líbano;Libya=Libia;Malawi=Malaui;New Caledonia=Nueva Caledonia;Palestine=Palestina;Rwanda=Ruanda;St. Lucia=Santa Lucía;The Gambia=Gambia;Trinidad and Tobago=Trinidad y Tobago""".splitlines():
    for par in _l.split(";"):
        a, b = par.split("=")
        PAISES[a] = b


def leer(ruta):
    with open(ruta, encoding="utf-8-sig") as f:
        yield from csv.DictReader(f)


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return " ".join("".join(c if c.isalnum() else " " for c in s).split())


def azar(texto):
    """Generador aleatorio que siempre da lo mismo para el mismo texto."""
    return random.Random(zlib.crc32(texto.encode()))


def media(fila, *campos):
    return round(sum(int(fila[c] or 30) for c in campos) / len(campos))


def nombre_corto(f):
    n = f["common_name"].strip() or f'{f["first_name"]} {f["last_name"]}'.strip()
    return n if len(n) <= 24 else f'{f["first_name"].split()[0]} {f["last_name"].split()[0]}'


def jugador_fc27(f):
    g = "goalkeeping_"
    at = [media(f, "movement_acceleration", "movement_sprint_speed"),
          media(f, "power_stamina"), media(f, "mentality_aggression"),
          media(f, "skill_ball_control", "mentality_vision", "mentality_composure", "attacking_short_passing"),
          media(f, "attacking_heading_accuracy", "attacking_finishing", "attacking_volleys"),
          media(f, "skill_dribbling"),
          media(f, "attacking_short_passing", "skill_long_passing", "attacking_crossing"),
          media(f, "power_shot_power", "power_long_shots", "attacking_finishing"),
          media(f, "defending_awareness", "defending_standing_tackle", "defending_sliding_tackle"),
          media(f, g + "diving", g + "handling", g + "kicking", g + "positioning", g + "reflexes")]
    d, m, a = f["birthdate"].split("-")
    alt = [POS.index(p) for p in f["alternate_positions"].split() if p in POS]
    return dict(n=nombre_corto(f), nac=f["nationality"], dob=int(a + m + d), pos=POS.index(f["position"]),
                alt=alt, zurdo=int(f["preferred_foot"] == "Left"), me=int(f["overall_rating"]), at=at)


# Perfil de atributos por puesto (diferencia con la media) para quien no sale en FC 27
PERFIL = {0: [-22, -30, -30, -12, -45, -45, -20, -30, -48, 0], 1: [6, 5, 0, -3, -18, 0, -2, -12, 0, -55],
          2: [6, 5, 0, -3, -18, 0, -2, -12, 0, -55], 3: [-6, 0, 6, -6, -12, -12, -8, -18, 3, -55],
          4: [-4, 5, 5, 2, -14, -3, 2, -5, 0, -55], 5: [-1, 5, 0, 3, -8, 1, 3, 0, -5, -55],
          6: [2, 0, -6, 4, 0, 4, 3, 3, -20, -55], 7: [8, 3, -5, 1, -4, 5, 1, 0, -18, -55],
          8: [8, 3, -5, 1, -4, 5, 1, 0, -18, -55], 9: [9, 0, -6, 1, -1, 6, 0, 1, -25, -55],
          10: [9, 0, -6, 1, -1, 6, 0, 1, -25, -55], 11: [2, 0, 0, -2, 4, 0, -10, 3, -32, -55]}
TM_POS = {"Goalkeeper": 0, "Right-Back": 1, "Left-Back": 2, "Centre-Back": 3, "Defensive Midfield": 4,
          "Central Midfield": 5, "Attacking Midfield": 6, "Right Midfield": 7, "Left Midfield": 8,
          "Right Winger": 9, "Left Winger": 10, "Centre-Forward": 11, "Second Striker": 11}


def jugador_estimado(nombre, pos, me, dob, nac, zurdo):
    r = azar(nombre + str(dob))
    at = [max(5, min(95, me + d + r.randint(-6, 6))) for d in PERFIL[pos]]
    return dict(n=nombre, nac=nac, dob=dob, pos=pos, alt=[], zurdo=zurdo, me=me, at=at)


class Transfermarkt:
    """Índice de jugadores vinculados a clubes españoles: edad, puesto y valor de mercado."""

    def __init__(self, carpeta):
        carpeta = Path(carpeta)
        espana = {t["club_id"] for t in leer(carpeta / "team_details/team_details.csv") if t["country_name"] == "Spain"}
        self.valor = {v["player_id"]: float(v["value"] or 0)
                      for v in leer(carpeta / "player_latest_market_value/player_latest_market_value.csv")}
        self.por_nombre, self.por_club = defaultdict(list), defaultdict(list)
        for x in leer(carpeta / "player_profiles/player_profiles.csv"):
            anyo = int((x["date_of_birth"] or "0")[:4] or 0)
            if anyo < 1985 or x["date_of_death"]:
                continue
            x["nombre"] = x["player_name"].rsplit(" (", 1)[0]
            x["en_es"] = x["current_club_id"] in espana
            if x["en_es"] or "Spain" in x["citizenship"]:
                for n in {norm(x["nombre"]), norm(x["name_in_home_country"] or x["nombre"])}:
                    self.por_nombre[n].append(x)
            if x["en_es"]:
                self.por_club[x["current_club_name"]].append(x)

    def buscar(self, nombre, club):
        c = self.por_nombre.get(norm(nombre), [])
        pal = set(norm(club).split()) - {"cd", "cf", "ud", "sd", "fc", "real", "club", "ad", "de"}
        c = sorted(c, key=lambda x: (-len(pal & set(norm(x["current_club_name"]).split())), -x["en_es"],
                                     -self.valor.get(x["player_id"], 0)))
        return c[0] if c else None

    def jugador(self, x, nombre, base, pos=None):
        v = self.valor.get(x["player_id"], 0) if x else 0
        r = azar(nombre)
        me = round(58 + 2.4 * math.log2(max(v, 25e3) / 50e3)) if v else base + r.randint(-4, 3)
        me = max(52, min(71, round(me * .7 + base * .3) + r.randint(-1, 1)))
        if x:
            dob = int(x["date_of_birth"].replace("-", ""))
            pos = TM_POS.get(x["position"].split(" - ")[-1], pos if pos is not None else 5)
            nac = "Spain" if "Spain" in x["citizenship"] else x["citizenship"].split("  ")[0].split(",")[0].strip()
            zurdo = int(x["foot"] == "left")
        else:
            dob, nac, zurdo = int(f"{r.randint(1994, 2006)}{r.randint(1, 12):02d}{r.randint(1, 28):02d}"), "Spain", int(r.random() < .22)
        return jugador_estimado(nombre, pos, me, dob, nac or "Spain", zurdo)


def colores_auto(nombre):
    r = azar(nombre)
    c = colorsys.hls_to_rgb(r.choice([0, .02, .1, .15, .36, .55, .6, .62, .78]), r.choice([.3, .4, .5]), .8)
    return "#%02x%02x%02x" % tuple(int(v * 255) for v in c), r.choice(["#ffffff", "#ffffff", "#111111", "#ffd800"])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for a in ("--fc27", "--rfef", "--tm"):
        ap.add_argument(a, required=True)
    ar = ap.parse_args()
    fichas = {}
    for l in (AQUI / "clubes.txt").read_text(encoding="utf-8").splitlines():
        if l and l[0] != "#" or l.startswith("#d"):
            c = l.split("|")
            fichas[c[0]] = c

    clubes, vistos = [], set()

    def alta(dato, liga, pais, jugadores, col=None):
        f = fichas.get(dato, [dato, "", "", "", "", ""])
        nombre = f[1] or dato
        auto = col or colores_auto(nombre)
        jugadores = [j for j in jugadores if (norm(j["n"]), j["dob"]) not in vistos]
        vistos.update((norm(j["n"]), j["dob"]) for j in jugadores)
        jugadores.sort(key=lambda j: -j["me"])
        top = [j["me"] for j in jugadores[:14]] or [60]
        fuerza = sum(top) / len(top)
        cap = int(f[5]) if f[5] else int(min(60000, 3500 * math.exp((fuerza - 60) * .13)) // 100 * 100)
        clubes.append(dict(n=nombre, l=liga, p=pais, c1=f[2] or auto[0], c2=f[3] or auto[1],
                           e=f[4] or f"Estadio {nombre}", a=cap, j=jugadores))

    por_liga = defaultdict(lambda: defaultdict(list))
    for f in leer(ar.fc27):
        if f["gender"].startswith("Men"):
            por_liga[f["league"]][f["club"]].append(jugador_fc27(f))

    for cod, dato, _, pais, _ in LIGAS:
        if dato:
            for club, js in sorted(por_liga[dato].items()):
                alta(club, cod, pais, js)

    tm = Transfermarkt(ar.tm)
    for c in clubes:                       # recién ascendidos con pocos jugadores en FC 27
        for x in tm.por_club.get(RELLENO.get(c["n"], ""), []):
            j = tm.jugador(x, x["nombre"], 64)
            if len(c["j"]) < 22 and (norm(j["n"]), j["dob"]) not in vistos:
                vistos.add((norm(j["n"]), j["dob"]))
                c["j"].append(j)

    txt = Path(ar.rfef).read_text(encoding="utf-8")
    rf = json.loads(txt[txt.index("{"):txt.rindex("}") + 1])
    fuertes = {"Real Zaragoza": 67, "Huesca": 66, "Mirandés": 65, "Cultural Leonesa": 65, "Real Murcia": 65,
               "Hércules CF": 64, "FC Cartagena": 64, "Racing de Ferrol": 64, "SD Ponferradina": 64, "UD Ibiza": 64}
    casan = total = 0
    for t in rf["teams"]:
        base, js = fuertes.get(t["name"], 62), []
        for p in rf["players"][t["id"]]:
            pos = {"Portero": 0, "Defensa central": 3, "Defensa": 3, "Lateral": 1, "Mediocentro": 5,
                   "Centrocampista": 5, "Mediapunta": 6, "Extremo": 9}.get(p["pos"])
            pos = 11 if pos is None else pos        # delanteros
            x = tm.buscar(p["name"], t["name"])
            if x and pos != 0 and x["main_position"] == "Goalkeeper" or x and pos == 0 and x["main_position"] != "Goalkeeper":
                x = None                   # homónimo
            total, casan = total + 1, casan + bool(x)
            if pos in (1, 9) and azar(p["name"]).random() < .5:
                pos += 1
            js.append(tm.jugador(x, p["name"], base, pos))
        alta(t["name"], "ES3A" if t["group"] == 1 else "ES3B", "España", js, (t["c1"], t["c2"]))
    for club in RESERVA:
        alta(club, "ES4", "España", [tm.jugador(x, x["nombre"], 60) for x in tm.por_club[club]])

    for liga, pais in MUNDO.items():
        for club, js in sorted(por_liga[liga].items()):
            alta(club, "", pais, js)
    for liga in list(por_liga):
        for club, js in por_liga[liga].items():
            if club in SUELTOS:
                alta(club, "", SUELTOS[club], js)

    nacs = sorted({PAISES.get(j["nac"], j["nac"]) for c in clubes for j in c["j"]})
    ini = {n: i for i, n in enumerate(nacs)}
    nombres = {c["n"]: i for i, c in enumerate(clubes) if c["l"]}
    sal = dict(fecha="2026-09", ligas=[dict(id=a, n=c, p=d, niv=e) for a, _, c, d, e in LIGAS], nac=nacs,
               clubes=[[c["n"], c["l"], c["p"], c["c1"], c["c2"], c["e"], c["a"], nombres.get(FILIALES.get(c["n"]), -1)] for c in clubes],
               jug=[[[j["n"], ini[PAISES.get(j["nac"], j["nac"])], j["dob"], j["pos"], j["alt"], j["zurdo"], j["me"], *j["at"]]
                     for j in c["j"]] for c in clubes])
    salida = AQUI.parent / "www/js/data.js"
    salida.write_text("var DATA=" + json.dumps(sal, ensure_ascii=False, separators=(",", ":")) + ";\n"
                      "if(typeof module!=='undefined')module.exports=DATA;\n", encoding="utf-8")
    print(f"{len(clubes)} clubes, {sum(len(c['j']) for c in clubes)} jugadores, {salida.stat().st_size // 1024} KB")
    print(f"1ª RFEF: {casan}/{total} jugadores con edad y valor reales")
    sueltas = set(fichas) - {f for l in por_liga.values() for f in l} - {t["name"] for t in rf["teams"]}
    print("fichas sin usar:", sueltas or "ninguna")
    for cod in ("ES1", "ES2", "ES3A", "ES3B", "ES4"):
        print(cod, *(f'{c["n"]}:{len(c["j"])}/{sum(j["pos"] == 0 for j in c["j"])}p' for c in clubes if c["l"] == cod))


if __name__ == "__main__":
    main()
