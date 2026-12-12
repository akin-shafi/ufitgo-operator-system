import { AlertCircle, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react"
import { useEffect, useState } from "react"
import { apiClient } from "../../../api/client"
import { Spinner } from "../../common/Spinner"

const STATUS_STYLE = {
  cleared: { label: "Cleared", className: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: ShieldCheck },
  review_required: { label: "Review required", className: "bg-amber-50 text-amber-700 border-amber-200", icon: ShieldQuestion },
  flagged: { label: "Flagged — contact UfitGo", className: "bg-red-50 text-red-700 border-red-200", icon: ShieldAlert },
  stale: { label: "Screening out of date", className: "bg-slate-50 text-slate-600 border-slate-200", icon: ShieldQuestion },
}

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"

/**
 * Shows ONLY the pilgrim's risk-screening status — never a risk level, match details or
 * underlying record, and there is nothing here to download or export. If UfitGo hasn't shared a
 * screening for this booking, the panel renders nothing at all.
 */
export function RiskScreeningPanel({ bookingId }) {
  const [data, setData] = useState(null)
  const [state, setState] = useState("loading")

  useEffect(() => {
    let cancelled = false
    apiClient
      .get(`/operator/risk-screening/${bookingId}`)
      .then((response) => {
        if (cancelled) return
        setData(response?.data || response)
        setState("ready")
      })
      .catch(() => {
        if (cancelled) return
        setState("error")
      })
    return () => {
      cancelled = true
    }
  }, [bookingId])

  if (state === "loading") {
    return (
      <section className="card">
        <Spinner size={18} />
      </section>
    )
  }
  if (state === "error" || !data || data.state !== "active" || !data.status) return null

  const tone = STATUS_STYLE[data.status] || STATUS_STYLE.review_required
  const Icon = tone.icon

  return (
    <section className="card">
      <h2 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck className="size-5 text-primary" /> Pilgrim risk screening</h2>
      <p className="mt-1 text-xs text-fg/60">Shared by UfitGo. Status only — contact UfitGo for details.</p>
      <div className={`mt-3 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-bold ${tone.className}`}>
        <Icon className="size-4" /> {tone.label}
      </div>
      {data.screenedAt && <p className="mt-2 text-xs text-fg/60">Screened {formatDate(data.screenedAt)}.</p>}
      {data.status === "flagged" && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" /> Please contact UfitGo before proceeding with this applicant.
        </p>
      )}
    </section>
  )
}
