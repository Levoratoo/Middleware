import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import {
  AlertCircle,
  Copy,
  FileText,
  Filter,
  Hash,
  RefreshCw,
  Search,
  Sparkles
} from "lucide-react";
import { fetchDetail, fetchFeatures, fetchList, getApiUrl } from "./lib/api";
import { extractMetricsReturnInfo, findXmlReturnString } from "./lib/metricsMessage";
import { parseMetricsReturn } from "./lib/metricsReturn";
import { normalizeMagSearch } from "./lib/normalizeMagSearch";
import { getPrimaryMessage } from "./lib/errorClassifier";
import { buildIdentifier, extractMsg } from "./lib/metricsXml";
import { LABELS } from "./lib/labels";
import { useDebounce } from "./hooks/useDebounce";
import { useImportsRealtime } from "./hooks/useImportsRealtime";
import { markApiOk } from "./lib/realtimeHealth";
import { copyText } from "./lib/clipboard";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select";
import { Sheet, SheetContent } from "./components/ui/sheet";
import { Skeleton } from "./components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./components/ui/tooltip";
import { Toaster, toast } from "sonner";
import { DataCard } from "./components/DataCard";
import { FilterChips } from "./components/FilterChips";
import { ErrorTypeRanking } from "./components/ErrorTypeRanking";
import { PageShell } from "./components/PageShell";
import { RealtimeStatusChip } from "./components/RealtimeStatusChip";
import { KpiCards } from "./components/KpiCards";
import { normalizeErrorMessage } from "./lib/normalizeErrorMessage";
import { useImportsAggregateStats } from "./hooks/useImportsAggregateStats";

const LIMIT_OPTIONS = [25, 50, 100];

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium"
  }).format(date);
}

function hasErrorValue(value: boolean | number | string) {
  return value === true || value === 1 || value === "1";
}

function renderXmlHighlight(xml: string) {
  const escaped = xml
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  return escaped
    .replace(/(&lt;[^!][^&]*?&gt;)/g, '<span class="text-emerald-300">$1</span>')
    .replace(/(\s\w+)=(&quot;[^&]*?&quot;)/g, '<span class="text-sky-300">$1</span>=<span class="text-amber-200">$2</span>');
}

export default function App() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [lookbackDays, setLookbackDays] = useState(30);
  const [contextType, setContextType] = useState("ALL");
  const [hasError, setHasError] = useState("ALL");
  const [orderNumber, setOrderNumber] = useState("");
  const [xmlReturn, setXmlReturn] = useState("");
  const [xmlData, setXmlData] = useState("");
  const [selectedRowKey, setSelectedRowKey] = useState<string | null>(null);
  const [xmlExpanded, setXmlExpanded] = useState(false);
  const [xmlWrap, setXmlWrap] = useState(true);
  const [detailTab, setDetailTab] = useState("summary");
  const [selectedErrorType, setSelectedErrorType] = useState<{ key: string; label: string } | null>(null);

  const drawerOpen = Boolean(selectedRowKey);
  const handleDrawerOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedRowKey(null);
    }
  };

  const debouncedOrderNumber = useDebounce(orderNumber, 400);
  const debouncedXmlReturn = useDebounce(xmlReturn, 400);
  const debouncedXmlData = useDebounce(xmlData, 400);
  const [orderNumberApplied, setOrderNumberApplied] = useState("");
  const orderNumberSearch = normalizeMagSearch(orderNumberApplied);

  const featuresQuery = useQuery({
    queryKey: ["features"],
    queryFn: ({ signal }) => fetchFeatures(signal),
    staleTime: 60_000
  });

  useEffect(() => {
    setOrderNumberApplied(debouncedOrderNumber);
  }, [debouncedOrderNumber]);

  const apiUrl = getApiUrl();
  const showApiError = featuresQuery.isError;
  const xmlReturnEnabled = featuresQuery.data?.xmlReturnEnabled ?? false;
  const orderNumberEnabled =
    (featuresQuery.data?.orderNumberEnabled ?? false) ||
    (featuresQuery.data?.xmlReturnEnabled ?? false);

  const derivedXmlReturn = useMemo(() => "", []);

  const listQueryKey = useMemo(
    () => [
      "imports",
      page,
      limit,
      lookbackDays,
      contextType,
      hasError,
      orderNumberApplied,
      debouncedXmlReturn,
      derivedXmlReturn,
      debouncedXmlData
    ],
    [
      page,
      limit,
      lookbackDays,
      contextType,
      hasError,
      orderNumberApplied,
      debouncedXmlReturn,
      derivedXmlReturn,
      debouncedXmlData
    ]
  );

  const listQuery = useQuery({
    queryKey: listQueryKey,
    queryFn: () =>
      fetchList({
        page,
        limit,
        lookbackDays,
        contextType,
        hasError,
        orderNumber: orderNumberSearch.likeTerms.join("|") || undefined,
        xmlReturn: debouncedXmlReturn || derivedXmlReturn || undefined,
        xmlData: debouncedXmlData || undefined
      }),
    placeholderData: (prev) => prev
  });

  const applyOrderNumber = (value: string) => {
    setPage(1);
    setOrderNumberApplied((prev) => {
      if (prev === value) {
        listQuery.refetch();
      }
      return value;
    });
    scrollToTable();
  };

  const realtime = useImportsRealtime({
    enabled: featuresQuery.isSuccess,
    sseEnabled: featuresQuery.data?.sseEnabled ?? false,
    queryKey: listQueryKey,
    sinceDt: listQuery.data?.rows?.[0]?.dtProcessing || null
  });

  useEffect(() => {
    if (featuresQuery.isSuccess) {
      markApiOk();
    }
  }, [featuresQuery.isSuccess, featuresQuery.data]);

  useEffect(() => {
    if (listQuery.isSuccess) {
      markApiOk();
    }
  }, [listQuery.isSuccess, listQuery.data]);

  const detailQuery = useQuery({
    queryKey: ["detail", selectedRowKey],
    queryFn: () => fetchDetail(selectedRowKey || ""),
    enabled: Boolean(selectedRowKey),
    staleTime: 30_000
  });

  const rows = listQuery.data?.rows ?? [];
  const totalCount = listQuery.data?.totalCount ?? 0;
  const aggregate = useImportsAggregateStats({
    contextType,
    lookbackDays,
    hasError,
    orderNumber: orderNumberSearch.likeTerms.join("|"),
    xmlReturn,
    xmlData,
    limit
  });
  const getRowErrorText = (row: any) => {
    const xml = row.xmlReturnPreview ?? "";
    const msg = extractMsg(xml);
    if (msg) return msg;
    const parsed = parseMetricsReturn(xml);
    return parsed.message ? String(parsed.message) : String(xml);
  };
  const selectedKey = selectedErrorType?.key ?? "";
  const filteredRows = useMemo(() => {
    if (!selectedErrorType) return rows;
    const aggregateRows = aggregate.rowsByType?.[selectedKey];
    if (aggregateRows && aggregateRows.length > 0) {
      return aggregateRows;
    }
    const next = rows.filter((row: any) => {
      const messageText = getRowErrorText(row);
      const { groupKey } = normalizeErrorMessage(messageText);
      return groupKey === selectedKey;
    });
    return next;
  }, [rows, selectedErrorType, selectedKey, aggregate.rowsByType]);
  useEffect(() => {
    setSelectedErrorType(null);
  }, [page, limit, lookbackDays, contextType, hasError, orderNumber, xmlReturn, xmlData]);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    rows.forEach((row: any) => {
      const id = buildIdentifier({
        rowKey: String(row.rowKey),
        xmlReturn: row.xmlReturnPreview,
        xmlData: row.xmlDataPreview
      });
      const isError = row.hasError === 1 || row.hasError === "1" || row.hasError === true;
      if (isError && id.missingMag) {
        const head = String(row.xmlReturnPreview || "").slice(0, 200);
        // eslint-disable-next-line no-console
        console.warn("[imports] missing MAG docnumber", {
          rowKey: row.rowKey,
          dtProcessing: row.dtProcessing,
          contextType: row.contextType,
          hasError: row.hasError,
          xmlReturnHead: head
        });
      }
    });
  }, [rows]);
  const pageSuccess = useMemo(
    () => rows.filter((row: any) => row.hasError === 0 || row.hasError === "0" || row.hasError === false).length,
    [rows]
  );
  const pageError = useMemo(
    () => rows.filter((row: any) => row.hasError === 1 || row.hasError === "1" || row.hasError === true).length,
    [rows]
  );
  const pageTotal = pageSuccess + pageError;
  const aggregateSuccess = aggregate.totalSuccess;
  const aggregateError = aggregate.totalErrors;
  const aggregateTotal = aggregateSuccess + aggregateError;
  const kpiBaseLabel = useMemo(() => {
    if (hasError === "0") {
      return <span className="text-xs text-zinc-500">Base: total (hasError=0)</span>;
    }
    if (hasError === "1") {
      return <span className="text-xs text-zinc-500">Base: total (hasError=1)</span>;
    }
    return (
      <span className="text-xs text-zinc-500">
        Base: total do periodo {aggregate.status === "loading" ? "(calculando)" : ""}
      </span>
    );
  }, [hasError, aggregate.status]);
  const kpiSuccess =
    hasError === "0"
      ? totalCount
      : hasError === "1"
        ? 0
        : aggregateTotal
          ? aggregateSuccess
          : pageSuccess;
  const kpiError =
    hasError === "1"
      ? totalCount
      : hasError === "0"
        ? 0
        : aggregateTotal
          ? aggregateError
          : pageError;
  const kpiRate =
    hasError === "1"
      ? 100
      : hasError === "0"
        ? 0
        : aggregateTotal
          ? Math.round((aggregateError / aggregateTotal) * 100)
          : pageTotal
            ? Math.round((pageError / pageTotal) * 100)
            : 0;
  const errorRows = useMemo(
    () => rows.filter((row: any) => row.hasError === 1 || row.hasError === "1" || row.hasError === true),
    [rows]
  );
  const errorTypeItems = useMemo(
    () => aggregate.errorTypes,
    [aggregate.errorTypes]
  );

  const debugOnceRef = useRef<string>("");
  useEffect(() => {
    if (!import.meta.env.DEV || !listQuery.isSuccess) return;
    const uniqueErrorTypesCount = errorTypeItems.length;
    const signature = `${totalCount}-${rows.length}-${pageSuccess}-${pageError}-${errorRows.length}-${uniqueErrorTypesCount}-${selectedKey}`;
    if (debugOnceRef.current === signature) return;
    debugOnceRef.current = signature;
    // eslint-disable-next-line no-console
    console.log("[debug] imports", {
      rows: rows.length,
      totalCount,
      pageSuccess,
      pageError,
      errorRows: errorRows.length,
      uniqueErrorTypesCount,
      selectedErrorType: selectedKey || null
    });
  }, [listQuery.isSuccess, rows.length, totalCount, pageSuccess, pageError, errorRows.length, errorTypeItems.length, selectedKey]);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    // eslint-disable-next-line no-console
    console.debug("[filters] orderNumber", {
      input: orderNumber,
      debounced: debouncedOrderNumber,
      applied: orderNumberApplied
    });
  }, [orderNumber, debouncedOrderNumber, orderNumberApplied]);
  useEffect(() => {
    if (!import.meta.env.DEV || !listQuery.isSuccess) return;
    // eslint-disable-next-line no-console
    console.debug("[debug] imports.response", {
      totalCount,
      rows: rows.length
    });
  }, [listQuery.isSuccess, totalCount, rows.length]);

  const auditOnceRef = useRef<string>("");
  useEffect(() => {
    if (!import.meta.env.DEV || !listQuery.isSuccess) return;
    const aggregateSuccess = aggregate.totalSuccess;
    const aggregateError = aggregate.totalErrors;
    const aggregateTotal = aggregateSuccess + aggregateError;
    const signature = `${hasError}-${totalCount}-${aggregateTotal}-${aggregate.status}`;
    if (auditOnceRef.current === signature) return;
    auditOnceRef.current = signature;
    if (hasError === "1") {
      // eslint-disable-next-line no-console
      console.debug("[audit] hasError=1", { totalCount, aggregateError, aggregateStatus: aggregate.status });
    } else if (hasError === "0") {
      // eslint-disable-next-line no-console
      console.debug("[audit] hasError=0", { totalCount, aggregateSuccess, aggregateStatus: aggregate.status });
    } else {
      // eslint-disable-next-line no-console
      console.debug("[audit] hasError=ALL", { totalCount, aggregateTotal, aggregateStatus: aggregate.status });
    }
  }, [listQuery.isSuccess, hasError, totalCount, aggregate.totalSuccess, aggregate.totalErrors, aggregate.status]);
  const columns = useMemo<ColumnDef<any>[]>(() => {
    const base: ColumnDef<any>[] = [
      {
        id: "identifier",
        header: LABELS.identifier,
        cell: (info) => {
          const row = info.row.original as any;
          const identifier = buildIdentifier({
            rowKey: String(row.rowKey),
            xmlReturn: row.xmlReturnPreview,
            xmlData: row.xmlDataPreview
          });
          return (
            <div className="group flex items-center gap-2 font-mono text-xs text-zinc-100">
              <span className="truncate">{identifier.label}</span>
              {identifier.kind === "MAG" ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 opacity-0 transition group-hover:opacity-100"
                  onClick={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const value = identifier.mag || "";
                    if (!value.trim()) {
                      toast.error("Pedido vazio.");
                      return;
                    }
                    const ok = await copyText(value);
                    if (ok) {
                      toast.success("Copiado!");
                    } else {
                      toast.error("Falha ao copiar.");
                    }
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              ) : null}
              {identifier.missingMag ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Badge variant="default" className="bg-zinc-700/60 text-zinc-200">
                        Sem MAG
                      </Badge>
                    </TooltipTrigger>
                  <TooltipContent>
                    Metrics retornou docnumber vazio (provavel falha antes de gerar pedido).
                  </TooltipContent>
                </Tooltip>
              ) : null}
            </div>
          );
        }
      },
      {
        id: "metricsMessage",
        header: LABELS.message,
        cell: (info) => {
          const row = info.row.original as any;
          const parsed = parseMetricsReturn(row.xmlReturnPreview);
          const message = parsed.message || "?";
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="block max-w-[420px] truncate text-zinc-200">{message}</span>
              </TooltipTrigger>
              {parsed.message ? <TooltipContent>{parsed.message}</TooltipContent> : null}
            </Tooltip>
          );
        }
      },
      {
        accessorKey: "hasError",
        header: LABELS.integrationStatus,
        cell: (info) =>
          hasErrorValue(info.getValue() as boolean | number) ? (
            <Badge variant="danger">Erro</Badge>
          ) : (
            <Badge variant="success">Sucesso</Badge>
          )
      },
      {
        accessorKey: "dtProcessing",
        header: LABELS.date,
        cell: (info) => formatDate(String(info.getValue()))
      },
      {
        id: "actions",
        header: LABELS.actions,
        cell: (info) => (
          <Button
            variant="secondary"
            size="sm"
            className="transition hover:-translate-y-px active:translate-y-0 active:scale-95"
            onClick={(e) => {
              e.stopPropagation();
              const row = info.row.original as any;
              setSelectedRowKey(row.rowKey);
              setDetailTab("summary");
            }}
          >
            Ver Detalhes
          </Button>
        )
      }
    ];
    if (import.meta.env.DEV) {
      for (const column of base) {
        const label = String(column.header ?? "");
        if (label.includes("??")) {
          // eslint-disable-next-line no-console
          console.warn("[ui] garbled label detected", { label });
        }
      }
    }
    return base;
  }, []);

  const table = useReactTable({
    data: filteredRows as any[],
    columns,
    getCoreRowModel: getCoreRowModel()
  });

  const start = totalCount === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, totalCount);

  const scrollToTable = () => {
    const el = document.getElementById("imports-table");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const resetFilters = () => {
    setOrderNumber("");
    setOrderNumberApplied("");
    setXmlReturn("");
    setXmlData("");
    setContextType("ALL");
    setHasError("ALL");
    setLookbackDays(30);
    setPage(1);
  };

  return (
    <TooltipProvider>
      <PageShell>
        <Toaster richColors position="top-right" />
        <header className="sticky top-0 z-40 border-b border-white/10 bg-black/50 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <div>
              <h1 className="font-heading text-2xl font-semibold">Metrics Imports / Pedidos</h1>
              <p className="text-sm text-zinc-400">Lista de pedidos/imports em tempo real.</p>
            </div>
            <div className="flex items-center gap-3">
              {realtime.newItemsCount > 0 ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-200 transition hover:-translate-y-px hover:border-sky-400/60"
                  onClick={() => {
                    realtime.refreshNow();
                    scrollToTable();
                  }}
                >
                  +{realtime.newItemsCount} novos
                </button>
              ) : null}
              <RealtimeStatusChip mode={realtime.mode} reason={realtime.reason} lastOkAt={realtime.lastOkAt} />
            </div>
          </div>
        </header>

        {showApiError && (
          <div className="mx-auto w-full max-w-6xl px-6">
            <DataCard className="mb-4 border border-rose-500/30 bg-rose-500/10">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <AlertCircle className="h-4 w-4 text-rose-400" />
                <span>Falha ao carregar recursos da API.</span>
                <span className="text-xs text-zinc-400">API: {apiUrl}</span>
                <span className="text-xs text-zinc-400">Confirme se a API esta em {apiUrl}</span>
                <Button variant="secondary" size="sm" onClick={() => featuresQuery.refetch()}>
                  Tentar novamente
                </Button>
              </div>
            </DataCard>
          </div>
        )}

        <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-6">
          <DataCard className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
                <Filter className="h-4 w-4 text-zinc-400" />
                Filtros inteligentes
              </div>
              <div className="flex items-center gap-3">
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Limpar
                </Button>
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  Limite
                  <Select
                    value={String(limit)}
                    onValueChange={(value) => {
                      setPage(1);
                      setLimit(Number(value));
                      scrollToTable();
                    }}
                  >
                    <SelectTrigger className="w-24">
                      <SelectValue placeholder="Limit" />
                    </SelectTrigger>
                    <SelectContent>
                      {LIMIT_OPTIONS.map((value) => (
                        <SelectItem key={value} value={String(value)}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-3 xl:grid-cols-6">
              <div className="col-span-2">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500">Order Number</label>
                <div className="group relative mt-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <Tooltip>
                    <TooltipTrigger asChild>
                  <Input
                        className="pl-9"
                        value={orderNumber}
                        onChange={(e) => {
                          setPage(1);
                          setOrderNumber(e.target.value);
                          scrollToTable();
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            applyOrderNumber(orderNumber);
                          }
                        }}
                        disabled={!orderNumberEnabled}
                        placeholder={
                          orderNumberEnabled ? "Digite parte do MAG" : "Nao configurado"
                        }
                      />
                    </TooltipTrigger>
                    {!orderNumberEnabled && (
                      <TooltipContent>Configure METRICS_ORDER_NUMBER_COLUMN ou METRICS_XML_RETURN_COLUMN</TooltipContent>
                    )}
                  </Tooltip>
                </div>
              </div>
              <div className="col-span-1">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500">Item</label>
                <div className="group relative mt-1">
                  <Hash className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Input className="pl-9" disabled placeholder="Em breve" />
                    </TooltipTrigger>
                    <TooltipContent>Em breve</TooltipContent>
                  </Tooltip>
                </div>
              </div>
              <div className="col-span-1">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500">Context</label>
                <Select
                  value={contextType}
                  onValueChange={(value) => {
                    setPage(1);
                    setContextType(value);
                    scrollToTable();
                  }}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Context" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">ALL</SelectItem>
                    <SelectItem value="SOR">SOR</SelectItem>
                    <SelectItem value="CRM">CRM</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-1">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500">Has Error</label>
                <Select
                  value={hasError}
                  onValueChange={(value) => {
                    setPage(1);
                    setHasError(value);
                    scrollToTable();
                  }}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="HasError" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">ALL</SelectItem>
                    <SelectItem value="0">Sucesso</SelectItem>
                    <SelectItem value="1">Erro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-1">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500">Lookback</label>
                <Select
                  value={String(lookbackDays)}
                  onValueChange={(value) => {
                    setPage(1);
                    setLookbackDays(Number(value));
                    scrollToTable();
                  }}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Lookback" />
                  </SelectTrigger>
                  <SelectContent>
                    {[7, 15, 30, 60, 90].map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        {value} dias
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-3">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500">XML Return</label>
                <div className="group relative mt-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Input
                        className="pl-9"
                        value={xmlReturn}
                        onChange={(e) => {
                          setPage(1);
                          setXmlReturn(e.target.value);
                          scrollToTable();
                        }}
                        disabled={!featuresQuery.data?.xmlReturnEnabled}
                        placeholder={
                          featuresQuery.data?.xmlReturnEnabled ? "Buscar no retorno" : "Nao configurado"
                        }
                      />
                    </TooltipTrigger>
                    {!featuresQuery.data?.xmlReturnEnabled && (
                      <TooltipContent>Configure METRICS_XML_RETURN_COLUMN</TooltipContent>
                    )}
                  </Tooltip>
                </div>
              </div>
              <div className="col-span-3">
                <label className="text-[10px] uppercase tracking-widest text-zinc-500">XML Data</label>
                <div className="group relative mt-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Input
                        className="pl-9"
                        value={xmlData}
                        onChange={(e) => {
                          setPage(1);
                          setXmlData(e.target.value);
                          scrollToTable();
                        }}
                        disabled={!featuresQuery.data?.xmlDataEnabled}
                        placeholder={
                          featuresQuery.data?.xmlDataEnabled ? "Buscar no envio" : "Nao configurado"
                        }
                      />
                    </TooltipTrigger>
                    {!featuresQuery.data?.xmlDataEnabled && (
                      <TooltipContent>Configure METRICS_XML_DATA_COLUMN</TooltipContent>
                    )}
                  </Tooltip>
                </div>
              </div>
            </div>
            <FilterChips
              contextType={contextType}
              hasError={hasError}
              lookbackDays={lookbackDays}
              orderNumber={orderNumber}
              xmlReturn={xmlReturn}
              xmlData={xmlData}
              onClearAll={resetFilters}
              onClearContext={() => setContextType("ALL")}
              onClearError={() => setHasError("ALL")}
              onClearLookback={() => setLookbackDays(30)}
              onClearOrderNumber={() => {
                setPage(1);
                setOrderNumber("");
                setOrderNumberApplied("");
              }}
              onClearXmlReturn={() => setXmlReturn("")}
              onClearXmlData={() => setXmlData("")}
            />
          </DataCard>

          <KpiCards
            totalCount={totalCount}
            successValue={kpiSuccess}
            errorValue={kpiError}
            errorRate={kpiRate}
            baseLabel={kpiBaseLabel}
            totalBaseLabel={<span className="text-xs text-zinc-500">Base: totalCount</span>}
          />

          <div className="grid gap-4">
            <ErrorTypeRanking
              items={errorTypeItems}
              selectedKey={selectedKey || null}
              onSelect={(key, _label) => {
                if (!key) {
                  setSelectedErrorType(null);
                } else {
                  const item = errorTypeItems.find((entry) => entry.key === key);
                  setSelectedErrorType({ key, label: item?.label || key });
                }
                const el = document.getElementById("imports-table");
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "start" });
                }
              }}
            />
          </div>

          <section id="imports-table" className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading text-lg font-semibold">Imports recentes</h2>
                {selectedErrorType ? (
                  <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs text-rose-200">
                    Filtrando por: {selectedErrorType.label}
                    <button
                      type="button"
                      className="ml-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-rose-100 hover:bg-rose-500/30"
                      onClick={() => setSelectedErrorType(null)}
                    >
                      ×
                    </button>
                  </div>
                ) : null}
                {selectedErrorType ? (
                  <p className="mt-2 text-xs text-zinc-500">Filtro aplicado na pagina atual.</p>
                ) : null}
                {filteredRows.length > 0 ? (
                  <p className="text-sm text-zinc-400">
                    {totalCount === 0 ? "Nenhum registro" : `Mostrando ${start}-${end} de ${totalCount}`}
                  </p>
                ) : null}
              </div>
              <Button variant="outline" onClick={() => listQuery.refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" /> Atualizar
              </Button>
            </div>
            <div className="mt-4 overflow-x-auto">
              {listQuery.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 shimmer" />
                  <Skeleton className="h-10 shimmer" />
                  <Skeleton className="h-10 shimmer" />
                </div>
              ) : listQuery.isError ? (
                <DataCard className="border border-rose-500/30 bg-rose-500/10">
                  <div className="flex items-center gap-3 text-sm">
                    <AlertCircle className="h-4 w-4 text-rose-400" />
                    <span>Falha ao carregar. Verifique a API.</span>
                    <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
                      Tentar novamente
                    </Button>
                  </div>
                </DataCard>
              ) : filteredRows.length === 0 ? (
                <div className="grid place-items-center rounded-xl border border-white/10 p-10 text-center text-sm text-zinc-400">
                  <Sparkles className="mb-3 h-6 w-6 text-zinc-500" />
                  {selectedErrorType
                    ? "Nenhum registro dessa categoria na pagina atual. Aumente o limite ou navegue paginas."
                    : "Nenhum registro encontrado."}
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase text-zinc-500">
                    {table.getHeaderGroups().map((headerGroup) => (
                      <tr key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <th key={header.id} className="px-2 py-3">
                            {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                          </th>
                        ))}
                      </tr>
                    ))}
                  </thead>
                  <tbody>
                    {table.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        className="border-l-2 border-transparent border-t border-white/5 transition hover:border-rose-500/40 hover:bg-white/5 odd:bg-white/[0.02]"
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className="px-2 py-3 align-top">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between text-sm text-zinc-400">
              <div>Pagina {page} de {Math.max(1, Math.ceil(totalCount / limit))}</div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage((prev) => Math.max(1, prev - 1));
                    scrollToTable();
                  }}
                >
                  Anterior
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page >= Math.ceil(totalCount / limit)}
                  onClick={() => {
                    setPage((prev) => prev + 1);
                    scrollToTable();
                  }}
                >
                  Proxima
                </Button>
              </div>
            </div>
          </section>
        </main>

        <Sheet open={drawerOpen} onOpenChange={handleDrawerOpenChange}>
          <SheetContent className="w-[720px] max-w-[90vw]">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-heading text-xl">Detalhes do Import</h3>
                <p className="text-sm text-zinc-400">rowKey: {selectedRowKey}</p>
              </div>
              <RealtimeStatusChip mode={realtime.mode} reason={realtime.reason} lastOkAt={realtime.lastOkAt} compact />
            </div>
            {detailQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 shimmer" />
                <Skeleton className="h-10 shimmer" />
                <Skeleton className="h-10 shimmer" />
              </div>
            ) : detailQuery.isError ? (
              <DataCard className="border border-rose-500/30 bg-rose-500/10">Falha ao carregar detalhes.</DataCard>
            ) : detailQuery.data ? (
              <Tabs value={detailTab} onValueChange={setDetailTab}>
                <TabsList className="rounded-full bg-white/5 p-1">
                  <TabsTrigger value="summary" className="rounded-full">
                    Resumo
                  </TabsTrigger>
                  <TabsTrigger value="xmlReturn" className="rounded-full">
                    XML Return
                  </TabsTrigger>
                  <TabsTrigger value="xmlData" className="rounded-full">
                    XML Data
                  </TabsTrigger>
                  <TabsTrigger value="items" className="rounded-full">
                    Itens
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="summary">
                  {(() => {
                    const detail = detailQuery.data.row as any;
                    const xmlReturnAny = findXmlReturnString(detail);
                    const parsed = parseMetricsReturn(xmlReturnAny || detail.xmlReturnPreview);
                    const info = extractMetricsReturnInfo(xmlReturnAny);
                    const identifier = buildIdentifier({
                      rowKey: String(detail.rowKey),
                      xmlReturn: xmlReturnAny || detail.xmlReturnPreview,
                      xmlData: detail.xmlDataFull || detail.xmlDataPreview
                    });
                    const hasErrorFlag = hasErrorValue(detail.hasError);
                    const returnCode =
                      parsed.returnCode ??
                      info.returnCode ??
                      (detail.returnCode != null ? String(detail.returnCode) : undefined) ??
                      (hasErrorFlag ? "1" : "0");
                    const isError = returnCode === "1" || hasErrorFlag;
                    const friendlyFromRow = getPrimaryMessage(detail);
                    const humanMessage =
                      parsed.message ??
                      info.message ??
                      friendlyFromRow ??
                      (typeof detail?.metricsMessage === "string" ? detail.metricsMessage : undefined) ??
                      (typeof detail?.message === "string" ? detail.message : undefined) ??
                      (typeof detail?.msg === "string" ? detail.msg : undefined) ??
                      (typeof detail?.lastErrorMessage === "string" ? detail.lastErrorMessage : undefined) ??
                      (isError ? "Sem mensagem retornada pelo Metrics" : "Sucesso");
                    return (
                      <div className="grid gap-4">
                        <DataCard>
                          <div className="flex flex-wrap items-center gap-3">
                            <Badge variant={isError ? "danger" : "success"}>{isError ? "Erro" : "Sucesso"}</Badge>
                            <span className="text-xs text-zinc-400">Codigo de retorno: {returnCode ?? "-"}</span>
                            {parsed.docNumber ? (
                              <span className="text-xs text-zinc-400">Pedido: {parsed.docNumber}</span>
                            ) : null}
                          </div>
                          <div className="mt-3 text-lg font-semibold text-foreground">{humanMessage}</div>
                          {xmlReturnEnabled && !xmlReturnAny ? (
                            <div className="mt-2 text-xs text-amber-300">
                              XML Return habilitado, mas nao veio no payload. Verifique METRICS_XML_RETURN_COLUMN e a
                              query de detalhe.
                            </div>
                          ) : null}
                        </DataCard>
                        <DataCard>
                          <div className="text-xs uppercase text-zinc-500">Identificacao</div>
                          <div className="mt-3 grid gap-2 text-sm">
                            <div className="flex items-start justify-between gap-4">
                              <span className="text-xs uppercase text-zinc-500">MAG (docnumber)</span>
                              <span className="text-sm text-zinc-200">
                                {identifier.mag && identifier.mag.trim() ? identifier.mag : "(vazio)"}
                              </span>
                            </div>
                            <div className="flex items-start justify-between gap-4">
                              <span className="text-xs uppercase text-zinc-500">ExtRef</span>
                              <span className="text-sm text-zinc-200">
                                {identifier.extRef ? identifier.extRef : "(ausente)"}
                              </span>
                            </div>
                            <div className="flex items-start justify-between gap-4">
                              <span className="text-xs uppercase text-zinc-500">rowKey</span>
                              <span className="text-sm text-zinc-200">{String(detail.rowKey)}</span>
                            </div>
                          </div>
                        </DataCard>
                        <DataCard>
                          <div className="grid gap-3 text-sm md:grid-cols-2">
                            <div className="flex items-start justify-between gap-4">
                              <span className="text-xs uppercase text-zinc-500">rowKey</span>
                              <span className="text-sm text-zinc-200">{String(detail.rowKey)}</span>
                            </div>
                            <div className="flex items-start justify-between gap-4">
                              <span className="text-xs uppercase text-zinc-500">dtProcessing</span>
                              <span className="text-sm text-zinc-200">{formatDate(String(detail.dtProcessing))}</span>
                            </div>
                            <div className="flex items-start justify-between gap-4">
                              <span className="text-xs uppercase text-zinc-500">contextType</span>
                              <span className="text-sm text-zinc-200">{String(detail.contextType)}</span>
                            </div>
                            <div className="flex items-start justify-between gap-4">
                              <span className="text-xs uppercase text-zinc-500">hasError</span>
                              <span className="text-sm text-zinc-200">{String(detail.hasError)}</span>
                            </div>
                            {detail.extRef ? (
                              <div className="flex items-start justify-between gap-4">
                                <span className="text-xs uppercase text-zinc-500">extRef</span>
                                <span className="text-sm text-zinc-200">{String(detail.extRef)}</span>
                              </div>
                            ) : null}
                            {detail.idImportData ? (
                              <div className="flex items-start justify-between gap-4">
                                <span className="text-xs uppercase text-zinc-500">idImportData</span>
                                <span className="text-sm text-zinc-200">{String(detail.idImportData)}</span>
                              </div>
                            ) : null}
                          </div>
                        </DataCard>
                      </div>
                    );
                  })()}
                </TabsContent>
                <TabsContent value="xmlReturn">
                  <XmlPanel
                    title="XML Return"
                    xml={detailQuery.data.row.xmlReturnFull as string | undefined}
                    expanded={xmlExpanded}
                    wrap={xmlWrap}
                    onToggle={() => setXmlExpanded((prev) => !prev)}
                    onToggleWrap={() => setXmlWrap((prev) => !prev)}
                    emptyMessage="XML Return nao configurado / indisponivel"
                  />
                </TabsContent>
                <TabsContent value="xmlData">
                  <XmlPanel
                    title="XML Data"
                    xml={detailQuery.data.row.xmlDataFull as string | undefined}
                    expanded={xmlExpanded}
                    wrap={xmlWrap}
                    onToggle={() => setXmlExpanded((prev) => !prev)}
                    onToggleWrap={() => setXmlWrap((prev) => !prev)}
                    emptyMessage="XML Data nao configurado / indisponivel"
                  />
                </TabsContent>
                <TabsContent value="items">
                  <div className="rounded-md border border-white/10 p-4 text-sm text-zinc-400">
                    Ainda nao implementado. Depende de mapear tabelas de itens.
                  </div>
                </TabsContent>
              </Tabs>
            ) : null}
          </SheetContent>
        </Sheet>
      </PageShell>
    </TooltipProvider>
  );
}

function XmlPanel({
  title,
  xml,
  expanded,
  wrap,
  onToggle,
  onToggleWrap,
  emptyMessage
}: {
  title: string;
  xml?: string;
  expanded: boolean;
  wrap: boolean;
  onToggle: () => void;
  onToggleWrap: () => void;
  emptyMessage?: string;
}) {
  if (!xml) {
    return (
      <div className="rounded-md border border-white/10 p-4 text-sm text-zinc-400">
        {emptyMessage || "Sem XML."}
      </div>
    );
  }
  const highlighted = renderXmlHighlight(xml);
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-zinc-300">
          <FileText className="h-4 w-4" /> {title}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await navigator.clipboard.writeText(xml);
              toast.success("XML copiado!");
            }}
          >
            <Copy className="mr-1 h-4 w-4" /> Copiar
          </Button>
          <Button variant="ghost" size="sm" onClick={onToggleWrap}>
            {wrap ? "Quebra: on" : "Quebra: off"}
          </Button>
          <Button variant="ghost" size="sm" onClick={onToggle}>
            {expanded ? "Compactar" : "Expandir"}
          </Button>
        </div>
      </div>
      <div className={expanded ? "" : "max-h-64 overflow-hidden"}>
        <pre
          className={
            wrap
              ? "whitespace-pre-wrap break-words font-mono text-xs text-zinc-200"
              : "whitespace-pre font-mono text-xs text-zinc-200"
          }
          dangerouslySetInnerHTML={{ __html: highlighted }}
        />
      </div>
    </div>
  );
}
