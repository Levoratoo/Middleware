import type { ImportRow } from "./schemas";

export function decodeHtmlEntities(value: string) {
  return value
    .replace(/&gt;/gi, ">")
    .replace(/&lt;/gi, "<")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;/gi, "'");
}

export function normalizeText(value: string) {
  const decoded = decodeHtmlEntities(value);
  return decoded.replace(/\s+/g, " ").trim();
}

export function extractMetricsMsg(xmlOrPreview?: string | null): string | null {
  if (!xmlOrPreview || typeof xmlOrPreview !== "string") return null;
  const msg =
    xmlOrPreview.match(/msg\s*=\s*\"([^\"]*)\"/i)?.[1] ??
    xmlOrPreview.match(/msg\s*=\s*'([^']*)'/i)?.[1];
  if (!msg) return null;
  const cleaned = normalizeText(msg);
  return cleaned ? cleaned : null;
}

export function getFriendlyDbError(rawText: string): string | null {
  const normalized = normalizeText(rawText).toLowerCase();
  if (!normalized) return null;
  const hasDbOverflow =
    normalized.includes("db error:") &&
    normalized.includes("overflowed") &&
    normalized.includes("int column");
  const hasTruncated =
    normalized.includes("string or binary data would be truncated") ||
    normalized.includes("would be truncated");
  if (hasDbOverflow || hasTruncated) {
    return "Coluna excedeu o tamanho de caracteres";
  }
  return null;
}

export function getPrimaryMessage(row: ImportRow): string | null {
  const xmlReturn = (row as any).xmlReturnFull ?? (row as any).xmlReturnPreview ?? "";
  const msg = extractMetricsMsg(xmlReturn);
  if (msg) return msg;
  const raw =
    xmlReturn ||
    (row as any).xmlDataFull ||
    (row as any).xmlDataPreview ||
    "";
  const friendly = raw ? getFriendlyDbError(raw) : null;
  return friendly;
}

export function getErrorTypeKey(row: ImportRow): string {
  const raw = (row as any).hasError;
  const isError = raw === 1 || raw === "1" || raw === true;
  if (!isError) return "__NOT_ERROR__";
  const xmlReturn =
    (row as any).xmlReturnFull ??
    (row as any).xmlReturnPreview ??
    "";
  const msg = extractMetricsMsg(xmlReturn);
  if (msg) return msg;
  const rawText =
    xmlReturn ||
    (row as any).xmlDataFull ||
    (row as any).xmlDataPreview ||
    "";
  const friendly = rawText ? getFriendlyDbError(rawText) : null;
  return friendly || "Erro desconhecido";
}

export function classifyErrorType(row: ImportRow): { key: string; msg: string | null } {
  const key = getErrorTypeKey(row);
  return {
    key,
    msg: key === "__NOT_ERROR__" ? null : key
  };
}
