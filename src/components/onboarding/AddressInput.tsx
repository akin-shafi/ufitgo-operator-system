import { useEffect, useRef, useState } from "react"
import { apiClient } from "../../api/client.js"

type Prediction = { place_id: string; description: string }
type Props = { value: string; country: string; state: string; onChange: (value: string) => void }

export function AddressInput({ value, country, state, onChange }: Props) {
  const [results, setResults] = useState<Prediction[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState("")
  const [searched, setSearched] = useState(false)
  const [focused, setFocused] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const selected = useRef("")
  const countryCode = country === "Nigeria" ? "ng" : country === "Saudi Arabia" ? "sa" : ""

  useEffect(() => {
    const query = value.trim()
    setResults([]); setError(""); setSearched(false); setActiveIndex(-1)
    if (!focused || !countryCode || query.length < 3 || query === selected.current) {
      setSearching(false)
      return
    }
    let active = true
    const controller = new AbortController()
    setSearching(true)
    const timer = window.setTimeout(async () => {
      try {
        const data = await apiClient.get("/operator/onboarding/location/autocomplete", {
          params: { input: query.slice(0, 200), country: countryCode, ...(state ? { region: state } : {}) }, signal: controller.signal,
        })
        if (data?.status !== "OK" || !Array.isArray(data.predictions)) throw new Error("Address suggestions are unavailable. You can enter the address manually.")
        if (active) {
          setResults(data.predictions.filter((item: Prediction) =>
            typeof item?.description === "string" && item.description.length <= 200 &&
            typeof item?.place_id === "string").slice(0, 6))
          setSearched(true)
        }
      } catch {
        if (active) setError("Address suggestions are unavailable. You can enter the address manually.")
      } finally {
        if (active) setSearching(false)
      }
    }, 500)
    return () => { active = false; window.clearTimeout(timer); controller.abort() }
  }, [value, countryCode, state, focused])

  const choose = (item: Prediction) => {
    selected.current = item.description
    setResults([]); setError(""); setSearched(false); setActiveIndex(-1)
    onChange(item.description)
  }

  return <div className="sm:col-span-2">
    <label htmlFor="onboarding-office-address" className="block text-sm font-medium mb-1.5">
      Office Address <span className="text-red-500">*</span>
    </label>
    <input id="onboarding-office-address" value={value} autoComplete="off" maxLength={200}
      role="combobox" aria-autocomplete="list" aria-expanded={results.length > 0}
      aria-controls="onboarding-address-suggestions"
      aria-activedescendant={activeIndex >= 0 ? `onboarding-address-option-${activeIndex}` : undefined}
      onChange={(event) => { selected.current = ""; onChange(event.target.value) }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown" && results.length) { event.preventDefault(); setActiveIndex((index) => Math.min(index + 1, results.length - 1)) }
        if (event.key === "ArrowUp" && results.length) { event.preventDefault(); setActiveIndex((index) => Math.max(index - 1, 0)) }
        if (event.key === "Enter" && activeIndex >= 0 && results[activeIndex]) { event.preventDefault(); choose(results[activeIndex]) }
        if (event.key === "Escape") { setResults([]); setActiveIndex(-1) }
      }}
      placeholder="Start typing your office address"
      className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-fg focus:ring-2 focus:ring-primary focus:outline-none transition-all" />
    {searching && <p role="status" className="mt-2 text-sm text-gray-600">Searching addresses...</p>}
    {error && <p role="status" className="mt-2 text-sm text-gray-600">{error}</p>}
    {searched && results.length === 0 && !error && <p role="status" className="mt-2 text-sm text-gray-600">No close matches found. Try the street name without the house number, add the town or area, or enter the full address manually.</p>}
    {results.length > 0 && <p className="mt-2 text-sm text-gray-600">Suggestions may identify only the street. Check the house number and full address before saving.</p>}
    {!countryCode && <p className="mt-2 text-sm text-gray-600">Enter your address manually for this country.</p>}
    <ul id="onboarding-address-suggestions" role="listbox" className="mt-1">
      {results.map((item, index) => <li id={`onboarding-address-option-${index}`} key={item.place_id}
        role="option" aria-selected={index === activeIndex}
        className="cursor-pointer rounded-lg border border-border p-3 text-left text-sm hover:bg-gray-50"
        onMouseDown={(event) => event.preventDefault()} onClick={() => choose(item)}>{item.description}</li>)}
    </ul>
  </div>
}
