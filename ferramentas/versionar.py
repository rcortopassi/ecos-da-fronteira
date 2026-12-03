#!/usr/bin/env python3
"""Carimba uma versão nos endereços dos módulos e dados da cópia de publicação.

O GitHub Pages manda o navegador guardar cada arquivo por 10 minutos, e o Edge reaproveita
módulos ES do cache mesmo após recarregar. Com '?v=<versão>' em todo import, cada publicação
vira um endereço novo e o navegador busca tudo de novo.

Uso: python3 ferramentas/versionar.py /Users/rafael/jogo-rpg-publicacao
"""
import re
import sys
import time
from pathlib import Path

raiz = Path(sys.argv[1])
versao = time.strftime('%Y%m%d%H%M%S')
tira = re.compile(r'\?v=\d+')


def carimbar(texto):
    texto = tira.sub('', texto)
    # import ... from './x.js' / '../x.js' e import('./x.js')
    texto = re.sub(r"""((?:from|import)\s*\(?\s*['"])(\.{1,2}/[^'"]+?\.js)(['"])""", rf"\1\2?v={versao}\3", texto)
    # dados e modelos buscados por fetch
    texto = re.sub(r"(fetch\(`dados/\$\{n\}\.json)(`)", rf"\1?v={versao}\2", texto)
    texto = re.sub(r"(fetch\('modelos/[^']+\.glb)(')", rf"\1?v={versao}\2", texto)
    return texto


n = 0
for arq in list((raiz / 'src').rglob('*.js')):
    antes = arq.read_text(encoding='utf-8')
    depois = carimbar(antes)
    if depois != antes:
        arq.write_text(depois, encoding='utf-8')
        n += 1
idx = raiz / 'index.html'
html = tira.sub('', idx.read_text(encoding='utf-8'))
html = html.replace('src="src/main.js"', f'src="src/main.js?v={versao}"')
html = html.replace('href="src/ui/estilo.css"', f'href="src/ui/estilo.css?v={versao}"')
idx.write_text(html, encoding='utf-8')
print(f'versão {versao}: {n} módulos carimbados')
