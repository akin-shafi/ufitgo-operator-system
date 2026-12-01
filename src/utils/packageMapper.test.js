import assert from "node:assert/strict"
import test from "node:test"
import {
  getClassificationError,
  mapApiPackageToFormInitialData,
  mapFormPayloadToApiPayload,
} from "./packageMapper.js"

const hajj = { packageType: "hajj", season: null, seasonYear: "" }
const ramadan = { packageType: "umrah", season: "ramadan", seasonYear: "" }
const general = { packageType: "umrah", season: null, seasonYear: "" }

test("new Hajj and Ramadan require a human-confirmed selling year", () => {
  for (const data of [hajj, ramadan]) {
    assert.match(getClassificationError(data), /Select the selling season year/)
    assert.equal(getClassificationError({ ...data, seasonYear: "2027" }), "")
    assert.equal(mapFormPayloadToApiPayload({ ...data, seasonYear: "2027" }).seasonYear, 2027)
  }
  assert.equal(getClassificationError(general), "")
})

test("legacy unrelated edits omit all classification fields", () => {
  const initial = mapApiPackageToFormInitialData({ type: "hajj", season: null, seasonYear: null })
  assert.equal(getClassificationError(initial, initial), "")
  const payload = mapFormPayloadToApiPayload({ ...initial, name: "Renamed" }, initial)
  for (const key of ["type", "season", "seasonYear"]) assert.equal(Object.hasOwn(payload, key), false)
})

test("AI review requires missing year even on legacy seasonal edits", () => {
  assert.match(getClassificationError(hajj, hajj, true), /Select the selling season year/)
  assert.match(getClassificationError(ramadan, ramadan, true), /Select the selling season year/)
})

test("reclassification requires year; returning to ordinary Umrah clears stale fields", () => {
  assert.match(getClassificationError(hajj, general), /Select the selling season year/)
  assert.match(getClassificationError(ramadan, general), /Select the selling season year/)
  const payload = mapFormPayloadToApiPayload({ ...general, seasonYear: "2027" }, ramadan)
  assert.equal(payload.type, "umrah")
  assert.equal(payload.season, null)
  assert.equal(payload.seasonYear, null)
})

test("Ramadan is only Umrah, year range is inclusive and integer-only", () => {
  assert.match(getClassificationError({ ...hajj, season: "ramadan", seasonYear: 2027 }), /only valid for Umrah/)
  for (const year of [1999, 2201, 2027.5, "unknown"]) {
    assert.match(getClassificationError({ ...hajj, seasonYear: year }), /whole number/)
  }
  for (const year of [2000, 2200]) assert.equal(getClassificationError({ ...hajj, seasonYear: year }), "")
})

test("titles and dates never infer classification; undated packages remain undated", () => {
  const data = mapApiPackageToFormInitialData({ type: "umrah", title: "Ramadan Hajj 2029", departureDate: "2028-03-01" })
  assert.equal(data.season, null)
  assert.equal(data.seasonYear, "")
  const payload = mapFormPayloadToApiPayload({ ...hajj, seasonYear: 2027 })
  assert.equal(payload.departureDate, null)
  assert.equal(payload.returnDate, null)
})

test("itinerary and journey locations survive form mapping", () => {
  const initial = mapApiPackageToFormInitialData({ type: "umrah", itinerary: "Day 1: Arrival", departingFrom: "Kano", goingTo: "Jeddah" })
  const payload = mapFormPayloadToApiPayload(initial, initial)
  assert.equal(payload.itinerary, "Day 1: Arrival")
  assert.equal(payload.departingFrom, "Kano")
  assert.equal(payload.goingTo, "Jeddah")
})

test("editing preserves inclusions not represented by operator checkboxes", () => {
  const initial = mapApiPackageToFormInitialData({ type: "umrah", inclusions: ["visa", "Breakfast"] })
  const payload = mapFormPayloadToApiPayload(initial, initial)
  assert.deepEqual(payload.inclusions, ["visa", "Breakfast"])
})

test("customer details and policy survive form mapping", () => {
  const fields = { accommodation: "Not confirmed", servicesDisclosure: "Visa included", priceBasis: "Per person",
    exclusions: "Meals", requiredDocuments: "Passport", childPolicy: "Same price", bookingCloseDate: "2027-01-02",
    operatorPolicyVersionId: "policy-id" }
  const initial = mapApiPackageToFormInitialData({ type: "umrah", ...fields })
  const payload = mapFormPayloadToApiPayload(initial)
  for (const [key, value] of Object.entries(fields)) assert.equal(payload[key], value)
  assert.equal(Object.hasOwn(mapFormPayloadToApiPayload(initial, initial), "operatorPolicyVersionId"), false)
})

test("structured hotels survive edits and optional fields can be cleared", () => {
  const initial = mapApiPackageToFormInitialData({ type: "umrah", accommodation: "More details",
    accommodationDetails: [{ city: "Makkah", status: "confirmed", hotelName: "Hotel", nights: 3, roomSharing: "Quad" },
      { city: "Madinah", status: "unconfirmed" }] })
  const payload = mapFormPayloadToApiPayload(initial, initial)
  assert.equal(payload.accommodation, "More details")
  assert.deepEqual(payload.accommodationDetails, initial.accommodationDetails)
  const changed = mapFormPayloadToApiPayload({ ...initial, accommodationDetails: [{ city: "Makkah", status: "unconfirmed", nights: "" }] }, initial)
  assert.deepEqual(changed.accommodationDetails, [{ city: "Makkah", status: "unconfirmed" }])
})

test("expected departure dates round-trip separately from the confirmed date", () => {
  const initial = mapApiPackageToFormInitialData({ type: "umrah", departureDate: null,
    expectedDepartureStart: "2027-05-20", expectedDepartureEnd: "2027-05-30" })
  const payload = mapFormPayloadToApiPayload(initial, initial)
  assert.equal(payload.departureDate, null)
  assert.equal(payload.expectedDepartureStart, "2027-05-20")
  assert.equal(payload.expectedDepartureEnd, "2027-05-30")
})

test("registration fee remains separate from installments", () => {
  const payload = mapFormPayloadToApiPayload({
    ...general, installmentsEnabled: false,
    installments: { registrationFee: 20000, firstDeposit: null, balance: null },
  })

  assert.equal(payload.registrationFeeEnabled, true)
  assert.equal(payload.registrationFeeAmount, 20000)
  assert.equal(payload.registrationFeeBasis, "per_traveller")
  const initial = mapApiPackageToFormInitialData({ type: "umrah", registrationFeeBasis: "per_booking", registrationFeeAmount: 20000 })
  assert.equal(mapFormPayloadToApiPayload(initial, initial).registrationFeeBasis, "per_booking")
  assert.equal(payload.installmentEligible, false)
  assert.equal(payload.initialDeposit, null)
})

test("configured split survives mapping without changing untouched legacy plans", () => {
  const initial = mapApiPackageToFormInitialData({ type: "umrah", installmentEligible: true,
    installmentSplitPercent: 60, initialDeposit: 600, finalBalance: 400 })
  assert.equal(initial.installmentSplitPercent, 60)
  assert.equal(mapFormPayloadToApiPayload({ ...initial, installmentSplitPercent: undefined }, initial).installmentSplitPercent, undefined)
  assert.equal(mapFormPayloadToApiPayload({ ...initial, installmentSplitPercent: 60 }, initial).installmentSplitPercent, 60)
})

test("age discount rules survive package mapping and can be disabled", () => {
  const rule = { adultAge: 12, infantAge: 2, childDiscountPercent: 25, infantDiscountPercent: null }
  const initial = mapApiPackageToFormInitialData({ type: "umrah", agePricingRule: rule })
  assert.deepEqual(initial.agePricingRule, rule)
  assert.deepEqual(mapFormPayloadToApiPayload(initial, initial).agePricingRule, rule)
  assert.equal(mapFormPayloadToApiPayload({ ...initial, agePricingRule: null }, initial).agePricingRule, null)
})
