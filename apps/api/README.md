# Metrics Imports API

API para listar/importar dados do SQL Server do Metrics, pronta para servir um frontend de "Lista de Pedidos/Imports" e SSE (tempo real).

## Stack
- Node.js + TypeScript + Fastify + mssql
- Estrutura modular (config, db, routes, services, utils)

## Como rodar
1) Copie `.env.example` para `.env` e ajuste credenciais/colunas.
2) Instale dependencias:

```
npm install
```

3) Suba em dev:

```
npm run dev
```

## Variaveis de ambiente
Obrigatorias:
- `METRICS_DB_HOST`
- `METRICS_DB_USER`
- `METRICS_DB_PASSWORD`
- `METRICS_DB_NAME`

Opcionais:
- `PORT` (default 3000)
- `DB_REQUEST_TIMEOUT_MS` (default 15000)
- `DEFAULT_LOOKBACK_DAYS` (default 30)
- `MAX_LIMIT` (default 200)
- `METRICS_DB_PK_COLUMN` (forca PK quando nao detectado)
- `METRICS_ORDER_NUMBER_COLUMN` (coluna de numero do pedido)
- `METRICS_XML_RETURN_COLUMN` (coluna de XML de retorno)
- `METRICS_XML_DATA_COLUMN` (coluna de XML de envio)
- `METRICS_ROWKEY_STRATEGY` (pk|hash, default: pk se existir, senao hash)
- `METRICS_HASH_XML_PREFIX_LEN` (default 512)
- `ENABLE_SSE` (default true)
- `CORS_ORIGIN` (csv, ex: `http://192.168.1.104:5173/,https://meu-dominio.com`; vazio = permissivo)
- `APP_VERSION`

### Como configurar colunas (orderNumber/xmlReturn/xmlData)
1) Rode `GET /meta/columns` ou `GET /meta/sample`.
2) Identifique as colunas que representam numero do pedido, XmlData e XmlReturn.
3) Configure no `.env`:
   - `METRICS_ORDER_NUMBER_COLUMN=...`
   - `METRICS_XML_DATA_COLUMN=...`
   - `METRICS_XML_RETURN_COLUMN=...`

## Estrategia de rowKey estavel
- Se existir PK (detectado automaticamente ou via `METRICS_DB_PK_COLUMN`), `rowKey` usa a PK.
- Se nao existir PK, `rowKey` e um hash SHA-256 calculado no SQL Server:
  - Usa DtProcessing + ContextType + HasError + prefixos de XmlData/XmlReturn (configuravel com `METRICS_HASH_XML_PREFIX_LEN`).
- Isso garante que o rowKey seja estavel entre listagem e detalhe.

## Endpoints
### GET /health
Retorna status ok e versao.

```
curl http://localhost:3000/health
```

### GET /health/db
Executa `SELECT 1 AS ok` e retorna latencia (ms).

```
curl http://localhost:3000/health/db
```

### GET /meta/columns
Lista colunas reais da `sdiTMImportData`.

```
curl http://localhost:3000/meta/columns
```

### GET /meta/sample?limit=5&lookbackDays=30
Amostra as N linhas mais recentes (ORDER BY DtProcessing DESC).

```
curl "http://localhost:3000/meta/sample?limit=5&lookbackDays=30"
```

### GET /meta/features
Indica quais colunas e SSE estao habilitados via env.

```
curl http://localhost:3000/meta/features
```

Resposta:
```
{
  "orderNumberEnabled": true,
  "xmlReturnEnabled": true,
  "xmlDataEnabled": true,
  "sseEnabled": true
}
```

### GET /imports
Listagem paginada com filtros.

Parametros:
- `page` (default 1)
- `limit` (default 50, clamp em MAX_LIMIT)
- `lookbackDays` (default DEFAULT_LOOKBACK_DAYS, clamp 1..90)
- `contextType` (SOR|CRM|ALL)
- `hasError` (0|1|ALL)
- `orderNumber` (exato, requer `METRICS_ORDER_NUMBER_COLUMN`)
- `xmlReturn` (texto, requer `METRICS_XML_RETURN_COLUMN`)
- `xmlData` (texto, requer `METRICS_XML_DATA_COLUMN`)

Resposta (data contract):
```
{
  "page": 1,
  "limit": 50,
  "totalCount": 123,
  "rows": [
    {
      "rowKey": "...",
      "dtProcessing": "2026-01-29T10:00:00.000Z",
      "contextType": "SOR",
      "hasError": 0,
      "orderNumber": "...",
      "xmlReturnPreview": "...",
      "xmlDataPreview": "..."
    }
  ]
}
```

Exemplo:
```
curl "http://localhost:3000/imports?page=1&limit=50&contextType=SOR&hasError=0"
```

### GET /imports/:rowKey
Detalhe completo do registro (inclui XML completo se existir).

Resposta:
```
{
  "row": {
    "rowKey": "...",
    "dtProcessing": "...",
    "contextType": "...",
    "hasError": 0,
    "orderNumber": "...",
    "xmlReturnPreview": "...",
    "xmlDataPreview": "...",
    "xmlReturnFull": "...",
    "xmlDataFull": "...",
    "returnCode": "...",
    "message": "..."
  }
}
```

Exemplo:
```
curl http://localhost:3000/imports/<rowKey>
```

### GET /stream/imports (SSE)
Envia atualizacoes a cada 3s (top 50 mais recentes). Aceita `sinceDt` ISO opcional.

```
curl -N "http://localhost:3000/stream/imports?sinceDt=2026-01-29T00:00:00.000Z"
```

Eventos:
- `imports:update` com `{ rows: ImportRow[] }`
- `imports:error` com `{ message: "..." }`

## Observacoes importantes
- Todas as queries sao parametrizadas.
- Pool de conexao e reutilizavel.
- Listagem nunca retorna XML completo.
- Erros de DB retornam 500 com `requestId`.
