import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, mkdir, rm } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { join } from "node:path"
import { build } from "esbuild"
import { JSDOM } from "jsdom"

const root = fileURLToPath(new URL("../", import.meta.url))
let temporaryDirectory
let dom
let React
let createRoot
let components
let act

before(async () => {
  const cache = join(root, "node_modules/.cache")
  await mkdir(cache, { recursive: true })
  temporaryDirectory = await mkdtemp(join(cache, "onboarding-test-"))
  const output = join(temporaryDirectory, "components.mjs")
  await build({
    stdin: {
      contents: `
        export { SearchableSelect } from "./src/components/common/SearchableSelect";
        export { Input } from "./src/components/common/Input";
        export { OnboardingLayout } from "./src/components/onboarding/OnboardingLayout";
        export { StepCompanyInfo } from "./src/components/onboarding/StepCompanyInfo";
        export { StepDirectorInfo } from "./src/components/onboarding/StepDirectorInfo";
        export { AddressInput } from "./src/components/onboarding/AddressInput";
        export { StepEvidence } from "./src/components/onboarding/StepEvidence";
        export { initialOnboardingData, onboardingService, authService, inferContactSameAsDirector } from "./src/api/services/auth.service";
        export { AuthProvider } from "./src/context/AuthContext";
        export { SessionTimeoutManager } from "./src/components/common/SessionTimeoutManager";
        export { saveSession, readSession, sessionDeadline, SESSION_KEY, WARNING_LIMIT } from "./src/utils/browserSession";
        export { apiClient } from "./src/api/client";
        export { default as SignupScreen } from "./src/screens/Auth/SignupScreen";
        export { validateOnboardingStep } from "./src/components/onboarding/validation";
        export { cancellationService } from "./src/api/services/cancellation.service";
      `,
      resolveDir: root,
    },
    bundle: true, packages: "external", platform: "node", format: "esm", jsx: "automatic",
    define: { "import.meta.env": "{}" }, outfile: output,
  })
  dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/signup" })
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.localStorage = dom.window.localStorage
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  React = await import("react")
  act = React.act
  ;({ createRoot } = await import("react-dom/client"))
  components = await import(output)
  // Default fast, inert mocks for the two services that would otherwise reach the real (absent)
  // backend during every SignupScreen/StepEvidence render; individual tests override as needed.
  components.onboardingService.progress = async () => ({ submitted: false })
  components.cancellationService.getPolicy = async () => ({ agreedToCurrent: true, policy: { version: 1 } })
})

after(async () => {
  dom?.window.close()
  if (temporaryDirectory) await rm(temporaryDirectory, { recursive: true, force: true })
})

async function mount(element) {
  const container = document.createElement("div")
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  return {
    container,
    async render(next) { await act(async () => root.render(next)) },
    async close() { await act(async () => root.unmount()); container.remove() },
  }
}

async function focus(element) { await act(async () => element.focus()) }
async function key(element, key) {
  await act(async () => element.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true })))
}
async function type(element, value) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(element, value)
    element.dispatchEvent(new window.Event("input", { bubbles: true }))
  })
}

test("document uploads enforce exact 2MiB, allowed extensions and matching MIME before HTTP", async () => {
  const originalPost = components.apiClient.post
  let calls = 0
  components.apiClient.post = async () => { calls++; return {} }
  try {
    for (const [name, type, size] of [
      ["file.pdf", "application/pdf", 0],
      ["file.pdf", "application/pdf", 2 * 1024 * 1024 + 1],
      ["file.exe", "application/pdf", 10],
      ["file.png", "image/jpeg", 10],
      ["file.svg", "image/svg+xml", 10],
    ]) await assert.rejects(components.onboardingService.uploadEvidence("cac", { name, type, size }))
    assert.equal(calls, 0)
    for (const [name, type] of [
      ["file.pdf", "application/pdf"], ["file.JPG", "image/jpeg"],
      ["file.jpeg", "image/jpeg"], ["file.png", "image/png"],
    ]) {
      await components.onboardingService.uploadEvidence("cac", new File([new Uint8Array(2 * 1024 * 1024)], name, { type }))
    }
    assert.equal(calls, 4)
  } finally { components.apiClient.post = originalPost }
})

test("required asterisks are red in shared input and select labels only", async () => {
  const ui = await mount(React.createElement(React.Fragment, null,
    React.createElement(components.Input, { label: "Company Name *" }),
    React.createElement(components.SearchableSelect, {
      label: "Country *", value: "", options: [], onChange: () => {},
    }),
    React.createElement(components.Input, { label: "Trading Name" })))
  try {
    const labels = [...ui.container.querySelectorAll("label")]
    assert.deepEqual(labels.map((label) => label.textContent), ["Company Name *", "Country *", "Trading Name"])
    for (const label of labels.slice(0, 2)) {
      const marker = label.querySelector("span.text-red-500")
      assert.equal(marker?.textContent, "*")
    }
    assert.equal(labels[2].querySelector("span"), null)
    assert.equal(ui.container.querySelector("input").required, false)
  } finally { await ui.close() }
})

test("searchable select filters labels, selects stored values and supports clearing", async () => {
  const changes = []
  function Example() {
    const [value, setValue] = React.useState("ng")
    return React.createElement(components.SearchableSelect, {
      label: "Country", value,
      options: [{ value: "", label: "Select country" }, { value: "ng", label: "Nigeria" }, { value: "sa", label: "Saudi Arabia" }],
      onChange: (next) => { changes.push(next); setValue(next) },
    })
  }
  const ui = await mount(React.createElement(Example))
  try {
    const input = ui.container.querySelector('[role="combobox"]')
    assert.equal(input.value, "Nigeria")
    assert.equal(ui.container.querySelector("label").htmlFor, input.id)
    await focus(input)
    assert.equal(input.value, "Nigeria")
    await type(input, "SAUDI")
    assert.equal(ui.container.querySelectorAll('[role="option"]').length, 1)
    await key(input, "Enter")
    assert.deepEqual(changes, ["sa"])
    assert.equal(input.value, "Saudi Arabia")
    assert.equal(input.getAttribute("aria-expanded"), "false")
    await key(input, "ArrowDown")
    await type(input, "Select country")
    await key(input, "Enter")
    assert.deepEqual(changes, ["sa", ""])
  } finally { await ui.close() }
})

test("required-step validation covers country, partner and licence branches without requiring optional evidence", () => {
    const valid = { ...components.initialOnboardingData, partnerType: "tour-operator", country: "Nigeria",
      companyName: "Applicant Travels", officeAddress: "1 Test Street", businessType: "business-name", rcNumber: "00123",
      licenceRelationship: "direct", nahconLicense: "NAHCON/123", nahconLicenceExpiry: "2027-12-31",
      directorFirstName: "Amina", directorLastName: "Musa", directorPhone: "08012345678" }
    assert.deepEqual(components.validateOnboardingStep(valid, 3), [])
    assert.deepEqual(components.validateOnboardingStep(valid, 4), [])
    for (const field of ["country", "companyName", "officeAddress", "businessType", "rcNumber", "licenceRelationship", "nahconLicense", "nahconLicenceExpiry"]) {
      assert.ok(components.validateOnboardingStep({ ...valid, [field]: " " }, 3).some((issue) => issue.field === field), field)
    }
    for (const field of ["directorFirstName", "directorLastName", "directorPhone"]) {
      assert.ok(components.validateOnboardingStep({ ...valid, [field]: "" }, 4).some((issue) => issue.field === field), field)
    }
    const affiliate = { ...valid, licenceRelationship: "affiliate", principalName: "Principal",
      principalLicence: "NAHCON/456", principalLicenceExpiry: "2024-02-29", nahconLicense: "", nahconLicenceExpiry: "" }
    assert.deepEqual(components.validateOnboardingStep(affiliate, 3), [], "past dates warn, not block")
    for (const field of ["principalName", "principalLicence", "principalLicenceExpiry"]) {
      assert.ok(components.validateOnboardingStep({ ...affiliate, [field]: "" }, 3).some((issue) => issue.field === field), field)
    }
    for (const date of ["2026-02-29", "2026-04-31", "2026", "0000-01-01"]) {
      assert.ok(components.validateOnboardingStep({ ...valid, nahconLicenceExpiry: date }, 3).some((issue) => issue.field === "nahconLicenceExpiry"))
    }
    for (const partnerType of ["transport", "sim-seller", "tour-guide"]) {
      const data = { ...valid, partnerType, licenceRelationship: "", nahconLicense: "", nahconLicenceExpiry: "" }
      assert.deepEqual(components.validateOnboardingStep(data, 3), [])
      if (partnerType === "tour-guide") {
        assert.deepEqual(components.validateOnboardingStep({ ...data, rcNumber: "", businessType: "" }, 3), [])
        assert.deepEqual(components.validateOnboardingStep({ ...data, directorFirstName: "", directorLastName: "" }, 4), [])
      }
    }
    assert.deepEqual(components.validateOnboardingStep({ ...valid, country: "Saudi Arabia",
      businessType: "", rcNumber: "CR/123", nahconLicense: "", nahconLicenceExpiry: "" }, 3), [])
    assert.ok(components.validateOnboardingStep({ ...valid, country: "Other", nahconLicense: "" }, 3).some((issue) => issue.field === "nahconLicense"))
    assert.ok(components.validateOnboardingStep({ ...valid, yearEstablished: "2099" }, 3).some((issue) => issue.field === "yearEstablished"))
    assert.ok(components.validateOnboardingStep({ ...valid, directorWhatsApp: "080123456789" }, 4).some((issue) => issue.field === "directorWhatsApp"))
    assert.ok(components.validateOnboardingStep({ ...valid, contactPersonPhone: "080123456789" }, 4).some((issue) => issue.field === "contactPersonPhone"))
    assert.ok(components.validateOnboardingStep({ ...valid, directorPhone: "080" }, 4).some((issue) => issue.field === "directorPhone"))
  })

test("contact same-as inference is conservative and preserves legacy custom contact names", () => {
  const { inferContactSameAsDirector } = components
  const director = { directorFirstName: "Amina", directorLastName: "Musa", directorPhone: "08012345678" }
  assert.equal(inferContactSameAsDirector({ ...director, contactPersonName: "Amina Musa" }), true)
  assert.equal(inferContactSameAsDirector({ ...director, contactPersonName: "Travel Desk" }), false)
  assert.equal(inferContactSameAsDirector({
    ...director, contactPersonName: "Amina Musa", contactPersonPhone: "08099999999",
  }), false)
  assert.equal(inferContactSameAsDirector({
    ...director, contactPersonName: "Amina Musa", directorWhatsApp: "08099999999",
  }), false)
  assert.equal(inferContactSameAsDirector({
    ...director, contactPersonName: "Amina Musa", contactSameAsDirector: false,
  }), false)
  assert.equal(inferContactSameAsDirector(director), false)
})

test("director info exposes the same-as toggle and separate validated contact phone", async () => {
  const updates = []
  const data = { ...components.initialOnboardingData, partnerType: "tour-operator",
    directorFirstName: "Amina", directorLastName: "Musa", directorPhone: "08012345678" }
  const ui = await mount(React.createElement(components.StepDirectorInfo, { data, update: (value) => updates.push(value) }))
  try {
    const sameAs = [...ui.container.querySelectorAll("label")].find((label) => label.textContent.includes("Same as director"))
    assert.ok(sameAs)
    const checkbox = sameAs.querySelector('input[type="checkbox"]')
    assert.equal(checkbox.checked, false)
    await act(async () => checkbox.click())
    assert.deepEqual(updates.at(-1), { contactSameAsDirector: true })
    const phone = ui.container.querySelectorAll("input[type=tel]")[1]
    assert.ok(phone)
    await type(phone, "08099999999")
    assert.deepEqual(updates.at(-1), { contactPersonPhone: "08099999999" })
  } finally { await ui.close() }
})

  test("Continue rejects an empty licence expiry; partial drafts refill across refresh and autosave to the account", async () => {
    const { MemoryRouter } = await import("react-router-dom")
    seedSession(Date.now())
    localStorage.setItem("operator-onboarding-draft:999", JSON.stringify({ version: 3, draft: { companyName: "Another account" } }))
    const original = { currentAccount: components.onboardingService.currentAccount, getDraft: components.onboardingService.getDraft,
      saveDraft: components.onboardingService.saveDraft, listEvidence: components.onboardingService.listEvidence,
      getSettlementBanks: components.onboardingService.getSettlementBanks, getSettlementCandidate: components.onboardingService.getSettlementCandidate }
    components.onboardingService.listEvidence = async () => []
    components.onboardingService.getSettlementBanks = async () => []
    components.onboardingService.getSettlementCandidate = async () => null
    const account = { id: 1, email: "applicant@example.test", partnerType: "tour-operator",
      onboardingRestricted: true, onboardingEmailVerified: true }
    let server = { version: 3, draft: { country: "Nigeria", companyName: "Applicant Travels", businessType: "business-name",
      officeAddress: "1 Test Street", cacNumber: "00123", licenceRelationship: "direct", nahconLicense: "NAHCON/123",
      nahconLicenceExpiry: "", principalName: "Hidden Principal", principalLicence: "HIDDEN/1", principalLicenceExpiry: "2029-01-01" } }
    const saves = []
    components.onboardingService.currentAccount = async () => account
    components.onboardingService.getDraft = async () => server
    components.onboardingService.saveDraft = async (version, draft) => {
      assert.equal(version, server.version)
      saves.push(draft); server = { version: version + 1, draft }
      return server
    }
    const open = () => mount(React.createElement(MemoryRouter, { initialEntries: ["/signup"] },
      React.createElement(components.AuthProvider, null, React.createElement(components.SignupScreen))))
    const button = (ui, label) => [...ui.container.querySelectorAll("button")].find((item) => item.textContent === label)
    let ui
    try {
      ui = await open()
      assert.equal(ui.container.querySelector('input[placeholder="e.g. UfitGo Travels Ltd"]').value, "Applicant Travels")
      await act(async () => button(ui, "Continue").click())
      assert.match(ui.container.querySelector('[role="alert"]').textContent, /Your Licence Expiry Date is required/)
      assert.equal(document.activeElement, ui.container.querySelector('[role="alert"]'))
      assert.equal(ui.container.querySelector('input[placeholder="First name"]'), null)
      assert.equal(saves.length, 0)
      await type(ui.container.querySelector('input[placeholder="e.g. UfitGo Travels Ltd"]'), "Edited Before Refresh")
      const cached = JSON.parse(localStorage.getItem("operator-onboarding-draft:1"))
      assert.equal(cached.draft.companyName, "Edited Before Refresh")
      assert.equal("password" in cached.draft, false)
      await ui.close()
      ui = await open()
      assert.equal(ui.container.querySelector('input[placeholder="e.g. UfitGo Travels Ltd"]').value, "Edited Before Refresh")
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 800)) })
      assert.equal(server.draft.companyName, "Edited Before Refresh")
      assert.equal(server.draft.nahconLicenceExpiry, "", "incomplete drafts can autosave")
      assert.equal(localStorage.getItem("operator-onboarding-draft:1"), null)
      await type(ui.container.querySelector('input[type="date"]'), "2030-12-31")
      await act(async () => button(ui, "Continue").click())
      assert.ok(ui.container.querySelector('input[placeholder="First name"]'))
      await act(async () => button(ui, "Save and continue").click())
      assert.match(ui.container.querySelector('[role="alert"]').textContent, /Director First Name is required/)
      await type(ui.container.querySelector('input[placeholder="First name"]'), "Amina")
      await type(ui.container.querySelector('input[placeholder="Last name"]'), "Musa")
      await type(ui.container.querySelector('input[type="tel"]'), "08012345678")
      await act(async () => button(ui, "Save draft").click())
      await ui.close()
      ui = await open()
      await act(async () => button(ui, "Back").click())
      assert.equal(ui.container.querySelector('input[placeholder="First name"]').value, "Amina")
      assert.equal(ui.container.querySelector('input[placeholder="Last name"]').value, "Musa")
      await act(async () => button(ui, "Back").click())
      assert.equal(ui.container.querySelector('input[type="date"]').value, "2030-12-31")
      assert.equal(server.draft.principalName, "Hidden Principal")
      assert.equal(server.draft.principalLicenceExpiry, "2029-01-01")
    } finally {
      if (ui) await ui.close()
      Object.assign(components.onboardingService, original)
      localStorage.clear()
    }
  })

test("saved dropdown values restore on returning to onboarding and remain visible on focus", async () => {
  const { MemoryRouter } = await import("react-router-dom")
  seedSession(Date.now())
  const account = { id: 1, email: "applicant@example.test", partnerType: "tour-operator",
    onboardingRestricted: true, onboardingEmailVerified: true }
  const originalAccount = components.onboardingService.currentAccount
  const originalDraft = components.onboardingService.getDraft
  const originalSave = components.onboardingService.saveDraft
  const saves = []
  components.onboardingService.saveDraft = async (version, draft) => {
    saves.push({ version, draft })
    return { version: version + 1 }
  }
  components.onboardingService.currentAccount = async () => account
  components.onboardingService.getDraft = async () => ({
    version: 3, draft: { country: "Nigeria", state: "Kano", businessType: "business-name",
      capacity: "50-200", directorTitle: "Alhaji", cacNumber: "0012345", officeAddress: "1 Test Street",
      contactPersonName: "Aisha Bello",
      directorFirstName: "Musa", directorLastName: "Bello",
      licenceRelationship: "affiliate", principalName: "Principal Travels", principalLicence: "NAHCON/123",
      principalLicenceExpiry: "2027-09-30", nahconLicenceExpiry: "2027-08-31" },
  })
  const open = () => mount(React.createElement(MemoryRouter, { initialEntries: ["/signup"] },
    React.createElement(components.AuthProvider, null, React.createElement(components.SignupScreen))))
  let ui
  try {
    for (let visit = 0; visit < 2; visit++) {
      ui = await open()
      for (const [labelText, expected] of [["Country of Operation *", "Nigeria"], ["State / Region", "Kano"],
        ["Business Type *", "Business Name"], ["Pilgrims Per Year (Capacity)", "50 - 200"],
        ["How does your business operate? *", "We work with a licensed operator"]]) {
        const label = [...ui.container.querySelectorAll("label")].find((item) => item.textContent === labelText)
        const input = document.getElementById(label.htmlFor)
        assert.equal(input.value, expected)
        await focus(input)
        assert.equal(input.value, expected)
        await act(async () => input.blur())
        assert.equal(input.value, expected)
      }
      assert.equal(ui.container.querySelector('input[placeholder="Company name on their licence"]').value, "Principal Travels")
      assert.equal(ui.container.querySelector('input[placeholder="Partner\'s licence reference"]').value, "NAHCON/123")
      assert.equal(ui.container.querySelector('input[type="date"]').value, "2027-09-30")
      await type(ui.container.querySelector('input[placeholder="e.g. UfitGo Travels Ltd"]'), "Applicant Travels")
      const next = [...ui.container.querySelectorAll("button")].find((button) => button.textContent === "Continue")
      await act(async () => next.click())
      assert.equal(saves.at(-1).draft.licenceRelationship, "affiliate")
      assert.equal(saves.at(-1).draft.principalName, "Principal Travels")
      assert.equal(saves.at(-1).draft.principalLicence, "NAHCON/123")
      assert.equal(saves.at(-1).draft.principalLicenceExpiry, "2027-09-30")
      assert.equal(saves.at(-1).draft.nahconLicenceExpiry, "2027-08-31")
      assert.equal(ui.container.querySelector('input[placeholder="Full name of your contact person"]').value, "Aisha Bello")
      assert.equal(ui.container.querySelector('input[placeholder="First name"]').value, "Musa")
      assert.equal(ui.container.querySelector('input[placeholder="Last name"]').value, "Bello")
      await type(ui.container.querySelector('input[placeholder="Full name of your contact person"]'), "Musa Bello")
      await type(ui.container.querySelector('input[type="tel"]'), "08012345678")
      const saveContact = [...ui.container.querySelectorAll("button")].find((button) => button.textContent === "Save and continue")
      await act(async () => saveContact.click())
      assert.equal(saves.at(-1).draft.contactPersonName, "Musa Bello")
      assert.equal(saves.at(-1).draft.directorFirstName, "Musa")
      assert.equal(saves.at(-1).draft.directorLastName, "Bello")
      await ui.close()
      ui = null
    }
  } finally {
    if (ui) await ui.close()
    components.onboardingService.currentAccount = originalAccount
    components.onboardingService.getDraft = originalDraft
    components.onboardingService.saveDraft = originalSave
    localStorage.clear()
  }
})

test("recovery conflicts require a choice and never silently overwrite a newer account draft", async () => {
  const { MemoryRouter } = await import("react-router-dom")
  const original = { currentAccount: components.onboardingService.currentAccount, getDraft: components.onboardingService.getDraft,
    saveDraft: components.onboardingService.saveDraft }
  const account = { id: 1, email: "applicant@example.test", partnerType: "tour-operator",
    onboardingRestricted: true, onboardingEmailVerified: true }
  const saves = []
  components.onboardingService.currentAccount = async () => account
  components.onboardingService.getDraft = async () => ({ version: 8, draft: { companyName: "Newer account details" } })
  components.onboardingService.saveDraft = async (version, draft) => { saves.push({ version, draft }); return { version: 9 } }
  let ui
  try {
    for (const choice of ["Restore browser changes", "Use saved account draft"]) {
      seedSession(Date.now())
      saves.length = 0
      localStorage.setItem("operator-onboarding-draft:1", JSON.stringify({ version: 7, draft: { companyName: "Browser edits" } }))
      ui = await mount(React.createElement(MemoryRouter, null,
        React.createElement(components.AuthProvider, null, React.createElement(components.SignupScreen))))
      const buttons = () => [...ui.container.querySelectorAll("button")]
      assert.equal(buttons().find((button) => button.textContent === "Continue").disabled, true)
      assert.equal(buttons().find((button) => button.textContent === "Save draft").disabled, true)
      assert.match(ui.container.textContent, /different draft versions/)
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 800)) })
      assert.equal(saves.length, 0)
      await act(async () => buttons().find((button) => button.textContent === choice).click())
      assert.equal(ui.container.querySelector('input[placeholder="e.g. UfitGo Travels Ltd"]').value,
        choice === "Restore browser changes" ? "Browser edits" : "Newer account details")
      await act(async () => buttons().find((button) => button.textContent === "Save draft").click())
      if (choice === "Restore browser changes") {
        assert.equal(saves[0].version, 8)
        assert.equal(saves[0].draft.companyName, "Browser edits")
      } else assert.equal(saves.length, 0)
      await ui.close(); ui = null
    }
  } finally {
    if (ui) await ui.close()
    Object.assign(components.onboardingService, original)
    localStorage.clear()
  }
})

test("autosaves serialize writes, retain newer edits during a pending save, and surface failures for retry", async () => {
  const { MemoryRouter } = await import("react-router-dom")
  seedSession(Date.now())
  const original = { currentAccount: components.onboardingService.currentAccount, getDraft: components.onboardingService.getDraft,
    saveDraft: components.onboardingService.saveDraft }
  const account = { id: 1, email: "applicant@example.test", partnerType: "tour-operator",
    onboardingRestricted: true, onboardingEmailVerified: true }
  components.onboardingService.currentAccount = async () => account
  components.onboardingService.getDraft = async () => ({ version: 3, draft: {} })
  const calls = []
  let finish
  components.onboardingService.saveDraft = (version, draft) => {
    calls.push({ version, draft })
    return new Promise((resolve, reject) => { finish = { resolve, reject } })
  }
  let ui
  try {
    ui = await mount(React.createElement(MemoryRouter, null,
      React.createElement(components.AuthProvider, null, React.createElement(components.SignupScreen))))
    const company = ui.container.querySelector('input[placeholder="e.g. UfitGo Travels Ltd"]')
    await type(company, "First edit")
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 800)) })
    assert.equal(calls.length, 1)
    await type(company, "Newer edit")
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 800)) })
    assert.equal(calls.length, 1, "second save waits for the first")
    await act(async () => finish.resolve({ version: 4 }))
    assert.equal(calls.length, 2)
    assert.equal(calls[1].version, 4)
    assert.equal(calls[1].draft.companyName, "Newer edit")
    assert.equal(JSON.parse(localStorage.getItem("operator-onboarding-draft:1")).draft.companyName, "Newer edit")
    await act(async () => finish.reject(new Error("Service unavailable")))
    assert.match(ui.container.textContent, /Draft not saved to your account: Service unavailable/)
    await act(async () => [...ui.container.querySelectorAll("button")].find((button) => button.textContent === "Save draft").click())
    assert.equal(calls[2].version, 4)
    await act(async () => finish.resolve({ version: 5 }))
    assert.equal(localStorage.getItem("operator-onboarding-draft:1"), null)
    assert.match(ui.container.textContent, /Draft saved to your account/)
  } finally {
    if (ui) await ui.close()
    Object.assign(components.onboardingService, original)
    localStorage.clear()
  }
})

test("director fields use balanced rows, retain legacy context, and do not appear for guides", async () => {
  for (const partnerType of ["tour-operator", "tour-guide"]) {
    const updates = []
    const ui = await mount(React.createElement(components.StepDirectorInfo, {
      data: { ...components.initialOnboardingData, partnerType, directorName: "Musa Bello" },
      update: (fields) => updates.push(fields),
    }))
    try {
      assert.doesNotMatch(ui.container.textContent, /Director Full Name/)
      if (partnerType === "tour-guide") {
        assert.equal(ui.container.querySelector('input[placeholder="First name"]'), null)
      } else {
        assert.match(ui.container.textContent, /Previously saved name: Musa Bello/)
        const title = ui.container.querySelector('[role="combobox"]')
        const grid = title.parentElement.parentElement.parentElement
        assert.ok(grid.classList.contains("sm:grid-cols-2"))
        assert.ok(grid.classList.contains("[&>div]:mb-0"))
        assert.deepEqual([...grid.querySelectorAll("label")].map((label) => label.textContent), [
          "Director Title", "Director Phone *", "Director First Name *", "Director Last Name *",
        ])
        for (const input of grid.querySelectorAll("input")) {
          assert.ok(input.classList.contains("input-field"), "director controls share size and styling")
        }
        await type(ui.container.querySelector('input[placeholder="First name"]'), "Musa")
        await type(ui.container.querySelector('input[placeholder="Last name"]'), "Bello")
        assert.deepEqual(updates, [{ directorFirstName: "Musa" }, { directorLastName: "Bello" }])
      }
    } finally { await ui.close() }
  }
})

test("contact person name precedes WhatsApp and read-only login email is omitted for every partner type", async () => {
  for (const partnerType of ["tour-operator", "transport", "sim-seller", "tour-guide"]) {
    const updates = []
    const ui = await mount(React.createElement(components.StepDirectorInfo, {
      data: { ...components.initialOnboardingData, partnerType },
      update: (fields) => updates.push(fields),
    }))
    try {
      const labels = [...ui.container.querySelectorAll("label")].map((label) => label.textContent)
      assert.equal(labels.indexOf("Contact Person WhatsApp"), labels.indexOf("Contact Person Name") + 3)
      assert.equal(ui.container.querySelector('input[type="email"]'), null)
      assert.doesNotMatch(ui.container.textContent, /Verified login email/)
      await type(ui.container.querySelector('input[placeholder="Full name of your contact person"]'), "Aisha Bello")
      assert.deepEqual(updates.at(-1), { contactPersonName: "Aisha Bello" })
    } finally { await ui.close() }
  }
})

test("phone and WhatsApp inputs enforce country digit limits without truncating saved values", async () => {
  const cases = [
    ["Nigeria", "08012345678", 11],
    ["Saudi Arabia", "0501234567", 10],
    ["Nigeria", "+2348012345678", 13],
    ["Saudi Arabia", "2348012345678", 13],
    ["Nigeria", "+966501234567", 12],
    ["Saudi Arabia", "966501234567", 12],
    ["Other", "+441234567890123", 15],
    ["Other", "123456789012345", 15],
  ]
  for (const partnerType of ["tour-operator", "transport", "sim-seller", "tour-guide"]) {
    for (const [country, number, limit] of cases) {
      function Example() {
        const [data, setData] = React.useState({ ...components.initialOnboardingData, partnerType, country })
        return React.createElement(components.StepDirectorInfo, {
          data, update: (fields) => setData((current) => ({ ...current, ...fields })),
        })
      }
      const ui = await mount(React.createElement(Example))
      try {
        const inputs = ui.container.querySelectorAll('input[type="tel"]')
        assert.equal(inputs.length, 3)
        for (const input of inputs) {
          await type(input, number)
          assert.equal(input.value, number)
          await type(input, number + "9")
          assert.equal(input.value, number, `${partnerType}: ${country}: reject extra digit`)
          assert.match(ui.container.textContent, new RegExp(`no more than ${limit} digits`))
          await type(input, number.slice(0, -1))
          assert.doesNotMatch(ui.container.textContent, /no more than/)
          await type(input, "")
          assert.equal(input.value, "")
        }
      } finally { await ui.close() }
    }
  }
  const ui = await mount(React.createElement(components.StepDirectorInfo, {
    data: { ...components.initialOnboardingData, country: "Nigeria", directorPhone: "080123456789" },
    update: () => {},
  }))
  try {
    assert.equal(ui.container.querySelector('input[type="tel"]').value, "080123456789")
    assert.match(ui.container.textContent, /no more than 11 digits/)
  } finally { await ui.close() }
})

test("address search forwards region separately, ignores stale results and preserves manual entry", async () => {
  const originalGet = components.apiClient.get
  const calls = []
  components.apiClient.get = (url, options) => new Promise((resolve) => calls.push({ url, options, resolve }))
  function Example() {
    const [value, setValue] = React.useState("101 oba olu-iwa street")
    return React.createElement(components.AddressInput, { value, country: "Nigeria", state: "Lagos", onChange: setValue })
  }
  const ui = await mount(React.createElement(Example))
  try {
    const input = ui.container.querySelector("input")
    await focus(input)
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 550)) })
    assert.deepEqual(calls[0].options.params, { input: "101 oba olu-iwa street", country: "ng", region: "Lagos" })
    await type(input, "101 Oba Olu-Iwa Street, Ikeja")
    assert.equal(calls[0].options.signal.aborted, true)
    await act(async () => calls[0].resolve({ status: "OK", predictions: [{ description: "Unrelated street", place_id: "old" }] }))
    assert.doesNotMatch(ui.container.textContent, /Unrelated street/)
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 550)) })
    await act(async () => calls[1].resolve({ status: "OK", predictions: [] }))
    assert.equal(input.value, "101 Oba Olu-Iwa Street, Ikeja")
    assert.match(ui.container.textContent, /No close matches found/)
    assert.match(ui.container.textContent, /enter the full address manually/)
    await type(input, "Oba Olu-Iwa Street")
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 550)) })
    await act(async () => calls[2].resolve({ status: "OK", predictions: [
      { description: "Oba Olu-Iwa Street, Lagos, Nigeria", place_id: "street" },
    ] }))
    assert.match(ui.container.textContent, /Check the house number/)
    await key(input, "ArrowDown")
    await key(input, "Enter")
    assert.equal(input.value, "Oba Olu-Iwa Street, Lagos, Nigeria")
    assert.equal(ui.container.querySelector('[role="option"]'), null)
  } finally {
    await ui.close()
    components.apiClient.get = originalGet
  }
})

test("phone inputs clean pasted formatting while retaining the international prefix", async () => {
  const updates = []
  const ui = await mount(React.createElement(components.StepDirectorInfo, {
    data: { ...components.initialOnboardingData, country: "Nigeria" },
    update: (fields) => updates.push(fields),
  }))
  try {
    await type(ui.container.querySelector('input[type="tel"]'), "+234 (801) 234-5678")
    assert.deepEqual(updates.at(-1), { directorPhone: "+2348012345678" })
    await type(ui.container.querySelector('input[type="tel"]'), "080abc12345678")
    assert.deepEqual(updates.at(-1), { directorPhone: "08012345678" })
  } finally { await ui.close() }
})

test("custom document picker shows filenames, locks uploads, retains failures and resets on success", async () => {
  const { MemoryRouter } = await import("react-router-dom")
  const originals = {
    listEvidence: components.onboardingService.listEvidence,
    getSettlementCandidate: components.onboardingService.getSettlementCandidate,
    getSettlementBanks: components.onboardingService.getSettlementBanks,
    uploadEvidence: components.onboardingService.uploadEvidence,
  }
  const originalGetPolicy = components.cancellationService.getPolicy
  let resolveUpload
  let rejectUpload
  const uploads = []
  components.onboardingService.listEvidence = async () => []
  components.onboardingService.getSettlementCandidate = async () => null
  components.onboardingService.getSettlementBanks = async () => []
  components.onboardingService.uploadEvidence = (type, file) => {
    uploads.push({ type, file })
    return new Promise((resolve, reject) => { resolveUpload = resolve; rejectUpload = reject })
  }
  components.cancellationService.getPolicy = async () => ({ agreedToCurrent: true, policy: { version: 1 } })
  const ui = await mount(React.createElement(MemoryRouter, { initialEntries: ["/signup"] },
    React.createElement(components.StepEvidence)))
  try {
    let input = ui.container.querySelector('input[type="file"]')
    const button = [...ui.container.querySelectorAll("button")].find((item) => item.textContent === "Upload document")
    assert.equal(button.disabled, true)
    assert.equal(input.className, "sr-only")
    assert.equal(ui.container.querySelector(`label[for="${input.id}"]`) !== null, true)
    assert.equal(document.getElementById(input.getAttribute("aria-labelledby")).textContent, "Document file")
    await focus(input)
    assert.equal(document.activeElement, input)
    const file = new window.File(["test"], "company-registration.pdf", { type: "application/pdf" })
    Object.defineProperty(input, "files", { configurable: true, value: [file] })
    await act(async () => input.dispatchEvent(new window.Event("change", { bubbles: true })))
    assert.match(ui.container.textContent, /company-registration.pdf/)
    assert.match(ui.container.textContent, /Change file/)
    assert.equal(button.disabled, false)
    Object.defineProperty(input, "files", { configurable: true, value: [] })
    await act(async () => input.dispatchEvent(new window.Event("change", { bubbles: true })))
    assert.match(ui.container.textContent, /company-registration.pdf/, "canceling replacement preserves selection")
    await act(async () => button.click())
    assert.equal(input.disabled, true)
    assert.equal(button.disabled, true)
    assert.equal(ui.container.querySelector('[role="combobox"]').disabled, true)
    assert.deepEqual(uploads, [{ type: "cac", file }])
    await act(async () => rejectUpload(new Error("Upload failed")))
    assert.match(ui.container.textContent, /Upload failed/)
    assert.match(ui.container.textContent, /company-registration.pdf/)
    assert.equal(input.disabled, false)
    await act(async () => button.click())
    await act(async () => resolveUpload({ id: "doc1", type: "cac", uploadedAt: "2026-12-01T00:00:00Z" }))
    input = ui.container.querySelector('input[type="file"]')
    assert.equal(input.files.length, 0)
    assert.equal(button.disabled, true)
    assert.match(ui.container.textContent, /No document selected/)
    assert.match(ui.container.textContent, /Document uploaded and saved securely/)
  } finally {
    await ui.close()
    Object.assign(components.onboardingService, originals)
    components.cancellationService.getPolicy = originalGetPolicy
  }
})

test("documents copy explains upload steps and draft status without internal terminology", async () => {
  const { MemoryRouter } = await import("react-router-dom")
  const originalEvidence = components.onboardingService.listEvidence
  const originalCandidate = components.onboardingService.getSettlementCandidate
  const originalBanks = components.onboardingService.getSettlementBanks
  const originalGetPolicy = components.cancellationService.getPolicy
  components.onboardingService.listEvidence = async () => [{ id: "doc1", type: "cac", uploadedAt: "2026-12-01T00:00:00Z" }]
  components.onboardingService.getSettlementCandidate = async () => ({
    bankCode: "044", accountNumber: "0123456789", accountName: "Example Ltd", status: "pending",
  })
  components.onboardingService.getSettlementBanks = async () => [{ code: "044", name: "Access Bank" }]
  components.cancellationService.getPolicy = async () => ({ agreedToCurrent: true, policy: { version: 1 } })
  const ui = await mount(React.createElement(MemoryRouter, { initialEntries: ["/signup"] },
    React.createElement(components.StepEvidence, {
      data: { ...components.initialOnboardingData, partnerType: "tour-operator", licenceRelationship: "direct" },
    })))
  try {
    const text = ui.container.textContent
    assert.match(text, /Documents and bank details/)
    assert.match(text, /submit your application for approval/)
    assert.match(text, /Choose the document type, select a file/)
    assert.match(text, /Your company's CAC certificate/)
    assert.match(text, /Your company's NAHCON licence or approval document, if available/)
    assert.match(text, /Licence \(optional\)/)
    assert.match(text, /independently verify the licence number and expiry date/)
    assert.match(text, /Business registration \(CAC \/ CR\).*saved/)
    assert.match(text, /Saved account: Example Ltd · Access Bank/)
    assert.match(text, /10-digit account number/)
    assert.match(text, /Save bank account/)
    assert.doesNotMatch(text, /settlement|human review|publishing|Bank resolution/)
  } finally {
    await ui.close()
    components.onboardingService.listEvidence = originalEvidence
    components.cancellationService.getPolicy = originalGetPolicy
    components.onboardingService.getSettlementCandidate = originalCandidate
    components.onboardingService.getSettlementBanks = originalBanks
  }
})

test("licence relationship switches show separate fields, preserve edits and guide evidence uploads", async () => {
  const { MemoryRouter } = await import("react-router-dom")
  function Example() {
    const [data, setData] = React.useState({
      ...components.initialOnboardingData, partnerType: "tour-operator", nahconLicense: "OWN-123",
    })
    return React.createElement(React.Fragment, null,
      React.createElement(components.StepCompanyInfo, {
        data, update: (changes) => setData((current) => ({ ...current, ...changes })),
      }),
      React.createElement(components.StepEvidence, { data }))
  }
  const originalGetPolicy = components.cancellationService.getPolicy
  components.onboardingService.listEvidence = async () => []
  components.onboardingService.getSettlementCandidate = async () => null
  components.onboardingService.getSettlementBanks = async () => []
  components.cancellationService.getPolicy = async () => ({ agreedToCurrent: true, policy: { version: 1 } })
  const ui = await mount(React.createElement(MemoryRouter, { initialEntries: ["/signup"] },
    React.createElement(Example)))
  const selectRelationship = async (text) => {
    const label = [...ui.container.querySelectorAll("label")].find((item) => item.textContent === "How does your business operate? *")
    const input = document.getElementById(label.htmlFor)
    await focus(input)
    await type(input, text)
    await key(input, "Enter")
  }
  try {
    assert.equal(ui.container.querySelector('input[placeholder="As shown on your licence"]'), null)
    await selectRelationship("We hold our own")
    assert.equal(ui.container.querySelector('input[placeholder="As shown on your licence"]').value, "OWN-123")
    await type(ui.container.querySelector('input[type="date"]'), "2020-01-01")
    assert.match(ui.container.textContent, /expiry date is in the past/)
    assert.match(ui.container.textContent, /What to upload/)
    await selectRelationship("We work with")
    assert.equal(ui.container.querySelector('input[placeholder="As shown on your licence"]'), null)
    await type(ui.container.querySelector('input[placeholder="Company name on their licence"]'), "Principal Travels")
    await type(ui.container.querySelector('input[placeholder="Partner\'s licence reference"]'), "PRINCIPAL-456")
    await type(ui.container.querySelector('input[type="date"]'), "2028-12-31")
    assert.match(ui.container.textContent, /document for Principal Travels/)
    assert.match(ui.container.textContent, /You do not need to obtain their certificate/)
    assert.doesNotMatch(ui.container.textContent, /expiry date is in the past/)
    assert.match(ui.container.textContent, /dates the authorisation is valid/)
    await selectRelationship("We hold our own")
    assert.equal(ui.container.querySelector('input[placeholder="As shown on your licence"]').value, "OWN-123")
    assert.equal(ui.container.querySelector('input[type="date"]').value, "2020-01-01")
    await selectRelationship("We work with")
    assert.equal(ui.container.querySelector('input[placeholder="Partner\'s licence reference"]').value, "PRINCIPAL-456")
    assert.equal(ui.container.querySelector('input[type="date"]').value, "2028-12-31")
    const country = ui.container.querySelector("#onboarding-country")
    await focus(country)
    await type(country, "Saudi")
    await key(country, "Enter")
    assert.doesNotMatch(ui.container.textContent, /How does your business operate|What to upload/)
  } finally { await ui.close(); components.cancellationService.getPolicy = originalGetPolicy }
})

test("keyboard navigation, Escape, blur and no matches never commit search text", async () => {
  const changes = []
  const ui = await mount(React.createElement(components.SearchableSelect, {
    label: "State", value: "lagos",
    options: [{ value: "lagos", label: "Lagos" }, { value: "kano", label: "Kano" }],
    onChange: (next) => changes.push(next),
  }))
  try {
    const input = ui.container.querySelector("input")
    await focus(input)
    await key(input, "ArrowDown")
    assert.equal(document.getElementById(input.getAttribute("aria-activedescendant")).textContent, "Kano")
    await key(input, "Enter")
    assert.deepEqual(changes, ["kano"])
    await key(input, "ArrowDown")
    await type(input, "missing")
    assert.match(ui.container.textContent, /No options found/)
    await key(input, "Enter")
    assert.deepEqual(changes, ["kano"])
    await key(input, "Escape")
    assert.equal(input.value, "Lagos")
    assert.equal(input.getAttribute("aria-expanded"), "false")
    await key(input, "ArrowDown")
    await type(input, "Ka")
    await act(async () => input.blur())
    assert.equal(input.value, "Lagos")
    assert.deepEqual(changes, ["kano"])
  } finally { await ui.close() }
})

test("mouse selection and disabled/loading option changes work", async () => {
  const changes = []
  const props = { label: "Bank", value: "", options: [], disabled: true, onChange: (value) => changes.push(value) }
  const ui = await mount(React.createElement(components.SearchableSelect, props))
  try {
    assert.equal(ui.container.querySelector("input").disabled, true)
    await ui.render(React.createElement(components.SearchableSelect, {
      ...props, disabled: false, options: [{ value: "001", label: "Test Bank" }],
    }))
    const input = ui.container.querySelector("input")
    await focus(input)
    await act(async () => ui.container.querySelector('[role="option"]').click())
    assert.deepEqual(changes, ["001"])
    await key(input, "ArrowDown")
    await ui.render(React.createElement(components.SearchableSelect, { ...props, disabled: true }))
    assert.equal(input.getAttribute("aria-expanded"), "false")
    assert.equal(ui.container.querySelector('[role="listbox"]'), null)
  } finally { await ui.close() }
})

test("all onboarding dropdowns use the shared control for every partner type", async () => {
  for (const partnerType of ["tour-operator", "transport", "sim-seller", "tour-guide"]) {
    const ui = await mount(React.createElement(components.StepCompanyInfo, {
      data: { ...components.initialOnboardingData, partnerType }, update: () => {},
    }))
    try {
      assert.equal(ui.container.querySelector("select"), null)
      assert.ok(ui.container.querySelectorAll('[role="combobox"]').length >= 2)
    } finally { await ui.close() }
  }
  const director = await mount(React.createElement(components.StepDirectorInfo, {
    data: components.initialOnboardingData, update: () => {},
  }))
  try {
    assert.equal(director.container.querySelector("select"), null)
    assert.equal(director.container.querySelectorAll('[role="combobox"]').length, 1)
    assert.equal(director.container.querySelector("textarea"), null)
    assert.doesNotMatch(director.container.textContent, /Brief description of your services/)
  } finally { await director.close() }

  components.onboardingService.listEvidence = async () => []
  components.onboardingService.getSettlementCandidate = async () => null
  components.onboardingService.getSettlementBanks = async () => [{ code: "001", name: "Test Bank" }]
  const originalGetPolicy = components.cancellationService.getPolicy
  components.cancellationService.getPolicy = async () => ({ agreedToCurrent: true, policy: { version: 1 } })
  const { MemoryRouter } = await import("react-router-dom")
  const evidence = await mount(React.createElement(MemoryRouter, { initialEntries: ["/signup"] },
    React.createElement(components.StepEvidence)))
  try {
    assert.equal(evidence.container.querySelector("select"), null)
    assert.equal(evidence.container.querySelectorAll('[role="combobox"]').length, 2)
  } finally { await evidence.close(); components.cancellationService.getPolicy = originalGetPolicy }
})

test("year established accepts only digits and can be cleared", async () => {
  function Example() {
    const [data, setData] = React.useState({
      ...components.initialOnboardingData, partnerType: "tour-operator",
    })

    return React.createElement(components.StepCompanyInfo, {
      data, update: (changes) => setData((current) => ({ ...current, ...changes })),
    })
  }
  const ui = await mount(React.createElement(Example))
  try {
    const year = ui.container.querySelector('input[placeholder="e.g. 2015"]')
    assert.equal(year.type, "text")
    assert.equal(year.inputMode, "numeric")
    await type(year, "2015")
    assert.equal(year.value, "2015")
    await type(year, "20a1e5.+- ")
    assert.equal(year.value, "2015")
    await type(year, "")
    assert.equal(year.value, "")
  } finally { await ui.close() }
})

test("Nigerian business type and numeric registration preserve leading zeros without affecting other countries", async () => {
  function Example() {
    const [data, setData] = React.useState({
      ...components.initialOnboardingData, partnerType: "tour-operator",
    })
    return React.createElement(components.StepCompanyInfo, {
      data, update: (changes) => setData((current) => ({ ...current, ...changes })),
    })
  }
  const ui = await mount(React.createElement(Example))
  try {
    const registration = ui.container.querySelector('input[placeholder="e.g. 1234567"]')
    assert.equal(registration.inputMode, "numeric")
    await type(registration, "BN 00123")
    assert.equal(registration.value, "00123")
    await type(registration, "")
    assert.equal(registration.value, "")
    const label = [...ui.container.querySelectorAll("label")].find((label) => label.textContent === "Business Type *")
    const businessType = document.getElementById(label.htmlFor)
    await focus(businessType)
    await type(businessType, "Business Name")
    await key(businessType, "Enter")
    assert.equal(businessType.value, "Business Name")
    const country = ui.container.querySelector("#onboarding-country")
    await focus(country)
    await type(country, "Other")
    await key(country, "Enter")
    assert.equal([...ui.container.querySelectorAll("label")].some((label) => label.textContent === "Business Type *"), false)
    await type(registration, "AB-123")
    assert.equal(registration.value, "AB-123")
    await focus(country)
    await type(country, "Saudi")
    await key(country, "Enter")
    assert.ok(ui.container.querySelector('input[placeholder="e.g. 1010123456"]'))
  } finally { await ui.close() }
})

test("country changes reset the region while keeping manual regions for Other", async () => {
  function Example() {
    const [data, setData] = React.useState({
      ...components.initialOnboardingData, partnerType: "tour-operator", state: "Lagos",
    })
    return React.createElement(components.StepCompanyInfo, {
      data, update: (changes) => setData((current) => ({ ...current, ...changes })),
    })
  }
  const ui = await mount(React.createElement(Example))
  try {
    const country = ui.container.querySelector("#onboarding-country")
    await focus(country)
    await type(country, "Saudi")
    await key(country, "Enter")
    const region = ui.container.querySelector("#onboarding-state")
    assert.equal(region.value, "Select state or region")
    await focus(region)
    await type(region, "Makkah")
    await key(region, "Enter")
    assert.equal(region.value, "Makkah")
    await focus(country)
    await type(country, "Other")
    await key(country, "Enter")
    const manualRegion = ui.container.querySelector("#onboarding-state")
    assert.equal(manualRegion.getAttribute("role"), null)
    assert.equal(manualRegion.value, "")
  } finally { await ui.close() }
})

test("signed-in header shows email, hides login prompts and signs out to login", async () => {
  const { MemoryRouter, useLocation } = await import("react-router-dom")
  localStorage.setItem("auth_token", "test-token")
  components.saveSession({ access_token: "test-token", idleExpiresAt: new Date(Date.now() + 900000).toISOString(),
    sessionExpiresAt: new Date(Date.now() + 86400000).toISOString() })
  localStorage.setItem("operator", JSON.stringify({ email: "applicant@example.test", onboardingRestricted: true }))
  let logouts = 0
  components.authService.logout = async () => { logouts++ }
  function Location() { return React.createElement("output", null, useLocation().pathname) }
  const ui = await mount(React.createElement(MemoryRouter, { initialEntries: ["/signup"] },
    React.createElement(components.AuthProvider, null,
      React.createElement(components.OnboardingLayout, { currentStep: 3 }, "Company details"),
      React.createElement(Location))))
  try {
    assert.match(ui.container.textContent, /Signed in asapplicant@example.test/)
    assert.match(ui.container.textContent, /Complete Your Application/)
    assert.doesNotMatch(ui.container.textContent, /Back to Login|Already have an account/)
    const signOut = [...ui.container.querySelectorAll("button")].find((button) => button.textContent === "Sign out")
    await act(async () => signOut.click())
    assert.equal(logouts, 1)
    assert.equal(localStorage.getItem("auth_token"), null)
    assert.equal(ui.container.querySelector("output").textContent, "/login")
    assert.match(ui.container.textContent, /Back to Login/)
    assert.match(ui.container.textContent, /Create Operator Account/)
  } finally { await ui.close(); localStorage.clear() }
})

function seedSession(now) {
  localStorage.clear()
  localStorage.setItem("auth_token", "test-token")
  localStorage.setItem("operator", JSON.stringify({ id: 1, email: "applicant@example.test", onboardingRestricted: true }))
  components.saveSession({ access_token: "test-token", idleExpiresAt: new Date(now + 900000).toISOString(),
    sessionExpiresAt: new Date(now + 86400000).toISOString() })
}

async function mountSession() {
  const { MemoryRouter, useLocation } = await import("react-router-dom")
  function Location() { return React.createElement("output", null, useLocation().pathname) }
  return mount(React.createElement(MemoryRouter, { initialEntries: ["/signup"] },
    React.createElement(components.AuthProvider, null, React.createElement(components.SessionTimeoutManager),
      React.createElement(Location))))
}

test("inactivity warning survives remount, ignores incidental activity and expires after sleep", async () => {
  const realNow = Date.now
  let now = realNow()
  Date.now = () => now
  components.authService.logout = async () => {}
  let heartbeatCount = 0
  components.authService.sessionActivity = async () => { heartbeatCount++; throw new Error("should not extend") }
  seedSession(now)
  let ui
  try {
    now += 840000
    ui = await mountSession()
    assert.match(ui.container.textContent, /Session Expiring/)
    assert.match(ui.container.textContent, /60 seconds/)
    await act(async () => window.dispatchEvent(new window.Event("pointerdown")))
    await act(async () => window.dispatchEvent(new window.Event("mousemove")))
    assert.equal(heartbeatCount, 0)
    assert.match(ui.container.textContent, /Session Expiring/)
    await ui.close()
    ui = await mountSession()
    assert.match(ui.container.textContent, /60 seconds/)
    now += 61000
    await act(async () => window.dispatchEvent(new window.Event("focus")))
    assert.equal(ui.container.querySelector("output").textContent, "/login")
    assert.equal(localStorage.getItem("auth_token"), null)
  } finally { if (ui) await ui.close(); Date.now = realNow; localStorage.clear() }
})

test("explicit extension updates the persisted deadline, background work does not", async () => {
  const realNow = Date.now
  let now = realNow()
  Date.now = () => now
  components.authService.logout = async () => {}
  components.authService.sessionActivity = async () => ({
    idleExpiresAt: new Date(now + 900000).toISOString(), sessionExpiresAt: new Date(now + 86400000).toISOString(),
  })
  seedSession(now)
  const initialDeadline = components.sessionDeadline(components.readSession())
  let ui
  try {
    now += 840000
    ui = await mountSession()
    const extend = [...ui.container.querySelectorAll("button")].find((button) => button.textContent === "Extend Session")
    await act(async () => extend.click())
    assert.equal(ui.container.querySelector('[role="dialog"]'), null)
    assert.ok(components.sessionDeadline(components.readSession()) > initialDeadline)
    now += 840000
    await act(async () => document.dispatchEvent(new window.Event("visibilitychange")))
    assert.match(ui.container.textContent, /Session Expiring/)
    components.authService.sessionActivity = async () => { throw new Error("offline") }
    await act(async () => [...ui.container.querySelectorAll("button")].find((button) => button.textContent === "Extend Session").click())
    assert.match(ui.container.querySelector('[role="alert"]').textContent, /Could not extend/)
    now += 60001
    await act(async () => window.dispatchEvent(new window.Event("focus")))
    assert.equal(localStorage.getItem("auth_token"), null)
  } finally { if (ui) await ui.close(); Date.now = realNow; localStorage.clear() }
})

test("cross-tab expiry clears the current session and expired stored sessions are not restored", async () => {
  const now = Date.now()
  seedSession(now)
  components.authService.logout = async () => {}
  const ui = await mountSession()
  try {
    localStorage.removeItem(components.SESSION_KEY)
    await act(async () => window.dispatchEvent(new window.StorageEvent("storage", { key: components.SESSION_KEY })))
    assert.equal(ui.container.querySelector("output").textContent, "/login")
    assert.equal(localStorage.getItem("auth_token"), null)
  } finally { await ui.close() }
  seedSession(now - 1000000)
  const expired = await mountSession()
  try { assert.equal(localStorage.getItem("auth_token"), null) }
  finally { await expired.close(); localStorage.clear() }
})

test("active user interaction renews at most once per 30 seconds; ordinary requests never renew", async () => {
  const realNow = Date.now
  let now = realNow()
  Date.now = () => now
  const originalAdapter = components.apiClient.defaults.adapter
  components.apiClient.defaults.adapter = async (config) => ({ data: {}, status: 200, statusText: "OK", headers: {}, config })
  let calls = 0
  components.authService.sessionActivity = async () => {
    calls++
    return { idleExpiresAt: new Date(now + 900000).toISOString(), sessionExpiresAt: new Date(now + 86400000).toISOString() }
  }
  seedSession(now)
  let ui
  try {
    ui = await mountSession()
    const stored = localStorage.getItem(components.SESSION_KEY)
    await components.apiClient.get("/operator/auth/me")
    assert.equal(localStorage.getItem(components.SESSION_KEY), stored)
    assert.equal(calls, 0)
    await act(async () => window.dispatchEvent(new window.Event("pointerdown")))
    assert.equal(calls, 1)
    now += 10000
    await act(async () => window.dispatchEvent(new window.Event("keydown")))
    assert.equal(calls, 1)
    now += 21000
    await act(async () => window.dispatchEvent(new window.Event("scroll")))
    assert.equal(calls, 2)
  } finally {
    if (ui) await ui.close()
    components.apiClient.defaults.adapter = originalAdapter
    Date.now = realNow
    localStorage.clear()
  }
})

test("expired sessions block API requests before sending and logout preserves its captured token", async () => {
  const originalAdapter = components.apiClient.defaults.adapter
  let requests = 0
  let authorization
  components.apiClient.defaults.adapter = async (config) => {
    requests++
    authorization = config.headers.Authorization
    return { data: {}, status: 200, statusText: "OK", headers: {}, config }
  }
  try {
    seedSession(Date.now() - 1000000)
    await assert.rejects(components.apiClient.get("/operator/auth/me"), { message: "Session expired. Please sign in again." })
    assert.equal(requests, 0)
    assert.equal(localStorage.getItem("auth_token"), null)
    await components.apiClient.post("/operator/auth/logout", undefined, { headers: { Authorization: "Bearer captured-session" } })
    assert.equal(authorization, "Bearer captured-session")
  } finally { components.apiClient.defaults.adapter = originalAdapter; localStorage.clear() }
})
