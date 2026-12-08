import { bandRows } from "../../../api/services/cancellation.service"

export function PolicyTable({ bands }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4">
      {bandRows(bands).map((row, index) => (
        <div
          key={row.key}
          className={`flex items-center justify-between py-3.5 text-sm ${index > 0 ? "border-t border-border" : ""}`}
        >
          <span className="text-fg">{row.days}</span>
          <span className="font-bold text-fg">{row.refund}</span>
        </div>
      ))}
    </div>
  )
}

export default PolicyTable
