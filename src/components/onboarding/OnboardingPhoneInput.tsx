import { useState } from "react"
import { Input } from "../common/Input"

function digitLimit(value: string, country: string) {
  if (value.startsWith("+234") || value.startsWith("234")) return 13
  if (value.startsWith("+966") || value.startsWith("966")) return 12
  if (value.startsWith("+")) return 15
  return country === "Nigeria" ? 11 : country === "Saudi Arabia" ? 10 : 15
}

export function OnboardingPhoneInput({ label, value, country, onChange, placeholder }: {
  label: string
  value: string
  country: string
  onChange: (value: string) => void
  placeholder: string
}) {
  const [attemptedValue, setAttemptedValue] = useState("")
  const limit = digitLimit(value.replace(/[\s().-]/g, ""), country)
  const tooLong = value.replace(/\D/g, "").length > limit
  const attemptedLimit = digitLimit(attemptedValue, country)
  return (
    <Input
      label={label}
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      value={value}
      placeholder={placeholder}
      aria-invalid={tooLong || !!attemptedValue}
      error={tooLong ? `Use no more than ${limit} digits for this number.` :
        attemptedValue ? `Use no more than ${attemptedLimit} digits for this number.` : undefined}
      onChange={(event) => {
        const raw = event.target.value
        const next = (raw.trimStart().startsWith("+") ? "+" : "") + raw.replace(/\D/g, "")
        if (next.replace(/\D/g, "").length > digitLimit(next, country)) {
          setAttemptedValue(next)
          return
        }
        setAttemptedValue("")
        onChange(next)
      }}
    />
  )
}
