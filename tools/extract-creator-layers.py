"""Recorta as camadas do criador a partir das folhas geradas pelo Codex.

Cada folha (tools/art-src/creator/{m,f}_itemsN.png) tem seis células 512×512 com o
corpo base e uma peça desenhada por cima. A camada é a diferença entre a célula e o
corpo base, limitada à região da categoria.

Uso: python3 tools/extract-creator-layers.py
Precisa de pillow, numpy e scipy.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'tools/art-src/creator'
OUT = ROOT / 'apps/web/public/assets/avatar'
SEX = {'m': 'masculina', 'f': 'feminina'}
CELL = 512


def rgb(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(np.int16)


def green(a):
    return (a[..., 1] > a[..., 0] + 60) & (a[..., 1] > a[..., 2] + 60)


def despill(a):
    """Tira o verde do fundo que vazou nos pixels de borda."""
    a = a.copy()
    cap = np.maximum(a[..., 0], a[..., 2]) + 10
    a[..., 1] = np.minimum(a[..., 1], cap)
    return a


def landmarks(body_alpha):
    ys, xs = np.where(body_alpha)
    top, bottom = ys.min(), ys.max()
    h = bottom - top
    return {
        'top': top, 'bottom': bottom, 'left': xs.min(), 'right': xs.max(),
        'neck': top + int(h * 0.27), 'chin': top + int(h * 0.24),
        'brow': top + int(h * 0.09), 'waist': top + int(h * 0.50),
        'knee': top + int(h * 0.72), 'ankle': top + int(h * 0.90),
    }


def roi(cat, lm):
    """Faixa de linhas [y0, y1) onde a peça da categoria pode aparecer."""
    t, b = lm['top'], lm['bottom']
    return {
        'hair': (0, lm['neck'] + 140),  # cabelo longo desce pelas costas
        'face': (lm['brow'] - 6, lm['chin'] + 4),
        'top': (lm['chin'] - 4, lm['waist'] + 50),
        'outer': (lm['chin'] - 30, lm['waist'] + 70),
        'bottom': (lm['waist'] - 30, lm['ankle'] + 22),
        'shoes': (lm['ankle'] - 26, CELL),
    }[cat]


def best_shift(v, base, mask_body):
    """Pequeno ajuste de translação: o Codex às vezes desloca a célula 1–2 px."""
    best, arg = None, (0, 0)
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            s = np.roll(np.roll(v, dy, 0), dx, 1)
            score = np.abs(s - base)[mask_body].sum()
            if best is None or score < best:
                best, arg = score, (dy, dx)
    return arg


def extract(v, base, cat, lm):
    body = ~green(base)
    dy, dx = best_shift(v, base, body)
    v = np.roll(np.roll(v, dy, 0), dx, 1)
    vg = green(v)
    diff = np.abs(v - base).sum(-1)
    strong = (diff > 80) & ~vg
    weak = (diff > 28) & ~vg
    y0, y1 = roi(cat, lm)
    band = np.zeros_like(strong)
    band[max(0, y0):min(CELL, y1)] = True
    strong &= band
    weak &= band

    exact = ((diff > 0) & ~band).sum() < 200
    if exact:
        # O Codex preservou o molde fora da peça: a diferença é a peça, contorno incluso.
        mask = (diff > 0) & ~vg & band
        lab, n = ndi.label(mask)
        if n:
            sizes = ndi.sum(mask, lab, range(1, n + 1))
            mask = np.isin(lab, np.where(sizes >= 12)[0] + 1)
    elif cat == 'face':
        mask = ndi.binary_opening(weak, np.ones((2, 2)))
        x_mid = (lm['left'] + lm['right']) // 2
        mask[:, : lm['left']] = False
        mask &= np.abs(np.arange(CELL)[None, :] - (x_mid + 20)) < 70
    else:
        core = ndi.binary_opening(strong, np.ones((3, 3)))
        lab, n = ndi.label(core)
        if n:
            sizes = ndi.sum(core, lab, range(1, n + 1))
            keep = np.isin(lab, np.where(sizes >= 60)[0] + 1)
        else:
            keep = core
        keep = ndi.binary_closing(keep, np.ones((5, 5)))
        keep = ndi.binary_fill_holes(keep)
        # Cresce até o contorno escuro da peça (que pode coincidir com o do corpo).
        grown = ndi.binary_dilation(keep, iterations=4) & weak
        mask = keep | grown
        mask = ndi.binary_fill_holes(mask) & ~vg & band
    out = np.zeros((CELL, CELL, 4), np.uint8)
    out[..., :3] = np.clip(despill(v), 0, 255)
    out[..., 3] = np.where(mask, 255, 0)
    out[~mask] = 0  # pixels transparentes zerados comprimem melhor
    return out, exact


def main():
    plan = json.loads((SRC / 'items_plan.json').read_text())
    for s, sex in SEX.items():
        body = rgb(SRC / f'{s}_tpl_items.png')[:CELL, :CELL]
        lm = landmarks(~green(body))
        dst = OUT / sex
        alpha = np.where(green(body), 0, 255).astype(np.uint8)
        (dst / 'base').mkdir(parents=True, exist_ok=True)
        Image.fromarray(np.dstack([despill(body).astype(np.uint8), alpha]) * (alpha[..., None] > 0), 'RGBA').save(dst / 'base/corpo.png')
        for name, keys in plan.items():
            if not name.startswith(s + '_') or not (SRC / name).exists():
                continue
            sheet = rgb(SRC / name)
            for i, key in enumerate(keys):
                if key is None:
                    continue
                cat, item = key.split('/')
                cell = sheet[(i // 3) * CELL:(i // 3 + 1) * CELL, (i % 3) * CELL:(i % 3 + 1) * CELL]
                layer, exact = extract(cell, body, cat, lm)
                (dst / cat).mkdir(parents=True, exist_ok=True)
                Image.fromarray(layer, 'RGBA').save(dst / cat / f'{item}.png')
                print(sex, key, int((layer[..., 3] > 0).sum()), "px", "exato" if exact else "aproximado")


if __name__ == '__main__':
    main()
