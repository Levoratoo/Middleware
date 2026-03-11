import { decodeXmlEntities } from "./metricsXml";

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

export function normalizeErrorMessage(raw: string | null | undefined) {
  const cleaned = decodeXmlEntities(String(raw || "")).replace(/\s+/g, " ").trim();
  if (!cleaned || cleaned.toLowerCase().includes("sem mensagem")) {
    return { groupKey: "unknown", label: "Excedente de caracteres na coluna" };
  }

  const lower = cleaned.toLowerCase();

  if (
    lower.includes("db error:") ||
    lower.includes("string or binary data would be truncated") ||
    lower.includes("truncated")
  ) {
    return { groupKey: "column_overflow", label: "Coluna excedeu o tamanho de caracteres" };
  }

  if (lower.includes("overflowed an int column") || lower.includes("overflowed")) {
    return { groupKey: "column_overflow", label: "Coluna excedeu o tamanho de caracteres" };
  }

  if (lower.includes("cliente inexistente")) {
    return { groupKey: "cliente_inexistente", label: "Cliente inexistente (ExtRef)" };
  }

  if (lower.includes("ja existe e nao pode ser inserido") || lower.includes("já existe e não pode ser inserido")) {
    return { groupKey: "pedido_ja_existe", label: "O pedido de venda ja existe e nao pode ser inserido" };
  }

  const label = cleaned.length > 120 ? `${cleaned.slice(0, 120)}...` : cleaned;
  const key = slugify(cleaned);
  return { groupKey: key || "unknown", label };
}
