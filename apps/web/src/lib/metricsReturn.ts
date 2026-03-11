export type MetricsReturnInfo = {
  docNumber?: string;
  returnCode?: string;
  message?: string;
};

export function parseMetricsReturn(xml?: string): MetricsReturnInfo {
  if (!xml || typeof xml !== "string") return {};

  const docNumber =
    xml.match(/docnumber\s*=\s*"([^"]+)"/i)?.[1] ??
    xml.match(/docnumber\s*=\s*'([^']+)'/i)?.[1];

  const returnCode =
    xml.match(/return\s*=\s*"([^"]+)"/i)?.[1] ??
    xml.match(/return\s*=\s*'([^']+)'/i)?.[1];

  const message =
    xml.match(/msg\s*=\s*"([^"]*)"/i)?.[1] ??
    xml.match(/msg\s*=\s*'([^']*)'/i)?.[1];

  const clean = (value?: string) =>
    value ? value.replace(/\s+/g, " ").trim().slice(0, 200) : undefined;

  return {
    docNumber: clean(docNumber),
    returnCode: clean(returnCode),
    message: clean(message)
  };
}
