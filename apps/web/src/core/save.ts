import { parseCharacterConfig, parsePlayerState, type CharacterConfig, type PlayerState } from '@vida-musical/shared';

// Mesma chave usada pelo protótipo do criador.
const CHARACTER_KEY = 'vidaMusicalPersonagem';
const PLAYER_KEY = 'vidaMusicalJogador';
const AUTO_COLLECT_KEY = 'vidaMusicalColetaAutomatica';
const RESET_KEY = 'vidaMusicalUltimoReset';

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const loadCharacter = (): CharacterConfig | null => parseCharacterConfig(read(CHARACTER_KEY));

// Um ensaio aberto em outra aba não pode gravar o progresso antigo após um reset.
const generation = read(RESET_KEY);
window.addEventListener('storage', (event) => {
  if (event.storageArea === localStorage && event.key === RESET_KEY && read(RESET_KEY) !== generation) location.reload();
});

function write(key: string, value: unknown): void {
  try {
    if (read(RESET_KEY) !== generation) return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Armazenamento indisponível (modo privado, cota): o jogo segue sem persistir.
  }
}

export const saveCharacter = (config: CharacterConfig): void => write(CHARACTER_KEY, config);

/** Progresso do jogador (recursos e afinidades). Por enquanto fica só neste navegador. */
export const loadPlayer = (): PlayerState => parsePlayerState(read(PLAYER_KEY));
export const savePlayer = (player: PlayerState): void => write(PLAYER_KEY, player);

export const loadAutoCollect = (): boolean => read(AUTO_COLLECT_KEY) === true;
export const saveAutoCollect = (enabled: boolean): void => write(AUTO_COLLECT_KEY, enabled);

export function resetLocalGame(): void {
  localStorage.removeItem(PLAYER_KEY);
  localStorage.removeItem(AUTO_COLLECT_KEY);
  localStorage.removeItem(CHARACTER_KEY);
  localStorage.setItem(RESET_KEY, JSON.stringify(crypto.randomUUID()));
  location.reload();
}
