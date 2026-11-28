# Servidor do Vida Musical

Contas anônimas, casas e endereços, amizades e viagens pela cidade em tempo real.
Node 22.13+ (usa o `node:sqlite` embutido, sem módulo nativo), Fastify e WebSocket.

## Desenvolvimento

```bash
nvm use 24
npm run dev -w @vida-musical/server     # http://127.0.0.1:8787
npm test -w @vida-musical/server
```

O Vite (`apps/web`) repassa `/api` e `/ws` para a porta 8787.

Variáveis: `PORT` (8787), `HOST` (127.0.0.1), `DB_FILE` (`apps/server/data/vida-musical.db`),
`SIGNUPS_PER_HOUR` (30 contas novas por IP por hora), `LOG_LEVEL` (warn).

## Como funciona

- **Conta**: `POST /api/session` cria a conta no primeiro acesso e devolve um token (guardado no navegador;
  no banco fica só o hash). A casa vai para o primeiro lote livre. Sem lotes, o servidor gera uma quadra nova
  na borda direita do mapa (`expansions` na tabela `meta`). A cidade é montada por `buildCity()` em
  `packages/shared/src/city.ts`, igual no cliente e no servidor.
- **Amizade**: pedido por código de amigo; vale só depois de aceita. `POST /api/resolve` e `POST /api/trips`
  conferem a amizade. Qualquer recusa responde "Endereço indisponível para visita", sem dizer quem mora lá.
- **Viagem**: o servidor calcula a rota pelas ruas (`planRoute`) e guarda a hora de partida. Todos os clientes
  recebem a viagem pelo WebSocket e calculam a posição do carro pelo relógio. Os outros jogadores veem só o
  carro e a rota, sem nome nem destino.

## Produção (VPS)

Ainda não publicado. Plano para o VPS da Hostinger:

1. Node 24 + `npm ci` no servidor; `apps/web` compilado com `npm run build` (arquivos estáticos em `apps/web/dist`).
2. Serviço `systemd` ou `pm2` rodando `node --import tsx apps/server/src/index.ts` com `DB_FILE` fora do repositório.
3. Caddy servindo o site com HTTPS e repassando a API:

```
vidamusical.exemplo.com {
  root * /srv/vida-musical/apps/web/dist
  file_server
  reverse_proxy /api/* 127.0.0.1:8787
  reverse_proxy /ws 127.0.0.1:8787
}
```

4. Backup diário do arquivo do banco.
