"""Embute as camadas do criador (apps/web/public/assets/avatar) no protótipo HTML.

Troca a linha `const SOURCES={...};` de vida_musical_criador_interativo.html pelas camadas
512×512 atuais e pelo boneco original do jogo (chave "classic").

Uso: python3 tools/build-creator-prototype.py
"""
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'apps/web/public/assets'
HTML = ROOT / 'vida_musical_criador_interativo.html'


def data_uri(path: Path) -> str:
    return 'data:image/png;base64,' + base64.b64encode(path.read_bytes()).decode()


def main() -> None:
    sources = {}
    for sex, short in (('feminina', 'f'), ('masculina', 'm')):
        entries = {'classic': data_uri(ASSETS / f'character/{short}/idle_0.png')}
        for png in sorted((ASSETS / 'avatar' / sex).glob('*/*.png')):
            entries[f'{png.parent.name}/{png.stem}'] = data_uri(png)
        sources[sex] = entries
    html = HTML.read_text()
    line = 'const SOURCES=' + json.dumps(sources, separators=(',', ':')) + ';'
    html, n = re.subn(r'^const SOURCES=.*;$', lambda _: line, html, count=1, flags=re.M)
    if n != 1:
        raise SystemExit('linha const SOURCES não encontrada')
    HTML.write_text(html)
    print(f'{HTML.name}: {sum(len(e) for e in sources.values())} imagens, {len(html) // 1024} KB')


if __name__ == '__main__':
    main()
