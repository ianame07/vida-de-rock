import { STAGE_HEIGHT, STAGE_WIDTH } from './room';

// As posições são deslocamentos da arte original, em coordenadas do cenário.
export const FURNITURE = {
  janela: 'Janela', quadro: 'Quadro', prateleira: 'Prateleira', tapete: 'Tapete',
  planta: 'Planta', estante: 'Estante', cama: 'Cama', mesa: 'Criado-mudo',
  abajur: 'Abajur', amp: 'Amplificador', guitarra: 'Instrumento',
} as const;
export type FurnitureId = keyof typeof FURNITURE;
export interface Offset { x: number; y: number }
export type RoomLayout = Partial<Record<FurnitureId, Offset>>;
export const FURNITURE_IDS = Object.keys(FURNITURE) as FurnitureId[];

export function readRoomLayout(raw: unknown): RoomLayout {
  const layout: RoomLayout = {};
  if (!raw || typeof raw !== 'object') return layout;
  for (const id of FURNITURE_IDS) {
    const point = (raw as Record<string, Partial<Offset> | null>)[id];
    if (!point || typeof point.x !== 'number' || typeof point.y !== 'number') continue;
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    layout[id] = { x: Math.round(Math.max(-STAGE_WIDTH, Math.min(STAGE_WIDTH, point.x))),
      y: Math.round(Math.max(-STAGE_HEIGHT, Math.min(STAGE_HEIGHT, point.y))) };
  }
  return layout;
}
