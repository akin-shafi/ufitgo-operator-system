import { calculatePaymentSplit } from "./paymentSplit.js"

export function applyPackageTemplate(form, template, level) {
  const price = Number(form.isGroupPackage ? form.prices.adult : form.prices.individual)
  const split = template.installmentSplit && price > 0 ? calculatePaymentSplit(price, template.installmentSplit) : null
  return {
    ...form, description: template.description, itinerary: template.itinerary, serviceLevel: level,
    ...(template.registrationFeeBasis ? { registrationFeeBasis: template.registrationFeeBasis } : {}),
    ...(template.agePricingRule !== undefined ? { agePricingRule: template.agePricingRule } : {}),
    ...(template.installmentSplit ? {
      installmentsEnabled: true,
      installments: { ...form.installments, firstDeposit: split ? String(split.firstDeposit) : "", balance: split ? String(split.balance) : "" },
    } : {}),
  }
}
