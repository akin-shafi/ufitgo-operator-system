import { useEffect, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { DashboardLayout } from "../../components/layout/DashboardLayout"
import { Card } from "../../components/common/Card"
import { Button } from "../../components/common/Button"
import { Spinner } from "../../components/common/Spinner"
import { PolicyTable } from "../../components/features/cancellations/PolicyTable"
import { cancellationService } from "../../api/services/cancellation.service"

const TABLE_LABELS = { hajj: "Hajj", umrah: "Umrah", standard: "Tours and other packages" }

export default function CancellationPolicyScreen() {
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = location.state?.returnTo

  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState(null)
  const [selected, setSelected] = useState(null)
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const fetchStatus = async () => {
    try {
      setLoading(true)
      setError("")
      const value = await cancellationService.getPolicy()
      setStatus(value)
      setSelected(value.relevantTables?.[0] ?? "standard")
    } catch (err) {
      setError(err.message || "Could not load the cancellation policy.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchStatus() }, [])

  const handleAgree = async () => {
    if (!agreed || !status || submitting) return
    try {
      setSubmitting(true)
      setError("")
      await cancellationService.agree(status.policy.version)
      if (returnTo) {
        navigate(returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/dashboard", { replace: true })
      } else {
        await fetchStatus()
      }
    } catch (err) {
      setError(err.message || "Could not save your agreement.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DashboardLayout title="Cancellation policy">
      <div className="mx-auto max-w-2xl space-y-5">
        <p className="text-sm text-fg/70">
          This is the refund band every operator agrees to when a customer cancels a paid booking. Refund percentage
          depends on how many days before departure the customer cancels.
        </p>

        {loading && (
          <div className="flex justify-center py-12"><Spinner /></div>
        )}

        {error && (
          <p className="rounded-lg border border-danger/20 bg-danger/10 p-3 text-sm text-danger">{error}</p>
        )}

        {!loading && status && (
          <>
            {status.relevantTables?.length > 1 && (
              <div className="flex rounded-xl border border-border bg-bg p-1">
                {status.relevantTables.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelected(key)}
                    className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                      selected === key ? "bg-card text-fg shadow-sm" : "text-fg/60"
                    }`}
                  >
                    {TABLE_LABELS[key]}
                  </button>
                ))}
              </div>
            )}
            <PolicyTable title={TABLE_LABELS[selected] ?? "Your packages"} bands={status.policy.tables[selected ?? "standard"]} />

            {status.policy.operatorText && (
              <p className="whitespace-pre-line text-sm leading-6 text-fg/70">{status.policy.operatorText}</p>
            )}

            <Card>
              {status.agreedToCurrent ? (
                <div className="flex items-center gap-3 rounded-lg border border-success/20 bg-success/10 p-4">
                  <span className="text-xl">✓</span>
                  <div>
                    <p className="font-semibold text-success">Policy accepted</p>
                    <p className="text-sm text-success/80">
                      You agreed to version {status.policy.version}
                      {status.agreedAt ? ` on ${new Date(status.agreedAt).toLocaleDateString()}` : ""}.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-1 h-5 w-5 rounded border-border text-primary focus:ring-primary"
                      checked={agreed}
                      onChange={(event) => setAgreed(event.target.checked)}
                    />
                    <span className="text-sm text-fg/80">I agree to refund customers under this policy.</span>
                  </label>
                  <Button onClick={handleAgree} disabled={!agreed || submitting} className="w-full">
                    {submitting ? "Saving…" : "Agree"}
                  </Button>
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
