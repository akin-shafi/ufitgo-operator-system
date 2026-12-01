const money = (value) => value === "" || value == null ? "Not set" : `₦${Number(value).toLocaleString("en-NG")}`

export function getReviewMissing(form, price) {
  const fields = [
    ["Package title", form.name], ["Description", form.description],
    ["Itinerary or confirmation status", form.itinerary], ["Accommodation or confirmation status", form.accommodation],
    ["Service details", form.servicesDisclosure], ["Price basis and mandatory fees", form.priceBasis],
    ["Exclusions", form.exclusions], ["Required documents", form.requiredDocuments],
    ["Child and infant policy", form.childPolicy],
  ]
  const missing = fields.filter(([, value]) => !value?.trim()).map(([label]) => label)
  if (!form.priceOnRequest && !(price > 0)) missing.push("Price or price on request")
  if (!(Number(form.duration) > 0)) missing.push("Duration")
  if (!(Number(form.maxPilgrims) > 0)) missing.push("Capacity")
  if (!form.operatorPolicyVersionId) missing.push("Published cancellation and refund policy")
  return missing
}

export function PackageReview({ form, price, policies, extensions, onEdit, onSave, onSubmitReview, canSubmit, saving, isEdit }) {
  const policy = policies.find((item) => item.id === form.operatorPolicyVersionId)
  const missing = getReviewMissing(form, price)
  const inclusions = [
    ...Object.entries(form.inclusions).filter(([, enabled]) => enabled).map(([name]) => name),
    ...form.otherInclusions,
  ]
  const departure = form.departureDate
    ? `${form.departureDate} (confirmed)`
    : form.expectedDepartureStart && form.expectedDepartureEnd
      ? `${form.expectedDepartureStart} to ${form.expectedDepartureEnd} (expected, not confirmed)`
      : "Not confirmed"
  const sections = [
    ["Package", [
      ["Name", form.name], ["Type", form.packageType], ["Season", form.season || "Not specified"],
      ["Season year", form.seasonYear || "Not specified"], ["Service level", form.serviceLevel],
      ["Description", form.description], ["Itinerary", form.itinerary],
    ]],
    ["Journey", [
      ["Departure", departure], ["Return", form.returnDate || "Not confirmed"],
      ["From", form.departingFrom || "Not confirmed"], ["Destination", form.goingTo || "Not confirmed"],
      ["Duration", form.duration ? `${form.duration} days` : "Not set"],
      ["Capacity", form.maxPilgrims || "Not set"], ["Booking closes", form.bookingCloseDate || "Not set"],
    ]],
    ["Traveller information", [
      ["Accommodation", form.accommodation], ["Service details", form.servicesDisclosure],
      ["Inclusions", inclusions.join(", ") || "Not specified"], ["Exclusions", form.exclusions],
      ["Required documents", form.requiredDocuments], ["Child and infant policy", form.childPolicy],
      ["Optional add-ons", form.extensionIds.length ? form.extensionIds.map((id) => extensions.find((extension) => extension.id === id)?.name || `Add-on #${id}`).join(", ") : "None selected"],
      ["Cancellation policy", policy ? `${policy.title} (v${policy.version})` : form.operatorPolicyVersionId ? "Assigned policy unavailable; verify before publication" : "Not selected"],
    ]],
    ["Price and payment", [
      ["Package price per traveller", form.priceOnRequest ? "Price on request" : price > 0 ? money(price) : "Not set"],
      ["Price basis", form.priceBasis],
      [form.registrationFeeBasis === "per_booking" ? "Registration fee per booking" : "Registration fee per traveller", Number(form.installments.registrationFee) > 0 ? money(form.installments.registrationFee) : "None"],
      ["Payment", form.installmentsEnabled ? "Installments" : "Full payment"],
      ...(form.installmentsEnabled ? [["Initial deposit per traveller", money(form.installments.firstDeposit)], ["Final balance per traveller", money(form.installments.balance)]] : []),
      ["Group discount", form.groupDiscountEnabled ? `${form.groupDiscountPercentage}% for ${form.groupDiscountThreshold} or more travellers` : "Not enabled"],
      ["Age discounts", form.agePricingRule ? `Adult ${form.agePricingRule.adultAge}+, infant under ${form.agePricingRule.infantAge}; child ${form.agePricingRule.childDiscountPercent === null ? "not offered" : `${form.agePricingRule.childDiscountPercent}%`}, infant ${form.agePricingRule.infantDiscountPercent === null ? "not offered" : `${form.agePricingRule.infantDiscountPercent}%`}` : "Not enabled"],
    ]],
  ]
  return <div className="space-y-5 pb-8">
    <div><h2 className="text-2xl font-bold text-fg">Review package details</h2>
      <p className="mt-2 text-sm text-fg/70">Check the details and any unconfirmed information. Submitting sends the saved package to admin for review; it will not be published until approved.</p>
    </div>
    <section className="rounded-2xl border border-border bg-card p-6">
      <h3 className="text-lg font-semibold text-fg">Publication checklist</h3>
      {missing.length ? <><p className="mt-2 text-sm text-fg/70">These details are required for publication. You can still save a draft.</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-fg">{missing.map((item) => <li key={item}>{item}</li>)}</ul></> :
        <p className="mt-2 text-sm text-fg/70">Required fields are present. Publication checks, including policy validity, are performed by the server.</p>}
      {form.operatorPolicyVersionId && !policy && <p className="mt-2 text-sm text-fg/70">The assigned policy could not be verified in this review. Check it before publication.</p>}
    </section>
    {sections.map(([title, rows]) => <section key={title} className="rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-semibold text-fg">{title}</h3>
        <button type="button" onClick={onEdit} className="text-sm font-semibold text-primary">Edit details</button></div>
      <dl className="mt-4 grid gap-3">{rows.map(([label, value]) => <div key={label}>
        <dt className="text-xs font-semibold uppercase text-fg/60">{label}</dt>
        <dd className="mt-1 whitespace-pre-wrap text-sm text-fg">{value || "Not provided"}</dd>
      </div>)}</dl>
      {title === "Traveller information" && form.accommodationDetails.map((hotel, index) => <p key={index} className="mt-3 text-sm text-fg">
        {hotel.city || "City not set"}: {hotel.status === "confirmed" ? hotel.hotelName || "Hotel name missing" : "Hotel not confirmed"}
        {hotel.expectedStandard ? `; expected standard ${hotel.expectedStandard} (not confirmed)` : ""}
        {hotel.nights ? `; ${hotel.nights} nights` : ""}{hotel.roomSharing ? `; sharing: ${hotel.roomSharing}` : ""}{hotel.substitution ? `; substitution: ${hotel.substitution}` : ""}
      </p>)}
    </section>)}
    <div className="flex flex-wrap gap-3"><button type="button" onClick={onEdit} className="btn-secondary">Back to edit</button>
      <button type="button" disabled={saving} onClick={onSave} className="btn-secondary">{saving ? "Saving..." : isEdit ? "Save changes" : "Save draft"}</button>
      {canSubmit && <button type="button" disabled={saving || missing.length > 0} onClick={onSubmitReview} className="btn-primary">Save and submit for review</button>}</div>
  </div>
}
