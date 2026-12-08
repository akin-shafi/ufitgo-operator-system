import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { cancellationService } from "../../../api/services/cancellation.service"

/** Mirrors the partner mobile app's Home to-do items: agree to the cancellation policy, record due refunds. */
export function CancellationReminderBanner() {
  const navigate = useNavigate()
  const [policyStatus, setPolicyStatus] = useState(null)
  const [refundsDue, setRefundsDue] = useState(null)

  useEffect(() => {
    let active = true
    cancellationService.getPolicy()
      .then((value) => { if (active) setPolicyStatus(value) })
      .catch(() => {})
    cancellationService.list()
      .then((rows) => { if (active) setRefundsDue((Array.isArray(rows) ? rows : []).filter((row) => !row.latestOutcome)) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  if (policyStatus && !policyStatus.agreedToCurrent) {
    return (
      <button
        type="button"
        onClick={() => navigate("/cancellations/policy")}
        className="mb-6 flex w-full items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 text-left transition-colors hover:border-warning/50"
      >
        <div>
          <p className="font-semibold text-warning">Agree to the cancellation policy</p>
          <p className="text-sm text-warning/80">Needed to keep taking bookings.</p>
        </div>
        <span className="status-badge status-badge-warning shrink-0">Required</span>
      </button>
    )
  }

  if (refundsDue && refundsDue.length > 0) {
    const first = refundsDue[0]
    const overdue = new Date(first.outcomeDueAt) < new Date()
    return (
      <button
        type="button"
        onClick={() => navigate("/cancellations")}
        className={`mb-6 flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
          overdue ? "border-danger/30 bg-danger/10 hover:border-danger/50" : "border-warning/30 bg-warning/10 hover:border-warning/50"
        }`}
      >
        <div>
          <p className={`font-semibold ${overdue ? "text-danger" : "text-warning"}`}>
            {refundsDue.length === 1 ? "Record a refund" : `Record ${refundsDue.length} refunds`}
          </p>
          <p className={`text-sm ${overdue ? "text-danger/80" : "text-warning/80"}`}>
            {first.bookingRef ?? `Booking ${first.bookingId}`} ·{" "}
            {first.refundPercent === 0 ? "no refund band" : `${first.refundPercent}% refund band`}
          </p>
        </div>
        <span className={`status-badge shrink-0 ${overdue ? "status-badge-danger" : "status-badge-warning"}`}>
          {overdue ? "Overdue" : "Required"}
        </span>
      </button>
    )
  }

  return null
}

export default CancellationReminderBanner
