import { AlertCircle, CheckCircle2, Clock, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

type RealtimeMode = "sse" | "polling" | "offline";

type RealtimeReason = {
  lastErrorSource: "sse" | "polling" | "bootstrap";
  lastErrorMessage: string;
  failures: number;
  nextRetryInMs: number;
  lastOkAt?: string;
};

type RealtimeStatusChipProps = {
  mode: RealtimeMode;
  reason?: RealtimeReason;
  lastOkAt?: string;
  compact?: boolean;
};

const statusConfig: Record<
  RealtimeMode,
  {
    label: string;
    color: string;
    bg: string;
    icon: typeof CheckCircle2;
    tooltip: string;
  }
> = {
  sse: {
    label: "Realtime: SSE",
    color: "text-emerald-300",
    bg: "bg-emerald-500/10 border-emerald-500/30",
    icon: CheckCircle2,
    tooltip: "Atualizacao em tempo real via SSE."
  },
  polling: {
    label: "Realtime: Polling",
    color: "text-yellow-300",
    bg: "bg-yellow-500/10 border-yellow-500/30",
    icon: Clock,
    tooltip: "Atualizacao periodica com polling."
  },
  offline: {
    label: "Offline",
    color: "text-rose-300",
    bg: "bg-rose-500/10 border-rose-500/30",
    icon: AlertCircle,
    tooltip: "Sem comunicacao recente com a API."
  }
};

function formatTime(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(date);
}

export function RealtimeStatusChip({ mode, reason, lastOkAt, compact }: RealtimeStatusChipProps) {
  const cfg = statusConfig[mode];
  const Icon = cfg.icon;
  const lastOkLabel = formatTime(lastOkAt);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${cfg.bg} ${cfg.color}`}
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-40" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-current" />
          </span>
          <Icon className="h-3.5 w-3.5" />
          {!compact ? <span>{cfg.label}</span> : null}
          <Info className="h-3 w-3 opacity-70" />
        </div>
      </TooltipTrigger>
      <TooltipContent>
        <div className="space-y-1 text-xs">
          <div>{cfg.tooltip}</div>
          {mode === "offline" ? (
            <div>Sem comunicacao com a API ha mais de 60s. Tentando novamente...</div>
          ) : null}
          {reason ? (
            <>
              <div>Motivo: {reason.lastErrorSource} - {reason.lastErrorMessage}</div>
              <div>Falhas: {reason.failures}</div>
              <div>Proximo retry: {Math.ceil(reason.nextRetryInMs / 1000)}s</div>
              <div>Ultimo OK: {lastOkLabel}</div>
            </>
          ) : (
            <div>Ultimo OK: {lastOkLabel}</div>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
