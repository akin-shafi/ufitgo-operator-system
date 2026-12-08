import { useEffect, useState } from "react"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import { DashboardLayout } from "../../components/layout/DashboardLayout"
import { Card } from "../../components/common/Card"
import { Button } from "../../components/common/Button"
import { Input } from "../../components/common/Input"
import { Spinner } from "../../components/common/Spinner"
import { cancellationService } from "../../api/services/cancellation.service"

export default function RecordRefundScreen() {
  const { bookingId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const [bookingRef, setBookingRef] = useState(location.state?.bookingRef ?? null)
  const [refundPercent, setRefundPercent] = useState(location.state?.refundPercent ?? null)
  const [loadingRow, setLoadingRow] = useState(location.state?.bookingRef === undefined)

  useEffect(() => {
    if (location.state?.bookingRef !== undefined) return
    cancellationService.list()
      .then((rows) => {
        const row = (Array.isArray(rows) ? rows : []).find((item) => String(item.bookingId) === String(bookingId))
        setBookingRef(row?.bookingRef ?? `Booking ${bookingId}`)
        setRefundPercent(row?.refundPercent ?? 0)
      })
      .catch(() => setBookingRef(`Booking ${bookingId}`))
      .finally(() => setLoadingRow(false))
  }, [bookingId, location.state])

  const [outcome, setOutcome] = useState(refundPercent === 0 ? "not_refunded" : "refunded")
  const [amount, setAmount] = useState("")
  const [refundedOn, setRefundedOn] = useState(new Date().toISOString().slice(0, 10))
  const [reference, setReference] = useState("")
  const [reason, setReason] = useState(refundPercent === 0 ? "Cancelled in the no-refund band" : "")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (refundPercent === 0) {
      setOutcome("not_refunded")
      setReason((value) => value || "Cancelled in the no-refund band")
    }
  }, [refundPercent])

  const amountNumber = Number(amount.replace(/,/g, ""))
  const valid = outcome === "refunded"
    ? amountNumber > 0 && /^\d{4}-\d{2}-\d{2}$/.test(refundedOn) && reference.trim().length > 0
    : reason.trim().length >= 5

  const save = async () => {
    if (!valid || saving) return
    try {
      setSaving(true)
      setError("")
      await cancellationService.recordOutcome(bookingId, outcome === "refunded"
        ? { outcome, amount: amountNumber, refundedOn, reference: reference.trim() }
        : { outcome, reason: reason.trim() })
      navigate("/cancellations", { replace: true })
    } catch (err) {
      setError(err.message || "Could not save the refund record.")
    } finally {
      setSaving(false)
    }
  }

  if (loadingRow) {
    return (
      <DashboardLayout title="Record refund">
        <div className="flex justify-center py-12"><Spinner /></div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout title="Record refund">
      <div className="mx-auto max-w-xl space-y-5">
        <p className="text-base font-semibold text-fg">
          {bookingRef} · {refundPercent === 0 ? "no refund band" : `${refundPercent}% refund band`}
        </p>

        {error && (
          <p className="rounded-lg border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{error}</p>
        )}

        <Card>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setOutcome("refunded")}
              className={`rounded-lg border px-4 py-3 text-sm font-semibold transition-colors ${
                outcome === "refunded" ? "border-primary bg-primary/10 text-primary" : "border-border text-fg/70"
              }`}
            >
              Refunded
            </button>
            <button
              type="button"
              onClick={() => setOutcome("not_refunded")}
              className={`rounded-lg border px-4 py-3 text-sm font-semibold transition-colors ${
                outcome === "not_refunded" ? "border-primary bg-primary/10 text-primary" : "border-border text-fg/70"
              }`}
            >
              Not refunded
            </button>
          </div>

          {outcome === "refunded" ? (
            <>
              <Input
                label="Amount refunded (₦)"
                value={amount}
                onChange={(event) => setAmount(event.target.value.replace(/[^\d.,]/g, ""))}
                inputMode="decimal"
                disabled={saving}
              />
              <Input
                label="Date refunded (YYYY-MM-DD)"
                value={refundedOn}
                onChange={(event) => setRefundedOn(event.target.value)}
                maxLength={10}
                disabled={saving}
              />
              <Input
                label="Transfer reference"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                maxLength={120}
                disabled={saving}
              />
            </>
          ) : (
            <div className="mb-4">
              <label className="mb-2 block text-sm font-semibold text-fg/75">Reason</label>
              <textarea
                className="input-field min-h-28"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={1000}
                disabled={saving}
              />
            </div>
          )}

          <Button onClick={save} disabled={!valid || saving} className="w-full">
            {saving ? "Saving…" : "Save"}
          </Button>
        </Card>
      </div>
    </DashboardLayout>
  )
}
