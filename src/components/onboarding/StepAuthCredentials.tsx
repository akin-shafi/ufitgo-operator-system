// src/components/onboarding/StepAuthCredentials.tsx
import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Input } from "../common/Input"
import { PasswordStrengthMeter } from "../common/PasswordStrengthMeter"
import { Turnstile } from "../common/Turnstile.jsx"
import { OnboardingFormData } from "../../api/services/auth.service"

interface StepAuthCredentialsProps {
  data: OnboardingFormData
  update: (fields: Partial<OnboardingFormData>) => void
  onTurnstileToken?: (token: string) => void
}

export function StepAuthCredentials({
  data,
  update,
  onTurnstileToken,
}: StepAuthCredentialsProps) {
  const [showPassword, setShowPassword] = useState(false)
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Account Credentials</h2>
        <p className="text-sm opacity-70 mt-1">
          Set up your login email and password. We will verify your email before you continue.
        </p>
      </div>

      <Input
        label="Email Address *"
        type="email"
        value={data.email}
        onChange={(e) => update({ email: e.target.value })}
        placeholder="operator@company.com"
      />

      <div className="relative">
        <Input
          label="Password *"
          type={showPassword ? "text" : "password"}
          value={data.password}
          onChange={(e) => update({ password: e.target.value })}
          placeholder="Min. 8 characters"
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-[38px] text-fg/60 hover:text-fg"
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>

      {data.password && <PasswordStrengthMeter password={data.password} />}

      <Input
        label="Confirm Password *"
        type="password"
        value={data.confirmPassword}
        onChange={(e) => update({ confirmPassword: e.target.value })}
        placeholder="Re-enter password"
      />

      {onTurnstileToken && (
        <Turnstile siteKey={turnstileSiteKey} onVerify={onTurnstileToken} onExpire={() => onTurnstileToken("")} />
      )}
    </div>
  )
}
