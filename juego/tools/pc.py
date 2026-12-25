#!/usr/bin/env python3
"""Junta todo el juego en un solo archivo HTML para jugar en el ordenador con doble clic, sin instalar nada.

Uso: python3 tools/pc.py [salida]     (por defecto, PC-FURGOL.html)
"""
import base64, pathlib, re, sys
RAIZ = pathlib.Path(__file__).resolve().parent.parent; W = RAIZ / 'www'; SAL = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / 'PC-FURGOL.html'
TIPO = {'.webp': 'image/webp', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.png': 'image/png'}
b64 = lambda f: base64.b64encode(f.read_bytes()).decode()
html = (W / 'index.html').read_text(encoding='utf8')
css = re.sub(r'url\(([\w./-]+\.(?:webp|woff2|png))\)', lambda m: f'url(data:{TIPO[pathlib.Path(m[1]).suffix]};base64,{b64(W / m[1])})', (W / 'style.css').read_text(encoding='utf8'))
fich = sorted(f for d in ('escudos', 'fotos', 'rostros', 'musica') for f in (W / d).iterdir() if f.suffix in TIPO)
arch = 'var ARCHIVOS={' + ',\n'.join(f'"{f.relative_to(W).as_posix()}":"{b64(f)}"' for f in fich) + '};\n' + '''(function(){var u={},T={webp:'image/webp',ogg:'audio/ogg',png:'image/png'};window.ruta=function(r){if(u[r])return u[r];var b=ARCHIVOS[r];if(!b)return r;b=atob(b);for(var n=b.length,a=new Uint8Array(n);n--;)a[n]=b.charCodeAt(n);delete ARCHIVOS[r];return u[r]=URL.createObjectURL(new Blob([a],{type:T[r.split('.').pop()]}))}})();'''
mete = lambda js: '<script>' + re.sub(r'</(script)', r'<\\/\1', js, flags=re.I) + '</script>'
icono = f'<link rel="icon" href="data:image/png;base64,{b64(RAIZ / "android/res/drawable/icono.png")}">'
html = html.replace('<link rel="stylesheet" href="style.css">', icono + '<style>' + css + '</style>').replace('<div id="app"></div>', '<div id="app"><div class="carga">Cargando PC FURGOL…</div></div>')
partes = re.split(r'<script src="([^"]+)"></script>', html)
sal = [partes[0], mete(arch)]
for i in range(1, len(partes), 2): sal += [mete((W / partes[i]).read_text(encoding='utf8')), partes[i + 1]]
SAL.write_text(''.join(sal), encoding='utf8'); print(SAL, round(SAL.stat().st_size / 1e6, 1), 'MB,', len(fich), 'archivos dentro')
