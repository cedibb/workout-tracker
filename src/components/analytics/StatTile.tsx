export function StatTile({
  label,
  value,
  hint,
}: {
  label: string
  value: string | number
  hint?: string
}) {
  return (
    <div className="rounded-xl border border-subtle bg-surface px-3 py-2.5">
      <p className="text-[11px] tracking-wide text-muted uppercase">{label}</p>
      <p className="mt-0.5 text-lg leading-tight font-semibold text-content">{value}</p>
      {hint && <p className="text-[11px] text-muted">{hint}</p>}
    </div>
  )
}
