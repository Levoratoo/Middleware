import { listResponseSchema, detailResponseSchema, featuresSchema } from "./schemas";
import {
  getDemoDetail,
  getDemoFeatures,
  getDemoList,
  isDemoModeEnabled
} from "./demoData";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";
const DEMO_MODE = isDemoModeEnabled();

function isAbortError(error: unknown) {
  return typeof error === "object" && error !== null && "name" in error && (error as { name?: string }).name === "AbortError";
}

async function withDemoFallback<T>(remoteCall: () => Promise<T>, demoCall: () => T): Promise<T> {
  if (DEMO_MODE) {
    return demoCall();
  }
  try {
    return await remoteCall();
  } catch (error) {
    if (isAbortError(error)) throw error;
    return demoCall();
  }
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException("The operation was aborted.", "AbortError");
  }
}

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { signal });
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
  signal?: AbortSignal;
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

  const { signal, ...demoParams } = params;
  const json = await withDemoFallback(
    () => request(`/imports?${query.toString()}`, signal),
    () => {
      throwIfAborted(signal);
      return getDemoList(demoParams);
    }
  );
  return listResponseSchema.parse(json);
}

export async function fetchDetail(rowKey: string, signal?: AbortSignal) {
  const json = await withDemoFallback(
    () => request(`/imports/${rowKey}`, signal),
    () => {
      throwIfAborted(signal);
      return getDemoDetail(rowKey);
    }
  );
  return detailResponseSchema.parse(json);
}

export async function fetchFeatures(signal?: AbortSignal) {
  const json = await withDemoFallback(
    () => request(`/meta/features`, signal),
    () => {
      throwIfAborted(signal);
      return getDemoFeatures();
    }
  );
  return featuresSchema.parse(json);
}

export function getApiUrl() {
  return DEMO_MODE ? "demo://local" : API_URL;
}
