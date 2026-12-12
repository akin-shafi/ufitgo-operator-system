"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import { Input } from "../../components/common/Input"
import { OnboardingLayout } from "../../components/onboarding/OnboardingLayout"
import { StepPartnerType } from "../../components/onboarding/StepPartnerType"
import { StepCompanyInfo } from "../../components/onboarding/StepCompanyInfo"
import { StepDirectorInfo } from "../../components/onboarding/StepDirectorInfo"
import { StepAuthCredentials } from "../../components/onboarding/StepAuthCredentials"
import { StepEvidence } from "../../components/onboarding/StepEvidence"
import { onboardingService, initialOnboardingData, inferContactSameAsDirector, type OnboardingFormData, type OnboardingDraft } from "../../api/services/auth.service"
import { validateOnboardingStep, type OnboardingIssue } from "../../components/onboarding/validation"

type Draft = OnboardingDraft

function draftFromForm(data: OnboardingFormData): Draft {
  const { companyName, tradingName, country, businessType, state, serviceTypes, officeAddress, yearEstablished, nahconLicense, capacity,
    transportReg, fleetSize, telecomPermit, supportedNetworks, guideLanguages, guideExperience,
    guideExpertise, directorTitle, directorName, directorFirstName, directorLastName, directorPhone, directorWhatsApp, contactPersonName,
    contactPersonPhone, contactSameAsDirector, description,
    licenceRelationship, principalName, principalLicence, nahconLicenceExpiry, principalLicenceExpiry } = data
  return { companyName, tradingName, country, businessType, state, serviceTypes, officeAddress, cacNumber: data.rcNumber, yearEstablished,
    nahconLicense, capacity, transportReg, fleetSize, telecomPermit, supportedNetworks, guideLanguages,
    guideExperience, guideExpertise, directorTitle, directorName, directorFirstName, directorLastName, directorPhone, directorWhatsApp, contactPersonName,
    contactPersonPhone, contactSameAsDirector, description,
    licenceRelationship, principalName, principalLicence, nahconLicenceExpiry, principalLicenceExpiry }
}

function message(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    const text = error.message
    if (typeof text === "string") return text
    if (Array.isArray(text)) return text.join(", ")
  }
  return "Something went wrong. Please try again."
}

export default function SignupScreen() {
  const { operator, loading: authLoading, startSession, updateOperator, logout } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [restoreFailed, setRestoreFailed] = useState(false)
  const [restoreAttempt, setRestoreAttempt] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [code, setCode] = useState("")
  const [turnstileToken, setTurnstileToken] = useState("")
  const [formData, setFormData] = useState<OnboardingFormData>(initialOnboardingData)
  const [issues, setIssues] = useState<OnboardingIssue[]>([])
  const [draftStatus, setDraftStatus] = useState("")
  const [conflictingRecovery, setConflictingRecovery] = useState<Partial<Draft> | null>(null)
  const issueSummary = useRef<HTMLDivElement>(null)
  const version = useRef<number | null>(null)
  const currentForm = useRef(formData)
  const ready = useRef(false)
  const savedSnapshot = useRef("")
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const cacheKey = operator?.onboardingRestricted ? `operator-onboarding-draft:${operator.id}` : null
  const activeCacheKey = useRef(cacheKey)
  activeCacheKey.current = cacheKey
  const cache = useCallback((data: OnboardingFormData, baseVersion: number | null) => {
    if (!cacheKey) return false
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ version: baseVersion, draft: draftFromForm(data) }))
      return true
    } catch {
      setDraftStatus("Browser recovery is unavailable. Save your draft before leaving.")
      return false
    }
  }, [cacheKey])

  const updateForm = useCallback((fields: Partial<OnboardingFormData>) => {
    const next = { ...currentForm.current, ...fields }
    currentForm.current = next
    setFormData(next)
    if (ready.current && cache(next, version.current)) setDraftStatus("Changes saved in this browser. Saving to your account...")
    setIssues([])
    setNotice(null)
  }, [cache])

  useEffect(() => {
    ready.current = false
    if (!operator?.onboardingRestricted) return
    let active = true
    setConflictingRecovery(null)
    setRestoring(true)
    setRestoreFailed(false)
    const restore = async () => {
      try {
        const account = await onboardingService.currentAccount()
        if (!active) return
        updateOperator(account)
        let draft: { draft: Partial<Draft>; version: number } | null = null
        if (account.onboardingEmailVerified) draft = await onboardingService.getDraft()
        if (!active) return
        if (account.onboardingEmailVerified) {
          try {
            const progress = await onboardingService.progress()
            if (!active) return
            if (progress.submitted) {
              navigate("/signup-success", { replace: true })
              return
            }
          } catch {
            // Progress is an enhancement over the draft-based step logic below; if it's
            // unavailable, fall through rather than blocking the wizard.
          }
        }
        let restored = draft?.draft || {}
        version.current = draft?.version ?? null
        let recovered = false
        let hasConflict = false
        savedSnapshot.current = JSON.stringify(draftFromForm({ ...initialOnboardingData, ...restored, rcNumber: restored.cacNumber ?? "" }))
        try {
          const cached = cacheKey ? localStorage.getItem(cacheKey) : null
          if (cached) {
            const parsed: unknown = JSON.parse(cached)
            if (!parsed || typeof parsed !== "object" || !("version" in parsed) || !("draft" in parsed) ||
              !parsed.draft || typeof parsed.draft !== "object" || Array.isArray(parsed.draft)) throw new Error("Invalid recovery data")
            const allowed = draftFromForm(initialOnboardingData)
            const entries = Object.entries(parsed.draft)
            if (entries.some(([key, value]) => !Object.hasOwn(allowed, key) ||
              (key === "contactSameAsDirector" ? typeof value !== "boolean" :
                Array.isArray(allowed[key as keyof Draft]) ?
                  !Array.isArray(value) || value.some((entry) => typeof entry !== "string") : typeof value !== "string"))) {
              throw new Error("Invalid recovery fields")
            }
            if (parsed.version === version.current) {
              restored = { ...restored, ...parsed.draft }
              recovered = true
            } else {
              hasConflict = true
              setConflictingRecovery(parsed.draft)
              setDraftStatus("Your account and this browser have different draft versions. Choose which details to keep before saving.")
            }
          }
        } catch {
          setDraftStatus("Browser recovery could not be read. Your saved server draft has been loaded.")
        }
        const { cacNumber, ...saved } = restored
        const restoredForm: OnboardingFormData = {
          ...initialOnboardingData, ...saved, rcNumber: cacNumber ?? "",
          state: saved.state ?? "", serviceTypes: saved.serviceTypes ?? [],
          businessType: saved.businessType ?? "",
          contactPersonName: saved.contactPersonName ?? "",
          contactPersonPhone: saved.contactPersonPhone ?? "",
          contactSameAsDirector: inferContactSameAsDirector(saved),
          directorFirstName: saved.directorFirstName ?? "", directorLastName: saved.directorLastName ?? "",
          licenceRelationship: saved.licenceRelationship ?? "", principalName: saved.principalName ?? "",
          principalLicence: saved.principalLicence ?? "",
          nahconLicenceExpiry: saved.nahconLicenceExpiry ?? "",
          principalLicenceExpiry: saved.principalLicenceExpiry ?? "",
          partnerType: account.partnerType, email: account.email,
          directorPhone: saved.directorPhone ?? searchParams.get("wa_phone") ?? "",
          password: "", confirmPassword: "",
        }
        currentForm.current = restoredForm
        setFormData(restoredForm)
        ready.current = !!account.onboardingEmailVerified && !hasConflict
        if (recovered) setDraftStatus("Recovered your unfinished changes from this browser. Saving them to your account...")
        setStep(!account.onboardingEmailVerified ? 2 : validateOnboardingStep(restoredForm, 3).length ? 3 :
          validateOnboardingStep(restoredForm, 4).length ? 4 : 5)
      } catch (err) {
        if (active) {
          setRestoreFailed(true)
          setError(message(err))
        }
      } finally {
        if (active) setRestoring(false)
      }
    }
    void restore()
    return () => { active = false; ready.current = false }
  }, [operator?.id, restoreAttempt])

  useEffect(() => { if (issues.length) issueSummary.current?.focus() }, [issues])

  const saveDraft = useCallback(() => {
    const snapshot = draftFromForm(currentForm.current)
    const serialized = JSON.stringify(snapshot)
    const run = async () => {
      if (!ready.current || !cacheKey || activeCacheKey.current !== cacheKey) throw new Error("Your account changed. Reload onboarding before saving.")
      if (savedSnapshot.current !== serialized) {
        setDraftStatus("Saving your draft to your account...")
        const result = await onboardingService.saveDraft(version.current, snapshot)
        version.current = result.version
        savedSnapshot.current = serialized
      }
      if (!ready.current || activeCacheKey.current !== cacheKey) return
      if (JSON.stringify(draftFromForm(currentForm.current)) === serialized) {
        try { if (cacheKey) localStorage.removeItem(cacheKey) }
        catch { setDraftStatus("Draft saved to your account, but browser recovery could not be cleared."); return }
      } else {
        if (cache(currentForm.current, version.current)) setDraftStatus("Newer changes saved in this browser. Saving to your account...")
        return
      }
      setDraftStatus("Draft saved to your account. You can leave and return.")
    }
    const pending = saveQueue.current.then(run)
    saveQueue.current = pending.catch(() => {})
    return pending
  }, [cacheKey, cache])

  useEffect(() => {
    if (!ready.current || restoring || restoreFailed || step < 3) return
    const timer = window.setTimeout(() => {
      void saveDraft().catch((err) => setDraftStatus(`Draft not saved to your account: ${message(err)} Your changes remain in this browser when recovery storage is available. Use Save draft to retry.`))
    }, 750)
    return () => window.clearTimeout(timer)
  }, [formData, restoring, restoreFailed, conflictingRecovery, step, saveDraft])

  const next = async () => {
    if (conflictingRecovery) return
    setError(null)
    setNotice(null)
    if (step === 3 || step === 4) {
      const companyIssues = validateOnboardingStep(formData, 3)
      const found = companyIssues.length ? companyIssues : step === 4 ? validateOnboardingStep(formData, 4) : []
      setIssues(found)
      if (found.length) {
        if (companyIssues.length) setStep(3)
        return
      }
    }
    if (step === 0) {
      if (!formData.partnerType) return setError("Please select a partner type.")
      return setStep(1)
    }
    setLoading(true)
    try {
      if (step === 1) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) throw new Error("Enter a valid email address.")
        if (formData.password.length < 8 || new TextEncoder().encode(formData.password).length > 72) {
          throw new Error("Password must be at least 8 characters and at most 72 UTF-8 bytes.")
        }
        if (formData.password !== formData.confirmPassword) throw new Error("Passwords do not match.")
        const result = await onboardingService.createAccount(formData.email, formData.password, formData.partnerType, turnstileToken)
        startSession(result)
        setFormData((previous) => ({ ...previous, password: "", confirmPassword: "" }))
        setStep(2)
        setNotice("We sent a verification code to your email.")
      } else if (step === 2) {
        if (!/^[0-9]{6}$/.test(code)) throw new Error("Enter the six-digit verification code.")
        await onboardingService.verifyEmail(code)
        updateOperator({ onboardingEmailVerified: true })
        setCode("")
        ready.current = true
        setStep(3)
      } else {
        await saveDraft()
        if (step === 3) setStep(4)
        else if (step === 4) setStep(5)
      }
    } catch (err) {
      setError(message(err))
    } finally {
      setLoading(false)
    }
  }

  const resend = async () => {
    setLoading(true)
    setError(null)
    setNotice(null)
    try {
      await onboardingService.sendEmailCode()
      setNotice("A new verification code was sent.")
    } catch (err) {
      setError(message(err))
    } finally {
      setLoading(false)
    }
  }

  const back = step === 1 ? () => setStep(0) : step === 4 ? () => setStep(3) : step === 5 ? () => setStep(4) : undefined
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  return (
    <OnboardingLayout currentStep={step} onBack={loading ? undefined : back} onNext={step === 5 ? undefined : next}
      nextLabel={step === 1 ? "Create account" : step === 2 ? "Verify email" : step === 4 ? "Save and continue" : "Continue"}
      nextDisabled={authLoading || restoring || restoreFailed || !!conflictingRecovery || (operator && !operator.onboardingRestricted) || (step === 1 && !!turnstileSiteKey && !turnstileToken)}
      loading={loading || restoring}>
      {error && <p role="alert" className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>}
      {!!issues.length && <div ref={issueSummary} tabIndex={-1} role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
        <p className="font-semibold">Complete the required fields before continuing:</p>
        <ul className="mt-2 list-inside list-disc">{issues.map((issue) => <li key={issue.field}>{issue.message}</li>)}</ul>
      </div>}
      {!restoring && !restoreFailed && step >= 3 && <div className="space-y-2">
        <p role="status" className="text-sm text-gray-600">{draftStatus || "Changes are saved automatically. Required fields must be complete before continuing."}</p>
        {conflictingRecovery && <div className="flex flex-wrap gap-3">
          <button type="button" className="text-sm text-primary underline" onClick={() => {
            const { cacNumber, ...saved } = conflictingRecovery
            ready.current = true
            updateForm({ ...saved, rcNumber: cacNumber ?? formData.rcNumber })
            setConflictingRecovery(null)
            setStep(3)
          }}>Restore browser changes</button>
          <button type="button" className="text-sm text-primary underline" onClick={() => {
            try { if (cacheKey) localStorage.removeItem(cacheKey) }
            catch { setError("Browser recovery could not be cleared. Please enable browser storage and try again."); return }
            ready.current = true
            setConflictingRecovery(null)
            setDraftStatus("Using the saved account draft.")
            setFormData({ ...currentForm.current })
          }}>Use saved account draft</button>
        </div>}
        <button type="button" disabled={loading || !!conflictingRecovery} className="text-sm text-primary underline disabled:opacity-50" onClick={() => {
          setLoading(true); setError(null)
          void saveDraft().catch((err) => setError(message(err))).finally(() => setLoading(false))
        }}>Save draft</button>
      </div>}
      {notice && <p role="status" className="text-green-700 text-sm bg-green-50 border border-green-200 rounded-lg p-3">{notice}</p>}
      {restoreFailed && (
        <p>We could not load your onboarding account. <button type="button" className="underline" onClick={() => { setError(null); setRestoreAttempt((value) => value + 1) }}>Try again</button> or <button type="button" className="underline" onClick={() => { void logout(); setRestoreFailed(false); setError(null); setStep(0) }}>sign out</button>.</p>
      )}
      {operator && !operator.onboardingRestricted && (
        <p>You are already signed in. Sign out before creating another account. <button type="button" className="underline" onClick={() => void logout()}>Sign out</button></p>
      )}
      {!restoring && !restoreFailed && step === 0 && <StepPartnerType selected={formData.partnerType} onSelect={(type) => updateForm({ partnerType: type })} />}
      {!restoring && !restoreFailed && step === 1 && <StepAuthCredentials data={formData} update={updateForm} onTurnstileToken={setTurnstileToken} />}
      {!restoring && !restoreFailed && step === 2 && (
        <div>
          <h2 className="text-xl font-bold">Verify your email</h2>
          <p className="text-sm mt-2 mb-4">Enter the six-digit code sent to {formData.email}. You can sign in later if you leave this page.</p>
          <Input label="Verification code" inputMode="numeric" autoComplete="one-time-code" value={code}
            maxLength={6} onChange={(event) => setCode(event.target.value)} />
          <button type="button" onClick={() => void resend()} disabled={loading} className="text-primary underline disabled:opacity-50">Send a new code</button>
        </div>
      )}
      {!restoring && !restoreFailed && step === 3 && <fieldset disabled={loading || !!conflictingRecovery} className="min-w-0">
        <StepCompanyInfo data={formData} update={updateForm} />
      </fieldset>}
      {!restoring && !restoreFailed && step === 4 && (
        <fieldset disabled={loading || !!conflictingRecovery} className="min-w-0">
          <StepDirectorInfo data={formData} update={updateForm} />
          <p className="text-sm text-gray-600">Fields marked * are required to continue. You can save an incomplete draft. The next step collects documents and bank details; this draft is not yet submitted.</p>
        </fieldset>
      )}
      {!restoring && !restoreFailed && step === 5 && <StepEvidence data={formData} version={version.current}
        onSubmitted={() => navigate("/signup-success")} />}
    </OnboardingLayout>
  )
}
