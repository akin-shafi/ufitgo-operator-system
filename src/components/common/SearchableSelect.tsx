import { useEffect, useId, useRef, useState } from "react"
import { Check, ChevronDown } from "lucide-react"
import { FieldLabel } from "./FieldLabel"

export type SelectOption = { value: string; label: string }

type SearchableSelectProps = {
  label: string
  value: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  id?: string
}

export function SearchableSelect({
  label, value, options, onChange, placeholder = "Select an option", disabled = false, id,
}: SearchableSelectProps) {
  const generatedId = useId()
  const inputId = id || generatedId
  const listId = `${inputId}-options`
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [searching, setSearching] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const list = useRef<HTMLUListElement>(null)
  const selected = options.find((option) => option.value === value)
  const filtered = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()))
  const expanded = open && !disabled
  const activeOption = filtered[activeIndex]

  useEffect(() => {
    if (expanded) list.current?.children[activeIndex]?.scrollIntoView?.({ block: "nearest" })
  }, [activeIndex, expanded, query])

  useEffect(() => {
    if (disabled) { setOpen(false); setQuery("") }
  }, [disabled])

  useEffect(() => {
    setActiveIndex((index) => Math.max(0, Math.min(index, filtered.length - 1)))
  }, [filtered.length])

  const showOptions = () => {
    setQuery("")
    setSearching(false)
    const index = options.findIndex((option) => option.value === value)
    setActiveIndex(Math.max(0, index))
    setOpen(true)
  }

  const choose = (option: SelectOption) => {
    onChange(option.value)
    setOpen(false)
    setQuery("")
  }

  return (
    <div className="relative min-w-0">
      <label htmlFor={inputId} className="block text-sm font-medium mb-1.5"><FieldLabel label={label} /></label>
      <div className="relative">
        <input id={inputId} role="combobox" aria-autocomplete="list" aria-expanded={expanded}
          aria-controls={listId} aria-activedescendant={expanded && activeOption ? `${listId}-${activeIndex}` : undefined}
          autoComplete="off" disabled={disabled} placeholder={expanded ? "Type to search..." : placeholder}
          value={expanded && searching ? query : selected?.label ?? value}
          onFocus={showOptions}
          onFocusCapture={(event) => event.currentTarget.select()}
          onClick={() => { if (!open) showOptions() }}
          onBlur={() => { setOpen(false); setQuery("") }}
          onChange={(event) => { setQuery(event.target.value); setSearching(true); setActiveIndex(0); setOpen(true) }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault()
              if (!expanded) showOptions()
              else setActiveIndex((index) => Math.max(0, Math.min(filtered.length - 1, index + (event.key === "ArrowDown" ? 1 : -1))))
            } else if (event.key === "Enter" && expanded) {
              event.preventDefault()
              if (activeOption) choose(activeOption)
            } else if (event.key === "Escape" && expanded) {
              event.preventDefault()
              event.stopPropagation()
              setOpen(false)
              setQuery("")
            }
          }}
          className="w-full bg-bg border border-border rounded-xl pl-4 pr-10 py-3 text-fg focus:ring-2 focus:ring-primary focus:outline-none transition-all disabled:cursor-not-allowed disabled:opacity-50" />
        <ChevronDown aria-hidden="true" className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 transition-transform ${expanded ? "rotate-180" : ""}`} />
      </div>
      {expanded && (
        <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-border bg-bg shadow-lg">
          <ul ref={list} id={listId} role="listbox" aria-label={label} className="max-h-60 overflow-y-auto p-1">
            {filtered.map((option, index) => (
              <li key={option.value} id={`${listId}-${index}`} role="option" aria-selected={option.value === value}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(option)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm ${index === activeIndex ? "bg-primary text-white" : "text-fg"}`}>
                <span>{option.label}</span>
                {option.value === value && <Check aria-hidden="true" className="h-4 w-4 shrink-0" />}
              </li>
            ))}
          </ul>
          {filtered.length === 0 && <p role="status" className="px-4 py-3 text-sm text-fg/60">No options found.</p>}
        </div>
      )}
    </div>
  )
}
