export const TABLE_NAME = "sdiTMImportData";
export const BASE_WHERE =
  "isnull(DtProcessing, '18991230') > DATEADD(day, -@lookbackDays, GETDATE()) AND ContextType in ('SOR', 'CRM')";

export function quoteIdent(name: string): string {
  const safe = name.replace(/\]/g, "]]");
  return `[${safe}]`;
}

export function buildLike(value: string): string {
  return `%${value}%`;
}