# Vida Musical

Simulador de vida e carreira musical para navegador (idle social, pixel art lateral). Regras em `GDD_Projeto_Vida_Musical_v3_0_Ilustrado.pdf`.

## Estrutura

- `apps/web` — cliente do jogo (Vite + TypeScript, Canvas 2D e DOM, sem engine).
- `packages/shared` — tipos e dados do jogo (avatar, HUD, quarto) para o cliente e, no futuro, o servidor.
- `tools/extract-prototype-assets.mjs` — extrai as imagens embutidas nos protótipos HTML para `apps/web/public/assets`.
- `vida_musical_*.html` — protótipos originais, referência visual e de comportamento.

## Comandos

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run build
```
