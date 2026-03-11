# Metrics Imports Monorepo

Monorepo com API (Fastify + SQL Server) e Web (Vite + React + TS) para lista de pedidos/imports em tempo real.

## Estrutura
- `apps/api` - API
- `apps/web` - Frontend

## Requisitos
- Node.js 18+
- pnpm (recomendado para workspaces)

## Como rodar (dev)
1) Configure a API em `apps/api/.env` (copie de `.env.example`).
2) Configure a URL da API em `apps/web/.env` (copie de `.env.example`).
3) Instale dependencias na raiz:

```
pnpm install
```

4) Suba tudo:

```
pnpm dev
```

Isso inicia API e Web juntos.

## Como rodar (prod)
1) Build do web:

```
pnpm -C apps/web build
```

2) Build da API:

```
pnpm -C apps/api build
```

3) Inicie a API servindo o dist do web:

```
pnpm start
```

## Scripts raiz
- `pnpm dev` - sobe API + Web
- `pnpm build` - build de todos os apps
- `pnpm start` - start API servindo o web dist
- `pnpm lint` - lint em todos os apps

## Web
- Dev (Vite): `http://192.168.1.104:3007/`
- Variavel: `VITE_API_URL` (ex: `http://localhost:3000`)
- Variavel: `VITE_DEMO_MODE` (`true` para vitrine com dados fake, `false` para forcar API real)

## API
- Acesso: `http://192.168.1.104:3000`
- Diagnostico: `http://192.168.1.104:3000/__whoami`
- Leia `apps/api/README.md` para detalhes de endpoints e envs.

## Checagem rapida
DEV:
- Abra `http://192.168.1.104:3007/` e confirme `/@vite/client` 200.
- Abra `http://192.168.1.104:3000/__whoami` e confirme JSON.

PROD:
- `pnpm build`
- `pnpm start`
- Abra `http://192.168.1.104:3000/` e confirme `/assets/*.js` 200.
