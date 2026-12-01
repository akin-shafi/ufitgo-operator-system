// src/components/onboarding/StepDirectorInfo.tsx
import { Input } from "../common/Input"
import { OnboardingFormData } from "../../api/services/auth.service"
import { SearchableSelect } from "../common/SearchableSelect"

interface StepDirectorInfoProps {
  data: OnboardingFormData
  update: (fields: Partial<OnboardingFormData>) => void
}

export function StepDirectorInfo({ data, update }: StepDirectorInfoProps) {
  const isGuide = data.partnerType === "tour-guide"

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

      <div className="grid gap-5 sm:grid-cols-2">
        {!isGuide && (
          <>
            <div>
              <SearchableSelect label="Director Title" value={data.directorTitle}
                onChange={(directorTitle) => update({ directorTitle })}
                options={["Alhaji", "Hajia", "Mr", "Mrs", "Dr"].map((title) => ({ value: title, label: title }))} />
            </div>
            <Input
              label="Director Full Name *"
              value={data.directorName}
              onChange={(e) => update({ directorName: e.target.value })}
              placeholder="Full legal name"
            />
          </>
        )}

        <Input
          label={isGuide ? "Phone Number *" : "Director Phone *"}
          value={data.directorPhone}
          onChange={(e) => update({ directorPhone: e.target.value })}
          placeholder="e.g. 08012345678"
        />
        <div className="sm:col-span-2 grid gap-5 sm:grid-cols-2">
          <Input
            label="Contact Person Name"
            value={data.contactPersonName}
            onChange={(e) => update({ contactPersonName: e.target.value })}
            placeholder="Full name of your contact person"
            maxLength={200}
          />
          <Input
            label="Contact Person WhatsApp"
            value={data.directorWhatsApp}
            onChange={(e) => update({ directorWhatsApp: e.target.value })}
            placeholder="WhatsApp number"
          />
        </div>
      </div>
    </div>
  )
}
