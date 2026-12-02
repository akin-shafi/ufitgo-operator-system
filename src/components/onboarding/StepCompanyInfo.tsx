// src/components/onboarding/StepCompanyInfo.tsx
import { Input } from "../common/Input"
import { OnboardingFormData } from "../../api/services/auth.service"
import { AddressInput } from "./AddressInput"
import { SearchableSelect } from "../common/SearchableSelect"

interface StepCompanyInfoProps {
  data: OnboardingFormData
  update: (fields: Partial<OnboardingFormData>) => void
}

const EXPERTISE_OPTIONS = [
  "Mutawwif (Religious Guide)",
  "Historical Makkah Ziyarah",
  "Historical Madinah Ziyarah",
  "Tour Leader (Logistics)",
  "Shopping & Markets",
  "Culinary & Food Tours",
  "Museums & Exhibitions",
  "VIP & Executive Services",
]

const NIGERIAN_STATES = ["Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Federal Capital Territory", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara"]
const SAUDI_REGIONS = ["Riyadh", "Makkah", "Madinah", "Eastern Province", "Asir", "Al Bahah", "Al Jawf", "Al Qassim", "Hail", "Jazan", "Najran", "Northern Borders", "Tabuk"]
const BUSINESS_TYPES = [
  { value: "business-name", label: "Business Name" },
  { value: "limited-liability-company", label: "Limited Liability Company" },
  { value: "incorporated-trustees", label: "Incorporated Trustees" },
  { value: "limited-liability-partnership", label: "Limited Liability Partnership" },
  { value: "limited-partnership", label: "Limited Partnership" },
]

export function StepCompanyInfo({ data, update }: StepCompanyInfoProps) {
  const isSaudi = data.country === "Saudi Arabia"
  const isNigeria = data.country === "Nigeria"
  const isGuide = data.partnerType === "tour-guide"
  const today = new Date()
  const todayDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
  const licenceExpiry = data.licenceRelationship === "direct" ? data.nahconLicenceExpiry :
    data.licenceRelationship === "affiliate" ? data.principalLicenceExpiry : ""

  const toggleExpertise = (option: string) => {
    const current = data.guideExpertise || []
    if (current.includes(option)) {
      update({ guideExpertise: current.filter((item) => item !== option) })
    } else {
      update({ guideExpertise: [...current, option] })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight">
          {isGuide ? "Guide Information" : "Company Information"}
        </h2>
        <p className="text-sm opacity-70 mt-1">
          {isGuide ? "Tell us about yourself and your expertise" : "Tell us about your organization"}
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        {/* Country */}
        <div>
          <SearchableSelect label="Country of Operation *"
            id="onboarding-country"
            value={data.country}
            onChange={(country) => update({ country, state: "" })}
            options={["Nigeria", "Saudi Arabia", "Other"].map((country) => ({ value: country, label: country }))} />
        </div>
        <div>
          {data.country === "Other" ? (
            <>
              <label htmlFor="onboarding-state" className="block text-sm font-medium mb-1.5">State / Region</label>
              <input id="onboarding-state" value={data.state} onChange={(e) => update({ state: e.target.value })} maxLength={200}
                className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-fg focus:ring-2 focus:ring-primary focus:outline-none transition-all" />
            </>
          ) : (
            <SearchableSelect label="State / Region" id="onboarding-state" value={data.state}
              placeholder="Select state or region" onChange={(state) => update({ state })}
              options={[{ value: "", label: "Select state or region" },
                ...(isSaudi ? SAUDI_REGIONS : NIGERIAN_STATES).map((state) => ({ value: state, label: state }))]} />
          )}
        </div>

        {isGuide ? (
          <>
            <div className="sm:col-span-2">
              <Input
                label="Full Legal Name *"
                value={data.companyName}
                onChange={(e) => update({ companyName: e.target.value })}
                placeholder="First and Last Name"
              />
            </div>
            <div className="sm:col-span-2">
              <Input
                label="Base City / State *"
                value={data.officeAddress}
                onChange={(e) => update({ officeAddress: e.target.value })}
                placeholder="e.g. Makkah, Saudi Arabia or Kano, Nigeria"
              />
            </div>
            <div>
              <Input
                label="Languages Spoken"
                value={data.guideLanguages}
                onChange={(e) => update({ guideLanguages: e.target.value })}
                placeholder="e.g. English, Arabic, Hausa"
              />
            </div>
            <div>
              <SearchableSelect label="Years of Experience" value={data.guideExperience}
                onChange={(guideExperience) => update({ guideExperience })}
                options={[{ value: "", label: "Select range" }, { value: "0-2", label: "0 - 2 years" },
                  { value: "3-5", label: "3 - 5 years" }, { value: "5+", label: "5+ years" }]} />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium mb-2">Areas of Expertise</label>
              <div className="flex flex-wrap gap-2">
                {EXPERTISE_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => toggleExpertise(option)}
                    className={`inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                      data.guideExpertise?.includes(option)
                        ? "border-primary bg-primary text-primary-contrast"
                        : "border-border bg-bg text-fg hover:bg-border/50"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            {isNigeria && <SearchableSelect label="Business Type *" value={data.businessType}
              onChange={(businessType) => update({ businessType })}
              options={[{ value: "", label: "Select business type" }, ...BUSINESS_TYPES]} />}
            <div>
              <Input
              label={isSaudi ? "Commercial Registration (CR) Number *" : "Registration Number *"}
              value={data.rcNumber}
              onChange={(e) => update({ rcNumber: isNigeria ? e.target.value.replace(/[^0-9]/g, "") : e.target.value })}
              placeholder={isSaudi ? "e.g. 1010123456" : "e.g. 1234567"}
              type="text"
              inputMode={isNigeria ? "numeric" : undefined}
              pattern={isNigeria ? "[0-9]*" : undefined}
              maxLength={200}
              aria-describedby={isNigeria ? "registration-number-help" : undefined}
              />
              {isNigeria && <p id="registration-number-help" className="text-sm text-fg/60">
                Enter digits only, without RC, BN or another prefix. Select the business type shown on your CAC certificate.
                {data.rcNumber && !/^[0-9]+$/.test(data.rcNumber) &&
                  " Your saved number uses the previous format. Enter digits only when updating it."}
              </p>}
            </div>
            <Input
              label={`Company Name *`}
              value={data.companyName}
              onChange={(e) => update({ companyName: e.target.value })}
              placeholder="e.g. UfitGo Travels Ltd"
            />
            <Input
              label="Trading Name"
              value={data.tradingName}
              onChange={(e) => update({ tradingName: e.target.value })}
              placeholder="Public-facing name"
            />
           
            <Input
              label="Year Established"
              value={data.yearEstablished}
              onChange={(e) => update({ yearEstablished: e.target.value.replace(/[^0-9]/g, "") })}
              placeholder="e.g. 2015"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
            />
            <AddressInput value={data.officeAddress} country={data.country} state={data.state}
              onChange={(officeAddress) => update({ officeAddress })} />

            {/* Tour Operator specific */}
            {data.partnerType === "tour-operator"&& (
              <>
                <fieldset className="sm:col-span-2">
                  <legend className="block text-sm font-medium mb-2">Service type <span className="font-normal text-gray-500">(select all that apply)</span></legend>
                  <div className="flex flex-wrap gap-4">
                    {(["hajj", "umrah"] as const).map((service) => (
                      <label key={service} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={data.serviceTypes.includes(service)}
                          onChange={(event) => update({ serviceTypes: event.target.checked
                            ? [...data.serviceTypes, service] : data.serviceTypes.filter((item) => item !== service) })} />
                        {service === "hajj" ? "Hajj" : "Umrah"}
                      </label>
                    ))}
                  </div>
                </fieldset>
                {isNigeria && (
                  <section aria-labelledby="licence-relationship-heading" className="sm:col-span-2 rounded-2xl border border-border bg-bg p-4 sm:p-5 space-y-4">
                    <div>
                      <h3 id="licence-relationship-heading" className="font-semibold">Your licence or licensed partner</h3>
                      <p className="mt-1 text-sm text-fg/60">Does your business hold its own NAHCON licence, or do you work with a licensed operator?</p>
                    </div>
                    <SearchableSelect label="How does your business operate? *" value={data.licenceRelationship}
                      options={[{ value: "", label: "Choose an option" }, { value: "direct", label: "We hold our own NAHCON licence" },
                        { value: "affiliate", label: "We work with a licensed operator" }]}
                      onChange={(value) => {
                        if (value === "" || value === "direct" || value === "affiliate") update({ licenceRelationship: value })
                      }} />
                    {data.licenceRelationship === "direct" && <div className="grid gap-4 sm:grid-cols-2 [&>div]:mb-0">
                      <Input label="Your NAHCON Licence Number *"
                      value={data.nahconLicense} maxLength={200} placeholder="As shown on your licence"
                      onChange={(event) => update({ nahconLicense: event.target.value })} />
                      <Input label="Your Licence Expiry Date *" type="date" value={data.nahconLicenceExpiry}
                        onChange={(event) => update({ nahconLicenceExpiry: event.target.value })} />
                    </div>}
                    {data.licenceRelationship === "affiliate" && <>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Input label="Licensed Partner's Company Name *" value={data.principalName} maxLength={200}
                          placeholder="Company name on their licence"
                          onChange={(event) => update({ principalName: event.target.value })} />
                        <Input label="Partner's NAHCON Licence Number *" value={data.principalLicence} maxLength={200}
                          placeholder="Partner's licence reference"
                          onChange={(event) => update({ principalLicence: event.target.value })} />
                        <Input label="Partner's Licence Expiry Date *" type="date" value={data.principalLicenceExpiry}
                          onChange={(event) => update({ principalLicenceExpiry: event.target.value })} />
                      </div>
                      <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-fg/80 space-y-2">
                        <p>Enter your licensed partner's licence number and expiry date. If you have a licence copy or partnership letter, you can upload it later, but these uploads are optional.</p>
                        <p>We'll independently check your partner's licence and confirm your affiliation before approval. Your business will be identified as an affiliate, not a direct licence holder.
                          Use your own business details in the registration section above.</p>
                      </div>
                    </>}
                    {data.licenceRelationship === "direct" && <p className="text-sm text-fg/60">
                      We'll independently check your licence details before approval. You can upload a licence or approval document later if you have one; this upload is optional.
                    </p>}
                    {licenceExpiry && licenceExpiry < todayDate &&
                      <p role="status" className="text-sm text-amber-700">This expiry date is in the past. You can save your draft, but we'll need to confirm current authorisation before approval.</p>}
                    {!data.licenceRelationship && <p className="text-sm text-fg/60">
                      Choose the option that fits your business to continue. Any licence details you've already saved will be kept.
                    </p>}
                  </section>
                )}
                {!isSaudi && !isNigeria && (
                  <Input
                    label="NAHCON License Number *"
                    value={data.nahconLicense}
                    onChange={(e) => update({ nahconLicense: e.target.value })}
                    placeholder="e.g. NAHCON/2024/001"
                  />
                )}
                <div>
                  <SearchableSelect label="Pilgrims Per Year (Capacity)" value={data.capacity}
                    onChange={(capacity) => update({ capacity })}
                    options={[{ value: "", label: "Select range" }, { value: "1-50", label: "1 - 50" },
                      { value: "50-200", label: "50 - 200" }, { value: "200+", label: "200+" }]} />
                </div>
              </>
            )}

            {/* Transport specific */}
            {data.partnerType === "transport" && (
              <>
                <Input
                  label="Transport Union Registration Number"
                  value={data.transportReg}
                  onChange={(e) => update({ transportReg: e.target.value })}
                  placeholder="e.g. NURTW/001"
                />
                <div>
                  <SearchableSelect label="Fleet Size" value={data.fleetSize}
                    onChange={(fleetSize) => update({ fleetSize })}
                    options={[{ value: "", label: "Select size" }, { value: "1-5", label: "1 - 5 Vehicles" },
                      { value: "6-20", label: "6 - 20 Vehicles" }, { value: "20+", label: "20+ Vehicles" }]} />
                </div>
              </>
            )}

            {/* SIM Seller specific */}
            {data.partnerType === "sim-seller" && (
              <>
                <Input
                  label="Telecom Agency Permit"
                  value={data.telecomPermit}
                  onChange={(e) => update({ telecomPermit: e.target.value })}
                  placeholder="Permit ID"
                />
                <Input
                  label="Supported Networks"
                  value={data.supportedNetworks}
                  onChange={(e) => update({ supportedNetworks: e.target.value })}
                  placeholder="e.g. STC, Mobily, Zain"
                />
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
