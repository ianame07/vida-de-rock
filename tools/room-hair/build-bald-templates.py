"""Monta os moldes para o Codex tirar o cabelo do boneco em todos os quadros do quarto.

Cada célula 512×512 de um molde 1536×1024 (grade 3×2) é um recorte do quadro original:
- quadros do personagem (parado/andando): o quadro inteiro;
- quadros com cenário (cama, abajur, tocar): um recorte 256×256 em volta da cabeça, ampliado 2×.

Grava tools/room-hair/src/{m,f}_baldN_tpl.png e frames.json (de onde veio cada célula).
Uso: python3 tools/room-hair/build-bald-templates.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'apps/web/public/assets'
OUT = Path(__file__).resolve().parent / 'src'
INSTRUMENTS = ['guitarra', 'violao', 'baixo', 'bateria', 'teclado', 'vocal']
HAIR = 2
CROP = 256


def frames_of(s):
    """Lista (arquivo, índice da célula, é cenário?)."""
    out = [(f'character/{s}/idle_{i}.png', 0, False) for i in range(4)]
    out += [(f'character/{s}/walk_{i}.png', 0, False) for i in range(6)]
    for sheet in [f'room/bed_sleep_{s}.png', f'room/lamp_switch_{s}.png'] + [f'room/play_{s}_{i}.png' for i in INSTRUMENTS]:
        w = Image.open(ASSETS / sheet).width
        out += [(sheet, c, True) for c in range(w // 512)]
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}
    for s in 'mf':
        cells = []
        for path, c, scene in frames_of(s):
            img = Image.open(ASSETS / path).convert('RGBA').crop((c * 512, 0, c * 512 + 512, 512))
            if not scene:
                bg = Image.new('RGBA', (512, 512), (0, 255, 0, 255))
                bg.alpha_composite(img)
                cells.append((bg.convert('RGB'), {'file': path, 'cell': c, 'crop': [0, 0, 512], 'zoom': 1}))
                continue
            mp = np.asarray(Image.open(ASSETS / path.replace('.png', '.map.png')).crop((c * 512, 0, c * 512 + 512, 512)))
            ys, xs = np.where(mp == HAIR)
            cx, cy = int(np.median(xs)), int(np.median(ys))
            x0 = int(np.clip(cx - CROP // 2, 0, 512 - CROP))
            y0 = int(np.clip(cy - CROP // 2 + 30, 0, 512 - CROP))
            crop = img.crop((x0, y0, x0 + CROP, y0 + CROP)).convert('RGB').resize((512, 512), Image.NEAREST)
            cells.append((crop, {'file': path, 'cell': c, 'crop': [x0, y0, CROP], 'zoom': 2}))
        sheets = []
        for n in range(0, len(cells), 6):
            tpl = Image.new('RGB', (1536, 1024), (0, 255, 0))
            group = cells[n:n + 6]
            for i, (im, _) in enumerate(group):
                tpl.paste(im, ((i % 3) * 512, (i // 3) * 512))
            name = f'{s}_bald{n // 6 + 1}'
            tpl.save(OUT / f'{name}_tpl.png')
            sheets.append({'name': name, 'cells': [m for _, m in group]})
        meta[s] = sheets
    (OUT / 'frames.json').write_text(json.dumps(meta, indent=1))
    print({s: len(v) for s, v in meta.items()})


if __name__ == '__main__':
    main()
