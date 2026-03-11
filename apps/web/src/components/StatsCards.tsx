import { DataCard } from "./DataCard";

type StatsCardsProps = {
  successCount: number;
  errorCount: number;
  errorRate: number;
  page: number;
  pageTotal: number;
  status: "idle" | "loading" | "partial" | "done" | "error";
  scannedRows: number;
  totalCount: number;
  progressPct: number;
  onCancel: () => void;
};

export function StatsCards({
  successCount,
  errorCount,
  errorRate,
  page,
  pageTotal,
  status,
  scannedRows,
  totalCount,
  progressPct,
  onCancel
}: StatsCardsProps) {
  const rateTone =
    errorRate >= 50 ? "text-rose-300 bg-rose-500/10 border-rose-500/30" : "text-amber-300 bg-amber-500/10 border-amber-500/30";

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <DataCard className="group">
        <div className="text-xs uppercase text-zinc-400">Sucessos</div>
        <div className="mt-2 text-3xl font-semibold text-emerald-200">{successCount}</div>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
          OK
        </div>
        <p className="mt-3 text-xs text-zinc-400">
          {status === "done"
            ? `Base: ${totalCount} registros (100%)`
            : status === "partial"
              ? `Base parcial: ${scannedRows} de ${totalCount}`
              : `Calculando... pagina ${page} • ${pageTotal} registros`}
        </p>
      </DataCard>

      <DataCard className="group">
        <div className="text-xs uppercase text-zinc-400">Erros</div>
        <div className="mt-2 text-3xl font-semibold text-rose-200">{errorCount}</div>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs text-rose-300">
          Falhas
        </div>
        <p className="mt-3 text-xs text-zinc-400">
          {status === "done"
            ? "Contagem total do filtro"
            : status === "partial"
              ? "Contagem parcial do filtro"
              : "Calculando total..."}
        </p>
      </DataCard>

      <DataCard className="group">
        <div className="text-xs uppercase text-zinc-400">Taxa de erro</div>
        <div className="mt-2 text-3xl font-semibold text-zinc-100">{errorRate}%</div>
        <div className={`mt-3 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${rateTone}`}>
          {errorRate >= 50 ? "Alto" : "Moderado"}
        </div>
        <p className="mt-3 text-xs text-zinc-400">
          {status === "done"
            ? `Base: ${totalCount} registros`
            : status === "partial"
              ? `Base parcial: ${scannedRows} de ${totalCount}`
              : "Calculando taxa global..."}
        </p>
        {status === "loading" ? (
          <div className="mt-3 flex items-center gap-2 text-xs text-zinc-400">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-white/40" style={{ width: `${progressPct}%` }} />
            </div>
            <span>{progressPct}%</span>
            <button className="text-rose-300 hover:text-rose-200" onClick={onCancel} type="button">
              Cancelar
            </button>
          </div>
        ) : null}
      </DataCard>
    </div>
  );
}
