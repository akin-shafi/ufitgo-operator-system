"use client"

import { useCallback, useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import { Input } from "../../components/common/Input"
import { OnboardingLayout } from "../../components/onboarding/OnboardingLayout"
import { StepPartnerType } from "../../components/onboarding/StepPartnerType"
import { StepCompanyInfo } from "../../components/onboarding/StepCompanyInfo"
import { StepDirectorInfo } from "../../components/onboarding/StepDirectorInfo"
import { StepAuthCredentials } from "../../components/onboarding/StepAuthCredentials"
import { StepEvidence } from "../../components/onboarding/StepEvidence"
import { onboardingService, initialOnboardingData, type OnboardingFormData } from "../../api/services/auth.service"

type Draft = {
  companyName: string; tradingName: string; country: string; businessType: string; state: string; serviceTypes: ("hajj" | "umrah")[]; officeAddress: string; cacNumber: string
  yearEstablished: string; nahconLicense: string; capacity: string; transportReg: string; fleetSize: string
  telecomPermit: string; supportedNetworks: string; guideLanguages: string; guideExperience: string
  guideExpertise: string[]; directorTitle: string; directorName: string; directorPhone: string
  directorFirstName: string; directorLastName: string
  directorWhatsApp: string; contactPersonName: string; description: string
  licenceRelationship: OnboardingFormData["licenceRelationship"]; principalName: string; principalLicence: string
  nahconLicenceExpiry: string; principalLicenceExpiry: string
}

function draftFromForm(data: OnboardingFormData): Draft {
  const { companyName, tradingName, country, businessType, state, serviceTypes, officeAddress, yearEstablished, nahconLicense, capacity,
    transportReg, fleetSize, telecomPermit, supportedNetworks, guideLanguages, guideExperience,
    guideExpertise, directorTitle, directorName, directorFirstName, directorLastName, directorPhone, directorWhatsApp, contactPersonName, description,
    licenceRelationship, principalName, principalLicence, nahconLicenceExpiry, principalLicenceExpiry } = data
  return { companyName, tradingName, country, businessType, state, serviceTypes, officeAddress, cacNumber: data.rcNumber, yearEstablished,
    nahconLicense, capacity, transportReg, fleetSize, telecomPermit, supportedNetworks, guideLanguages,
    guideExperience, guideExpertise, directorTitle, directorName, directorFirstName, directorLastName, directorPhone, directorWhatsApp, contactPersonName, description,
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
  const [searchParams] = useSearchParams()
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [restoreFailed, setRestoreFailed] = useState(false)
  const [restoreAttempt, setRestoreAttempt] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [code, setCode] = useState("")
  const [version, setVersion] = useState<number | null>(null)
  const [formData, setFormData] = useState<OnboardingFormData>(initialOnboardingData)

  const updateForm = useCallback((fields: Partial<OnboardingFormData>) => {
    setFormData((previous) => ({ ...previous, ...fields }))
    setNotice(null)
  }, [])

  useEffect(() => {
    if (!operator?.onboardingRestricted) return
    let active = true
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
        const { cacNumber, ...saved } = draft?.draft || {}
        setVersion(draft?.version ?? null)
        setFormData((previous) => ({
          ...previous, ...saved, rcNumber: cacNumber ?? previous.rcNumber,
          state: saved.state ?? "", serviceTypes: saved.serviceTypes ?? [],
          businessType: saved.businessType ?? "",
          contactPersonName: saved.contactPersonName ?? "",
          directorFirstName: saved.directorFirstName ?? "", directorLastName: saved.directorLastName ?? "",
          licenceRelationship: saved.licenceRelationship ?? "", principalName: saved.principalName ?? "",
          principalLicence: saved.principalLicence ?? "",
          nahconLicenceExpiry: saved.nahconLicenceExpiry ?? "",
          principalLicenceExpiry: saved.principalLicenceExpiry ?? "",
          partnerType: account.partnerType, email: account.email,
          directorPhone: saved.directorPhone ?? searchParams.get("wa_phone") ?? previous.directorPhone,
          password: "", confirmPassword: "",
        }))
        setStep(account.onboardingEmailVerified ? 3 : 2)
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
    return () => { active = false }
  }, [operator?.id, restoreAttempt])

  const saveDraft = async () => {
    const result = await onboardingService.saveDraft(version, draftFromForm(formData))
    setVersion(result.version)
    setNotice("Draft saved. You can sign in later to continue.")
  }

  const next = async () => {
    setError(null)
    setNotice(null)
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
        const result = await onboardingService.createAccount(formData.email, formData.password, formData.partnerType)
        startSession(result)
        setFormData((previous) => ({ ...previous, password: "", confirmPassword: "" }))
        setStep(2)
        setNotice("We sent a verification code to your email.")
      } else if (step === 2) {
        await onboardingService.verifyEmail(code)
        updateOperator({ onboardingEmailVerified: true })
        setCode("")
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
  return (
    <OnboardingLayout currentStep={step} onBack={back} onNext={step === 5 ? undefined : next}
      nextLabel={step === 1 ? "Create account" : step === 2 ? "Verify email" : step === 4 ? "Save and continue" : "Continue"}
      nextDisabled={authLoading || restoring || restoreFailed || (operator && !operator.onboardingRestricted)}
      loading={loading || restoring}>
      {error && <p role="alert" className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>}
      {notice && <p role="status" className="text-green-700 text-sm bg-green-50 border border-green-200 rounded-lg p-3">{notice}</p>}
      {restoreFailed && (
        <p>We could not load your onboarding account. <button type="button" className="underline" onClick={() => { setError(null); setRestoreAttempt((value) => value + 1) }}>Try again</button> or <button type="button" className="underline" onClick={() => { void logout(); setRestoreFailed(false); setError(null); setStep(0) }}>sign out</button>.</p>
      )}
      {operator && !operator.onboardingRestricted && (
        <p>You are already signed in. Sign out before creating another account. <button type="button" className="underline" onClick={() => void logout()}>Sign out</button></p>
      )}
      {!restoring && !restoreFailed && step === 0 && <StepPartnerType selected={formData.partnerType} onSelect={(type) => updateForm({ partnerType: type })} />}
      {!restoring && !restoreFailed && step === 1 && <StepAuthCredentials data={formData} update={updateForm} />}
      {!restoring && !restoreFailed && step === 2 && (
        <div>
          <h2 className="text-xl font-bold">Verify your email</h2>
          <p className="text-sm mt-2 mb-4">Enter the six-digit code sent to {formData.email}. You can sign in later if you leave this page.</p>
          <Input label="Verification code" inputMode="numeric" autoComplete="one-time-code" value={code}
            maxLength={6} onChange={(event) => setCode(event.target.value)} />
          <button type="button" onClick={() => void resend()} disabled={loading} className="text-primary underline disabled:opacity-50">Send a new code</button>
        </div>
      )}
      {!restoring && !restoreFailed && step === 3 && <><StepCompanyInfo data={formData} update={updateForm} /><p className="text-sm text-gray-600">Continue to save your draft. You can leave and return after saving.</p></>}
      {!restoring && !restoreFailed && step === 4 && (
        <>
          <StepDirectorInfo data={formData} update={updateForm} />
          <p className="text-sm text-gray-600">Save your draft before leaving. The next step collects documents and bank details; this draft is not yet submitted.</p>
        </>
      )}
      {!restoring && !restoreFailed && step === 5 && <StepEvidence data={formData} />}
    </OnboardingLayout>
  )
}
