import {
  ORB_COLORS, PRACTICE, ROOM, addPractice, applyReward, instrumentLabel, rollOrb,
  type InstrumentId, type OrbReward, type PlayerState,
} from '@vida-musical/shared';

// Sessão de prática (GDD seção 06): o personagem toca sozinho, orbes caem do topo da tela e o
// jogador clica para coletar. A afinidade do instrumento sobe com o tempo de prática.

interface Orb extends OrbReward {
  x: number;
  y: number;
  speed: number;
  sway: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
}

/** Área visível do cenário, em pixels do mundo. */
export interface View { x: number; y: number; w: number; h: number }

export interface Practice {
  /** Avança a queda das orbes (`dt` limitado) e a afinidade (`elapsed` = tempo real, mesmo com a aba em segundo plano). */
  update(dt: number, elapsed: number, view: View): void;
  draw(ctx: CanvasRenderingContext2D, time: number): void;
  /** Tenta coletar a orbe na posição clicada (em pixels do mundo). */
  click(x: number, y: number): boolean;
}

const rand = ([min, max]: readonly [number, number]): number => min + Math.random() * (max - min);
const SYMBOLS: Record<OrbReward['kind'], string> = {
  xp: '★', energia: 'ϟ', criatividade: '♫', fama: '★', carisma: '♥', dinheiro: '$', especial: '✦',
};
const LABELS: Record<OrbReward['kind'], string> = {
  xp: 'XP', energia: 'energia', criatividade: 'criatividade', fama: 'fama', carisma: 'carisma', dinheiro: '$', especial: 'moeda especial',
};

export function createPractice(player: PlayerState, instrument: InstrumentId,
  onChange: (message?: string) => void): Practice {
  const orbs: Orb[] = [];
  const popups: Popup[] = [];
  let nextSpawn = 0.6;

  const radius = (orb: OrbReward): number => (orb.special ? 25 : 18);

  return {
    update(dt, elapsed, view) {
      const level = addPractice(player, instrument, elapsed);
      if (level) onChange(`Afinidade com ${instrumentLabel(instrument)} subiu para o nível ${level}!`);

      nextSpawn -= dt;
      if (nextSpawn <= 0) {
        nextSpawn = rand(PRACTICE.spawnInterval);
        const reward = rollOrb(player.afinidade[instrument].nivel);
        orbs.push({
          ...reward,
          x: view.x + 60 + Math.random() * Math.max(1, view.w - 120),
          // Nasce logo abaixo do HUD, no topo da tela.
          y: view.y + view.h * 0.13,
          speed: rand(PRACTICE.fallSpeed),
          sway: Math.random() * Math.PI * 2,
        });
      }
      for (const orb of orbs) orb.y += orb.speed * dt;
      // Orbes não coletadas somem ao chegar ao chão.
      for (let i = orbs.length - 1; i >= 0; i--) if (orbs[i]!.y > ROOM.floorY + 110) orbs.splice(i, 1);
      for (const popup of popups) { popup.age += dt; popup.y -= 38 * dt; }
      for (let i = popups.length - 1; i >= 0; i--) if (popups[i]!.age > 0.9) popups.splice(i, 1);
    },

    draw(ctx, time) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const orb of orbs) {
        const { color, light } = ORB_COLORS[orb.kind];
        const r = radius(orb);
        const x = orb.x + Math.sin(time * 2.2 + orb.sway) * 7;
        if (orb.special) {
          // Halo pulsante marca as orbes especiais.
          ctx.globalAlpha = 0.3 + 0.2 * Math.sin(time * 7 + orb.sway);
          ctx.fillStyle = light;
          ctx.beginPath();
          ctx.arc(x, orb.y, r + 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = '#3a1c28';
        ctx.beginPath();
        ctx.arc(x, orb.y, r + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, orb.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(x - r * 0.3, orb.y - r * 0.32, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `900 ${Math.round(r * 1.1)}px system-ui, sans-serif`;
        ctx.fillStyle = '#3a1c28';
        ctx.fillText(SYMBOLS[orb.kind], x + 1, orb.y + 2);
        ctx.fillStyle = '#fff6e8';
        ctx.fillText(SYMBOLS[orb.kind], x, orb.y + 1);
      }
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      for (const popup of popups) {
        ctx.globalAlpha = Math.max(0, 1 - popup.age / 0.9);
        ctx.strokeStyle = '#3a1c28';
        ctx.strokeText(popup.text, popup.x, popup.y);
        ctx.fillStyle = popup.color;
        ctx.fillText(popup.text, popup.x, popup.y);
      }
      ctx.restore();
    },

    click(x, y) {
      // A mais baixa (mais perto de sumir) tem prioridade quando duas se sobrepõem.
      let hit = -1;
      for (let i = 0; i < orbs.length; i++) {
        const orb = orbs[i]!;
        if (Math.hypot(x - orb.x, y - orb.y) <= radius(orb) + 16 && (hit < 0 || orb.y > orbs[hit]!.y)) hit = i;
      }
      if (hit < 0) return false;
      const [orb] = orbs.splice(hit, 1) as [Orb];
      const leveled = applyReward(player, orb);
      popups.push({ x: orb.x, y: orb.y, text: `+${orb.value} ${LABELS[orb.kind]}`, color: ORB_COLORS[orb.kind].light, age: 0 });
      onChange(leveled ? `Você chegou ao nível ${player.nivel}!` : undefined);
      return true;
    },
  };
}
