import { HEAD_POSES, type CharacterLook } from '@vida-musical/shared';
import { ctx2d } from '../core/dom';
import { loadImage } from '../core/assets';
import { headLayers, loadHeadLayers, LAYER_SIZE } from './compose';
import { loadRecolored, type Palette } from './recolor';

// Arte do quarto com o visual do criador: as cores vêm de avatar/recolor e, quando o cabelo ou o
// rosto não são os originais, cada quadro é desenhado careca (arquivos .bald.png, gerados por
// tools/room-hair) com o cabelo e o rosto escolhidos encaixados na cabeça (HEAD_POSES).

/** O visual pede outra cabeça além da original? */
export const hasCustomHead = (look: CharacterLook): boolean => look.hair !== 'original' || look.face !== 'original';

type LookArt = Awaited<ReturnType<typeof loadRecolored>>;
const cache = new Map<string, Promise<LookArt>>();

/** Carrega um quadro ou uma folha de quadros do personagem já com o visual escolhido. */
export function loadLookArt(path: string, look: CharacterLook, palette: Palette, maskDir?: string): Promise<LookArt> {
  const poses = HEAD_POSES[look.sex][path.replace(/\.png$/, '')];
  const custom = poses && hasCustomHead(look);
  if (!custom && !maskDir) return loadRecolored(path, look.sex, palette);

  const key = `${maskDir ?? ''}|${path}|${look.hair}|${look.hairColor}|${look.face}|${look.skin}|${palette.map((c) => (c ? c.join(',') : '-')).join('|')}`;
  let result = cache.get(key);
  if (!result) {
    const source = custom ? path.replace(/\.png$/, '.bald.png') : path;
    const mask = maskDir ? loadImage(maskDir + '/' + source.split('/').pop()) : null;
    result = Promise.all([loadRecolored(source, look.sex, palette), mask, custom && loadHeadLayers(look)])
      .then(([base, cutout]) => {
        const canvas = document.createElement('canvas');
        canvas.width = base.width;
        canvas.height = base.height;
        const ctx = ctx2d(canvas);
        ctx.drawImage(base, 0, 0);
        if (cutout) {
          ctx.globalCompositeOperation = 'destination-in';
          ctx.drawImage(cutout, 0, 0);
          ctx.globalCompositeOperation = 'source-over';
        }
        if (!custom) return canvas;
        const { hair, face } = headLayers(look);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        poses.forEach((pose, cell) => {
          const [a, b, c, d, e, f] = pose.m;
          ctx.save();
          // Cada célula da folha tem 512 px; a matriz leva o boneco do criador até a cabeça do quadro.
          ctx.beginPath();
          ctx.rect(cell * LAYER_SIZE, 0, LAYER_SIZE, LAYER_SIZE);
          ctx.clip();
          ctx.setTransform(a, b, c, d, e + cell * LAYER_SIZE, f);
          if (face && pose.face) ctx.drawImage(face, 0, 0, LAYER_SIZE, LAYER_SIZE);
          if (hair) ctx.drawImage(hair, 0, 0, LAYER_SIZE, LAYER_SIZE);
          ctx.restore();
        });
        return canvas;
      });
    cache.set(key, result);
  }
  return result;
}
