#!/usr/bin/env python3
"""Genera www/js/precios.js: valor de mercado (Transfermarkt) de cada jugador real, en el orden de data.js.

Uso: python3 tools/precios.py --vivos <vivos.json de valores_tm.py> --perfiles <perfiles_tm.csv>,<player_profiles.csv> --antiguos <player_latest_market_value.csv> --recientes <test_predictions.csv.gz>

Fuentes, de más a menos fiables:
  1. ESTRELLAS: cifras publicadas en la actualización de diciembre de 2026.
  2. vivos: noviembre de 2026 en las cinco grandes ligas y junio de 2026 en el resto (tools/valores_tm.py).
     recientes: valores de mayo-junio de 2026 (github.com/ah13Git/soccer-market-value).
  3. antiguos: último valor hasta septiembre de 2025 (github.com/salimt/football-datasets), puesto al día con la edad y el nivel actual.
  4. Sin dato: regresión con la media, la edad, el puesto y la liga, ajustada con los grupos 1 y 2.
"""
import argparse, collections, csv, difflib, gzip, json, math, os, re, subprocess, sys, unicodedata
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
csv.field_size_limit(10**9)
# millones de euros, actualización de diciembre de 2026: (nombre en el juego, año de nacimiento)
ESTRELLAS = {('Lamine Yamal', 2007): 250, ('Kylian Mbappé', 1998): 200, ('Jude Bellingham', 2003): 200, ('Pedri', 2002): 150, ('Arda Güler', 2005): 120, ('Fermín', 2003): 120, ('Vini Jr.', 2000): 110,
             ('Julián Álvarez', 2000): 110, ('Pau Cubarsí', 2007): 100, ('Federico Valverde', 1998): 80, ('Aurélien Tchouaméni', 2000): 65, ('Erling Haaland', 2000): 220, ('Declan Rice', 1999): 120, ('Cole Palmer', 2002): 110,
             ('Bukayo Saka', 2001): 110, ('Michael Olise', 2001): 200, ('Jamal Musiala', 2003): 50, ('Antonio Nusa', 2005): 70, ('Felix Nmecha', 2000): 70, ('Nico Paz', 2004): 100, ('Lautaro Martínez', 1997): 80,
             ('Kenan Yildiz', 2005): 75, ('Francesco Pio Esposito', 2005): 70, ('Vitinha', 20000213): 140, ('João Neves', 2004): 140, ('Khvicha Kvaratskhelia', 2001): 130, ('Désiré Doué', 2005): 120, ('Ousmane Dembélé', 1997): 90,
             ('Javi Hernández', 2004): 20}

def letras(s):
    s = re.sub(r'\(\d+\)', '', s)
    for a, b in zip('øłıđßæØŁĐ', ['o', 'l', 'i', 'd', 'ss', 'ae', 'O', 'L', 'D']): s = s.replace(a, b)
    s = ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).lower()
    return re.sub(r'[^a-z ]', ' ', s).split()

def parecido(a, b):
    A, B = set(a), set(b); c = A & B
    return len(c) * 2 + sum(1 for x in A - c for y in B - c if len(x) > 2 and len(y) > 2 and (x.startswith(y[:4]) or y.startswith(x[:4])))

def igual(x, y): return x == y or {x, y} == {'jr', 'junior'} or len(x) > 3 and len(y) > 3 and difflib.SequenceMatcher(None, x, y).ratio() > .66
def solo_nombre(t, r):
    """¿Nacieron el mismo día y como mucho comparten el nombre de pila? Entonces son dos personas"""
    n = r[1]; o = n + [y for y in r[3] if y not in n]
    if len(t) < 2 or len(n) < 2 or difflib.SequenceMatcher(None, ''.join(t), ''.join(n)).ratio() > .8: return False
    return not any(igual(x, y) for a, x in enumerate(t) for b, y in enumerate(o) if a or b and y != n[0])

def jugadores():
    js = "const K=require('%s/www/js/core.js'),o=[];K.DATA.jug.forEach((l,c)=>l.forEach(d=>o.push([d[0],d[2],d[3],d[6],K.DATA.clubes[c][1]])));process.stdout.write(JSON.stringify(o))" % RAIZ
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)

def casa(js, f):
    """índice del juego → identificador de Transfermarkt, por fecha de nacimiento y nombre"""
    dia, nom = collections.defaultdict(list), collections.defaultdict(list)
    vistos, fichas = set(), {}
    for x in (x for g in f.split(',') for x in csv.DictReader(open(g))):
        if x['player_id'] in vistos: continue
        vistos.add(x['player_id']); n = letras(x['player_name']); r = (x['player_id'], n, x['date_of_birth'].replace('-', '')[:8], letras(x['name_in_home_country'] or ''))
        fichas[r[0]] = r
        if r[2]: dia[r[2]].append(r)
        nom[' '.join(n)].append(r)
    m = {}
    for i, (n, d, *_) in enumerate(js):
        t = letras(n); g = lambda r: max(parecido(t, r[1]), parecido(t, r[3])); b = max(dia.get(str(d), []), key=g, default=None)
        if b and g(b) >= 1 and not solo_nombre(t, b): m[i] = b[0]; continue
        q = nom.get(' '.join(t), [])
        if len(q) == 1 and (not q[0][2] or abs(int(q[0][2][:4]) - d // 10000) <= 1): m[i] = q[0][0]
    # dos jugadores con la misma ficha: vale el que más se parece, y el filial repetido con el nombre más corto o más largo
    for k in [k for k, c in collections.Counter(m.values()).items() if c > 1]:
        l = [i for i, q in m.items() if q == k]; r = fichas[k]; l.sort(key=lambda i: -max(parecido(letras(js[i][0]), r[1]), parecido(letras(js[i][0]), r[3]))); a = set(letras(js[l[0]][0]))
        for i in l[1:]:
            if not (set(letras(js[i][0])) <= a or a <= set(letras(js[i][0]))): del m[i]
    return m

def minimos(X, y, lam=1e-2):
    """regresión lineal con un poco de amortiguación, sin dependencias"""
    n = len(X[0]); A = [[lam * (i == j) for j in range(n)] + [0.] for i in range(n)]
    for f, v in zip(X, y):
        nz = [(i, a) for i, a in enumerate(f) if a]
        for i, a in nz:
            for j, b in nz: A[i][j] += a * b
            A[i][n] += a * v
    for i in range(n):
        p = max(range(i, n), key=lambda k: abs(A[k][i])); A[i], A[p] = A[p], A[i]
        for k in range(n):
            if k != i and A[k][i]:
                q = A[k][i] / A[i][i]; A[k] = [a - q * b for a, b in zip(A[k], A[i])]
    return [A[i][n] / A[i][i] for i in range(n)]

NUDOS = [17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 38]
def tramo(e):
    """edad repartida entre los dos nudos vecinos: curva por tramos rectos"""
    o = [0.] * len(NUDOS); e = min(max(e, NUDOS[0]), NUDOS[-1])
    for i in range(len(NUDOS) - 1):
        if e <= NUDOS[i + 1]: q = (e - NUDOS[i]) / (NUDOS[i + 1] - NUDOS[i]); o[i], o[i + 1] = 1 - q, q; break
    return o
def fila(j, ligas):
    n, d, pos, me, l = j; e = 2026.95 - (d // 10000 + (d // 100 % 100 - 1) / 12 + d % 100 / 365); x = (me - 70) / 10
    return tramo(e) + [x, x * x, x * max(0, 24 - e) / 5, x * max(0, e - 30) / 4] + [float(pos == k) for k in range(1, 12)] + [float(l == k) for k in ligas]
def redondo(v):
    """escalones como los de Transfermarkt"""
    for lim, paso in ((1e5, 25e3), (1e6, 5e4), (2e6, 1e5), (5e6, 25e4), (1e7, 5e5), (3e7, 1e6), (6e7, 25e5), (9e9, 5e6)):
        if v < lim: return max(25000, round(v / paso) * paso)

def main():
    a = argparse.ArgumentParser(); [a.add_argument('--' + k, required=True) for k in ('perfiles', 'antiguos', 'recientes')]; a.add_argument('--vivos'); a = a.parse_args()
    js = jugadores(); m = casa(js, a.perfiles); ab = gzip.open if a.recientes.endswith('.gz') else open
    rec = {x['player_id']: float(x['market_value_in_eur'] or 0) for x in csv.DictReader(ab(a.recientes, 'rt')) if x['season'] == '2025'}
    ant = {x['player_id']: (float(x['value'] or 0), x['date_unix'][:4]) for x in csv.DictReader(open(a.antiguos))}
    viv = json.load(open(a.vivos)) if a.vivos else {}
    est = {}
    for (n, y), v in ESTRELLAS.items():
        q = [i for i, j in enumerate(js) if y in (j[1] // 10000, j[1]) and (j[0] == n or set(letras(n)) <= set(letras(j[0])))]
        if len(q) != 1: q = [i for i in q if js[i][0] == n]
        if len(q) != 1: print('estrella sin casar:', n, y, [js[i] for i in q], file=sys.stderr); continue
        est[q[0]] = v * 1e6
    obs = {i: viv[k] for i, k in m.items() if viv.get(k)}; obs.update({i: rec[k] for i, k in m.items() if i not in obs and rec.get(k)}); obs.update(est)
    ligas = sorted({j[4] for j in js}); X = {i: fila(js[i], ligas) for i in range(len(js))}; ks = [i for i in obs if obs[i] >= 25000]
    # las ligas sin valores recientes aprenden de los antiguos, con la caída media por edad ya incluida en la curva
    cnt = collections.Counter(js[i][4] for i in ks); extra = [i for i, k in m.items() if i not in obs and ant.get(k, (0,))[0] > 0 and ant[k][1] == '2025']
    ks2 = ks + extra; y2 = [math.log(obs[i] if i in obs else ant[m[i]][0]) for i in ks2]; b = minimos([X[i] for i in ks2], y2); pred = lambda i: sum(p * q for p, q in zip(b, X[i]))
    err = sorted(abs(pred(i) - math.log(obs[i])) for i in ks); print('regresión: error mediano ×%.2f, %d con valor reciente, %d de 2025' % (math.exp(err[len(err) // 2]), len(ks), len(extra)), file=sys.stderr)
    # cómo cambió en un año el valor de quien tiene los dos datos, según la edad
    par = [(i, math.log(rec[k] / ant[k][0])) for i, k in m.items() if rec.get(k) and ant.get(k, (0, 0))[0] > 0 and ant[k][1] == '2025']
    dr = minimos([tramo(2026.95 - js[i][1] / 1e4) for i, _ in par], [v for _, v in par], 1.); print('cambio anual por edad:', {n: round(math.exp(v), 2) for n, v in zip(NUDOS, dr)}, file=sys.stderr)
    out = []; tipo = collections.Counter()
    for i, j in enumerate(js):
        k = m.get(i)
        if i in obs: v = obs[i]; tipo['reciente'] += 1
        elif k and ant.get(k, (0,))[0] > 0:
            d = 1.4 * sum(p * q for p, q in zip(dr, tramo(2026.95 - j[1] / 1e4))) if ant[k][1] == '2025' else 0; w = .55 if ant[k][1] == '2025' else .2
            v = math.exp(w * (math.log(ant[k][0]) + d) + (1 - w) * pred(i)); tipo['2025 al día' if w > .5 else 'más antiguo'] += 1
        else: v = math.exp(pred(i)); tipo['regresión'] += 1
        out.append(int((v if i in est else redondo(v)) / 1000))
    print(dict(tipo), file=sys.stderr)
    # números en base 36 separados por comas, en miles de euros
    b36 = lambda n: b36(n // 36) + '0123456789abcdefghijklmnopqrstuvwxyz'[n % 36] if n else ''
    s = ','.join(b36(v) for v in out); f = os.path.join(RAIZ, 'www/js/precios.js')
    open(f, 'w').write("/* Valor de mercado de cada jugador real, en miles de euros y en base 36, en el orden de data.js. Lo genera tools/precios.py. */\n(function (r) { const P = '%s'.split(',').map(x => parseInt(x, 36) * 1000); if (typeof module !== 'undefined') module.exports = P; else r.PRECIOS = P; })(typeof window !== 'undefined' ? window : globalThis);\n" % s)
    json.dump({'b': b, 'ligas': ligas, 'out': out}, open('/tmp/precios_dbg.json', 'w')) if os.environ.get('DBG') else None
    for n in ('Lamine Yamal', 'Isco', 'Koke', 'Cristiano Ronaldo', 'Lionel Messi', 'Nico Williams', 'Raphinha', 'Rodri', 'Aritz Aduriz'):
        for i, j in enumerate(js):
            if j[0] == n: print(j, out[i] / 1000, file=sys.stderr)
if __name__ == '__main__': main()
