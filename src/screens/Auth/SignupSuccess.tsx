// src/pages/SignupSuccess.tsx
"use client"

import { useEffect, useState } from "react"
import { CheckCircle, Clock, AlertTriangle, ArrowRight, Smartphone } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import { Button } from "../../components/common/Button"
import { Spinner } from "../../components/common/Spinner"
import { onboardingService, type OnboardingProgress } from "../../api/services/auth.service"

function message(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const text = error.message
    if (typeof text === "string") return text
  }
  return "Could not load your application status. Please try again."
}

/**
 * Shown after a submitted application, and whenever a signed-in operator with an existing
 * application (under review, rejected, or approved) reaches onboarding again. UfitGo never shows
 * money features here: settlement, wallet and withdrawals stay in the UfitGo Partners app.
 */
export default function SignupSuccess() {
  const navigate = useNavigate()
  const { operator, logout } = useAuth()
  const [progress, setProgress] = useState<OnboardingProgress | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reopening, setReopening] = useState(false)

  const load = () => {
    setLoading(true)
    setError("")
    onboardingService.progress()
      .then((result) => setProgress(result))
      .catch((err) => setError(message(err)))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const makeCorrections = async () => {
    if (!progress?.application || reopening) return
    setReopening(true)
    setError("")
    try {
      await onboardingService.reopenApplication(progress.application.version)
      navigate("/signup", { replace: true })
    } catch (err) {
      setError(message(err))
    } finally {
      setReopening(false)
    }
  }

  const status = progress?.status
  const rejectionReason = progress?.application?.rejectionReason

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg text-fg px-4 py-12">
      <div className="w-full max-w-md text-center">
        {loading && (
          <div className="mb-8 flex justify-center"><Spinner /></div>
        )}

        {!loading && error && (
          <div className="mb-8 space-y-4">
            <AlertTriangle className="w-16 h-16 mx-auto text-amber-500" />
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>
            <Button onClick={load} className="w-full">Try again</Button>
          </div>
        )}

        {!loading && !error && status === "under_review" && (
          <div className="mb-8">
            <Clock className="w-20 h-20 mx-auto text-primary mb-4" />
            <h1 className="text-3xl font-bold mb-2">Application submitted</h1>
            <p className="text-lg opacity-80">
              Your operator application is awaiting approval. We'll email you once it's reviewed.
            </p>
          </div>
        )}

        {!loading && !error && status === "rejected" && (
          <div className="mb-8 space-y-4 text-left">
            <AlertTriangle className="w-16 h-16 mx-auto text-amber-500" />
            <h1 className="text-2xl font-bold text-center">Action needed</h1>
            {rejectionReason && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{rejectionReason}</p>
            )}
            <Button onClick={() => void makeCorrections()} disabled={reopening} className="w-full">
              {reopening ? "Please wait..." : "Make corrections"}
            </Button>
          </div>
        )}

        {!loading && !error && status === "approved" && (
          <div className="mb-8">
            <CheckCircle className="w-20 h-20 mx-auto text-green-500 mb-4" />
            <h1 className="text-3xl font-bold mb-2">Application approved</h1>
            <p className="text-lg opacity-80">Your operator account is ready.</p>
          </div>
        )}

        {!loading && !error && status === "pending" && (
          <div className="mb-8">
            <h1 className="text-2xl font-bold mb-2">Your application isn't submitted yet</h1>
            <p className="opacity-80">Finish the remaining steps before submitting it for approval.</p>
          </div>
        )}

        {!loading && !error && (
          <div className="mb-8 space-y-4">
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-6">
              <Smartphone className="w-10 h-10 mx-auto text-primary mb-3" />
              <h3 className="font-semibold text-lg mb-2">Payouts are managed in the UfitGo Partners app</h3>
              <p className="text-sm opacity-70">
                To keep your money secure, your settlement bank account, wallet and withdrawals are only available in the
                UfitGo Partners mobile app on your approved phone.
              </p>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {!loading && !error && status === "pending" && (
            <Button onClick={() => navigate("/signup")} className="w-full">
              Continue your application
              <ArrowRight className="ml-2" size={18} />
            </Button>
          )}
          {!loading && !error && status === "approved" && (
            <Button onClick={() => navigate("/login")} className="w-full">
              Continue to Login
              <ArrowRight className="ml-2" size={18} />
            </Button>
          )}

          {operator && (
            <Button variant="outline" onClick={() => void logout().then(() => navigate("/login"))} className="w-full">
              Sign out
            </Button>
          )}

          <p className="text-sm opacity-60 mt-6">
            Need help? Contact support at{" "}
            <a href="mailto:support@ufitgo.ng" className="text-primary underline">
              support@ufitgo.ng
            </a>
          </p>
          <p className="text-center text-[11px] opacity-40 mt-4">
            Powered by Betaday Logistic Limited.
          </p>
        </div>
      </div>
    </div>
  )
}
