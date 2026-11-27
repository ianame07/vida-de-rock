import type { CharacterConfig } from '@vida-musical/shared';

export interface Game {
  character: CharacterConfig | null;
  go(scene: SceneName): void;
}

export type SceneName = 'creator' | 'room';

/** Uma cena monta sua interface em `root` e devolve a função de limpeza. */
export type Scene = (root: HTMLElement, game: Game) => () => void;
