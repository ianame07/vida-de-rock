import { SPRITE_SIZE, type CharacterLook, type Sex } from '@vida-musical/shared';
import { ctx2d, h } from '../core/dom';
import { classicSprite } from './compose';

export type Point = readonly [x: number, y: number];
type Side = 'near' | 'far';
type JointChain = readonly [root: Point, joint: Point, end: Point];
type Surface = CanvasImageSource | null;
type BoneTextures = readonly [upper: HTMLCanvasElement, lower: HTMLCanvasElement, tip: HTMLCanvasElement];

interface Skeleton {
  waist: number;
  pelvis: Point;
  neck: Point;
  leg: Record<Side, JointChain>;
  arm: Record<Side, JointChain>;
}

export interface AvatarRig {
  skeleton: Skeleton;
  portrait: string;
  head: HTMLCanvasElement;
  hairBack: Surface;
  hairFront: Surface;
  face: Surface;
  closedFace: Surface;
  closedHead?: Surface;
  restSprite?: Surface;
  torso: HTMLCanvasElement;
  legs: Record<Side, BoneTextures>;
  arms: Record<Side, BoneTextures>;
}

interface LimbPose {
  joint: Point;
  end: Point;
  tipAngle: number;
}

export interface AvatarPose {
  pelvis: Point;
  torsoAngle: number;
  headAngle?: number;
  legs?: Record<Side, LimbPose>;
  arms?: Partial<Record<Side, LimbPose>>;
  eyesClosed?: boolean;
}

function surface(sources: readonly Surface[], top = 0, bottom = SPRITE_SIZE,
  span: (row: number) => Point = () => [0, SPRITE_SIZE], density = 1): HTMLCanvasElement {
  const size = SPRITE_SIZE * density;
  const canvas = h('canvas', { width: size, height: size });
  const ctx = ctx2d(canvas);
  ctx.save();
  ctx.scale(density, density);
  ctx.beginPath();
  for (let y = top; y < bottom; y++) {
    const [left, right] = span(y);
    ctx.rect(left, y, right - left, 1);
  }
  ctx.clip();
  for (const img of sources) {
    if (img) ctx.drawImage(img, 0, 0, SPRITE_SIZE, SPRITE_SIZE);
  }
  ctx.restore();
  return canvas;
}

function cutLimb(sources: readonly Surface[], top: number, bottom: number, chain: JointChain,
  span: (row: number) => Point, density = 1): BoneTextures {
  const joint = Math.round(chain[1][1]);
  const end = Math.round(chain[2][1]);
  // A sobreposição de um pixel evita frestas ao dobrar o joelho ou o cotovelo.
  return [
    surface(sources, top, joint + 1, span, density),
    surface(sources, joint - 1, end, span, density),
    surface(sources, end - 1, bottom, span, density),
  ];
}

/** O quarto anima os quadros detalhados do jogo; as cores do criador vêm de avatar/recolor. */
export function createAvatarRig(look: CharacterLook): AvatarRig {
  const classic = classicSprite(look.sex);
  if (!classic) throw new Error('Boneco do jogo não carregado');
  return rigFromClassicSprite(look, classic);
}

// Pontos e cortes no espaço lógico de 64 × 64 dos quadros do jogo.
const CLASSIC_SKELETONS: Record<Sex, Skeleton> = {
  masculina: {
    waist: 40, pelvis: [32.5, 42], neck: [32, 24],
    leg: { near: [[29.9, 42], [28.1, 49.5], [27, 56]], far: [[35.4, 42], [35.6, 49.5], [35.7, 56]] },
    arm: { near: [[27.4, 26], [25.5, 34], [25.6, 40]], far: [[37.4, 26], [38.4, 34], [38.8, 40]] },
  },
  feminina: {
    waist: 37, pelvis: [33, 40], neck: [32, 25],
    leg: { near: [[30, 40], [28.6, 48.5], [27.5, 56]], far: [[35.8, 40], [36.2, 48.5], [36.5, 56]] },
    arm: { near: [[27.8, 27], [25.6, 33], [25.5, 39]], far: [[38.5, 27], [39.4, 33], [40.1, 39]] },
  },
};

function rigFromClassicSprite(look: CharacterLook, sprite: HTMLImageElement): AvatarRig {
  const { sex } = look;
  const skeleton = CLASSIC_SKELETONS[sex];
  const { neck, pelvis, arm, leg } = skeleton;
  const male = sex === 'masculina';
  const density = sprite.naturalWidth / SPRITE_SIZE;
  const sources = [sprite];
  const cut = (top: number, bottom: number, span?: (row: number) => Point): HTMLCanvasElement =>
    surface(sources, top, bottom, span, density);

  const head = cut(0, neck[1]);
  const closedHead = cut(0, neck[1]);
  const eyes = ctx2d(closedHead);
  const eyeY = male ? 16.5 : 15.7;
  const sampled = eyes.getImageData(Math.floor(35.6 * density), Math.floor((eyeY + 1) * density), 1, 1).data;
  eyes.scale(density, density);
  for (const x of male ? [32.8, 37.4] : [33.1, 37.9]) {
    eyes.fillStyle = `rgb(${sampled[0]}, ${sampled[1]}, ${sampled[2]})`;
    eyes.fillRect(x, eyeY, 1.55, 2.65);
    eyes.fillStyle = '#4b3329';
    eyes.fillRect(x, eyeY + 1.5, 1.55, .52);
  }

  const portrait = h('canvas', { width: 32 * density, height: 32 * density });
  const portraitCtx = ctx2d(portrait);
  if (look.mirror) {
    portraitCtx.translate(portrait.width, 0);
    portraitCtx.scale(-1, 1);
  }
  portraitCtx.drawImage(head, -16 * density, 2 * density);

  // Cortes seguem as costuras da roupa e o vão entre as pernas na arte original.
  const left = (y: number): number => male ? (y < 32 ? 29 : y < 38 ? 28 : 27.6)
    : (y < 31 ? 28.8 : y < 36 ? 27.8 : 27);
  const right = (y: number): number => male ? (y < 32 ? 37.4 : y < 39 ? 38 : 38.3)
    : (y < 31 ? 38.1 : y < 37 ? 38.7 : 39.1);
  const handBottom = male ? 45 : 44;
  const legSplit = male ? 32.5 : 33.2;
  return {
    skeleton, portrait: portrait.toDataURL(), head, closedHead, restSprite: sprite,
    hairBack: null, hairFront: null, face: null, closedFace: null,
    torso: cut(neck[1], pelvis[1] + 2, (y) => [left(y), right(y)]),
    legs: {
      near: cutLimb(sources, pelvis[1], SPRITE_SIZE, leg.near, (y) => [y < handBottom ? left(y) : 0, legSplit], density),
      far: cutLimb(sources, pelvis[1], SPRITE_SIZE, leg.far, (y) => [legSplit, y < handBottom ? right(y) : SPRITE_SIZE], density),
    },
    arms: {
      near: cutLimb(sources, neck[1], handBottom, arm.near, (y) => [0, left(y)], density),
      far: cutLimb(sources, neck[1], handBottom, arm.far, (y) => [right(y), SPRITE_SIZE], density),
    },
  };
}

const length = (a: Point, b: Point): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
const angle = (a: Point, b: Point): number => Math.atan2(b[1] - a[1], b[0] - a[0]);

export function transformPoint(point: Point, from: Point, to: Point, rotation: number): Point {
  const x = point[0] - from[0];
  const y = point[1] - from[1];
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return [to[0] + x * cos - y * sin, to[1] + x * sin + y * cos];
}

export function limbByAngles(chain: JointChain, root: Point, upper: number, lower: number, tipAngle = lower): LimbPose {
  const joint = transformPoint(chain[1], chain[0], root, upper);
  return { joint, end: transformPoint(chain[2], chain[1], joint, lower), tipAngle };
}

export function reachWithLimb(chain: JointChain, root: Point, target: Point, bend: number, tipAngle: number,
  keepContact = false): LimbPose {
  const upper = length(chain[0], chain[1]);
  const lower = length(chain[1], chain[2]);
  const distance = Math.max(.01, length(root, target));
  const reach = Math.min(distance, upper + lower);
  const direction = angle(root, target);
  const offset = Math.acos(Math.max(-1, Math.min(1, (upper ** 2 + reach ** 2 - lower ** 2) / (2 * upper * reach))));
  const middle = direction + bend * offset;
  return {
    joint: [root[0] + Math.cos(middle) * upper, root[1] + Math.sin(middle) * upper],
    end: keepContact || distance <= reach ? target : [root[0] + Math.cos(direction) * reach, root[1] + Math.sin(direction) * reach],
    tipAngle,
  };
}

export function bodyPoint(rig: AvatarRig, pose: AvatarPose, point: Point): Point {
  return transformPoint(point, rig.skeleton.pelvis, pose.pelvis, pose.torsoAngle);
}

function drawSurface(ctx: CanvasRenderingContext2D, texture: Surface, from: Point, to: Point, rotation: number): void {
  if (!texture) return;
  ctx.save();
  ctx.translate(to[0], to[1]);
  ctx.rotate(rotation);
  ctx.drawImage(texture, -from[0], -from[1], SPRITE_SIZE, SPRITE_SIZE);
  ctx.restore();
}

function drawBone(ctx: CanvasRenderingContext2D, texture: Surface, a: Point, b: Point, root: Point, end: Point): void {
  ctx.save();
  ctx.translate(root[0], root[1]);
  ctx.rotate(angle(root, end));
  ctx.scale(length(root, end) / length(a, b), 1);
  ctx.rotate(-angle(a, b));
  if (texture) ctx.drawImage(texture, -a[0], -a[1], SPRITE_SIZE, SPRITE_SIZE);
  ctx.restore();
}

function drawLimb(ctx: CanvasRenderingContext2D, rig: AvatarRig, pose: AvatarPose, chain: JointChain,
  textures: BoneTextures, limb?: LimbPose): void {
  const root = bodyPoint(rig, pose, chain[0]);
  const { joint, end, tipAngle } = limb ?? limbByAngles(chain, root, pose.torsoAngle, pose.torsoAngle);
  drawBone(ctx, textures[0], chain[0], chain[1], root, joint);
  drawBone(ctx, textures[1], chain[1], chain[2], joint, end);
  drawSurface(ctx, textures[2], chain[2], end, tipAngle);
}

export function drawAvatarPose(ctx: CanvasRenderingContext2D, rig: AvatarRig, pose: AvatarPose): void {
  const { pelvis, neck, leg, arm } = rig.skeleton;
  const headAt = bodyPoint(rig, pose, neck);
  const headAngle = pose.headAngle ?? pose.torsoAngle;
  drawSurface(ctx, rig.hairBack, neck, headAt, headAngle);
  drawLimb(ctx, rig, pose, arm.far, rig.arms.far, pose.arms?.far);
  drawLimb(ctx, rig, pose, leg.far, rig.legs.far, pose.legs?.far);
  drawLimb(ctx, rig, pose, leg.near, rig.legs.near, pose.legs?.near);
  drawSurface(ctx, rig.torso, pelvis, pose.pelvis, pose.torsoAngle);
  drawLimb(ctx, rig, pose, arm.near, rig.arms.near, pose.arms?.near);
  drawSurface(ctx, pose.eyesClosed ? rig.closedHead ?? rig.head : rig.head, neck, headAt, headAngle);
  drawSurface(ctx, pose.eyesClosed ? rig.closedFace : rig.face, neck, headAt, headAngle);
  drawSurface(ctx, rig.hairFront, neck, headAt, headAngle);
}
