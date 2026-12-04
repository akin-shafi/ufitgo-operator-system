import type { OnboardingFormData } from "../../api/services/auth.service"
import { parsePhoneNumberFromString } from "libphonenumber-js"

export type OnboardingIssue = { field: keyof OnboardingFormData; label: string; message: string }

export function validateOnboardingStep(data: OnboardingFormData, step: 3 | 4): OnboardingIssue[] {
  const issues: OnboardingIssue[] = []
  const required = (field: keyof OnboardingFormData, label: string) => {
    if (typeof data[field] !== "string" || !data[field].trim()) issues.push({ field, label, message: `${label} is required.` })
  }
  if (step === 3) {
    required("country", "Country of Operation")
    required("companyName", data.partnerType === "tour-guide" ? "Full Legal Name" : "Company Name")
    required("officeAddress", data.partnerType === "tour-guide" ? "Base City / State" : "Office Address")
    if (data.partnerType !== "tour-guide") {
      if (data.country === "Nigeria") {
        required("businessType", "Business Type")
        if (data.rcNumber && !/^[0-9]+$/.test(data.rcNumber)) issues.push({
          field: "rcNumber", label: "Registration Number", message: "Registration Number must contain digits only, without a prefix.",
        })
      }
      required("rcNumber", data.country === "Saudi Arabia" ? "Commercial Registration (CR) Number" : "Registration Number")
      if (data.yearEstablished && (!/^[0-9]{4}$/.test(data.yearEstablished) ||
        Number(data.yearEstablished) < 1 || Number(data.yearEstablished) > new Date().getFullYear())) {
        issues.push({ field: "yearEstablished", label: "Year Established", message: "Enter a valid four-digit Year Established, no later than this year." })
      }
      if (data.partnerType === "tour-operator") {
        if (data.country === "Nigeria") {
          required("licenceRelationship", "How does your business operate?")
          if (data.licenceRelationship === "direct") {
            required("nahconLicense", "Your NAHCON Licence Number")
            required("nahconLicenceExpiry", "Your Licence Expiry Date")
          } else if (data.licenceRelationship === "affiliate") {
            required("principalName", "Licensed Partner's Company Name")
            required("principalLicence", "Partner's NAHCON Licence Number")
            required("principalLicenceExpiry", "Partner's Licence Expiry Date")
          }
          const field = data.licenceRelationship === "direct" ? "nahconLicenceExpiry" :
            data.licenceRelationship === "affiliate" ? "principalLicenceExpiry" : null
          if (field && data[field]) {
            const value = data[field]
            const date = new Date(`${value}T00:00:00.000Z`)
            if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) || value.startsWith("0000") ||
              !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
              const label = field === "nahconLicenceExpiry" ? "Your Licence Expiry Date" : "Partner's Licence Expiry Date"
              issues.push({ field, label, message: `${label} must be a complete, valid date.` })
            }
          }
        } else if (data.country !== "Saudi Arabia") required("nahconLicense", "NAHCON License Number")
      }
    }
  } else {
    if (data.partnerType !== "tour-guide") {
      required("directorFirstName", "Director First Name")
      required("directorLastName", "Director Last Name")
    }
    required("directorPhone", data.partnerType === "tour-guide" ? "Phone Number" : "Director Phone")
    for (const [field, label] of [["directorPhone", data.partnerType === "tour-guide" ? "Phone Number" : "Director Phone"],
      ["directorWhatsApp", "Contact Person WhatsApp"], ["contactPersonPhone", "Contact Person Phone"]] as const) {
      const value = data[field]
      if (!value) continue
      const number = value.replace(/[\s().-]/g, "")
      const limit = number.startsWith("+234") || number.startsWith("234") ? 13 :
        number.startsWith("+966") || number.startsWith("966") ? 12 : number.startsWith("+") ? 15 :
          data.country === "Nigeria" ? 11 : data.country === "Saudi Arabia" ? 10 : 15
      if (!/^\+?[0-9\s().-]+$/.test(value) || !/\d/.test(value) || number.replace(/\D/g, "").length > limit) {
        issues.push({ field, label, message: `${label} must contain digits with an optional leading +, and no more than ${limit} digits.` })
      } else {
        const international = number.startsWith("234") || number.startsWith("966") ? `+${number}` : number
        const phone = parsePhoneNumberFromString(international, data.country === "Nigeria" ? "NG" : data.country === "Saudi Arabia" ? "SA" : undefined)
        if (!phone?.isPossible()) issues.push({ field, label, message: `Enter a complete ${label}. Include the country code with + for an international number.` })
      }
    }
  }
  return issues
}
