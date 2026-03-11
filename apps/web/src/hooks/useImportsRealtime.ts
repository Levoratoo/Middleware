import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getApiUrl } from "../lib/api";
import type { ImportRow } from "../lib/schemas";
import type { ListResponse } from "../lib/schemas";
import { getLastOkAt, markApiOk, subscribeLastOk } from "../lib/realtimeHealth";

type RealtimeMode = "sse" | "polling" | "offline";

type RealtimeReason = {
  lastErrorSource: "sse" | "polling" | "bootstrap";
  lastErrorMessage: string;
  failures: number;
  nextRetryInMs: number;
  lastOkAt?: string;
};

type Options = {
  enabled: boolean;
  sseEnabled: boolean;
  queryKey: unknown[];
  sinceDt?: string | null;
};

export function useImportsRealtime({ enabled, sseEnabled, queryKey, sinceDt }: Options) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<RealtimeMode>("offline");
  const [reason, setReason] = useState<RealtimeReason | undefined>(undefined);
  const [newItemsCount, setNewItemsCount] = useState(0);
  const [lastOkAt, setLastOkAt] = useState<string | undefined>(getLastOkAt());
  const queryKeyStable = JSON.stringify(queryKey);
  const pollingRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastUiFlushRef = useRef<number>(0);
  const pendingFlushRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingUpdatesRef = useRef<Map<string, ImportRow>>(new Map());
  const newItemsRef = useRef<Set<string>>(new Set());
  const pollingIntervalMsRef = useRef(5000);
  const consecutiveErrorsRef = useRef(0);
  const eventSourceRef = useRef<EventSource | null>(null);
  const sseConnectedRef = useRef(false);
  const ONLINE_GRACE_MS = 60000;

  useEffect(() => {
    if (!enabled) {
      setMode("offline");
      return;
    }

    const apiUrl = getApiUrl();
    const stopPolling = () => {
      if (pollingRef.current) {
        clearTimeout(pollingRef.current);
        pollingRef.current = null;
      }
    };

    const schedulePoll = async () => {
      if (eventSourceRef.current) return;
      stopPolling();
      pollingRef.current = setTimeout(async () => {
        try {
          await queryClient.refetchQueries({ queryKey });
          const state = queryClient.getQueryState(queryKey);
          if (state?.status !== "success") {
            throw new Error("polling failed");
          }
          pollingIntervalMsRef.current = 5000;
          consecutiveErrorsRef.current = 0;
          markApiOk();
          setReason(undefined);
          if (sseEnabled) {
            connectSse();
          }
        } catch {
          consecutiveErrorsRef.current += 1;
          pollingIntervalMsRef.current = Math.min(pollingIntervalMsRef.current * 2, 30000);
          setReason({
            lastErrorSource: "polling",
            lastErrorMessage: "Polling failed",
            failures: consecutiveErrorsRef.current,
            nextRetryInMs: pollingIntervalMsRef.current,
            lastOkAt
          });
        } finally {
          schedulePoll();
        }
      }, pollingIntervalMsRef.current);
    };

    const startPolling = () => {
      schedulePoll();
    };

    if (!sseEnabled) {
      startPolling();
      return () => {
        stopPolling();
      };
    }

    const flushUpdates = () => {
      const now = Date.now();
      if (now - lastUiFlushRef.current < 1000) {
        if (!pendingFlushRef.current) {
          pendingFlushRef.current = setTimeout(() => {
            pendingFlushRef.current = null;
            flushUpdates();
          }, 1000);
        }
        return;
      }
      lastUiFlushRef.current = now;
      const updates = Array.from(pendingUpdatesRef.current.values());
      pendingUpdatesRef.current.clear();
      if (updates.length === 0) return;

      queryClient.setQueryData<ListResponse | undefined>(queryKey, (current) => {
        if (!current) return current;
        const updated = [...current.rows];
        let changed = false;
        let newCount = 0;

        for (const incoming of updates) {
          const idx = updated.findIndex((row) => row.rowKey === incoming.rowKey);
          if (idx >= 0) {
            updated[idx] = { ...updated[idx], ...incoming };
            changed = true;
          } else if (!newItemsRef.current.has(String(incoming.rowKey))) {
            newItemsRef.current.add(String(incoming.rowKey));
            newCount += 1;
          }
        }

        if (newCount > 0) {
          setNewItemsCount((prev) => prev + newCount);
        }

        if (!changed) return current;
        return { ...current, rows: updated };
      });
    };

    const connectSse = () => {
      if (eventSourceRef.current) return;
      const sinceParam = sinceDt ? `?sinceDt=${encodeURIComponent(sinceDt)}` : "";
      eventSourceRef.current = new EventSource(`${apiUrl}/stream/imports${sinceParam}`);

      eventSourceRef.current.addEventListener("imports:update", (event: MessageEvent) => {
        try {
          const payload = JSON.parse(event.data) as { rows: ImportRow[] };
          if (payload.rows?.length) {
            for (const incoming of payload.rows) {
              pendingUpdatesRef.current.set(String(incoming.rowKey), incoming);
            }
            flushUpdates();
            markApiOk();
          }
        } catch {
          // ignore malformed events
        }
      });

      eventSourceRef.current.addEventListener("imports:error", () => {
        setReason({
          lastErrorSource: "sse",
          lastErrorMessage: "SSE error",
          failures: consecutiveErrorsRef.current,
          nextRetryInMs: pollingIntervalMsRef.current,
          lastOkAt
        });
        startPolling();
      });

      eventSourceRef.current.onopen = () => {
        stopPolling();
        sseConnectedRef.current = true;
        pollingIntervalMsRef.current = 5000;
        consecutiveErrorsRef.current = 0;
        setReason(undefined);
      };

      eventSourceRef.current.onerror = () => {
        eventSourceRef.current?.close();
        eventSourceRef.current = null;
        sseConnectedRef.current = false;
        setReason({
          lastErrorSource: "sse",
          lastErrorMessage: "SSE connection failed",
          failures: consecutiveErrorsRef.current,
          nextRetryInMs: pollingIntervalMsRef.current,
          lastOkAt
        });
        startPolling();
      };
    };

    connectSse();

    return () => {
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
      stopPolling();
      sseConnectedRef.current = false;
      if (pendingFlushRef.current) {
        clearTimeout(pendingFlushRef.current);
        pendingFlushRef.current = null;
      }
    };
  }, [enabled, queryClient, queryKeyStable, sinceDt, sseEnabled]);

  useEffect(() => {
    const unsubscribe = subscribeLastOk(setLastOkAt);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const tick = () => {
      if (sseConnectedRef.current) {
        setMode((prev) => (prev === "sse" ? prev : "sse"));
        return;
      }
      if (lastOkAt) {
        const delta = Date.now() - new Date(lastOkAt).getTime();
        if (delta <= ONLINE_GRACE_MS) {
          setMode((prev) => (prev === "polling" ? prev : "polling"));
        } else {
          setMode((prev) => (prev === "offline" ? prev : "offline"));
        }
      } else {
        setMode((prev) => (prev === "offline" ? prev : "offline"));
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [lastOkAt]);

  const refreshNow = useCallback(() => {
    newItemsRef.current.clear();
    setNewItemsCount(0);
    void queryClient.refetchQueries({ queryKey }).then(() => {
      const state = queryClient.getQueryState(queryKey);
      if (state?.status === "success") {
        pollingIntervalMsRef.current = 5000;
        consecutiveErrorsRef.current = 0;
        markApiOk();
        setReason(undefined);
      }
    });
  }, [queryClient, queryKey]);

  return { mode, reason, lastOkAt, newItemsCount, refreshNow };
}
