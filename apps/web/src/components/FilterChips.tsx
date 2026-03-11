type FilterChipsProps = {
  contextType: string;
  hasError: string;
  lookbackDays: number;
  orderNumber: string;
  xmlReturn: string;
  xmlData: string;
  onClearAll: () => void;
  onClearContext: () => void;
  onClearError: () => void;
  onClearLookback: () => void;
  onClearOrderNumber: () => void;
  onClearXmlReturn: () => void;
  onClearXmlData: () => void;
};

export function FilterChips({
  contextType,
  hasError,
  lookbackDays,
  orderNumber,
  xmlReturn,
  xmlData,
  onClearAll,
  onClearContext,
  onClearError,
  onClearLookback,
  onClearOrderNumber,
  onClearXmlReturn,
  onClearXmlData
}: FilterChipsProps) {
  const chips: Array<{ label: string; onClear: () => void }> = [];

  if (contextType !== "ALL") chips.push({ label: `Context: ${contextType}`, onClear: onClearContext });
  if (hasError !== "ALL") chips.push({ label: `Erro: ${hasError === "1" ? "Sim" : "Nao"}`, onClear: onClearError });
  if (lookbackDays !== 30) chips.push({ label: `Lookback: ${lookbackDays}d`, onClear: onClearLookback });
  if (orderNumber) chips.push({ label: `Order: ${orderNumber}`, onClear: onClearOrderNumber });
  if (xmlReturn) chips.push({ label: `XML Return: ${xmlReturn}`, onClear: onClearXmlReturn });
  if (xmlData) chips.push({ label: `XML Data: ${xmlData}`, onClear: onClearXmlData });

  if (!chips.length) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-zinc-300">
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 transition hover:border-white/30 hover:bg-white/10"
          onClick={chip.onClear}
        >
          <span>{chip.label}</span>
          <span className="text-zinc-400">×</span>
        </button>
      ))}
      <button
        type="button"
        className="ml-2 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 transition hover:border-white/30 hover:bg-white/10"
        onClick={onClearAll}
      >
        Limpar tudo
      </button>
    </div>
  );
}
