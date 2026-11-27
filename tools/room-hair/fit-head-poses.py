"""Calcula, para cada quadro do quarto, onde a cabeça está em relação ao boneco do criador.

Compara a cabeça do quadro parado idle_0 (mesma posição do corpo base do criador) com cada
quadro, pela cor, e acha escala, rotação e deslocamento. O jogo usa essa
transformação para desenhar o cabelo e o rosto escolhidos por cima do quadro careca.

O rosto escolhido só é desenhado nos quadros em que o boneco está acordado (não deitado na cama).

Grava packages/shared/src/head-poses.ts.
Uso: python3 tools/room-hair/fit-head-poses.py
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'apps/web/public/assets'
SRC = Path(__file__).resolve().parent / 'src'
OUT = ROOT / 'packages/shared/src/head-poses.ts'
HAIR, SKIN = 2, 1
SCENE_SCALE = 256 / 384  # boneco 512 desenhado a 256 px num recorte de 384 px mostrado em 512


def load_mask(path, cell):
    m = np.asarray(Image.open(ASSETS / path.replace('.png', '.map.png')).crop((cell * 512, 0, cell * 512 + 512, 512)))
    return m


def load_rgb(path, cell):
    img = Image.open(ASSETS / path).convert('RGBA').crop((cell * 512, 0, cell * 512 + 512, 512))
    return np.asarray(img).astype(np.float32)


def head_reference(s):
    """Cabeça do idle_0 (cabelo, pele do rosto e contorno acima da roupa)."""
    rgba = load_rgb(f'character/{s}/idle_0.png', 0)
    mp = load_mask(f'character/{s}/idle_0.png', 0)
    clothes_top = np.where(np.isin(mp, [3, 4]))[0].min()
    mask = (rgba[..., 3] > 0)
    mask[clothes_top:] = False
    return rgba[..., :3], mask


def centroid(m):
    ys, xs = np.where(m)
    return np.array([xs.mean(), ys.mean()])


class Matcher:
    """Compara a cabeça de referência transformada com o quadro (diferença média de cor)."""

    def __init__(self, ref_rgb, ref_mask, frame_rgb):
        self.ref, self.rm, self.frame = ref_rgb, ref_mask, frame_rgb
        self.c0 = centroid(ref_mask)
        self.area = ref_mask.sum()

    def score(self, s, t, c1):
        ys, xs = np.where(self.rm)
        cos, sin = math.cos(t), math.sin(t)
        dx, dy = xs - self.c0[0], ys - self.c0[1]
        px = np.rint(s * (cos * dx - sin * dy) + c1[0]).astype(int)
        py = np.rint(s * (sin * dx + cos * dy) + c1[1]).astype(int)
        ok = (px >= 0) & (px < 512) & (py >= 0) & (py < 512)
        if ok.sum() < 0.7 * len(xs):
            return 1e9
        diff = np.abs(self.frame[py[ok], px[ok], :3] - self.ref[ys[ok], xs[ok]]).sum(-1)
        return float(diff.mean())


def fit(ref_rgb, ref_mask, frame_rgb, hf, scene, lying):
    m = Matcher(ref_rgb, ref_mask, frame_rgb)
    # Ponto de partida: o centro da cabeça fica um pouco abaixo do centro do cabelo.
    h0c = centroid(ref_mask)
    cf = centroid(hf)
    scales = np.arange(SCENE_SCALE - 0.08, SCENE_SCALE + 0.09, 0.02) if scene else np.array([0.97, 1.0, 1.03])
    angles = np.radians(np.arange(-110, 31, 4) if lying else np.arange(-15, 16, 3))
    best = (1e9, None)
    span = 24 if scene else 40
    for s in scales:
        for t in angles:
            for dx in range(-span, span + 1, 4):
                for dy in range(-span, span + 1, 4):
                    c1 = cf + [dx, dy]
                    sc = m.score(s, t, c1)
                    if sc < best[0]:
                        best = (sc, (s, t, c1))
    for step_t, step_s, step_xy in ((2, 0.01, 2), (1, 0.005, 1)):
        s, t, c1 = best[1]
        for ds in (-step_s, 0, step_s):
            for dt in np.radians([-step_t, 0, step_t]):
                for dx in (-step_xy, 0, step_xy):
                    for dy in (-step_xy, 0, step_xy):
                        cand = (s + ds, t + dt, c1 + [dx, dy])
                        sc = m.score(*cand)
                        if sc < best[0]:
                            best = (sc, cand)
    s, t, c1 = best[1]
    return best[0], s, t, m.c0, c1


def matrix(s, t, c0, c1):
    """Matriz [a, b, c, d, e, f] do canvas: x' = a·x + c·y + e, y' = b·x + d·y + f."""
    cos, sin = math.cos(t), math.sin(t)
    a, b, c, d = s * cos, s * sin, -s * sin, s * cos
    e = c1[0] - (a * c0[0] + c * c0[1])
    f = c1[1] - (b * c0[0] + d * c0[1])
    return [round(v, 4) for v in (a, b, c, d, e, f)]


def main():
    meta = json.loads((SRC / 'frames.json').read_text())
    poses = {}
    report = []
    for s, sex in (('m', 'masculina'), ('f', 'feminina')):
        ref_rgb, ref_mask = head_reference(s)
        poses[sex] = {}
        for sheet in meta[s]:
            for cell in sheet['cells']:
                path, c = cell['file'], cell['cell']
                hf = load_mask(path, c) == HAIR
                scene = cell['zoom'] == 2
                lying = 'bed_sleep' in path
                score, sc, t, c0, c1 = fit(ref_rgb, ref_mask, load_rgb(path, c), hf, scene, lying)
                key = path.replace('.png', '')
                poses[sex].setdefault(key, [])
                while len(poses[sex][key]) <= c:
                    poses[sex][key].append(None)
                # Rosto: só nos quadros em pé com expressão de idle_0 (não deitado/dormindo).
                face = not lying or c < 5
                poses[sex][key][c] = {'m': matrix(sc, t, c0, c1), 'face': face}
                report.append(f'{sex} {key}#{c} dif={score:.0f} s={sc:.2f} rot={math.degrees(t):.0f}')
    print('\n'.join(report))
    ts = ('// Gerado por tools/room-hair/fit-head-poses.py — não editar à mão.\n'
          '// Onde fica a cabeça do boneco em cada quadro do quarto, em relação ao boneco 512 do criador:\n'
          '// matriz de canvas [a, b, c, d, e, f] e se o rosto escolhido pode ser desenhado nesse quadro.\n'
          "import type { Sex } from './character';\n\n"
          'export interface HeadPose { m: readonly [number, number, number, number, number, number]; face: boolean }\n\n'
          'export const HEAD_POSES: Record<Sex, Record<string, readonly HeadPose[]>> = '
          + json.dumps(poses, indent=2) + ';\n')
    OUT.write_text(ts)


if __name__ == '__main__':
    main()
