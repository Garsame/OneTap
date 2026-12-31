/** A small message view. Labelled illustrative wherever it is used. */
export function MessageView({ name, body }: { name: string; body: Record<string, string | number | boolean | null> }) {
  return (
    <div className="scroll-panel overflow-x-auto rounded-lg bg-panel px-4 py-3 font-mono text-[12.5px] leading-6 text-panel-text">
      <div className="text-white">{name}</div>
      {Object.entries(body).map(([k, v]) => (
        <div key={k} className="whitespace-nowrap">
          <span className="text-panel-quiet">{k}: </span>
          <span>{v === null ? 'none' : String(v)}</span>
        </div>
      ))}
    </div>
  );
}
