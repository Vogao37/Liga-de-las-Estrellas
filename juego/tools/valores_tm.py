#!/usr/bin/env python3
"""Baja los valores de mercado de Transfermarkt ya publicados y los deja listos para precios.py.

Uso: python3 tools/valores_tm.py CARPETA   (escribe vivos.json y perfiles_tm.csv; no vuelve a bajar lo que ya esté)

  nov26.csv                 cinco grandes ligas a 19-11-2026, de minmaxxxer en Hugging Face (CC BY 4.0)
  players, player_valuations  resto del mundo a junio de 2026, de dcaribou/transfermarkt-datasets
"""
import csv, gzip, json, pathlib, sys, urllib.request
C = pathlib.Path(sys.argv[1]); C.mkdir(parents=True, exist_ok=True); R2 = 'https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/'
for f, u in (('nov26.csv', 'https://huggingface.co/datasets/minmaxxxer/transfermarkt-player-market-values-2026-11/resolve/main/transfermarkt_player_market_values_2026_11.csv'), ('players.csv.gz', R2 + 'players.csv.gz'), ('player_valuations.csv.gz', R2 + 'player_valuations.csv.gz')):
    if not (C / f).exists(): urllib.request.urlretrieve(u, C / f)
lee = lambda f: csv.DictReader(gzip.open(C / f, 'rt', encoding='utf8') if f.endswith('.gz') else open(C / f, encoding='utf8'))
val, per = {}, {}
for x in lee('player_valuations.csv.gz'):
    if x['date'] > val.get(x['player_id'], ('2025-10',))[0] and x['market_value_in_eur']: val[x['player_id']] = (x['date'], float(x['market_value_in_eur']))
for x in lee('players.csv.gz'): per[x['player_id']] = (x['name'], x['date_of_birth'][:10])
for x in lee('nov26.csv'):
    per[x['player_id']] = (x['name'], x['date_of_birth'][:10])
    if x['market_value_eur']: val[x['player_id']] = ('2026-11-19', float(x['market_value_eur']))
json.dump({k: v[1] for k, v in val.items()}, open(C / 'vivos.json', 'w'))
with open(C / 'perfiles_tm.csv', 'w', newline='', encoding='utf8') as f:
    w = csv.writer(f); w.writerow(['player_id', 'player_name', 'date_of_birth', 'name_in_home_country']); w.writerows([k, n, d, ''] for k, (n, d) in per.items())
print(len(val), 'valores,', sum(v[0] > '2026-11' for v in val.values()), 'de noviembre de 2026,', len(per), 'fichas')
