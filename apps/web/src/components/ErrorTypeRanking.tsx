import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { DataCard } from "./DataCard";

type ErrorTypeItem = { key: string; label: string; count: number };

type ErrorTypeRankingProps = {
  items: ErrorTypeItem[];
  selectedKey: string | null;
  onSelect: (key: string | null, label?: string) => void;
};

export function ErrorTypeRanking({ items, selectedKey, onSelect }: ErrorTypeRankingProps) {
  const [expanded, setExpanded] = useState(false);
  const ordered = items;
  const top = expanded ? ordered : ordered.slice(0, 5);
  const max = top[0]?.count ?? 1;

  return (
    <DataCard className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-zinc-200">Erros por tipo</h3>
          <p className="text-xs text-zinc-500">Ranking no periodo selecionado</p>
        </div>
        {ordered.length > 5 ? (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="text-xs text-zinc-400 transition hover:text-zinc-200"
          >
            {expanded ? "Ver menos" : "Ver todos"}
          </button>
        ) : (
          <span className="text-xs text-zinc-500">Top 5</span>
        )}
      </div>
      <div className="mt-4 space-y-3">
        {top.length === 0 ? (
          <div className="rounded-lg border border-white/10 bg-white/5 p-4 text-sm text-zinc-400">
            Nenhum erro identificado nesta pagina.
          </div>
        ) : (
          top.map((item) => {
            const active = item.key === selectedKey;
            const width = Math.max(6, Math.round((item.count / max) * 100));
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelect(active ? null : item.key, item.label)}
                className={`group relative flex w-full items-center justify-between overflow-hidden rounded-lg border px-3 py-2 text-left transition ${
                  active
                    ? "border-rose-400/60 bg-rose-500/15 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.25)]"
                    : "border-white/10 bg-white/5 text-zinc-200 hover:-translate-y-px hover:border-white/30 hover:bg-white/10"
                }`}
              >
                <span
                  className="absolute inset-y-0 left-0 bg-white/10"
                  style={{ width: `${width}%` }}
                />
            <span className="relative z-10 flex items-center gap-2 text-sm">
                  {active ? <CheckCircle2 className="h-4 w-4 text-rose-200" /> : null}
                  {item.label === "Erro desconhecido" ? "Excedente de caracteres na coluna" : item.label}
            </span>
                <span className="relative z-10 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-xs text-rose-300">
                  {item.count}
                </span>
              </button>
            );
          })
        )}
      </div>
    </DataCard>
  );
}
