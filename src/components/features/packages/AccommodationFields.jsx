export function AccommodationFields({ value, onChange }) {
  const update = (index, key, next) => onChange(value.map((item, i) => i === index ? { ...item, [key]: next } : item))
  return (
    <div className="space-y-3">
      <p className="text-sm text-fg/60">Optional structured hotel details. Leave uncertain arrangements unconfirmed.</p>
      {value.map((item, index) => (
        <div key={index} className="space-y-2 rounded-xl border border-border p-3">
          <input aria-label="City" placeholder="City" value={item.city} onChange={(e) => update(index, "city", e.target.value)} className="w-full rounded-lg border border-border bg-bg p-2" />
          <select aria-label="Hotel status" value={item.status} onChange={(e) => update(index, "status", e.target.value)} className="w-full rounded-lg border border-border bg-bg p-2">
            <option value="unconfirmed">Hotel not confirmed</option>
            <option value="confirmed">Hotel confirmed</option>
          </select>
          <input aria-label="Hotel name" placeholder="Hotel name" value={item.hotelName || ""} onChange={(e) => update(index, "hotelName", e.target.value)} className="w-full rounded-lg border border-border bg-bg p-2" />
          <input aria-label="Expected hotel standard" placeholder="Expected standard, e.g. 4–5-star (not confirmed)" value={item.expectedStandard || ""} onChange={(e) => update(index, "expectedStandard", e.target.value)} className="w-full rounded-lg border border-border bg-bg p-2" maxLength={100} />
          <input aria-label="Number of nights" placeholder="Nights (optional)" type="number" min="1" max="365" value={item.nights ?? ""} onChange={(e) => update(index, "nights", e.target.value)} className="w-full rounded-lg border border-border bg-bg p-2" />
          <input aria-label="Room sharing" placeholder="Room sharing (optional)" value={item.roomSharing || ""} onChange={(e) => update(index, "roomSharing", e.target.value)} className="w-full rounded-lg border border-border bg-bg p-2" />
          <input aria-label="Substitution terms" placeholder="Substitution terms (optional)" value={item.substitution || ""} onChange={(e) => update(index, "substitution", e.target.value)} className="w-full rounded-lg border border-border bg-bg p-2" />
          <button type="button" className="text-sm text-red-600" onClick={() => onChange(value.filter((_, i) => i !== index))}>Remove hotel</button>
        </div>
      ))}
      <button type="button" disabled={value.length >= 10} onClick={() => onChange([...value, { city: "", status: "unconfirmed" }])} className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50">Add hotel</button>
    </div>
  )
}
