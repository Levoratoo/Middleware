type RowLike = Record<string, any>;

export function deriveOrderNumber(row: RowLike): string {
  const orderNumber = typeof row?.orderNumber === "string" ? row.orderNumber.trim() : "";
  if (orderNumber) return orderNumber;
  const extRef =
    typeof row?.ExtRef === "string"
      ? row.ExtRef.trim()
      : typeof row?.extRef === "string"
        ? row.extRef.trim()
        : "";
  if (extRef) return extRef;
  return String(row?.rowKey ?? "—");
}

export function deriveCustomer(row: RowLike): string {
  const xml = typeof row?.xmlDataPreview === "string" ? row.xmlDataPreview : "";
  if (!xml) return "—";
  const patterns = [
    /customername\s*=\s*"([^"]+)"/i,
    /customername\s*=\s*'([^']+)'/i,
    /customer\s*name\s*=\s*"([^"]+)"/i,
    /customer\s*name\s*=\s*'([^']+)'/i,
    /nomecliente\s*=\s*"([^"]+)"/i,
    /nomecliente\s*=\s*'([^']+)'/i,
    /cliente\s*=\s*"([^"]+)"/i,
    /cliente\s*=\s*'([^']+)'/i
  ];
  for (const pattern of patterns) {
    const match = xml.match(pattern);
    if (match?.[1]) return match[1].trim();
  }
  return "—";
}

export function deriveTotalValue(row: RowLike): string {
  const xml = typeof row?.xmlDataPreview === "string" ? row.xmlDataPreview : "";
  if (!xml) return "—";
  const patterns = [
    /totalvalue\s*=\s*"([^"]+)"/i,
    /totalvalue\s*=\s*'([^']+)'/i,
    /total_value\s*=\s*"([^"]+)"/i,
    /total_value\s*=\s*'([^']+)'/i,
    /total\s*=\s*"([^"]+)"/i,
    /total\s*=\s*'([^']+)'/i,
    /amount\s*=\s*"([^"]+)"/i,
    /amount\s*=\s*'([^']+)'/i
  ];
  for (const pattern of patterns) {
    const match = xml.match(pattern);
    if (match?.[1]) {
      const raw = match[1].trim();
      const normalized = raw.replace(/\./g, "").replace(",", ".");
      const value = Number(normalized);
      if (!Number.isNaN(value)) {
        return new Intl.NumberFormat("pt-BR", {
          style: "currency",
          currency: "BRL"
        }).format(value);
      }
      return raw;
    }
  }
  return "—";
}

export function deriveLatency(row: RowLike): string {
  const candidates = ["latency", "integrationLatency", "latencyMs", "processingLatencyMs"];
  for (const key of candidates) {
    const value = row?.[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return `${Math.round(value)} ms`;
    }
    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }
  for (const [key, value] of Object.entries(row || {})) {
    if (!/latency/i.test(key)) continue;
    if (typeof value === "number" && Number.isFinite(value)) return `${Math.round(value)} ms`;
    if (typeof value === "string" && value.trim()) return value;
  }
  return "—";
}
