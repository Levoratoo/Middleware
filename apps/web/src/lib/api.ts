import { listResponseSchema, detailResponseSchema, featuresSchema } from "./schemas";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

async function request<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchList(params: {
  page: number;
  limit: number;
  lookbackDays: number;
  contextType: string;
  hasError: string;
  orderNumber?: string;
  xmlReturn?: string;
  xmlData?: string;
}): Promise<ReturnType<typeof listResponseSchema.parse>> {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
    lookbackDays: String(params.lookbackDays),
    contextType: params.contextType,
    hasError: params.hasError
  });

  if (params.orderNumber) query.set("orderNumber", params.orderNumber);
  if (params.xmlReturn) query.set("xmlReturn", params.xmlReturn);
  if (params.xmlData) query.set("xmlData", params.xmlData);

  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.debug("[api] /imports params", {
      page: params.page,
      limit: params.limit,
      lookbackDays: params.lookbackDays,
      contextType: params.contextType,
      hasError: params.hasError,
      orderNumber: params.orderNumber,
      xmlReturn: Boolean(params.xmlReturn),
      xmlData: Boolean(params.xmlData)
    });
  }

  const json = await request(`/imports?${query.toString()}`);
  return listResponseSchema.parse(json);
}

export async function fetchDetail(rowKey: string) {
  const json = await request(`/imports/${rowKey}`);
  return detailResponseSchema.parse(json);
}

export async function fetchFeatures() {
  const json = await request(`/meta/features`);
  return featuresSchema.parse(json);
}

export function getApiUrl() {
  return API_URL;
}
