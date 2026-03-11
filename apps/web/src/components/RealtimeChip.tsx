import { AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

type RealtimeStatus = "sse" | "polling" | "offline";

type RealtimeChipProps = {
  status: RealtimeStatus;
  compact?: boolean;
};

const statusConfig = {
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
    tooltip: "Sem comunicacao com a API."
  }
};

export function RealtimeChip({ status, compact }: RealtimeChipProps) {
  const cfg = statusConfig[status];
  const Icon = cfg.icon;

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
        </div>
      </TooltipTrigger>
      <TooltipContent>{cfg.tooltip}</TooltipContent>
    </Tooltip>
  );
}
