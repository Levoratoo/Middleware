import { DataCard } from "./DataCard";

type ErrorType = { key: string; count: number };

type ErrorTypeListProps = {
  errorTypes: ErrorType[];
  hasXmlReturnPreview: boolean;
  selectedKey?: string | null;
  onSelectType?: (key: string) => void;
};

export function ErrorTypeList({
  errorTypes,
  hasXmlReturnPreview,
  selectedKey,
  onSelectType
}: ErrorTypeListProps) {
  const topFive = errorTypes.slice(0, 5);
  const hasMore = errorTypes.length > 5;

  return (
    <DataCard>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-200">Erros por tipo</h3>
        <span className="text-xs text-zinc-500">Top 5</span>
      </div>
      {!hasXmlReturnPreview ? (
        <p className="mt-3 text-sm text-zinc-400">
          Tipos indisponiveis (XML Return nao configurado).
        </p>
      ) : errorTypes.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-400">Nenhum erro identificado nesta base.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {topFive.map((item) => {
            const active = item.key === selectedKey;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectType?.(item.key)}
                className={`flex w-full items-center justify-between gap-4 rounded-lg border px-3 py-2 text-left transition ${
                  active
                    ? "border-rose-400/60 bg-rose-500/15 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.25)]"
                    : "border-white/10 bg-white/5 text-zinc-200 hover:-translate-y-px hover:border-white/30 hover:bg-white/10"
                }`}
              >
                <span className="truncate text-sm">{item.key}</span>
                <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-xs text-rose-300">
                  {item.count}
                </span>
              </button>
            );
          })}
          {hasMore ? <p className="text-xs text-zinc-500">Mostrando top 5 de {errorTypes.length}</p> : null}
        </div>
      )}
    </DataCard>
  );
}
