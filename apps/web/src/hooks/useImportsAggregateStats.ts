import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getApiUrl } from "../lib/api";
import { parseMetricsReturn } from "../lib/metricsReturn";
import { normalizeErrorMessage } from "../lib/normalizeErrorMessage";
import { extractMsg } from "../lib/metricsXml";

type Filters = {
  contextType: string;
  lookbackDays: number;
  hasError: string;
  orderNumber: string;
  xmlReturn: string;
  xmlData: string;
  limit: number;
};

type ErrorType = { key: string; label: string; count: number };

type AggregateState = {
  status: "idle" | "loading" | "partial" | "done" | "error";
  scannedRows: number;
  totalCount: number;
  totalSuccess: number;
  totalErrors: number;
  errorRatePct: number;
  errorTypes: ErrorType[];
  progressPct: number;
  hasXmlReturnPreview: boolean;
  rowsByType: Record<string, any[]>;
};

const CONCURRENCY = 2;
const MAX_ROWS_PER_TYPE = 200;

function buildQuery(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === "") return;
    search.set(key, String(value));
  });
  return search.toString();
}

export function useImportsAggregateStats(filters: Filters) {
  const cacheRef = useRef(new Map<string, AggregateState>());
  const abortRef = useRef<AbortController | null>(null);
  const cancelledRef = useRef(false);

  const filterKey = useMemo(
    () =>
      JSON.stringify({
        contextType: filters.contextType,
        lookbackDays: filters.lookbackDays,
        hasError: filters.hasError,
        orderNumber: filters.orderNumber,
        xmlReturn: filters.xmlReturn,
        xmlData: filters.xmlData,
        limit: filters.limit
      }),
    [
      filters.contextType,
      filters.lookbackDays,
      filters.hasError,
      filters.orderNumber,
      filters.xmlReturn,
      filters.xmlData,
      filters.limit
    ]
  );

  const [state, setState] = useState<AggregateState>({
    status: "idle",
    scannedRows: 0,
    totalCount: 0,
    totalSuccess: 0,
    totalErrors: 0,
    errorRatePct: 0,
    errorTypes: [],
    progressPct: 0,
    hasXmlReturnPreview: false,
    rowsByType: {}
  });

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    abortRef.current?.abort();
  }, []);

  const scan = useCallback(async () => {
    const cached = cacheRef.current.get(filterKey);
    if (cached) {
      setState(cached);
      return;
    }

    cancelledRef.current = false;
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    setState((prev) => ({ ...prev, status: "loading" }));

    try {
      const baseParams = {
        limit: filters.limit,
        lookbackDays: filters.lookbackDays,
        contextType: filters.contextType,
        hasError: filters.hasError,
        orderNumber: filters.orderNumber,
        xmlReturn: filters.xmlReturn,
        xmlData: filters.xmlData
      };

      const apiUrl = getApiUrl();
      const firstQuery = buildQuery({ ...baseParams, page: 1 });
      const firstRes = await fetch(`${apiUrl}/imports?${firstQuery}`, {
        signal: abortRef.current.signal
      });
      if (!firstRes.ok) throw new Error("failed to fetch imports");
      const firstJson = await firstRes.json();

      const totalCount = Number(firstJson.totalCount) || 0;
      const totalPages = totalCount ? Math.ceil(totalCount / filters.limit) : 0;
      const maxPages = totalPages;

      let scannedRows = 0;
      let totalSuccess = 0;
      let totalErrors = 0;
      let hasXmlReturnPreview = false;
      const errorMap = new Map<string, { label: string; count: number }>();
      const rowsByType: Record<string, any[]> = {};

      const consumeRows = (rows: any[]) => {
        for (const row of rows) {
          scannedRows += 1;
          if (row.xmlReturnPreview) {
            hasXmlReturnPreview = true;
          }
          const isError = row.hasError === 1 || row.hasError === "1" || row.hasError === true;
          if (isError) {
            totalErrors += 1;
            const xml = row.xmlReturnPreview ?? "";
            const msg = extractMsg(xml) ?? parseMetricsReturn(xml).message ?? "";
            const { groupKey, label } = normalizeErrorMessage(String(msg ?? ""));
            const key = groupKey || "unknown";
            const current = errorMap.get(key) ?? { label, count: 0 };
            current.count += 1;
            errorMap.set(key, current);
            if (!rowsByType[key]) rowsByType[key] = [];
            if (rowsByType[key].length < MAX_ROWS_PER_TYPE) {
              rowsByType[key].push({ ...row, _errorLabel: label });
            }
          } else {
            totalSuccess += 1;
          }
        }
      };

      consumeRows(firstJson.rows || []);

      const pageList = [];
      for (let page = 2; page <= maxPages; page += 1) {
        pageList.push(page);
      }

      const runBatch = async (batch: number[]) => {
        await Promise.all(
          batch.map(async (page) => {
            if (cancelledRef.current) return;
            const query = buildQuery({ ...baseParams, page });
            const res = await fetch(`${apiUrl}/imports?${query}`, { signal: abortRef.current?.signal });
            if (!res.ok) throw new Error("failed to fetch imports");
            const json = await res.json();
            consumeRows(json.rows || []);
          })
        );
      };

      for (let i = 0; i < pageList.length; i += CONCURRENCY) {
        if (cancelledRef.current) break;
        const batch = pageList.slice(i, i + CONCURRENCY);
        await runBatch(batch);
        const base = totalCount || maxPages * filters.limit;
        const progressPct = base ? Math.round((scannedRows / base) * 100) : 0;
        setState((prev) => ({
          ...prev,
          status: "loading",
          scannedRows,
          totalCount,
          totalSuccess,
          totalErrors,
          errorRatePct: scannedRows ? Math.round((totalErrors / scannedRows) * 100) : 0,
          errorTypes: Array.from(errorMap.entries())
            .map(([key, value]) => ({ key, label: value.label, count: value.count }))
            .sort((a, b) => b.count - a.count),
          progressPct,
          hasXmlReturnPreview,
          rowsByType
        }));
      }

      const done = !cancelledRef.current && scannedRows >= totalCount;
      const base = totalCount || maxPages * filters.limit;
      const progressPct = base ? Math.round((scannedRows / base) * 100) : 0;

      const nextState: AggregateState = {
        status: done ? "done" : "partial",
        scannedRows,
        totalCount,
        totalSuccess,
        totalErrors,
        errorRatePct: scannedRows ? Math.round((totalErrors / scannedRows) * 100) : 0,
        errorTypes: Array.from(errorMap.entries())
          .map(([key, value]) => ({ key, label: value.label, count: value.count }))
          .sort((a, b) => b.count - a.count),
        progressPct,
        hasXmlReturnPreview,
        rowsByType
      };

      cacheRef.current.set(filterKey, nextState);
      setState(nextState);
    } catch (err) {
      if ((err as any)?.name === "AbortError") {
        setState((prev) => ({ ...prev, status: "partial" }));
        return;
      }
      setState((prev) => ({ ...prev, status: "error" }));
    }
  }, [
    filterKey,
    filters.limit,
    filters.lookbackDays,
    filters.contextType,
    filters.hasError,
    filters.orderNumber,
    filters.xmlReturn,
    filters.xmlData
  ]);

  useEffect(() => {
    void scan();
    return () => {
      cancel();
    };
  }, [scan, cancel]);

  const refresh = useCallback(() => {
    cacheRef.current.delete(filterKey);
    void scan();
  }, [filterKey, scan]);

  return {
    ...state,
    cancel,
    refresh
  };
}
