"use client"

import { useEffect, useMemo, useState } from "react"
import { Input } from "../../common/Input"
import { Button } from "../../common/Button"
import { usePackages } from "../../../hooks/usePackages.js"
import { classificationChanged, getClassificationError, mapFormPayloadToApiPayload, requiresSeasonYear } from "../../../utils/packageMapper.js"
import { packagesService } from "../../../api/services/packages.service.js"
import { AccommodationFields } from "./AccommodationFields.jsx"
import { PackageReview } from "./PackageReview.jsx"
import { calculatePaymentSplit, findPaymentSplit } from "../../../utils/paymentSplit.js"
import { applyPackageTemplate } from "../../../utils/applyPackageTemplate.js"

const INCLUSIONS_LIST = [
  { key: "visa", label: "Visa Processing" },
  { key: "flight", label: "Return Flight Ticket" },
  { key: "meals", label: "Full Board Meals" },
  { key: "ziyarah", label: "Ziyarah Tours" },
  { key: "hotel", label: "Hotel Accommodation" },
  { key: "transfers", label: "Airport Transfers" },
]

export const PackageForm = ({ initialData, onSubmit, onCancel }) => {
  const [dateError, setDateError] = useState("")
  const [generating, setGenerating] = useState(false)
  const [classificationError, setClassificationError] = useState("")
  const [reviewRequired, setReviewRequired] = useState(false)
  const [templates, setTemplates] = useState(null)
  const [templatesError, setTemplatesError] = useState("")
  const [policies, setPolicies] = useState([])
  const [policiesError, setPoliciesError] = useState("")
  const [reviewing, setReviewing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [splitEdited, setSplitEdited] = useState(false)
  const [selectedSplit, setSelectedSplit] = useState(() => initialData?.installmentsEnabled
    ? initialData.installmentSplitPercent ?? findPaymentSplit(
      Number((initialData.isGroupPackage ?? true) ? initialData.prices?.adult : initialData.prices?.individual),
      Number(initialData.installments?.firstDeposit),
      Number(initialData.installments?.balance),
    ) : null)

  const {
    packageTypes = [],
    serviceLevels = [],
    availableExtensions = [],
    metadataLoading,
    suggestPackageContent,
  } = usePackages()

  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    priceOnRequest: initialData?.priceOnRequest ?? false,
    description: initialData?.description || "",
    itinerary: initialData?.itinerary || "",
    accommodation: initialData?.accommodation || "",
    accommodationDetails: initialData?.accommodationDetails || [],
    servicesDisclosure: initialData?.servicesDisclosure || "",
    priceBasis: initialData?.priceBasis || "",
    exclusions: initialData?.exclusions || "",
    requiredDocuments: initialData?.requiredDocuments || "",
    childPolicy: initialData?.childPolicy || "",
    bookingCloseDate: initialData?.bookingCloseDate || "",
    operatorPolicyVersionId: initialData?.operatorPolicyVersionId || "",
    departingFrom: initialData?.departingFrom || "",
    goingTo: initialData?.goingTo || "",

    packageType: initialData?.packageType || "",
    season: initialData?.season ?? null,
    seasonYear: initialData?.seasonYear ?? "",
    serviceLevel: initialData?.serviceLevel || "standard",
    variantLabel: initialData?.variantLabel || "",

    isGroupPackage: initialData?.isGroupPackage ?? true,

    prices: {
      adult: initialData?.prices?.adult || "",
      child: initialData?.prices?.child || "",
      individual: initialData?.prices?.individual || "",
    },

    departureDate: initialData?.departureDate || "",
    expectedDepartureStart: initialData?.expectedDepartureStart || "",
    expectedDepartureEnd: initialData?.expectedDepartureEnd || "",
    returnDate: initialData?.returnDate || "",
    duration: initialData?.duration || "",

    maxPilgrims: initialData?.maxPilgrims || "",

    installmentsEnabled: initialData?.installmentsEnabled || false,
    registrationFeeBasis: initialData?.registrationFeeBasis || "per_traveller",
    installments: {
      registrationFee: initialData?.installments?.registrationFee || "",
      firstDeposit: initialData?.installments?.firstDeposit || "",
      balance: initialData?.installments?.balance || "",
    },

    inclusions: {
      visa: initialData?.inclusions?.visa ?? false,
      flight: initialData?.inclusions?.flight ?? false,
      meals: initialData?.inclusions?.meals ?? false,
      ziyarah: initialData?.inclusions?.ziyarah ?? false,
      hotel: initialData?.inclusions?.hotel ?? false,
      transfers: initialData?.inclusions?.transfers ?? false,
    },
    otherInclusions: initialData?.otherInclusions || [],

    groupDiscountEnabled: initialData?.groupDiscountEnabled ?? false,
    groupDiscountThreshold: initialData?.groupDiscountThreshold || "",
    groupDiscountPercentage: initialData?.groupDiscountPercentage || "",
    agePricingRule: initialData?.agePricingRule ?? null,

    extensionIds: initialData?.extensionIds || [],
  })

  useEffect(() => {
    let active = true
    packagesService.getTemplates().then((value) => {
      if (!value?.standard || !value?.premium ||
        typeof value.standard.description !== "string" || typeof value.standard.itinerary !== "string" ||
        typeof value.premium.description !== "string" || typeof value.premium.itinerary !== "string") {
        throw new Error("Invalid template configuration")
      }
      if (active) setTemplates(value)
    }).catch((error) => {
      console.error("Unable to load package templates:", error)
      if (active) setTemplatesError("Templates are unavailable. You can still enter the package details manually.")
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    packagesService.getPublishedPolicies().then((items) => {
      if (!Array.isArray(items)) throw new Error("Invalid policy response")
      if (active) setPolicies(items)
    }).catch((error) => {
      console.error("Unable to load published policies:", error)
      if (active) setPoliciesError("Published policies could not be loaded. Try again before changing the assigned policy.")
    })
    return () => { active = false }
  }, [])

  const applyTemplate = (level) => {
    const template = import.meta.env.VITE_ENABLE_AGE_PRICING === "true"
      ? templates[level] : { ...templates[level], agePricingRule: undefined }
    if ((formData.description || formData.itinerary || template.registrationFeeBasis || template.installmentSplit || template.agePricingRule !== undefined) &&
      !window.confirm("Apply this template? It replaces the description and itinerary and any payment defaults configured in the template. Review the package before saving.")) return
    if (template.installmentSplit) {
      setSelectedSplit(template.installmentSplit)
      setSplitEdited(true)
    }
    setFormData((prev) => applyPackageTemplate(prev, template, level))
    setReviewRequired(true)
  }

  const handleGenerateSuggestions = async () => {
    if (!formData.name.trim()) {
      alert("Please enter a package name first.")
      return
    }
    setGenerating(true)
    try {
      const { description, itinerary } = await suggestPackageContent({
        name: formData.name,
        packageType: formData.packageType || "tour",
        serviceLevel: formData.serviceLevel || "standard",
      })

      setFormData((prev) => ({
        ...prev,
        description: description || prev.description,
        itinerary: itinerary || prev.itinerary,
      }))
      setReviewRequired(true)
    } catch (err) {
      console.error("Unexpected AI error:", err)
      alert("Could not generate suggestions. Please try again or enter the details manually.")
    } finally {
      setGenerating(false)
    }
  }

  useEffect(() => {
    const { departureDate, returnDate } = formData
    if (!departureDate || !returnDate) {
      setDateError("")
      return
    }

    const start = new Date(departureDate)
    const end = new Date(returnDate)
    if (end < start) {
      setDateError("Return date cannot be earlier than departure date")
      setFormData((p) => ({ ...p, duration: "" }))
      return
    }

    const diffDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1
    setDateError("")
    setFormData((p) => ({ ...p, duration: diffDays }))
  }, [formData.departureDate, formData.returnDate])

  const totalPrice = useMemo(() => {
    return formData.isGroupPackage
      ? Number(formData.prices.adult || 0)
      : Number(formData.prices.individual || 0)
  }, [formData.isGroupPackage, formData.prices])

  const installmentTotal =
    Number(formData.installments.firstDeposit || 0) +
    Number(formData.installments.balance || 0)

  const installmentValid = !formData.installmentsEnabled || (totalPrice > 0 &&
    Number(formData.installments.firstDeposit) > 0 && Number(formData.installments.balance) > 0 &&
    Math.round(installmentTotal * 100) === Math.round(totalPrice * 100))

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handlePriceChange = (field, value) => {
    if (selectedSplit !== null && field === (formData.isGroupPackage ? "adult" : "individual")) setSplitEdited(true)
    setFormData((prev) => {
      const activePrice = prev.isGroupPackage ? "adult" : "individual"
      const price = Number(value)
      const split = selectedSplit !== null && field === activePrice && value && Number.isFinite(price) && price > 0
        ? calculatePaymentSplit(price, selectedSplit) : null
      return {
        ...prev,
        prices: { ...prev.prices, [field]: value },
        ...(selectedSplit !== null && field === activePrice ? {
          installments: { ...prev.installments, firstDeposit: split ? String(split.firstDeposit) : "", balance: split ? String(split.balance) : "" },
        } : {}),
      }
    })
  }

  const handleInstallmentChange = (e) => {
    const { name, value } = e.target
    if (name === "firstDeposit" || name === "balance") setSelectedSplit(null)
    setFormData((prev) => ({
      ...prev,
      installments: { ...prev.installments, [name]: value },
    }))
  }

  const applyPaymentSplit = (initialPercent) => {
    const split = calculatePaymentSplit(totalPrice, initialPercent)
    setSelectedSplit(initialPercent)
    setSplitEdited(true)
    setFormData((prev) => ({
      ...prev,
      installmentsEnabled: true,
      installments: {
        ...prev.installments,
        firstDeposit: String(split.firstDeposit),
        balance: String(split.balance),
      },
    }))
  }

  const toggleInclusion = (key) => {
    setFormData((prev) => ({
      ...prev,
      inclusions: { ...prev.inclusions, [key]: !prev.inclusions[key] },
    }))
  }

  const toggleExtension = (extId) => {
    setFormData((prev) => {
      const current = prev.extensionIds
      if (current.includes(extId)) {
        return { ...prev, extensionIds: current.filter(id => id !== extId) }
      }
      return { ...prev, extensionIds: [...current, extId] }
    })
  }

  const handleSubmit = async (e, submitForReview = false) => {
    e?.preventDefault()
    if (saving) return
    if (!formData.name.trim()) {
      setReviewing(false)
      alert("Enter a package name.")
      return
    }
    if (Boolean(formData.expectedDepartureStart) !== Boolean(formData.expectedDepartureEnd) ||
      (formData.expectedDepartureStart && formData.expectedDepartureStart > formData.expectedDepartureEnd)) {
      setReviewing(false)
      alert("Provide both expected departure dates in chronological order.")
      return
    }
    if (formData.accommodationDetails.some((item) => !item.city.trim() ||
      (item.status === "confirmed" && !item.hotelName?.trim()) ||
      (item.nights && (!Number.isInteger(Number(item.nights)) || Number(item.nights) < 1 || Number(item.nights) > 365)))) {
      setReviewing(false)
      alert("Each hotel needs a city, a name if confirmed, and a valid number of nights.")
      return
    }
    if (formData.agePricingRule) {
      const { adultAge, infantAge, childDiscountPercent, infantDiscountPercent } = formData.agePricingRule
      if (!formData.departureDate || !Number.isInteger(Number(adultAge)) || !Number.isInteger(Number(infantAge)) ||
        Number(infantAge) < 1 || Number(adultAge) <= Number(infantAge) || Number(adultAge) > 18 ||
        [childDiscountPercent, infantDiscountPercent].some((value) => value !== null &&
          (value === "" || !Number.isInteger(Number(value)) || Number(value) < 0 || Number(value) > 100)) ||
        (childDiscountPercent === null && infantDiscountPercent === null) ||
        (formData.installmentsEnabled && (!selectedSplit || (initialData && !splitEdited && !initialData.installmentSplitPercent)))) {
        setReviewing(false)
        alert("Age discounts require a confirmed departure, valid age bands and percentages, and an explicitly selected installment split.")
        return
      }
    }
    const error = getClassificationError(formData, initialData, reviewRequired)
    setClassificationError(error)
    if (error || !installmentValid || dateError) {
      setReviewing(false)
      return
    }

    const payload = {
      ...formData,
      price: totalPrice > 0 ? totalPrice : null,
      duration: formData.duration ? Number(formData.duration) : null,
      maxPilgrims: Number(formData.maxPilgrims) || null,
      installments: {
        registrationFee: Number(formData.installments.registrationFee),
        firstDeposit: formData.installmentsEnabled ? Number(formData.installments.firstDeposit) : null,
        balance: formData.installmentsEnabled ? Number(formData.installments.balance) : null,
      },
      ...((!initialData || splitEdited) && formData.installmentsEnabled && selectedSplit !== null
        ? { installmentSplitPercent: selectedSplit } : {}),
      groupDiscountEnabled: formData.groupDiscountEnabled,
      groupDiscountThreshold: formData.groupDiscountEnabled ? Number(formData.groupDiscountThreshold) : null,
      groupDiscountPercentage: formData.groupDiscountEnabled ? Number(formData.groupDiscountPercentage) : null,
      agePricingRule: import.meta.env.VITE_ENABLE_AGE_PRICING === "true"
        ? formData.agePricingRule ? {
          adultAge: Number(formData.agePricingRule.adultAge),
          infantAge: Number(formData.agePricingRule.infantAge),
          childDiscountPercent: formData.agePricingRule.childDiscountPercent === null ? null : Number(formData.agePricingRule.childDiscountPercent),
          infantDiscountPercent: formData.agePricingRule.infantDiscountPercent === null ? null : Number(formData.agePricingRule.infantDiscountPercent),
        } : null
        : undefined,
      extensionIds: formData.extensionIds,
    }

    setSaving(true)
    try {
      await onSubmit(mapFormPayloadToApiPayload(payload, initialData), submitForReview)
    } finally {
      setSaving(false)
    }
  }

  if (reviewing) return <PackageReview form={formData} price={totalPrice} policies={policies} extensions={availableExtensions}
    onEdit={() => setReviewing(false)} onSave={() => void handleSubmit()} onSubmitReview={() => void handleSubmit(null, true)}
    canSubmit={initialData?.status !== "active"} saving={saving} isEdit={Boolean(initialData)} />

  return (
    <>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-3 gap-6 pb-32">
        <div className="xl:col-span-2 space-y-6">
          <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-6">Package Details</h2>

            <Input
              label="Package Name *"
              placeholder="e.g Luxury Hajj Experience 2026"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
            />



            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-fg mb-2">Package Type</label>
                <select
                  value={formData.packageType}
                  onChange={(e) => {
                    setClassificationError("")
                    setFormData((prev) => ({ ...prev, packageType: e.target.value, season: null, seasonYear: "" }))
                  }}
                  disabled={metadataLoading}
                  required
                  className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-fg"
                >
                  <option value="">Select Package Type</option>
                  {packageTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-fg mb-2">Service Level</label>
                <select
                  value={formData.serviceLevel}
                  onChange={(e) => setFormData((prev) => ({ ...prev, serviceLevel: e.target.value }))}
                  disabled={metadataLoading}
                  className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-fg"
                >
                  <option value="">Select Service Level</option>
                  {serviceLevels.map((level) => (
                    <option key={level.value} value={level.value}>
                      {level.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="block text-sm font-medium text-fg mt-4">
              Option name (optional)
              <input
                value={formData.variantLabel}
                maxLength={60}
                onChange={(e) => setFormData((prev) => ({ ...prev, variantLabel: e.target.value }))}
                placeholder="e.g. VIP Single, or Gold"
                className="mt-2 w-full bg-bg border border-border rounded-xl px-4 py-3 text-fg"
              />
              <span className="mt-1 block text-xs font-normal text-fg/60">
                Names this package within its trip. Travellers see packages for the same departure together and choose by this name. Leave blank if it is your only option.
              </span>
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              {formData.packageType === "umrah" && (
                <label className="block text-sm font-medium text-fg">
                  Selling season
                  <select
                    aria-label="Selling season"
                    value={formData.season || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, season: e.target.value || null, seasonYear: "" }))}
                    className="mt-2 w-full bg-bg border border-border rounded-xl px-4 py-3"
                  >
                    <option value="">General Umrah (no special season)</option>
                    <option value="ramadan">Ramadan Umrah</option>
                  </select>
                </label>
              )}
              {requiresSeasonYear(formData) && (
                <Input
                  label="Selling season year"
                  aria-label="Selling season year"
                  name="seasonYear"
                  type="number"
                  min="2000"
                  max="2200"
                  step="1"
                  placeholder="Select the confirmed year"
                  value={formData.seasonYear}
                  onChange={handleChange}
                  required={reviewRequired || classificationChanged(formData, initialData)}
                />
              )}
            </div>
            {initialData && requiresSeasonYear(formData) && !formData.seasonYear && (
              <p className="text-amber-600 text-sm my-3" role="status">
                Legacy package: selling season year is unclassified. Unrelated edits can be saved,
                but changing its category or season requires a confirmed year.
              </p>
            )}
            {reviewRequired && (
              <p className="text-amber-600 text-sm my-3" role="status">
                Review suggested content and confirm the package type, season and selling year before saving.
                Templates and AI suggestions do not classify packages or supply a year.
              </p>
            )}
            {classificationError && <p className="text-red-500 text-sm my-3" role="alert">{classificationError}</p>}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <Input label="Departure City" name="departingFrom" value={formData.departingFrom} onChange={handleChange} placeholder="e.g. Kano" />
              <Input label="Destination" name="goingTo" value={formData.goingTo} onChange={handleChange} placeholder="e.g. Jeddah" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <Input label="Departure Date" name="departureDate" type="date" value={formData.departureDate} onChange={handleChange} />
              <Input label="Return Date" name="returnDate" type="date" value={formData.returnDate} onChange={handleChange} />
            </div>
            <p className="text-sm text-fg/60 mt-4">If departure is not confirmed, optionally provide an expected range. It is not a confirmed travel date.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
              <Input label="Expected departure from" name="expectedDepartureStart" type="date" value={formData.expectedDepartureStart} onChange={handleChange} />
              <Input label="Expected departure to" name="expectedDepartureEnd" type="date" value={formData.expectedDepartureEnd} onChange={handleChange} />
            </div>

            {dateError && <p className="text-red-500 text-sm mt-2">{dateError}</p>}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <Input label="Duration (Days)" name="duration" type="number" min="1" value={formData.duration} onChange={handleChange} readOnly={!!formData.departureDate && !!formData.returnDate} />
              <Input label="Maximum Pilgrims" name="maxPilgrims" type="number" value={formData.maxPilgrims} onChange={handleChange} placeholder="e.g 50" />
            </div>

            <div className="mt-6">
              <p className="text-sm font-medium text-fg">Use an admin template</p>
              <p className="mt-1 text-xs text-fg/60">Review the wording and confirm all details for this journey. Templates do not publish or use AI.</p>
              {templatesError && <p role="status" className="mt-2 text-sm text-red-500">{templatesError}</p>}
              {templates && !templates.standard.description && !templates.standard.itinerary && !templates.premium.description && !templates.premium.itinerary && (
                <p role="status" className="mt-2 text-sm text-fg/60">Templates have not yet been configured by an admin.</p>
              )}
              <div className="mt-3 flex gap-2">
                {["standard", "premium"].map((level) => (
                  <button key={level} type="button" onClick={() => applyTemplate(level)}
                    disabled={!templates || (!templates[level].description && !templates[level].itinerary)}
                    className="rounded-xl border border-border px-4 py-2 text-sm capitalize disabled:opacity-50">
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {/* AI CTA – Perfect spot: right after name */}
            <div className="my-6 flex justify-center">
              <button
                type="button"
                onClick={handleGenerateSuggestions}
                disabled={!formData.name.trim() || generating || metadataLoading}
                className="px-8 py-3 bg-primary text-white font-medium rounded-xl hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3 transition shadow-lg"
              >
                {generating ? (
                  <>
                    <span className="animate-pulse">Generating...</span>
                  </>
                ) : (
                  <>
                    <span>✨</span> Generate Description & Itinerary with AI
                  </>
                )}
              </button>
            </div>

            <div className="mt-6">
              <label className="block text-sm font-medium text-fg mb-2">Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="A compelling overview of your package..."
                rows={5}
                className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-fg resize-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
          </section>

          <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-4 flex items-center gap-2">
              Itinerary Highlights
            </h2>
            <textarea
              name="itinerary"
              value={formData.itinerary}
              onChange={handleChange}
              rows={8}
              placeholder="Day 1: Arrival in Jeddah...\nDay 2: Umrah rituals...\nDay 3: Ziyarah in Madinah..."
              className="w-full rounded-xl bg-bg border border-border px-4 py-3 text-sm text-fg resize-none focus:ring-2 focus:ring-primary/50"
            />
            <p className="text-xs text-fg/60 mt-2">Quick summary. Full detailed itinerary can be added later.</p>
          </section>
          <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-2">Details for travellers</h2>
            <p className="text-sm text-fg/60 mb-4">Provide confirmed details, or explicitly state if they are not yet confirmed. Do not promise child-specific rates until supported at checkout.</p>
            <AccommodationFields value={formData.accommodationDetails} onChange={(accommodationDetails) => setFormData((prev) => ({ ...prev, accommodationDetails }))} />
            {[
              ["accommodation", "Accommodation and room sharing", "For example: expected 4–5-star hotel, not yet confirmed"],
              ["servicesDisclosure", "Service details", "For visa, flight, meals, transport and guide: included, excluded or not confirmed"],
              ["priceBasis", "Price basis and mandatory fees", "Per person, sharing basis and required extra fees"],
              ["exclusions", "Exclusions", "Services and charges not included"],
              ["requiredDocuments", "Required documents", "List required and conditional documents"],
              ["childPolicy", "Child and infant policy", "Whether children are accepted and relevant conditions"],
            ].map(([name, label, placeholder]) => (
              <label key={name} className="block text-sm font-medium text-fg mb-4">
                {label}
                <textarea name={name} value={formData[name]} onChange={handleChange} placeholder={placeholder} rows={3}
                  className="mt-2 w-full rounded-xl bg-bg border border-border px-4 py-3 text-sm text-fg" />
              </label>
            ))}
            <Input label="Booking close date (optional)" name="bookingCloseDate" type="date" value={formData.bookingCloseDate} onChange={handleChange} />
            <label className="block text-sm font-medium text-fg mt-4">
              Cancellation and refund policy
              <select name="operatorPolicyVersionId" value={formData.operatorPolicyVersionId} onChange={handleChange} disabled={!!policiesError}
                className="mt-2 w-full bg-bg border border-border rounded-xl px-4 py-3 text-fg">
                <option value="">No policy assigned</option>
                {formData.operatorPolicyVersionId && !policies.some((policy) => policy.id === formData.operatorPolicyVersionId) && (
                  <option value={formData.operatorPolicyVersionId}>Current policy unavailable</option>
                )}
                {policies.map((policy) => <option key={policy.id} value={policy.id}>{policy.title} (v{policy.version})</option>)}
              </select>
            </label>
            {policiesError ? <p role="status" className="mt-2 text-sm text-red-500">{policiesError}</p> :
              <p className="mt-2 text-xs text-fg/60">A published operator policy is required for activation. Contact an admin if none is available.</p>}
          </section>
        </div>



        {/* RIGHT COLUMN - Pricing, Installments, Inclusions */}
        <div className="space-y-6">
          {/* Pricing */}
          <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-4">Pricing</h2>

            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-fg">Group Package?</span>
              <input
                type="checkbox"
                checked={formData.isGroupPackage}
                onChange={() => {
                  setSelectedSplit(null)
                  setFormData((p) => ({ ...p, isGroupPackage: !p.isGroupPackage }))
                }}
                className="w-5 h-5 accent-primary"
              />
            </div>

            {formData.isGroupPackage ? (
              <>
                <Input
                  label="Price per Adult (₦)"
                  type="number"
                  step="0.01"
                  value={formData.prices.adult}
                  onChange={(e) => handlePriceChange("adult", e.target.value)}
                  placeholder="e.g 1000000"
                />
                <p className="text-sm text-fg/60">Child-specific pricing is not currently supported at checkout. The price above applies per person.</p>
              </>
            ) : (
              <Input
                label="Price per Person (₦)"
                type="number"
                step="0.01"
                value={formData.prices.individual}
                onChange={(e) => handlePriceChange("individual", e.target.value)}
                placeholder="e.g 1200000"
              />
            )}
          </section>

          {/* Payment plan */}
          <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-1">Payment plan</h2>
            <p className="text-sm text-fg/60 mb-5">Registration fees are separate from the package cost. Installment splits apply only to the package price.</p>

            <Input
              label="Registration Fee (₦) - optional"
              name="registrationFee"
              type="number"
              value={formData.installments.registrationFee}
              onChange={handleInstallmentChange}
              placeholder="Leave empty if not applicable"
            />
            {Number(formData.installments.registrationFee) > 0 && <label className="mb-4 block text-sm font-semibold text-fg/75">
              Registration fee charged
              <select name="registrationFeeBasis" value={formData.registrationFeeBasis} onChange={handleChange} className="input-field mt-2">
                <option value="per_traveller">Per traveller</option>
                <option value="per_booking">Once per booking</option>
              </select>
              <span className="mt-1 block text-xs font-normal text-fg/60">Per traveller includes every traveller, including infants. The fee is paid in full.</span>
            </label>}

            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-sm font-medium text-fg">Allow initial payment and final balance?</span>
                <p className="mt-1 text-xs text-fg/60">Turn off for full package payment.</p>
              </div>
              <button
                type="button"
                onClick={() => setFormData((p) => ({ ...p, installmentsEnabled: !p.installmentsEnabled }))}
                className={`relative w-12 h-6 rounded-full transition ${formData.installmentsEnabled ? "bg-primary" : "bg-border"}`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${formData.installmentsEnabled ? "translate-x-6" : ""}`}
                />
              </button>
            </div>

            {formData.installmentsEnabled && (
              <div className="space-y-3">
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div><p className="text-sm font-semibold text-fg">Choose a split</p><p className="mt-1 text-xs text-fg/60">Package cost: ₦{totalPrice.toLocaleString()}. The selected percentage also applies to tier prices.</p></div>
                    <div className="flex flex-wrap gap-2">
                      {[{ label: "50 / 50", value: 50 }, { label: "30 / 70", value: 30 }, { label: "60 / 40", value: 60 }, { label: "70 / 30", value: 70 }].map((split) => <button key={split.value} type="button" onClick={() => applyPaymentSplit(split.value)} disabled={!totalPrice} aria-pressed={selectedSplit === split.value} className={`rounded-lg border border-primary/25 px-3 py-2 text-xs font-bold text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50 ${selectedSplit === split.value ? "bg-primary/15 ring-2 ring-primary" : "bg-card"}`}>{split.label}</button>)}
                    </div>
                    {selectedSplit === null && Number(formData.installments.firstDeposit) > 0 && Number(formData.installments.balance) > 0 && (
                      <p className="text-xs text-fg/60">Existing custom split. Choose a preset before changing the package price.</p>
                    )}
                  </div>
                </div>
                <Input
                  label="Initial Payment (₦)"
                  name="firstDeposit"
                  type="number"
                  step="0.01"
                  value={formData.installments.firstDeposit}
                  onChange={handleInstallmentChange}
                  readOnly
                  placeholder="e.g 300000"
                />
                <Input
                  label="Balance (₦)"
                  name="balance"
                  type="number"
                  step="0.01"
                  value={formData.installments.balance}
                  onChange={handleInstallmentChange}
                  readOnly
                  placeholder="e.g 600000"
                />
                {!installmentValid && totalPrice > 0 && (
                  <p className="text-sm text-red-500">
                    Choose a split with two positive payments that add up to ₦{totalPrice.toLocaleString()}.
                  </p>
                )}
              </div>
            )}
          </section>

          {import.meta.env.VITE_ENABLE_AGE_PRICING === "true" && <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-2">Child and infant discounts</h2>
            <p className="text-sm text-fg/70 mb-4">Optional. Ages are calculated on the confirmed departure date and verified against passports. Registration fees are not discounted.</p>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(formData.agePricingRule)}
              onChange={(event) => setFormData((previous) => ({ ...previous, agePricingRule: event.target.checked
                ? { adultAge: 12, infantAge: 2, childDiscountPercent: null, infantDiscountPercent: null } : null }))} />
              Enable age discounts</label>
            {formData.agePricingRule && <div className="space-y-3 mt-4">
              <Input label="Adult age starts at" type="number" min="2" max="18" value={formData.agePricingRule.adultAge}
                onChange={(event) => setFormData(previous => ({ ...previous, agePricingRule: { ...previous.agePricingRule, adultAge: event.target.value } }))} />
              <Input label="Infant age ends before" type="number" min="1" max="17" value={formData.agePricingRule.infantAge}
                onChange={(event) => setFormData(previous => ({ ...previous, agePricingRule: { ...previous.agePricingRule, infantAge: event.target.value } }))} />
              {["childDiscountPercent", "infantDiscountPercent"].map((key) => <div key={key}>
                <label className="flex items-center gap-2"><input type="checkbox" checked={formData.agePricingRule[key] !== null}
                  onChange={(event) => setFormData(previous => ({ ...previous, agePricingRule: { ...previous.agePricingRule, [key]: event.target.checked ? "" : null } }))} />
                  Offer {key === "childDiscountPercent" ? "child" : "infant"} discount</label>
                {formData.agePricingRule[key] !== null && <Input label="Discount percentage" type="number" min="0" max="100"
                  value={formData.agePricingRule[key]}
                  onChange={(event) => setFormData(previous => ({ ...previous, agePricingRule: { ...previous.agePricingRule, [key]: event.target.value } }))} />}
              </div>)}
            </div>}
          </section>}

          {/* Group Volume Discounts */}
          <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-4">Group Volume Discounts</h2>

            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-fg">Enable Group Discounts?</span>
              <button
                type="button"
                onClick={() => setFormData((p) => ({ ...p, groupDiscountEnabled: !p.groupDiscountEnabled }))}
                className={`relative w-12 h-6 rounded-full transition ${formData.groupDiscountEnabled ? "bg-primary" : "bg-border"}`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform ${formData.groupDiscountEnabled ? "translate-x-6" : ""}`}
                />
              </button>
            </div>

            {formData.groupDiscountEnabled && (
              <div className="space-y-3">
                <Input
                  label="Minimum Pilgrims (Threshold)"
                  name="groupDiscountThreshold"
                  type="number"
                  value={formData.groupDiscountThreshold}
                  onChange={handleChange}
                  placeholder="e.g 5"
                />
                <Input
                  label="Discount Percentage (%)"
                  name="groupDiscountPercentage"
                  type="number"
                  value={formData.groupDiscountPercentage}
                  onChange={handleChange}
                  placeholder="e.g 10"
                />
              </div>
            )}
          </section>

          {/* Add-ons / Extensions */}
          <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-4">Add-ons (Optional)</h2>
            <p className="text-sm text-fg/60 mb-4">Select optional add-ons users can purchase with this package.</p>
            {availableExtensions.length === 0 ? (
              <p className="text-sm text-fg/50 italic">No add-ons available.</p>
            ) : (
              <div className="space-y-3">
                {availableExtensions.map((ext) => (
                  <button
                    type="button"
                    key={ext.id}
                    onClick={() => toggleExtension(ext.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition ${formData.extensionIds.includes(ext.id)
                      ? "bg-primary/10 border-primary text-primary"
                      : "border-border text-fg/70"
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center transition ${formData.extensionIds.includes(ext.id)
                          ? "bg-primary border-primary text-white"
                          : "border-border"
                          }`}
                      >
                        {formData.extensionIds.includes(ext.id) && "✓"}
                      </div>
                      <span>{ext.name}</span>
                    </div>
                    <span className="font-semibold text-sm">₦{Number(ext.price).toLocaleString()}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Inclusions */}
          <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-fg mb-4">Inclusions</h2>
            <p className="mb-3 text-sm text-fg/60">Select only confirmed inclusions. Unselected items are not assumed to be excluded; clarify each service in Service details.</p>
            <div className="space-y-3">
              {INCLUSIONS_LIST.map((item) => (
                <button
                  type="button"
                  key={item.key}
                  onClick={() => toggleInclusion(item.key)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition ${formData.inclusions[item.key]
                    ? "bg-primary/10 border-primary text-primary"
                    : "border-border text-fg/70"
                    }`}
                >
                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition ${formData.inclusions[item.key]
                      ? "bg-primary border-primary text-white"
                      : "border-border"
                      }`}
                  >
                    {formData.inclusions[item.key] && "✓"}
                  </div>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </form>

      {/* FIXED FOOTER */}
      <div className="fixed bottom-0 right-0 w-full md:w-[calc(100%-16rem)] bg-card border-t border-border px-6 py-4 flex justify-between items-center z-20">
        <span className="font-semibold text-lg">
          {totalPrice > 0 ? `Total: ₦${totalPrice.toLocaleString()}` : "Price not set"}
        </span>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-5 py-2 rounded-lg border border-border text-fg hover:bg-border/50 transition"
          >
            Cancel
          </button>
          <Button
            type="submit"
            disabled={!installmentValid || saving}
            onClick={handleSubmit}
          >
            {saving ? "Saving..." : initialData ? "Update Package" : "Save Draft"}
          </Button>
          <Button type="button" variant="secondary" onClick={() => setReviewing(true)}>
            Review details
          </Button>
        </div>
      </div>
    </>
  )
}