"""Reparte las caras inventadas (hechas con IA) entre los jugadores que no tienen foto y monta las láminas.
  python3 tools/rostros.py cupos                          cuántas caras hacen falta de cada aspecto
  python3 tools/rostros.py monta CARPETA [--lado 116] [--calidad 56]   CARPETA: N.jpg + idx.jsonl {i, t aspecto, ed edad, b barba}
Lámina por club de data.js, en el orden de sus jugadores sin foto (8 por fila): www/rostros/<club>.webp. Las de los jugadores que
el juego inventa van aparte, por aspecto: www/rostros/r_<aspecto>_<n>.webp. Las caras no representan a los futbolistas reales."""
import argparse, collections, json, math, pathlib, random, re, sys, unicodedata
R = pathlib.Path(__file__).resolve().parent.parent / 'www'
lee = lambda f: (R / 'js' / f).read_text('utf8')
obj = lambda f, v: (lambda s: json.JSONDecoder().raw_decode(s[s.index(v) + len(v):])[0])(lee(f))
D = obj('data.js', 'var DATA='); FOT = {i for l in obj('fotos.js', 'var FOTOS=').values() for i in l}
cj = lee('caras.js'); ZONA = {n.replace('_', ' '): z for z, l in re.findall(r"(\w+): '([^']+)'", cj[cj.index('const DE'):cj.index('const zona')]) for n in l.split()}
# aspecto según la zona cuando el nombre no aclara nada
MEZ = {'norte': {'norte': 90, 'este': 10}, 'este': {'este': 74, 'norte': 22, 'sur': 4}, 'sur': {'sur': 90, 'este': 8, 'norte': 2}, 'arabe': {'arabe': 84, 'sur': 9, 'africa': 7}, 'africa': {'africa': 93, 'mixto': 7}, 'caribe': {'africa': 76, 'mixto': 24}, 'brasil': {'mixto': 40, 'sur': 27, 'africa': 24, 'este': 9}, 'andes': {'andes': 76, 'sur': 15, 'mixto': 9}, 'plata': {'sur': 66, 'este': 14, 'andes': 17, 'norte': 3}, 'oriente': {'oriente': 100}, 'sudeste': {'oriente': 60, 'andes': 40}}
PAIS = {'Colombia': {'mixto': 38, 'africa': 32, 'andes': 20, 'sur': 10}, 'Venezuela': {'mixto': 40, 'africa': 18, 'andes': 22, 'sur': 20}, 'Ecuador': {'africa': 48, 'mixto': 26, 'andes': 26}, 'Panamá': {'africa': 48, 'mixto': 34, 'andes': 18}, 'Costa Rica': {'andes': 48, 'mixto': 26, 'sur': 26}, 'Honduras': {'africa': 34, 'mixto': 34, 'andes': 32}, 'Chile': {'andes': 58, 'sur': 40, 'este': 2}, 'Paraguay': {'andes': 52, 'sur': 48}, 'Uruguay': {'sur': 74, 'este': 14, 'mixto': 12}, 'Cabo Verde': {'africa': 62, 'mixto': 38}, 'Sudáfrica': {'africa': 84, 'mixto': 8, 'norte': 8}, 'Turquía': {'sur': 64, 'este': 18, 'arabe': 18}, 'Israel': {'sur': 62, 'arabe': 26, 'este': 12}, 'Kazajistán': {'oriente': 60, 'este': 40}, 'Uzbekistán': {'oriente': 55, 'arabe': 25, 'este': 20}, 'Nueva Caledonia': {'mixto': 60, 'africa': 40}, 'Surinam': {'africa': 80, 'mixto': 20}, 'Azerbaiyán': {'sur': 50, 'arabe': 40, 'este': 10}}
# países donde el apellido ayuda: qué parte es de cada origen antes de mirar el nombre, y cómo es el «local»
ORI = {'Francia': ({'local': 34, 'africa': 49, 'arabe': 17}, {'norte': 33, 'sur': 37, 'este': 10, 'africa': 13, 'mixto': 7}), 'Inglaterra': ({'local': 70, 'africa': 27, 'arabe': 3}, {'norte': 77, 'este': 8, 'mixto': 9, 'africa': 6}), 'Países Bajos': ({'local': 60, 'africa': 27, 'arabe': 13}, {'norte': 74, 'este': 11, 'mixto': 9, 'africa': 6}), 'Bélgica': ({'local': 55, 'africa': 32, 'arabe': 13}, {'norte': 60, 'sur': 21, 'este': 8, 'africa': 6, 'mixto': 5}), 'Alemania': ({'local': 62, 'africa': 13, 'arabe': 6, 'balcan': 19}, {'norte': 69, 'este': 26, 'mixto': 5}), 'Suiza': ({'local': 48, 'africa': 20, 'arabe': 5, 'balcan': 27}, {'norte': 45, 'este': 25, 'sur': 30}), 'Austria': ({'local': 66, 'africa': 8, 'arabe': 4, 'balcan': 22}, {'norte': 50, 'este': 50}), 'Luxemburgo': ({'local': 55, 'africa': 15, 'balcan': 30}, {'norte': 50, 'sur': 50}), 'Estados Unidos': ({'local': 66, 'africa': 11, 'hispano': 17, 'balcan': 6}, {'norte': 52, 'este': 16, 'sur': 18, 'africa': 8, 'mixto': 6}), 'Canadá': ({'local': 56, 'africa': 36, 'arabe': 8}, {'norte': 66, 'este': 20, 'sur': 14}), 'Portugal': ({'local': 78, 'africa': 22}, {'sur': 78, 'este': 3, 'mixto': 12, 'africa': 7}), 'España': ({'local': 94, 'africa': 3, 'arabe': 3}, MEZ['sur']), 'Italia': ({'local': 93, 'africa': 5, 'arabe': 2}, {'sur': 84, 'este': 14, 'norte': 2}), 'Suecia': ({'local': 78, 'africa': 9, 'arabe': 6, 'balcan': 7}, MEZ['norte']), 'Dinamarca': ({'local': 86, 'africa': 8, 'arabe': 6}, MEZ['norte']), 'Noruega': ({'local': 86, 'africa': 9, 'arabe': 5}, MEZ['norte']), 'Finlandia': ({'local': 88, 'africa': 6, 'balcan': 6}, MEZ['norte']), 'Escocia': ({'local': 95, 'africa': 5}, MEZ['norte']), 'Irlanda': ({'local': 88, 'africa': 12}, MEZ['norte']), 'Gales': ({'local': 85, 'africa': 15}, MEZ['norte']), 'Australia': ({'local': 72, 'africa': 12, 'arabe': 3, 'balcan': 13}, {'norte': 78, 'este': 14, 'sur': 8})}
FIN = {'africa': {'africa': 84, 'mixto': 16}, 'arabe': {'arabe': 88, 'sur': 12}, 'balcan': {'este': 62, 'sur': 38}, 'hispano': {'andes': 62, 'sur': 38}}
CLASE = {'arabe': 'arabe', 'africa': 'africa', 'andes': 'hispano', 'plata': 'hispano'}; LUSO = {'Cabo Verde', 'Angola', 'Mozambique', 'Guinea-Bisáu', 'Guinea Ecuatorial', 'Sudáfrica'}; BALC = {'Serbia', 'Croacia', 'Bosnia', 'Montenegro', 'Albania', 'Kosovo', 'Macedonia del Norte', 'Turquía'}

# ajustes a mano para los más conocidos sin foto: letra de la lámina de donde sale su cara inventada (orden de RES más abajo)
AJ = {'Francia': {'g': 'Dayot Upamecano|Mohamed Simakan|Arnaud Kalimuendo|Mathys Tel|Randal Kolo Muani|Chrislain Matsima|Ismaëlo Ganiou|Thierno Barry|Jean-Mattéo Bahoya|Kévin Danois|Jonathan Ikoné|Jean Baptiste Gorby|Adama Camara', 'h': 'Ousmane Dembélé|Hugo Ekitiké|Corentin Tolisso|Armand Laurienté|Wilson Odobert|Jérémy Jacquet|Alexandre Lacazette', 'd': 'Maghnes Akliouche', 'a': 'Estéban Lepaul|Enzo Le Fée|Lucas Chevalier|Clément Lenglet|Tristan Crama', 'b': 'Lucas Da Cunha'},
      'Brasil': {'h': 'Gabriel|Murillo|Antony|Estêvão|Savinho|Natan|João Gomes|André|Marcos Leonardo|Diego Carlos|Igor Julio', 'b': 'Bento|Yan Couto|Gabriel Strefezza|Alex Telles'}, 'Italia': {'g': 'Moise Kean|Michael Kayode|Michael Folorunsho|Honest Ahanor'},
      'Portugal': {'h': 'Nuno Mendes|Matheus Nunes|Otávio|Thierry Correia|Youssef Chermiti|Tiago Santos', 'g': 'Gelson Martins|Nélson Semedo|Geovany Quenda|Carlos Forbs|Roger Fernandes|Mateus Mané', 'b': 'Rodrigo Mora|João Mário|Leonardo Lelo|Luís Esteves|Pedro Rebocho|Zé Pedro|Ricardo Mangas|Dinis Pinto'},
      'Países Bajos': {'h': 'Jurriën Timber|Quinten Timber|Donyell Malen|Danilho Doekhi|Ryan Flamingo|Milan van Ewijk|Gjivai Zechiël|Philippe Sandler', 'a': 'Matthijs de Ligt|Joël Veltman', 'g': 'Jorrel Hato|Brian Brobbey|Jordan Teze|Lutsharel Geertruida|Crysencio Summerville|Antoni Milambo|Ezechiel Banzuzi', 'd': 'Sami Ouaissa'},
      'España': {'h': 'Cristhian Mosquera', 'g': 'Ansu Fati|Álvaro Djaló', 'a': 'Dubasin', 'b': 'Catena'},
      'Alemania': {'h': 'Serge Gnabry|Kevin Schade|Julian Chabot|Lukas Nmecha|Felix Uduokhai|Linton Maina|Derry Scherhant', 'a': 'Tom Bischof|Patrick Mainka|Timo Werner', 'g': 'Danny da Costa|Nnamdi Collins|Bright Arrey-Mbi|Noel Futkeu|Ilyas Ansah', 'd': 'Soufiane El-Faouzi|Saïd El Mala'},
      'Inglaterra': {'a': 'Benjamin White|Ross Barkley|Keane Lewis-Potter|Lewis Dunk|Tyler Dibling|Charlie Hughes|Josh Brownhill|Harrison Armstrong|Lloyd Jones|Ben Sheaf|Dan Neil|Ross Sykes|Todd Cantwell', 'h': 'Tino Livramento|Tyrick Mitchell|Joe Gomez|Ruben Loftus-Cheek|Myles Lewis-Skelly|Jamie Gittens|Ryan Sessegnon|Jobe Bellingham|Ainsley Maitland-Niles|Jaidon Anthony|James Justin|Kyle Walker|Reiss Nelson|Ethan Nwaneri|Ayden Heaven|Alex Oxlade-Chamberlain|Dujon Sterling|Caleb Taylor', 'g': 'Fikayo Tomori|Callum Hudson-Odoi|Tammy Abraham|Tosin Adarabioyo|Jaden Philogene|Joe Willock|Keinan Davis|Eddie Nketiah|Brooke Norton-Cuffy|Bashir Humphreys'},
      'Uruguay': {'h': 'Ronald Araujo|Maximiliano Araújo', 'b': 'Facundo Bernal|Franco Israel'}, 'Bélgica': {'a': 'Bryan Heynen|Senne Lynen|Matte Smets|Olivier Deman|Benito Raman', 'g': 'Roméo Lavia|Mandela Keita|Lucas Noubi|Christian Kabasele'},
      'Suiza': {'g': 'Denis Zakaria|Aurèle Amenda|Jordan Lotomba|Dereck Kutesa', 'h': 'Johan Manzambi|Edimilson Fernandes'}, 'Estados Unidos': {'b': 'Johnny Cardoso', 'e': 'Alejandro Zendejas', 'g': 'Yunus Musah', 'a': 'Rokas Pukštas|Djordje Mihailovic', 'h': 'Gianluca Busio'},
      'Irlanda': {'a': 'Caoimhín Kelleher', 'h': 'Andrew Omobamidele'}, 'Dinamarca': {'g': 'Patrick Dorgu|William Osula', 'h': 'Alexander Bah', 'd': 'Adam Daghim'}, 'Gales': {'h': 'Sorba Thomas'}, 'Suecia': {'d': 'Yasin Ayari', 'g': 'Isak Hien|Jens-Lys Cajuste', 'h': 'Niclas Eliasson'},
      'Colombia': {'g': 'Jhon Durán|Jhon Lucumí|Yerson Mosquera|Álvaro Angulo|Hugo Rodallega|Edwuin Cetré|Nelson Deossa|Álvaro Montero|Jaminton Campaz|Juan Ferney Otero', 'h': 'Santiago Arias|Sebastián Villa'}, 'Ecuador': {'h': 'Pervis Estupiñán', 'g': 'Enner Valencia', 'b': 'Hernán Galíndez', 'e': 'Gonzalo Valle'},
      'Austria': {'a': 'Patrick Wimmer'}, 'Noruega': {'h': 'Joshua King'}, 'Canadá': {'g': 'Promise David', 'b': 'Jonathan Osorio'}, 'Finlandia': {'a': 'Naatan Skyttä|Kaan Kairinen'}, 'Luxemburgo': {'a': 'Anthony Moris'}, 'México': {'b': 'Germán Berterame'}}
def saca(d, r):
    x = r * sum(d.values())
    for k, v in d.items():
        x -= v
        if x <= 0: return k
    return k
def gramas(n):
    t = ' ' + re.sub(r'[^a-z ]', '', unicodedata.normalize('NFD', n.lower().replace('ø', 'o').replace('ı', 'i').replace('ß', 'ss')).encode('ascii', 'ignore').decode()) + ' '; return [t[i:i + k] for k in (2, 3, 4) for i in range(len(t) - k + 1)]
def jugadores():
    i = 0
    for c, l in enumerate(D['jug']):
        for d in l: yield i, c, d[0], D['nac'][d[1]], d[2]; i += 1
def tipos():
    """Aspecto de cada jugador sin foto: país y, donde ayuda, el nombre (Bayes con trozos de palabra; dos vueltas para aprender de los dudosos)."""
    L = list(jugadores()); cl = {}
    for i, c, n, p, _ in L:
        z = ZONA.get(p, 'mezcla'); k = CLASE.get(z)
        if p in LUSO: k = None
        if p in BALC: k = 'balcan'
        if p in ('Escocia', 'Irlanda del Norte', 'Islandia', 'Dinamarca', 'Noruega', 'Suecia', 'Austria', 'España', 'Italia', 'Gales'): k = 'local'
        if k: cl[i] = (k, p if k == 'local' else None)
    for vuelta in range(3):
        cu = collections.defaultdict(collections.Counter); tot = collections.Counter()
        for i, c, n, p, _ in L:
            if i in cl:
                k = cl[i][0]; q = ['local:' + p] if k == 'local' else [k]; q += ['local'] if k == 'local' else []
                for g in gramas(n):
                    for x in q: cu[x][g] += 1; tot[x] += 1
        V = 60000; lp = lambda k, g: math.log((cu[k][g] + .3) / (tot[k] + .3 * V)); post = {}
        for i, c, n, p, _ in L:
            if p not in ORI: continue
            pr = ORI[p][0]; s = {}
            for k, v in pr.items():
                kk = 'local:' + p if k == 'local' and tot['local:' + p] > 4000 else k; s[k] = math.log(v) + .55 * sum(max(lp(kk, g), lp('local', g)) if k == 'local' else lp(k, g) for g in gramas(n))
            m = max(s.values()); e = {k: math.exp(v - m) for k, v in s.items()}; z = sum(e.values()); post[i] = {k: v / z for k, v in e.items()}
            k = max(post[i], key=post[i].get)
            if post[i][k] > .9: cl[i] = (k, None)
            elif i in cl: del cl[i]
    T = {}
    for i, c, n, p, b in L:
        r = random.Random(i * 97 + 5)
        if p in ORI: k = saca(post[i], r.random()); T[i] = saca(ORI[p][1] if k == 'local' else FIN[k], r.random())
        else: T[i] = saca(PAIS.get(p) or MEZ[ZONA.get(p, 'norte')], r.random())
    COD = dict(zip('abcdefgh', ['norte', 'sur', 'este', 'arabe', 'andes', 'oriente', 'africa', 'mixto'])); me = [d[6] for l in D['jug'] for d in l]; nom = collections.defaultdict(list)
    for i, c, n, p, _ in L: nom[n, p].append(i)
    for p, q in AJ.items():
        for k, l in q.items():
            for n in l.split('|'):
                if (n, p) in nom: T[max(nom[n, p], key=lambda i: me[i])] = COD[k]
                else: print('ajuste sin jugador:', n, p, file=sys.stderr)
    return L, T, post
RES = {'sur': 460, 'este': 220, 'africa': 300, 'norte': 200, 'mixto': 220, 'andes': 190, 'arabe': 130, 'oriente': 60} # caras de reserva para los jugadores que salgan de la cantera
if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('que', choices=['cupos', 'monta', 'mira']); a.add_argument('dir', nargs='?'); a.add_argument('--lado', type=int, default=96); a.add_argument('--calidad', type=int, default=56); a = a.parse_args()
    L, T, post = tipos(); sin = [x for x in L if x[0] not in FOT]; n = collections.Counter(T[x[0]] for x in sin)
    if a.que == 'cupos': print(json.dumps({t: n[t] + RES[t] for t in RES})); sys.exit()
    if a.que == 'mira':
        for q in ['Francia', 'Inglaterra', 'Alemania', 'Portugal', 'España', 'Italia', 'Países Bajos', 'Estados Unidos', 'Suecia', 'Suiza']:
            l = [x for x in sin if x[3] == q]; random.Random(2).shuffle(l); print(q, collections.Counter(max(post[x[0]], key=post[x[0]].get) for x in l).most_common()); print('   ', '; '.join(f"{x[2]}={max(post[x[0]], key=post[x[0]].get)}" for x in l[:22]))
        sys.exit()
    # montar: a cada jugador la cara de su aspecto que mejor le va por edad; las más jóvenes que sobran quedan de reserva
    import shutil
    from PIL import Image
    dr = pathlib.Path(a.dir); caras = [json.loads(x) for x in open(dr / 'idx.jsonl')]; por = collections.defaultdict(list)
    COD = dict(zip(['norte', 'sur', 'este', 'arabe', 'andes', 'oriente', 'africa', 'mixto'], 'abcdefgh')); BIEN = {k: k for k in COD}
    for x in caras: por[BIEN.get(x['t'], 'mixto')].append(x)
    dest = R / 'rostros'; shutil.rmtree(dest, ignore_errors=True); dest.mkdir(); asig = {}; esp = {}; reserva = {}
    for t, l in por.items():
        l.sort(key=lambda x: x['i']); ju = sorted((x for x in sin if T[x[0]] == t), key=lambda x: -x[4]); nr = min(RES[t], max(12, len(l) // 6)); l.sort(key=lambda x: (x['ed'] + (1.5 if x['b'] > .3 else 0)))
        nr = min(nr, max(12, len(l) - len(ju))); paso = len(l) / nr; ap = {l[int(k * paso * .6)]['i'] for k in range(nr)}; reserva[t] = [x for x in l if x['i'] in ap]; uso = [x for x in l if x['i'] not in ap]; n = collections.Counter(); lig = collections.Counter()
        for k, x in enumerate(ju): # parecido orden de edad; si faltan caras, repite las menos usadas y nunca en la misma liga si puede
            m = k * len(uso) // len(ju); li = D['clubes'][x[1]][1]; q = min(range(max(0, m - 60), min(len(uso), m + 61)), key=lambda z: (lig[uso[z]['i'], li], n[z], abs(z - m))); n[q] += 1; lig[uso[q]['i'], li] += 1; asig[x[0]] = uso[q]
    usadas = collections.Counter(); W = 8; peso = 0; rep = 0
    def lamina(l, f):
        global peso
        im = Image.new('RGB', (W * a.lado, math.ceil(len(l) / W) * a.lado), '#9fb0cc')
        for k, (x, esp_) in enumerate(l):
            z = Image.open(dr / f"{x['i']}.jpg").resize((a.lado, a.lado), Image.LANCZOS); im.paste(z.transpose(Image.FLIP_LEFT_RIGHT) if esp_ else z, (k % W * a.lado, k // W * a.lado))
        im.save(dest / f, quality=a.calidad, method=6); peso += (dest / f).stat().st_size
    club = collections.defaultdict(list)
    for x in sin: club[x[1]].append(x[0])
    for c, l in club.items():
        o = []
        for i in l: x = asig[i]; usadas[x['i']] += 1; rep += usadas[x['i']] > 1; o.append((x, usadas[x['i']] % 2 == 0))
        lamina(o, f'{c}.webp')
    for t, l in reserva.items():
        for k in range(0, len(l), 32): lamina([(x, 0) for x in l[k:k + 32]], f'r_{COD[t]}_{k // 32}.webp')
    mez = {n: PAIS.get(n) or MEZ[ZONA[n]] for n in D['nac'] if n in ZONA and n not in ORI}
    for n, (pr, lo) in ORI.items():
        s = sum(pr.values()); m = collections.Counter()
        for k, v in pr.items():
            d = lo if k == 'local' else FIN[k]; sd = sum(d.values())
            for q, w in d.items(): m[q] += v / s * w / sd * 100
        mez[n] = {q: round(w) for q, w in m.items() if round(w)}
    js = f"/* Generado por tools/rostros.py: caras inventadas con IA para quien no tiene foto. No representan a los futbolistas reales. r: cuántas hay de reserva por aspecto; m: aspectos por país */\nvar ROSTROS={json.dumps({'r': {COD[t]: len(l) for t, l in reserva.items()}, 'm': {n: {COD[q]: w for q, w in m.items()} for n, m in mez.items()}}, ensure_ascii=False, separators=(',', ':'))};\nif (typeof module !== 'undefined') module.exports = ROSTROS;\n"
    (R / 'js' / 'rostros.js').write_text(js, 'utf8'); print(len(sin), 'jugadores,', len(caras), 'caras,', rep, 'repetidas (una de cada dos, reflejada),', sum(map(len, reserva.values())), 'de reserva,', round(peso / 1e6, 1), 'MB')
