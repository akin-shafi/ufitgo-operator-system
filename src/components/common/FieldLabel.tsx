export function FieldLabel({ label }: { label: string }) {
  const required = label.trimEnd().endsWith("*")
  return required ? (
    <>{label.trimEnd().slice(0, -1).trimEnd()} <span className="text-red-500">*</span></>
  ) : <>{label}</>
}
