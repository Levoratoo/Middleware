import type { Features, ListResponse } from "./schemas";

type DemoRow = {
  rowKey: string;
  dtProcessing: string;
  contextType: "SOR" | "CRM";
  hasError: 0 | 1;
  orderNumber: string | null;
  xmlReturnPreview: string;
  xmlDataPreview: string;
  xmlReturnFull: string;
  xmlDataFull: string;
  metricsMessage: string;
  extRef: string;
  idImportData: number;
  returnCode: "0" | "1";
};

type DemoListParams = {
  page: number;
  limit: number;
  lookbackDays: number;
  contextType: string;
  hasError: string;
  orderNumber?: string;
  xmlReturn?: string;
  xmlData?: string;
};

const ERROR_MESSAGES = [
  "DB Error: String or binary data would be truncated in table 'PEDIDO', column 'OBS'.",
  "Cliente inexistente para o ExtRef informado",
  "O pedido de venda ja existe e nao pode ser inserido",
  "DB Error: Value overflowed an int column for field extRef",
  "Timeout ao comunicar com ERP"
];

const DEMO_FEATURES: Features = {
  orderNumberEnabled: true,
  xmlReturnEnabled: true,
  xmlDataEnabled: true,
  sseEnabled: false
};

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const TOTAL_ROWS = 180;
const rows = buildRows();
const rowsByKey = new Map(rows.map((row) => [row.rowKey, row]));

function escapeXmlAttr(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildXmlReturn(args: {
  returnCode: "0" | "1";
  message: string;
  docNumber: string;
  extRef: string;
}) {
  return `<metrics return="${args.returnCode}" msg="${escapeXmlAttr(args.message)}" docnumber="${escapeXmlAttr(args.docNumber)}" extRef="${escapeXmlAttr(args.extRef)}"><event source="demo" /></metrics>`;
}

function buildXmlData(args: { extRef: string; contextType: "SOR" | "CRM"; price: string; sku: string; qty: number }) {
  return `<pedido extRef="${args.extRef}" canal="${args.contextType}" valor="${args.price}"><item sku="${args.sku}" qty="${String(args.qty)}" /></pedido>`;
}

function buildRows(): DemoRow[] {
  const now = Date.now();
  const demoRows: DemoRow[] = [];

  for (let index = 0; index < TOTAL_ROWS; index += 1) {
    const isError = index % 4 === 0 || index % 9 === 0;
    const contextType: "SOR" | "CRM" = index % 3 === 0 ? "CRM" : "SOR";
    const docNumber = `MAG${String(100000000 + index)}`;
    const hasDocNumber = !isError || index % 5 !== 0;
    const finalDocNumber = hasDocNumber ? docNumber : "";
    const extRef = String(900000 + index);
    const rowKey = String(700000 + index);
    const returnCode: "0" | "1" = isError ? "1" : "0";
    const message = isError ? ERROR_MESSAGES[index % ERROR_MESSAGES.length] : "Pedido integrado com sucesso";
    const price = (100 + (index % 17) * 13.7).toFixed(2);
    const sku = `SKU-${String((index % 40) + 1).padStart(3, "0")}`;
    const qty = (index % 5) + 1;
    const dtProcessing = new Date(now - index * SIX_HOURS_MS).toISOString();
    const xmlReturn = buildXmlReturn({
      returnCode,
      message,
      docNumber: finalDocNumber,
      extRef
    });
    const xmlData = buildXmlData({ extRef, contextType, price, sku, qty });

    demoRows.push({
      rowKey,
      dtProcessing,
      contextType,
      hasError: isError ? 1 : 0,
      orderNumber: finalDocNumber || null,
      xmlReturnPreview: xmlReturn,
      xmlDataPreview: xmlData,
      xmlReturnFull: xmlReturn,
      xmlDataFull: xmlData,
      metricsMessage: message,
      extRef,
      idImportData: 500000 + index,
      returnCode
    });
  }

  return demoRows;
}

function hasText(value: string | null | undefined) {
  return Boolean(value && value.trim());
}

function containsCaseInsensitive(source: string | null | undefined, term: string) {
  if (!hasText(source)) return false;
  if (!hasText(term)) return true;
  return String(source).toLowerCase().includes(term.toLowerCase());
}

function splitTerms(value?: string) {
  if (!hasText(value)) return [];
  return String(value)
    .split("|")
    .map((term) => term.trim())
    .filter(Boolean);
}

function matchAnyTerm(fields: Array<string | null | undefined>, termGroup?: string) {
  const terms = splitTerms(termGroup);
  if (terms.length === 0) return true;
  return terms.some((term) => fields.some((field) => containsCaseInsensitive(field, term)));
}

function toListRow(row: DemoRow) {
  return {
    rowKey: row.rowKey,
    dtProcessing: row.dtProcessing,
    contextType: row.contextType,
    hasError: row.hasError,
    orderNumber: row.orderNumber,
    xmlReturnPreview: row.xmlReturnPreview,
    xmlDataPreview: row.xmlDataPreview
  };
}

export function isDemoModeEnabled() {
  const raw = String(import.meta.env.VITE_DEMO_MODE ?? "").trim().toLowerCase();
  if (raw === "false" || raw === "0") return false;
  if (raw === "true" || raw === "1") return true;
  return !hasText(import.meta.env.VITE_API_URL);
}

export function getDemoFeatures() {
  return DEMO_FEATURES;
}

export function getDemoList(params: DemoListParams): ListResponse {
  const safeLimit = Number.isFinite(params.limit) ? Math.min(Math.max(Number(params.limit), 1), 200) : 50;
  const safePage = Number.isFinite(params.page) ? Math.max(Number(params.page), 1) : 1;
  const safeLookbackDays = Number.isFinite(params.lookbackDays) ? Math.max(Number(params.lookbackDays), 0) : 30;
  const cutoffTime = Date.now() - safeLookbackDays * ONE_DAY_MS;
  const contextFilter = String(params.contextType || "ALL").toUpperCase();
  const hasErrorFilter = String(params.hasError || "ALL");

  const filteredRows = rows.filter((row) => {
    const rowTime = new Date(row.dtProcessing).getTime();
    if (!Number.isFinite(rowTime) || rowTime < cutoffTime) return false;

    if (contextFilter !== "ALL" && row.contextType !== contextFilter) return false;
    if (hasErrorFilter === "1" && row.hasError !== 1) return false;
    if (hasErrorFilter === "0" && row.hasError !== 0) return false;

    if (
      !matchAnyTerm([row.orderNumber, row.xmlReturnPreview, row.xmlDataPreview], params.orderNumber)
    ) {
      return false;
    }

    if (!containsCaseInsensitive(row.xmlReturnPreview, params.xmlReturn || "")) return false;
    if (!containsCaseInsensitive(row.xmlDataPreview, params.xmlData || "")) return false;

    return true;
  });

  const totalCount = filteredRows.length;
  const start = (safePage - 1) * safeLimit;
  const pageRows = filteredRows.slice(start, start + safeLimit).map(toListRow);

  return {
    page: safePage,
    limit: safeLimit,
    totalCount,
    rows: pageRows
  };
}

export function getDemoDetail(rowKey: string) {
  const row = rowsByKey.get(String(rowKey));
  if (!row) {
    throw new Error("Registro de demonstracao nao encontrado.");
  }
  return { row: { ...row } };
}
