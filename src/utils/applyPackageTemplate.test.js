import test from "node:test"
import assert from "node:assert/strict"
import { applyPackageTemplate } from "./applyPackageTemplate.js"

test("legacy text-only templates do not change payment settings", () => {
  const form = { prices: { adult: 1000 }, isGroupPackage: true, registrationFeeBasis: "per_traveller",
    installmentsEnabled: true, installments: { registrationFee: "100", firstDeposit: "400", balance: "600" } }
  const result = applyPackageTemplate(form, { description: "Description", itinerary: "Itinerary" }, "standard")
  assert.equal(result.registrationFeeBasis, "per_traveller")
  assert.deepEqual(result.installments, form.installments)
})

test("optional payment defaults apply only to the price and leave the fee amount intact", () => {
  const form = { prices: { adult: 1001.25 }, isGroupPackage: true, registrationFeeBasis: "per_traveller",
    installmentsEnabled: false, installments: { registrationFee: "100", firstDeposit: "", balance: "" } }
  const template = { description: "Description", itinerary: "Itinerary", registrationFeeBasis: "per_booking", installmentSplit: 60 }
  const result = applyPackageTemplate(form, template, "premium")
  assert.equal(result.registrationFeeBasis, "per_booking")
  assert.equal(result.installmentsEnabled, true)
  assert.deepEqual(result.installments, { registrationFee: "100", firstDeposit: "601", balance: "400.25" })
  const withoutPrice = applyPackageTemplate({ ...form, prices: { adult: "" } }, template, "premium")
  assert.deepEqual(withoutPrice.installments, { registrationFee: "100", firstDeposit: "", balance: "" })
})

test("age defaults can be applied or disabled without assuming a departure date", () => {
  const form = { prices: { adult: 1000 }, isGroupPackage: true, departureDate: "", agePricingRule: null }
  const rule = { adultAge: 12, infantAge: 2, childDiscountPercent: 20, infantDiscountPercent: null }
  const result = applyPackageTemplate(form, { description: "", itinerary: "", agePricingRule: rule }, "standard")
  assert.deepEqual(result.agePricingRule, rule)
  assert.equal(result.departureDate, "")
  assert.equal(applyPackageTemplate(result, { description: "", itinerary: "", agePricingRule: null }, "standard").agePricingRule, null)
})
