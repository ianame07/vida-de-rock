import './styles.css';
import { loadCharacter } from './core/save';
import type { Game, Scene, SceneName } from './core/scene';
import { creatorScene } from './scenes/creator';
import { roomScene } from './scenes/room';

const scenes: Record<SceneName, Scene> = { creator: creatorScene, room: roomScene };

const root = document.getElementById('app');
if (!root) throw new Error('#app não encontrado');

let unmount: (() => void) | null = null;
const game: Game = {
  character: loadCharacter(),
  go(scene) {
    unmount?.();
    unmount = scenes[scene](root, game);
  },
};

// Com personagem salvo o jogo abre direto no quarto; caso contrário, na criação.
game.go(game.character ? 'room' : 'creator');
