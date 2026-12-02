import { useId } from "react"
import { FileText, Upload } from "lucide-react"

type FilePickerProps = {
  label: string
  file: File | null
  accept: string
  helpText: string
  disabled?: boolean
  onChange: (file: File | null) => void
}

export function FilePicker({ label, file, accept, helpText, disabled = false, onChange }: FilePickerProps) {
  const id = useId()
  return (
    <div className="min-w-0 space-y-2">
      <span id={`${id}-label`} className="block text-sm font-semibold text-fg/75">{label}</span>
      <label htmlFor={id}
        className={`flex min-w-0 flex-col gap-3 rounded-xl border border-dashed border-border bg-bg p-4 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 sm:flex-row sm:items-center ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-primary"}`}>
        <input id={id} type="file" accept={accept} disabled={disabled}
          aria-labelledby={`${id}-label`} aria-describedby={`${id}-help`}
          className="sr-only"
          onChange={(event) => {
            if (event.target.files?.length) onChange(event.target.files[0])
          }} />
        <span className="flex min-w-0 flex-1 items-center gap-3">
          <FileText aria-hidden="true" className="h-6 w-6 shrink-0 text-primary" />
          <span className="min-w-0">
            <span role="status" className="block break-all text-sm font-medium">{file ? file.name : "No document selected"}</span>
            <span className="block text-xs text-fg/60">{file ? "Ready to upload" : "Select a document from your device"}</span>
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast">
          <Upload aria-hidden="true" className="h-4 w-4" />
          {file ? "Change file" : "Choose file"}
        </span>
      </label>
      <p id={`${id}-help`} className="text-xs text-fg/60">{helpText}</p>
    </div>
  )
}
