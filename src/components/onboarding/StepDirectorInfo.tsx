// src/components/onboarding/StepDirectorInfo.tsx
import { Input } from "../common/Input"
import { OnboardingFormData } from "../../api/services/auth.service"
import { SearchableSelect } from "../common/SearchableSelect"
import { OnboardingPhoneInput } from "./OnboardingPhoneInput"

interface StepDirectorInfoProps {
  data: OnboardingFormData
  update: (fields: Partial<OnboardingFormData>) => void
}

export function StepDirectorInfo({ data, update }: StepDirectorInfoProps) {
  const isGuide = data.partnerType === "tour-guide"
  const phonePlaceholder = data.country === "Saudi Arabia" ? "e.g. 0501234567" :
    data.country === "Nigeria" ? "e.g. 08012345678" : "e.g. +441234567890"

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">
          {isGuide ? "Contact Details" : "Director & Contact Information"}
        </h2>
        <p className="text-sm opacity-70 mt-1">
          {isGuide ? "How can we reach you?" : "Primary contact and director details"}
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 [&>div]:mb-0">
        {!isGuide && (
            <div className="sm:col-span-2 grid gap-5 sm:grid-cols-2 [&>div]:mb-0">
              <SearchableSelect label="Director Title" value={data.directorTitle}
                onChange={(directorTitle) => update({ directorTitle })}
                options={["Alhaji", "Hajia", "Mr", "Mrs", "Dr"].map((title) => ({ value: title, label: title }))} />
              <OnboardingPhoneInput
                label="Director Phone *"
                value={data.directorPhone}
                country={data.country}
                onChange={(directorPhone) => update({ directorPhone })}
                placeholder={phonePlaceholder}
              />
              <Input
                label="Director First Name *"
                value={data.directorFirstName}
                onChange={(e) => update({ directorFirstName: e.target.value })}
                placeholder="First name"
                autoComplete="given-name"
                maxLength={200}
              />
              <Input
                label="Director Last Name *"
                value={data.directorLastName}
                onChange={(e) => update({ directorLastName: e.target.value })}
                placeholder="Last name"
                autoComplete="family-name"
                maxLength={200}
              />
              {data.directorName && (!data.directorFirstName || !data.directorLastName) && (
                <p className="sm:col-span-2 text-sm text-fg/60">
                  Previously saved name: {data.directorName}. Please confirm the first and last names above.
                </p>
              )}
            </div>
        )}

        {isGuide && (
          <OnboardingPhoneInput
            label="Phone Number *"
            value={data.directorPhone}
            country={data.country}
            onChange={(directorPhone) => update({ directorPhone })}
            placeholder={phonePlaceholder}
          />
        )}
        <div className="sm:col-span-2 grid gap-5 sm:grid-cols-2 [&>div]:mb-0">
          <Input
            label="Contact Person Name"
            value={data.contactPersonName}
            onChange={(e) => update({ contactPersonName: e.target.value })}
            placeholder="Full name of your contact person"
            maxLength={200}
          />
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              checked={data.contactSameAsDirector}
              onChange={(e) => update({ contactSameAsDirector: e.target.checked })}
            />
            Same as director
          </label>
          <OnboardingPhoneInput
            label="Contact Person Phone"
            value={data.contactPersonPhone}
            country={data.country}
            onChange={(contactPersonPhone) => update({ contactPersonPhone })}
            placeholder={phonePlaceholder}
          />
          <OnboardingPhoneInput
            label="Contact Person WhatsApp"
            value={data.directorWhatsApp}
            country={data.country}
            onChange={(directorWhatsApp) => update({ directorWhatsApp })}
            placeholder="WhatsApp number"
          />
        </div>
      </div>
    </div>
  )
}
