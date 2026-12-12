// src/api/services/auth.service.ts
import { apiClient } from "../client.js"
import { ENDPOINTS } from "../endpoints.js"

export const authService = {
  login: async (email: string, password: string, turnstileToken?: string) => {
    const response = await apiClient.post(ENDPOINTS.AUTH.LOGIN, { email, password, browserSession: true, turnstileToken })
    return response
  },

  logout: async (token?: string) => {
    try {
      await apiClient.post(ENDPOINTS.AUTH.LOGOUT, undefined, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined)
    } catch (error) {
      console.error("Logout error:", error)
    }
  },

  sessionActivity: () => apiClient.post("/operator/auth/session/activity"),

  getProfile: async () => {
    return await apiClient.get(ENDPOINTS.AUTH.PROFILE)
  },

  isAuthenticated: () => {
    return !!localStorage.getItem("auth_token")
  },

  getStoredOperator: () => {
    const operator = localStorage.getItem("operator")
    return operator ? JSON.parse(operator) : null
  },
}

export type OnboardingFormData = {
  // Step 1 - Partner Type
  partnerType: "tour-operator"| "transport" | "sim-seller" | "tour-guide" | ""
  // Step 2 - Company Info
  country: string
  businessType: string
  state: string
  serviceTypes: ("hajj" | "umrah")[]
  companyName: string
  tradingName: string
  rcNumber: string
  yearEstablished: string
  officeAddress: string
  // Step 2 - Tour Operator
  nahconLicense: string
  nahconLicenceExpiry: string
  licenceRelationship: "" | "direct" | "affiliate"
  principalName: string
  principalLicence: string
  principalLicenceExpiry: string
  capacity: string
  // Step 2 - Transport
  transportReg: string
  fleetSize: string
  // Step 2 - SIM Seller
  telecomPermit: string
  supportedNetworks: string
  // Step 2 - Tour Guide
  guideLanguages: string
  guideExperience: string
  guideExpertise: string[]
  // Step 3 - Director / Contact
  directorTitle: string
  directorName: string
  directorFirstName: string
  directorLastName: string
  directorPhone: string
  directorWhatsApp: string
  contactPersonName: string
  contactPersonPhone: string
  contactSameAsDirector: boolean
  directorNin: string
  description: string
  // Step 4 - Auth Credentials
  email: string
  phone: string
  password: string
  confirmPassword: string
}

export const initialOnboardingData: OnboardingFormData = {
  partnerType: "",
  country: "Nigeria",
  businessType: "",
  state: "",
  serviceTypes: [],
  companyName: "",
  tradingName: "",
  rcNumber: "",
  yearEstablished: "",
  officeAddress: "",
  nahconLicense: "",
  nahconLicenceExpiry: "",
  licenceRelationship: "",
  principalName: "",
  principalLicence: "",
  principalLicenceExpiry: "",
  capacity: "",
  transportReg: "",
  fleetSize: "",
  telecomPermit: "",
  supportedNetworks: "",
  guideLanguages: "",
  guideExperience: "",
  guideExpertise: [],
  directorTitle: "Mr",
  directorName: "",
  directorFirstName: "",
  directorLastName: "",
  directorPhone: "",
  directorWhatsApp: "",
  contactPersonName: "",
  contactPersonPhone: "",
  contactSameAsDirector: false,
  directorNin: "",
  description: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
}

export type OnboardingDraft = Omit<OnboardingFormData,
  "partnerType" | "rcNumber" | "directorNin" | "email" | "phone" | "password" | "confirmPassword" |
  "contactPersonPhone" | "contactSameAsDirector"> & {
    cacNumber: string
    contactPersonPhone?: string
    contactSameAsDirector?: boolean
  }

export function inferContactSameAsDirector(draft: Partial<OnboardingDraft>): boolean {
  if (typeof draft.contactSameAsDirector === "boolean") return draft.contactSameAsDirector
  const directorName = [draft.directorFirstName, draft.directorLastName].filter(Boolean).join(" ").trim() ||
    draft.directorName?.trim() || ""
  const contactName = draft.contactPersonName?.trim() || ""
  return !!directorName && !!contactName &&
    contactName.toLocaleLowerCase() === directorName.toLocaleLowerCase() &&
    [draft.contactPersonPhone, draft.directorWhatsApp]
      .every((phone) => !phone || phone === draft.directorPhone)
}

type OnboardingAccount = {
  id: number
  email: string
  partnerType: OnboardingFormData["partnerType"]
  onboardingRestricted: boolean
  onboardingEmailVerified: boolean
}

export type OnboardingResumeStep = "business_basics" | "company_details" | "services_licence" |
  "director_details" | "contact_person" | "business_documents" | "settlement_account"
export type OnboardingStageState = "completed" | "available" | "locked" | "action_needed" | "under_review"
export type OnboardingStage = {
  state: OnboardingStageState
  complete: boolean
  canOpen: boolean
  resumeStep: OnboardingResumeStep | null
}
export type OnboardingApplication = {
  id: string
  status: string
  version: number
  draft: Partial<OnboardingDraft>
  rejectionReason?: string | null
  submittedAt?: string | null
}
export type OnboardingProgress = {
  application: OnboardingApplication | null
  status: "pending" | "under_review" | "rejected" | "approved"
  stages: Record<"businessDetails" | "businessDocuments" | "settlementAccount" | "accountActivation", OnboardingStage>
  nextStep: OnboardingResumeStep | "submission" | null
  submitted: boolean
  canSubmit: boolean
  showPreparation: boolean
  cancellationPolicy?: { agreed: boolean | null }
}

export const onboardingService = {
  createAccount: (email: string, password: string, partnerType: OnboardingFormData["partnerType"], turnstileToken?: string) =>
    apiClient.post("/operator/onboarding/account", { email: email.trim().toLowerCase(), password, partnerType, browserSession: true, turnstileToken }),

  sendEmailCode: () => apiClient.post("/operator/onboarding/account/email-code"),

  verifyEmail: (code: string) => apiClient.post("/operator/onboarding/account/verify-email", { code }),

  currentAccount: () => apiClient.get<unknown, OnboardingAccount>("/operator/auth/me"),

  getDraft: () => apiClient.get<unknown, { version: number; draft: Partial<OnboardingDraft> }>("/operator/onboarding/application"),

  saveDraft: (version: number | null, draft: OnboardingDraft) =>
    apiClient.put<unknown, { version: number }>("/operator/onboarding/application", { version, draft }),

  /** Authoritative onboarding stages and next required step, computed from saved server data. */
  progress: () => apiClient.get<unknown, OnboardingProgress>("/operator/onboarding/application/progress"),

  /** Submits the complete application for review. Throws a descriptive error when incomplete. */
  submitApplication: (version: number) =>
    apiClient.post<unknown, OnboardingApplication>("/operator/onboarding/application/submit", { version }),

  /** Reopens a rejected application so its draft becomes editable again. */
  reopenApplication: (version: number) =>
    apiClient.post<unknown, OnboardingApplication>("/operator/onboarding/application/reopen", { version }),

  listEvidence: () => apiClient.get("/operator/onboarding/documents"),
  removeEvidence: (id: string) => apiClient.delete(`/operator/onboarding/documents/${encodeURIComponent(id)}`),
  uploadEvidence: (type: string, file: File) => {
    const extension = file.name.split(".").pop()?.toLowerCase()
    const mime = extension === "pdf" ? "application/pdf" : extension === "png" ? "image/png"
      : extension === "jpg" || extension === "jpeg" ? "image/jpeg" : null
    if (!file.size || file.size > 2 * 1024 * 1024 || !mime || mime !== file.type) {
      return Promise.reject(new Error("Choose a non-empty PDF, JPG, JPEG or PNG up to 2 MB."))
    }
    const data = new FormData()
    data.append("type", type)
    data.append("file", file)
    return apiClient.post("/operator/onboarding/documents", data, { headers: { "Content-Type": undefined } })
  },
  getSettlementCandidate: () => apiClient.get("/operator/onboarding/settlement-account"),
  getSettlementBanks: () => apiClient.get("/operator/onboarding/settlement-account/banks"),
  previewSettlementCandidate: (bankCode: string, accountNumber: string) =>
    apiClient.post("/operator/onboarding/settlement-account/preview", { bankCode, accountNumber }),
  submitSettlementCandidate: (bankCode: string, accountNumber: string, expectedName: string) =>
    apiClient.post("/operator/onboarding/settlement-account", { bankCode, accountNumber, expectedName }),

  uploadDocument: async (documentType: string, file: File) => {
    const formData = new FormData()
    formData.append("documentType", documentType)
    formData.append("file", file)
    return await apiClient.post(ENDPOINTS.DOCUMENTS.UPLOAD, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
  },
}
