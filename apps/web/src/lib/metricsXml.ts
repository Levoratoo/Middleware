export function decodeXmlEntities(value: string) {
  return value
    .replace(/&gt;/gi, ">")
    .replace(/&lt;/gi, "<")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;/gi, "'");
}

export function extractAttr(xml: string, attr: string): string | null {
  if (!xml) return null;
  const pattern = new RegExp(`${attr}\\s*=\\s*"([^"]*)"`, "i");
  const match = xml.match(pattern) ?? xml.match(new RegExp(`${attr}\\s*=\\s*'([^']*)'`, "i"));
  if (!match) return null;
  return match[1];
}

export function extractDocNumber(xml?: string): string | null {
  if (!xml) return null;
  const value = extractAttr(xml, "docnumber");
  if (value === null) return null;
  return decodeXmlEntities(value);
}

export function extractReturnCode(xml?: string): string | null {
  if (!xml) return null;
  const value = extractAttr(xml, "return");
  if (value === null) return null;
  return decodeXmlEntities(value);
}

export function extractMsg(xml?: string): string | null {
  if (!xml) return null;
  const value = extractAttr(xml, "msg");
  if (value === null) return null;
  return decodeXmlEntities(value);
}

export function extractExtRef(xml?: string): string | null {
  if (!xml) return null;
  const attr =
    extractAttr(xml, "extref") ??
    extractAttr(xml, "extRef");
  if (attr && attr.trim()) {
    return decodeXmlEntities(attr).trim();
  }
  const decoded = decodeXmlEntities(xml);
  const match =
    decoded.match(/extref\s*[:=]\s*([0-9]+)/i) ??
    decoded.match(/extref\s*--?>\s*([0-9]+)/i) ??
    decoded.match(/\bextref\b[^0-9]*([0-9]{2,})/i);
  return match?.[1] ?? null;
}

export function buildIdentifier(args: {
  rowKey: string;
  xmlReturn?: string;
  xmlData?: string;
}): {
  label: string;
  kind: "MAG" | "EXTREF" | "ROWKEY";
  missingMag: boolean;
  mag?: string | null;
  extRef?: string | null;
} {
  const mag = extractDocNumber(args.xmlReturn ?? "");
  const missingMag = !mag || mag.trim() === "";
  if (!missingMag) {
    return {
      label: mag,
      kind: "MAG",
      missingMag,
      mag,
      extRef: null
    };
  }
  const extRef =
    extractExtRef(args.xmlReturn ?? "") ??
    extractExtRef(args.xmlData ?? "");
  if (extRef) {
    return {
      label: `ExtRef: ${extRef}`,
      kind: "EXTREF",
      missingMag: true,
      mag: mag ?? null,
      extRef
    };
  }
  return {
    label: `rowKey: ${args.rowKey}`,
    kind: "ROWKEY",
    missingMag: true,
    mag: mag ?? null,
    extRef: null
  };
}
