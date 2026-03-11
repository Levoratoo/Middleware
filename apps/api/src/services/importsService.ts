import sql from "mssql";
import { FastifyBaseLogger } from "fastify";
import { env } from "../config/env";
import { getPool } from "../db/pool";
import { BASE_WHERE, TABLE_NAME, buildLike, quoteIdent } from "../db/sql";
import { AppError } from "../utils/errors";
import { getColumnsMeta, getPrimaryKeyColumn, validateColumnExists, columnExists } from "./metaService";

export type ImportRow = {
  rowKey: string;
  dtProcessing: string;
  contextType: string;
  hasError: boolean | number;
  orderNumber?: string | null;
  xmlReturnPreview?: string | null;
  xmlDataPreview?: string | null;
};

export type ImportDetail = ImportRow & {
  xmlReturnFull?: string | null;
  xmlDataFull?: string | null;
  [key: string]: any;
};

export type ImportListFilters = {
  page: number;
  limit: number;
  lookbackDays: number;
  contextType?: "SOR" | "CRM";
  hasError?: 0 | 1;
  orderNumber?: string;
  xmlReturn?: string;
  xmlData?: string;
};

export type ResolvedColumns = {
  pkColumn: string | null;
  orderNumberColumn: string | null;
  xmlReturnColumn: string | null;
  xmlDataColumn: string | null;
  rowKeyStrategy: "pk" | "hash";
};

let resolvedColumnsCache: ResolvedColumns | null = null;

export function resolveRowKeyStrategy(pkColumn: string | null, configured: string): "pk" | "hash" {
  const desired = configured === "hash" ? "hash" : "pk";
  if (desired === "pk" && pkColumn) return "pk";
  return "hash";
}

async function resolveColumns(): Promise<ResolvedColumns> {
  if (resolvedColumnsCache) return resolvedColumnsCache;

  const [meta, detectedPk] = await Promise.all([getColumnsMeta(), getPrimaryKeyColumn()]);

  let pkColumn: string | null = null;
  if (env.METRICS_DB_PK_COLUMN) {
    if (!columnExists(meta, env.METRICS_DB_PK_COLUMN)) {
      throw new Error(`Configured PK column not found: ${env.METRICS_DB_PK_COLUMN}`);
    }
    pkColumn = env.METRICS_DB_PK_COLUMN;
  } else if (detectedPk) {
    pkColumn = detectedPk;
  }

  const orderNumberColumn = env.METRICS_ORDER_NUMBER_COLUMN || null;
  const xmlReturnColumn = env.METRICS_XML_RETURN_COLUMN || null;
  const xmlDataColumn = env.METRICS_XML_DATA_COLUMN || null;

  if (orderNumberColumn && !columnExists(meta, orderNumberColumn)) {
    throw new Error(`Configured order number column not found: ${orderNumberColumn}`);
  }
  if (xmlReturnColumn && !columnExists(meta, xmlReturnColumn)) {
    throw new Error(`Configured xmlReturn column not found: ${xmlReturnColumn}`);
  }
  if (xmlDataColumn && !columnExists(meta, xmlDataColumn)) {
    throw new Error(`Configured xmlData column not found: ${xmlDataColumn}`);
  }

  const rowKeyStrategy = resolveRowKeyStrategy(pkColumn, env.METRICS_ROWKEY_STRATEGY);

  resolvedColumnsCache = {
    pkColumn,
    orderNumberColumn,
    xmlReturnColumn,
    xmlDataColumn,
    rowKeyStrategy
  };

  return resolvedColumnsCache;
}

export async function getResolvedColumns(): Promise<ResolvedColumns> {
  return resolveColumns();
}

export async function getSample(limit: number, lookbackDays: number): Promise<any[]> {
  const pool = await getPool();
  const meta = await getColumnsMeta();
  const selectColumns = meta.map((c) => quoteIdent(c.name)).join(", ");
  const result = await pool
    .request()
    .input("limit", sql.Int, limit)
    .input("lookbackDays", sql.Int, lookbackDays)
    .query(
      `SELECT TOP (@limit) ${selectColumns} FROM ${TABLE_NAME} WITH (NOLOCK) WHERE ${BASE_WHERE} ORDER BY DtProcessing DESC`
    );

  return result.recordset;
}

function buildRowKeyExpression(columns: ResolvedColumns): string {
  if (columns.rowKeyStrategy === "pk") {
    return `CONVERT(NVARCHAR(200), ${quoteIdent(columns.pkColumn as string)})`;
  }

  const parts: string[] = [
    "ISNULL(CONVERT(NVARCHAR(30), DtProcessing, 126), N'')",
    "ISNULL(CONVERT(NVARCHAR(10), ContextType), N'')",
    "ISNULL(CONVERT(NVARCHAR(10), ISNULL(HasError, 0)), N'0')"
  ];

  if (columns.xmlDataColumn) {
    parts.push(`ISNULL(LEFT(CONVERT(NVARCHAR(MAX), ${quoteIdent(columns.xmlDataColumn)}), @hashPrefixLen), N'')`);
  } else {
    parts.push("N''");
  }
  if (columns.xmlReturnColumn) {
    parts.push(
      `ISNULL(LEFT(CONVERT(NVARCHAR(MAX), ${quoteIdent(columns.xmlReturnColumn)}), @hashPrefixLen), N'')`
    );
  } else {
    parts.push("N''");
  }

  const concatExpr = `CONCAT(${parts.join(", N'|', ")})`;
  return `CONVERT(VARCHAR(64), HASHBYTES('SHA2_256', ${concatExpr}), 2)`;
}

function buildListBaseCte(columns: ResolvedColumns): string {
  const rowKeyExpr = buildRowKeyExpression(columns);
  const selectParts: string[] = [
    `${rowKeyExpr} AS rowKey`,
    "DtProcessing AS dtProcessing",
    "ContextType AS contextType",
    "HasError AS hasError"
  ];

  if (columns.orderNumberColumn) {
    selectParts.push(`${quoteIdent(columns.orderNumberColumn)} AS orderNumber`);
  }
  if (columns.xmlReturnColumn) {
    selectParts.push(
      `LEFT(CONVERT(NVARCHAR(MAX), ${quoteIdent(columns.xmlReturnColumn)}), 200) AS xmlReturnPreview`
    );
    selectParts.push(`${quoteIdent(columns.xmlReturnColumn)} AS xmlReturnRaw`);
  }
  if (columns.xmlDataColumn) {
    selectParts.push(`LEFT(CONVERT(NVARCHAR(MAX), ${quoteIdent(columns.xmlDataColumn)}), 200) AS xmlDataPreview`);
    selectParts.push(`${quoteIdent(columns.xmlDataColumn)} AS xmlDataRaw`);
  }

  return `WITH base AS (SELECT ${selectParts.join(", ")} FROM ${TABLE_NAME} WITH (NOLOCK) WHERE ${BASE_WHERE})`;
}

function buildListSelect(columns: ResolvedColumns): string {
  const selectParts: string[] = ["rowKey", "dtProcessing", "contextType", "hasError"];

  if (columns.orderNumberColumn) {
    selectParts.push("orderNumber");
  }
  if (columns.xmlReturnColumn) {
    selectParts.push("xmlReturnPreview");
  }
  if (columns.xmlDataColumn) {
    selectParts.push("xmlDataPreview");
  }

  return `SELECT ${selectParts.join(", ")} FROM base`;
}

export function validateFilterDependencies(filters: ImportListFilters, columns: ResolvedColumns): void {
  if (filters.orderNumber && !columns.orderNumberColumn && !columns.xmlReturnColumn) {
    throw new AppError(
      "Para filtrar por orderNumber via MAG, configure METRICS_XML_RETURN_COLUMN.",
      400
    );
  }
  if (filters.xmlReturn && !columns.xmlReturnColumn) {
    throw new AppError("Missing env METRICS_XML_RETURN_COLUMN for xmlReturn filter", 400);
  }
  if (filters.xmlData && !columns.xmlDataColumn) {
    throw new AppError("Missing env METRICS_XML_DATA_COLUMN for xmlData filter", 400);
  }
}

function applyFilters(filters: ImportListFilters, columns: ResolvedColumns): { sql: string; params: any[] } {
  validateFilterDependencies(filters, columns);
  const clauses: string[] = [];
  const params: any[] = [];

  if (filters.contextType) {
    clauses.push("contextType = @contextType");
    params.push({ name: "contextType", type: sql.NVarChar, value: filters.contextType });
  }
  if (filters.hasError !== undefined) {
    clauses.push("hasError = @hasError");
    params.push({ name: "hasError", type: sql.Bit, value: filters.hasError === 1 });
  }
  if (filters.orderNumber) {
    const terms = filters.orderNumber
      .split("|")
      .map((term) => term.trim())
      .filter(Boolean);

    const hasOrderNumberColumn = Boolean(columns.orderNumberColumn);
    const hasXmlReturnColumn = Boolean(columns.xmlReturnColumn);
    const orderNumberClauses: string[] = [];
    const xmlReturnClauses: string[] = [];

    if (hasOrderNumberColumn) {
      const preferred = terms.find((term) => /^mag/i.test(term)) ?? terms[0] ?? filters.orderNumber;
      orderNumberClauses.push("orderNumber = @orderNumberExact");
      params.push({ name: "orderNumberExact", type: sql.NVarChar, value: preferred });

      terms.forEach((term, index) => {
        const paramName = `orderNumberColLike${index}`;
        orderNumberClauses.push(`orderNumber LIKE @${paramName}`);
        params.push({ name: paramName, type: sql.NVarChar, value: buildLike(term) });
      });
    }

    if (hasXmlReturnColumn) {
      terms.forEach((term, index) => {
        const paramName = `orderNumberXmlLike${index}`;
        xmlReturnClauses.push(`CONVERT(NVARCHAR(MAX), xmlReturnRaw) LIKE @${paramName}`);
        params.push({ name: paramName, type: sql.NVarChar, value: buildLike(term) });
      });
    }

    if (orderNumberClauses.length && xmlReturnClauses.length) {
      clauses.push(`((${orderNumberClauses.join(" OR ")}) OR (${xmlReturnClauses.join(" OR ")}))`);
    } else if (orderNumberClauses.length) {
      clauses.push(orderNumberClauses.join(" OR "));
    } else if (xmlReturnClauses.length) {
      clauses.push(`(${xmlReturnClauses.join(" OR ")})`);
    }
  }
  if (filters.xmlReturn) {
    clauses.push("CONVERT(NVARCHAR(MAX), xmlReturnRaw) LIKE @xmlReturn");
    params.push({ name: "xmlReturn", type: sql.NVarChar, value: buildLike(filters.xmlReturn) });
  }
  if (filters.xmlData) {
    clauses.push("CONVERT(NVARCHAR(MAX), xmlDataRaw) LIKE @xmlData");
    params.push({ name: "xmlData", type: sql.NVarChar, value: buildLike(filters.xmlData) });
  }

  if (!clauses.length) return { sql: "", params };
  return { sql: ` WHERE ${clauses.join(" AND ")}`, params };
}

export async function listImports(filters: ImportListFilters, logger: FastifyBaseLogger) {
  const pool = await getPool();
  const columns = await resolveColumns();

  const cte = buildListBaseCte(columns);
  const listSelect = buildListSelect(columns);
  const { sql: filterSql, params } = applyFilters(filters, columns);

  const offset = (filters.page - 1) * filters.limit;

  const listSql =
    `${cte} ` +
    `${listSelect}` +
    `${filterSql}` +
    " ORDER BY dtProcessing DESC OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY";

  const countSql = `${cte} SELECT COUNT(1) AS totalCount FROM base${filterSql}`;

  const listRequest = pool.request();
  listRequest.input("offset", sql.Int, offset);
  listRequest.input("limit", sql.Int, filters.limit);
  listRequest.input("lookbackDays", sql.Int, filters.lookbackDays);
  listRequest.input("hashPrefixLen", sql.Int, env.METRICS_HASH_XML_PREFIX_LEN);
  for (const p of params) {
    listRequest.input(p.name, p.type, p.value);
  }

  const countRequest = pool.request();
  countRequest.input("lookbackDays", sql.Int, filters.lookbackDays);
  countRequest.input("hashPrefixLen", sql.Int, env.METRICS_HASH_XML_PREFIX_LEN);
  for (const p of params) {
    countRequest.input(p.name, p.type, p.value);
  }

  const listStart = Date.now();
  const listResult = await listRequest.query(listSql);
  const listMs = Date.now() - listStart;

  const countStart = Date.now();
  const countResult = await countRequest.query(countSql);
  const countMs = Date.now() - countStart;

  logger.info({
    msg: "imports.list",
    listMs,
    countMs,
    rowsReturned: listResult.recordset.length,
    totalCount: countResult.recordset[0]?.totalCount ?? 0,
    filters: {
      page: filters.page,
      limit: filters.limit,
      lookbackDays: filters.lookbackDays,
      contextType: filters.contextType || "ALL",
      hasError: filters.hasError === undefined ? "ALL" : filters.hasError,
      orderNumber: Boolean(filters.orderNumber),
      xmlReturn: Boolean(filters.xmlReturn),
      xmlData: Boolean(filters.xmlData)
    }
  });

  return {
    rows: listResult.recordset as ImportRow[],
    totalCount: countResult.recordset[0]?.totalCount ?? 0,
    columns
  };
}

function buildDetailSelect(columns: ResolvedColumns, allColumns: string[]): string {
  const selected = new Set<string>();
  const selectParts: string[] = [
    `${buildRowKeyExpression(columns)} AS rowKey`,
    "DtProcessing AS dtProcessing",
    "ContextType AS contextType",
    "HasError AS hasError"
  ];

  selected.add("DtProcessing");
  selected.add("ContextType");
  selected.add("HasError");

  if (columns.orderNumberColumn) {
    selectParts.push(`${quoteIdent(columns.orderNumberColumn)} AS orderNumber`);
    selected.add(columns.orderNumberColumn);
  }

  if (columns.xmlReturnColumn) {
    selectParts.push(
      `LEFT(CONVERT(NVARCHAR(MAX), ${quoteIdent(columns.xmlReturnColumn)}), 200) AS xmlReturnPreview`
    );
    selectParts.push(`CONVERT(NVARCHAR(MAX), ${quoteIdent(columns.xmlReturnColumn)}) AS xmlReturnFull`);
    selected.add(columns.xmlReturnColumn);
  }
  if (columns.xmlDataColumn) {
    selectParts.push(`LEFT(CONVERT(NVARCHAR(MAX), ${quoteIdent(columns.xmlDataColumn)}), 200) AS xmlDataPreview`);
    selectParts.push(`CONVERT(NVARCHAR(MAX), ${quoteIdent(columns.xmlDataColumn)}) AS xmlDataFull`);
    selected.add(columns.xmlDataColumn);
  }

  for (const column of allColumns) {
    if (selected.has(column)) continue;
    selectParts.push(quoteIdent(column));
  }

  return `SELECT ${selectParts.join(", ")} FROM ${TABLE_NAME} WITH (NOLOCK)`;
}

export async function getImportByRowKey(rowKey: string, logger: FastifyBaseLogger) {
  const pool = await getPool();
  const columns = await resolveColumns();
  const meta = await getColumnsMeta();
  const allColumns = meta.map((c) => c.name);

  const detailSelect = buildDetailSelect(columns, allColumns);

  if (columns.rowKeyStrategy === "pk") {
    const start = Date.now();
    const result = await pool
      .request()
      .input("rowKey", sql.NVarChar, rowKey)
      .input("lookbackDays", sql.Int, env.DEFAULT_LOOKBACK_DAYS)
      .input("hashPrefixLen", sql.Int, env.METRICS_HASH_XML_PREFIX_LEN)
      .query(`${detailSelect} WHERE ${BASE_WHERE} AND ${quoteIdent(columns.pkColumn as string)} = @rowKey`);
    const ms = Date.now() - start;
    logger.info({ msg: "imports.detail", ms, found: result.recordset.length });
    return result.recordset[0] || null;
  }

  const rowKeyExpr = buildRowKeyExpression(columns);
  const start = Date.now();
  const result = await pool
    .request()
    .input("rowKey", sql.NVarChar, rowKey)
    .input("lookbackDays", sql.Int, env.DEFAULT_LOOKBACK_DAYS)
    .input("hashPrefixLen", sql.Int, env.METRICS_HASH_XML_PREFIX_LEN)
    .query(`${detailSelect} WHERE ${BASE_WHERE} AND ${rowKeyExpr} = @rowKey`);
  const ms = Date.now() - start;
  logger.info({ msg: "imports.detail", ms, found: result.recordset.length, strategy: "hash" });

  return result.recordset[0] || null;
}

export async function getRecentImports(
  sinceDt: Date | null,
  limit: number,
  logger: FastifyBaseLogger
): Promise<ImportRow[]> {
  const pool = await getPool();
  const columns = await resolveColumns();

  const cte = buildListBaseCte(columns);
  const listSelect = buildListSelect(columns);

  const clauses: string[] = [];
  if (sinceDt) {
    clauses.push("dtProcessing >= @sinceDt");
  }
  const whereSql = clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "";

  const sqlText =
    `${cte} ` +
    `${listSelect}` +
    `${whereSql}` +
    " ORDER BY dtProcessing DESC, rowKey DESC OFFSET 0 ROWS FETCH NEXT @limit ROWS ONLY";

  const request = pool.request();
  request.input("limit", sql.Int, limit);
  request.input("lookbackDays", sql.Int, env.DEFAULT_LOOKBACK_DAYS);
  request.input("hashPrefixLen", sql.Int, env.METRICS_HASH_XML_PREFIX_LEN);
  if (sinceDt) {
    request.input("sinceDt", sql.DateTime2, sinceDt);
  }

  const start = Date.now();
  const result = await request.query(sqlText);
  const ms = Date.now() - start;
  logger.info({ msg: "imports.stream", ms, rowsReturned: result.recordset.length, sinceDt: sinceDt?.toISOString() });

  return result.recordset as ImportRow[];
}

export async function validateConfiguredColumns(): Promise<void> {
  const columns = await resolveColumns();

  if (columns.orderNumberColumn) {
    const ok = await validateColumnExists(columns.orderNumberColumn);
    if (!ok) throw new Error(`Order number column not found: ${columns.orderNumberColumn}`);
  }
  if (columns.xmlReturnColumn) {
    const ok = await validateColumnExists(columns.xmlReturnColumn);
    if (!ok) throw new Error(`XML return column not found: ${columns.xmlReturnColumn}`);
  }
  if (columns.xmlDataColumn) {
    const ok = await validateColumnExists(columns.xmlDataColumn);
    if (!ok) throw new Error(`XML data column not found: ${columns.xmlDataColumn}`);
  }
}
