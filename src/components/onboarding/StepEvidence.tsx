import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { onboardingService, type OnboardingFormData } from "../../api/services/auth.service"
import { cancellationService } from "../../api/services/cancellation.service"
import { Input } from "../common/Input"
import { SearchableSelect } from "../common/SearchableSelect"
import { FilePicker } from "../common/FilePicker"

type Document = { id: string; type: string; uploadedAt: string }
type Candidate = { bankCode: string; accountNumber: string; accountName: string; status: string }
type Bank = { code: string; name: string }
type Preview = { bankCode: string; accountNumber: string; accountName: string }
type PolicyStatus = { agreedToCurrent: boolean; policy: { version: number } }
const documentTypes = [
  { value: "cac", label: "Business registration (CAC / CR)" },
  { value: "license", label: "Licence" },
  { value: "insurance", label: "Insurance" },
  { value: "id_card", label: "Identity document" },
  { value: "other", label: "Other" },
]

function errorText(error: unknown) {
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") return error.message
  return "Could not complete the request. Please try again."
}

export function StepEvidence({ data, version, onSubmitted }: {
  data?: OnboardingFormData
  version?: number | null
  onSubmitted?: () => void
}) {
  const navigate = useNavigate()
  const isAffiliate = data?.country === "Nigeria" && data.partnerType === "tour-operator" && data.licenceRelationship === "affiliate"
  const isDirect = data?.country === "Nigeria" && data.partnerType === "tour-operator" && data.licenceRelationship === "direct"
  const [documents, setDocuments] = useState<Document[]>([])
  const [candidate, setCandidate] = useState<Candidate | null>(null)
  const [type, setType] = useState("cac")
  const [file, setFile] = useState<File | null>(null)
  const [bankCode, setBankCode] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [banks, setBanks] = useState<Bank[]>([])
  const [bankError, setBankError] = useState("")
  const [bankRetry, setBankRetry] = useState(0)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [previewError, setPreviewError] = useState("")
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewRetry, setPreviewRetry] = useState(0)
  const [loading, setLoading] = useState(false)
  const [fileInputKey, setFileInputKey] = useState(0)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [policy, setPolicy] = useState<PolicyStatus | null>(null)
  const [policyError, setPolicyError] = useState("")
  const [policyRetry, setPolicyRetry] = useState(0)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([onboardingService.listEvidence(), onboardingService.getSettlementCandidate()])
      .then(([docs, bank]) => { if (active) { setDocuments(docs); setCandidate(bank) } })
      .catch((err) => { if (active) setError(errorText(err)) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    setBankError("")
    onboardingService.getSettlementBanks().then((result) => { if (active) setBanks(result) })
      .catch((err) => { if (active) setBankError(errorText(err)) })
    return () => { active = false }
  }, [bankRetry])

  useEffect(() => {
    let active = true
    setPreview(null); setPreviewError(""); setPreviewLoading(false)
    if (!bankCode || !/^[0-9]{10}$/.test(accountNumber)) return () => { active = false }
    setPreviewLoading(true)
    const timer = window.setTimeout(() => {
      onboardingService.previewSettlementCandidate(bankCode, accountNumber)
        .then((result) => { if (active) setPreview(result) })
        .catch((err) => { if (active) setPreviewError(errorText(err)) })
        .finally(() => { if (active) setPreviewLoading(false) })
    }, 800)
    return () => { active = false; window.clearTimeout(timer) }
  }, [bankCode, accountNumber, previewRetry])

  const upload = async () => {
    if (!file) return setError("Choose a document first.")
    setLoading(true); setError(""); setNotice("")
    try {
      const document = await onboardingService.uploadEvidence(type, file)
      setDocuments((current) => [...current, document]); setFile(null); setFileInputKey((value) => value + 1)
      setNotice("Document uploaded and saved securely to your draft.")
    } catch (err) { setError(errorText(err)) } finally { setLoading(false) }
  }

  const resolve = async () => {
    if (data?.partnerType === "tour-operator" && !documents.some(document => document.type === "cac")) {
      setError("Upload your CAC / business registration certificate before saving bank details.")
      return
    }
    if (!preview || preview.bankCode !== bankCode || preview.accountNumber !== accountNumber) return
    setLoading(true); setError(""); setNotice("")
    try {
      const result = await onboardingService.submitSettlementCandidate(bankCode, accountNumber, preview.accountName)
      setCandidate(result); setPreview(null); setNotice("Bank account saved to your draft. It still needs approval before you can receive payouts.")
    } catch (err) {
      setError(errorText(err)); setPreview(null); setPreviewError("Check the account name again before saving.")
    } finally { setLoading(false) }
  }

  const remove = async (id: string) => {
    if (!window.confirm("Remove this document from your application?")) return
    setLoading(true); setError(""); setNotice("")
    try {
      await onboardingService.removeEvidence(id)
      setDocuments((current) => current.filter((doc) => doc.id !== id))
      setNotice("Document removed from the current application.")
    } catch (err) { setError(errorText(err)) } finally { setLoading(false) }
  }

  useEffect(() => {
    let active = true
    setPolicyError("")
    cancellationService.getPolicy().then((result: PolicyStatus) => { if (active) setPolicy(result) })
      .catch((err: unknown) => { if (active) setPolicyError(errorText(err)) })
    return () => { active = false }
  }, [policyRetry])

  const hasCac = documents.some((document) => document.type === "cac")
  const bankSaved = candidate?.status === "pending_review"
  const policyAgreed = policy?.agreedToCurrent === true
  const canSubmit = hasCac && bankSaved && policyAgreed && typeof version === "number"

  const submit = async () => {
    if (!canSubmit || submitting || typeof version !== "number") return
    setSubmitting(true); setError(""); setNotice("")
    try {
      await onboardingService.submitApplication(version)
      onSubmitted?.()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div><h2 className="text-xl font-bold">Documents and bank details</h2>
        <p className="mt-2 text-sm text-gray-600">Upload your documents and add your business bank account. Each item is saved to your draft.</p>
        <p className="mt-2 text-sm text-gray-600">Once your documents, bank account and the cancellation policy below are complete, you can submit your application for approval.</p></div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
      <section className="space-y-3">
        <h3 className="font-semibold">Business documents</h3>
        {(isAffiliate || isDirect) && <div className="rounded-xl border border-border bg-bg p-4 text-sm space-y-2">
          <p className="font-medium">What to upload</p>
          <ul className="list-disc pl-5 space-y-2">
            <li><strong>Business registration (CAC / CR):</strong> Your company's CAC certificate.</li>
            <li><strong>Licence (optional):</strong> {isAffiliate
              ? `A licence or approval document for ${data?.principalName || "your licensed partner"}, if available and you have permission to share it. You do not need to obtain their certificate to save your draft.`
              : "Your company's NAHCON licence or approval document, if available."} Make sure the services covered and expiry date are readable.</li>
            {isAffiliate && <li><strong>Other (optional):</strong> A partnership letter or agreement, if available. It should show both company names, the services covered and the dates the authorisation is valid.</li>}
          </ul>
          <p className="text-fg/60">We'll independently verify the licence number and expiry date you entered in Company Information{isAffiliate ? " and confirm your affiliation" : ""} before approval. An upload alone is not proof of current authorisation.</p>
        </div>}
        <p className="text-sm text-gray-600">Choose the document type, select a file, then click Upload document. Repeat for each document.</p>
        <SearchableSelect label="Document type" value={type} onChange={setType} disabled={loading}
          options={documentTypes} />
        <FilePicker key={fileInputKey} label="Document file" file={file} onChange={setFile}
          accept=".pdf,.jpg,.jpeg,.png" helpText="PDF, JPG, JPEG or PNG; maximum 2 MB per document" disabled={loading} />
        <button type="button" disabled={loading || !file} onClick={() => void upload()}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast disabled:cursor-not-allowed disabled:opacity-50">Upload document</button>
        {documents.length > 0 && <p className="text-sm font-medium">Uploaded documents</p>}
        <ul className="text-sm space-y-1">{documents.map((doc) => <li key={doc.id}>{documentTypes.find((option) => option.value === doc.type)?.label || doc.type.replaceAll("_", " ")} — saved {new Date(doc.uploadedAt).toLocaleDateString()}{" "}
          <button type="button" disabled={loading} className="underline" onClick={() => void remove(doc.id)}>Remove</button></li>)}</ul>
      </section>
      <section className="space-y-2 border-t pt-4">
        <h3 className="font-semibold">Business bank account (Nigeria)</h3>
        <p className="text-sm text-gray-600">Choose a bank and enter your 10-digit account number. We'll look up the account name so you can check it before saving.</p>
        <p className="text-sm text-gray-600">Use an account in your registered business name. Saving an account does not approve it for payouts.</p>
        {candidate && <p className="text-sm">Saved account: {candidate.accountName} · {banks.find((bank) => bank.code === candidate.bankCode)?.name || candidate.bankCode} · ••••••{candidate.accountNumber.slice(-4)} · {candidate.status.replaceAll("_", " ")}</p>}
        <SearchableSelect label="Bank" value={bankCode} disabled={loading || !banks.length} onChange={setBankCode}
          options={[{ value: "", label: "Select a bank" }, ...banks.map((bank) => ({ value: bank.code, label: bank.name }))]} />
        {bankError && <p role="alert" className="text-sm text-red-700">{bankError} <button type="button" className="underline" onClick={() => setBankRetry((n) => n + 1)}>Retry</button></p>}
        <Input label="Account number" value={accountNumber} disabled={loading} onChange={(event) => setAccountNumber(event.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" maxLength={10} />
        {previewLoading && <p role="status" className="text-sm">Checking account name...</p>}
        {preview && preview.bankCode === bankCode && preview.accountNumber === accountNumber && <p role="status" className="text-sm font-semibold">Account name: {preview.accountName}</p>}
        {previewError && <p role="alert" className="text-sm text-red-700">{previewError} <button type="button" className="underline" onClick={() => setPreviewRetry((n) => n + 1)}>Retry</button></p>}
        <button type="button" disabled={loading || previewLoading || !preview || preview.bankCode !== bankCode || preview.accountNumber !== accountNumber}
          onClick={() => void resolve()} className="rounded border px-3 py-2 disabled:opacity-50">Save bank account</button>
      </section>
      <section className="space-y-2 border-t pt-4">
        <h3 className="font-semibold">Cancellation policy</h3>
        <p className="text-sm text-gray-600">Review and agree to the refund policy you'll offer customers before you can submit your application.</p>
        {policyError && <p role="alert" className="text-sm text-red-700">{policyError} <button type="button" className="underline" onClick={() => setPolicyRetry((n) => n + 1)}>Retry</button></p>}
        {policyAgreed ? (
          <p className="text-sm text-green-700">✓ You agreed to version {policy?.policy.version}.</p>
        ) : policy ? (
          <button type="button" onClick={() => navigate("/signup/cancellation-policy", { state: { returnTo: "/signup" } })}
            className="rounded border px-3 py-2 text-sm font-semibold disabled:opacity-50">Review and agree to the cancellation policy</button>
        ) : null}
      </section>
      <section className="space-y-3 border-t pt-4">
        <h3 className="font-semibold">Submit for approval</h3>
        <p className="text-sm text-gray-600">
          {!hasCac ? "Upload your CAC / business registration certificate to continue."
            : !bankSaved ? "Save your bank account to continue."
            : !policyAgreed ? "Agree to the cancellation policy above to continue."
            : "Your application is ready. Submitting sends it to UfitGo for review."}
        </p>
        <button type="button" disabled={!canSubmit || submitting} onClick={() => void submit()}
          className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-contrast disabled:cursor-not-allowed disabled:opacity-50">
          {submitting ? "Submitting..." : "Submit for approval"}
        </button>
      </section>
    </div>
  )
}
