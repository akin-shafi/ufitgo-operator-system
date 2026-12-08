import { bandRows } from "../../../api/services/cancellation.service"

export function PolicyTable({ title, bands }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 pt-3 pb-1">
      <h4 className="pb-2 text-base font-bold text-fg">{title}</h4>
      {bandRows(bands).map((row) => (
        <div key={row.key} className="flex items-center justify-between border-t border-border py-2.5 text-sm">
          <span className="text-fg/65">{row.days} before</span>
          <span className="font-semibold text-fg">{row.refund}</span>
        </div>
      ))}
    </div>
  )
}

export default PolicyTable
