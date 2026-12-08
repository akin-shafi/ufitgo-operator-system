import { useCallback, useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { DashboardLayout } from "../../components/layout/DashboardLayout"
import { Spinner } from "../../components/common/Spinner"
import { StatusBadge } from "../../components/common/StatusBadge"
import { cancellationService } from "../../api/services/cancellation.service"

const shortDate = (value) => new Date(value).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })

export default function CancellationsScreen() {
  const navigate = useNavigate()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState("")

  const load = useCallback(() => {
    cancellationService.list()
      .then((value) => { setRows(Array.isArray(value) ? value : []); setError("") })
      .catch((err) => setError(err.message || "Could not load cancellations."))
  }, [])

  useEffect(() => { load() }, [load])

  return (
    <DashboardLayout title="Cancellations">
      <div className="mx-auto max-w-4xl space-y-5">
        <p className="text-sm text-fg/70">
          Cancelled bookings and the refund you owe the customer under the agreed cancellation policy. Record the
          outcome once you have refunded (or decided not to refund) each one.{" "}
          <Link to="/cancellations/policy" className="font-medium text-primary hover:underline">
            View cancellation policy →
          </Link>
        </p>

        {error && (
          <p className="rounded-lg border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{error}</p>
        )}

        {!rows && !error && (
          <div className="flex justify-center py-12"><Spinner /></div>
        )}

        {rows?.length === 0 && (
          <div className="rounded-lg border border-border bg-card p-5 text-sm text-fg/70">No cancelled bookings.</div>
        )}

        <div className="space-y-3">
          {rows?.map((row) => {
            const open = !row.latestOutcome
            const overdue = open && new Date(row.outcomeDueAt) < new Date()
            const bookingRef = row.bookingRef ?? `Booking ${row.bookingId}`
            const statusLabel = row.latestOutcome
              ? row.latestOutcome.outcome === "refunded" ? "Refund recorded" : "Marked not refunded"
              : overdue ? "Overdue" : `Record by ${shortDate(row.outcomeDueAt)}`
            const statusTone = row.latestOutcome
              ? row.latestOutcome.outcome === "refunded" ? "success" : "neutral"
              : overdue ? "danger" : "warning"

            return (
              <button
                key={row.bookingId}
                type="button"
                disabled={!open}
                onClick={() => navigate(`/cancellations/${row.bookingId}/record`, {
                  state: { bookingRef, refundPercent: row.refundPercent },
                })}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  open ? "cursor-pointer hover:border-primary/40" : "cursor-default"
                } ${overdue ? "border-danger/40" : "border-border"} bg-card`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-fg">{bookingRef}</p>
                    <p className="mt-1 text-sm text-fg/65">
                      {row.packageName ?? "Package"} · cancelled {shortDate(row.cancelledAt)},{" "}
                      {row.departureDateUnknown ? "before the departure date was confirmed" : `${row.daysBeforeDeparture} days before departure`}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-fg">
                    {row.refundPercent === 0 ? "No refund" : `${row.refundPercent}% refund`}
                  </span>
                </div>
                <div className="mt-3">
                  <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </DashboardLayout>
  )
}
