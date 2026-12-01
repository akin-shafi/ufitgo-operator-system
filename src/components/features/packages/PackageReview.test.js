import assert from "node:assert/strict"
import test from "node:test"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createServer } from "vite"

test("review labels tentative details and does not publish directly", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" })
  try {
    const { PackageReview } = await server.ssrLoadModule("/src/components/features/packages/PackageReview.jsx")
    const form = {
      name: "Journey", packageType: "umrah", serviceLevel: "standard",
      description: "", itinerary: "", accommodation: "", servicesDisclosure: "",
      exclusions: "", requiredDocuments: "", childPolicy: "", priceBasis: "",
      departureDate: "", expectedDepartureStart: "2027-05-20", expectedDepartureEnd: "2027-05-30",
      accommodationDetails: [{ city: "Makkah", status: "unconfirmed", expectedStandard: "4-5 star" }],
      inclusions: {}, otherInclusions: [], extensionIds: [], installments: { registrationFee: "1000" },
      installmentsEnabled: false, groupDiscountEnabled: false, operatorPolicyVersionId: "",
    }
    const html = renderToStaticMarkup(React.createElement(PackageReview, {
      form, price: 10000, policies: [], extensions: [], onEdit() {}, onSave() {}, onSubmitReview() {}, canSubmit: true, saving: false, isEdit: false,
    }))
    assert.match(html, /2027-05-20 to 2027-05-30 \(expected, not confirmed\)/)
    assert.match(html, /expected standard 4-5 star \(not confirmed\)/)
    assert.match(html, /Registration fee per traveller/)
    assert.match(html, /Publication checklist/)
    assert.match(html, /These details are required for publication/)
    assert.match(html, /Save draft/)
    assert.match(html, /Save and submit for review/)
    assert.doesNotMatch(html, />Publish</)
  } finally {
    await server.close()
  }
})

test("review checklist distinguishes price on request and lists missing disclosures", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" })
  try {
    const { getReviewMissing } = await server.ssrLoadModule("/src/components/features/packages/PackageReview.jsx")
    const form = { name: "Journey", description: "Overview", itinerary: "Unconfirmed", accommodation: "Unconfirmed",
      servicesDisclosure: "Unconfirmed", priceBasis: "Per person", exclusions: "None", requiredDocuments: "Passport",
      childPolicy: "Unconfirmed", duration: 10, maxPilgrims: 20, operatorPolicyVersionId: "policy", priceOnRequest: true }
    assert.deepEqual(getReviewMissing(form, 0), [])
    assert.deepEqual(getReviewMissing({ ...form, priceOnRequest: false, childPolicy: " " }, 0), ["Child and infant policy", "Price or price on request"])
  } finally {
    await server.close()
  }
})
