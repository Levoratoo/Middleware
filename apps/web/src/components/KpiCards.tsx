import type { ReactNode } from "react";
import { CheckCircle2, Percent, Sigma, XCircle } from "lucide-react";
import { DataCard } from "./DataCard";

type KpiCardsProps = {
  totalCount: number;
  successValue: number;
  errorValue: number;
  errorRate: number;
  baseLabel: ReactNode;
  totalBaseLabel: ReactNode;
};

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent
}: {
  title: string;
  value: string;
  subtitle: ReactNode;
  icon: typeof Sigma;
  accent: string;
}) {
  return (
    <DataCard className="group border-white/10 bg-white/5 transition hover:-translate-y-0.5 hover:border-white/20 hover:shadow-[0_0_24px_rgba(255,255,255,0.06)]">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-zinc-400">{title}</p>
          <p className="mt-2 text-2xl font-semibold text-zinc-100">{value}</p>
          <div className="mt-2 text-xs text-zinc-500">{subtitle}</div>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-full ${accent}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </DataCard>
  );
}

export function KpiCards({
  totalCount,
  successValue,
  errorValue,
  errorRate,
  baseLabel,
  totalBaseLabel
}: KpiCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        title="Total"
        value={String(totalCount)}
        subtitle={totalBaseLabel}
        icon={Sigma}
        accent="bg-slate-500/15 text-slate-200"
      />
      <StatCard
        title="Sucessos"
        value={String(successValue)}
        subtitle={baseLabel}
        icon={CheckCircle2}
        accent="bg-emerald-500/15 text-emerald-300"
      />
      <StatCard
        title="Erros"
        value={String(errorValue)}
        subtitle={baseLabel}
        icon={XCircle}
        accent="bg-rose-500/15 text-rose-300"
      />
      <StatCard
        title="Taxa de erro"
        value={`${errorRate}%`}
        subtitle={baseLabel}
        icon={Percent}
        accent="bg-amber-500/15 text-amber-300"
      />
    </div>
  );
}
