export function findXmlReturnString(detail: any): string | undefined {
  if (typeof detail?.xmlReturnFull === "string" && detail.xmlReturnFull.trim()) return detail.xmlReturnFull;
  if (typeof detail?.xmlReturnPreview === "string" && detail.xmlReturnPreview.trim()) return detail.xmlReturnPreview;

  if (detail && typeof detail === "object") {
    for (const [key, value] of Object.entries(detail)) {
      if (typeof value !== "string" || !value.trim()) continue;
      const keyNormalized = key.replace(/_/g, " ");
      if (/xml\s*return/i.test(keyNormalized) || /xmlreturn/i.test(key)) return value;
    }
  }

  return undefined;
}

export function extractMetricsReturnInfo(xml?: string | null): {
  returnCode?: string;
  message?: string;
} {
  if (!xml) return {};

  const msg =
    xml.match(/msg\s*=\s*"([^"]*)"/i)?.[1] ??
    xml.match(/msg\s*=\s*'([^']*)'/i)?.[1] ??
    xml.match(/<[^>]*\bmsg\b[^>]*>([^<]*)<\/[^>]+>/i)?.[1];

  const ret =
    xml.match(/return\s*=\s*"([^"]*)"/i)?.[1] ??
    xml.match(/return\s*=\s*'([^']*)'/i)?.[1];

  const clean = (value?: string) => (value ? value.replace(/\s+/g, " ").trim().slice(0, 500) : undefined);

  return {
    returnCode: clean(ret),
    message: clean(msg)
  };
}
