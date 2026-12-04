import { before, after, test } from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, mkdir, rm } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { join } from "node:path"
import { build } from "esbuild"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { JSDOM } from "jsdom"

const root = fileURLToPath(new URL("../", import.meta.url))
let temporaryDirectory
let bundle

before(async () => {
  const cache = join(root, "node_modules/.cache")
  await mkdir(cache, { recursive: true })
  temporaryDirectory = await mkdtemp(join(cache, "financial-test-"))
  const output = join(temporaryDirectory, "financial.mjs")
  await build({
    stdin: {
      contents: `
        export { financialService } from "./src/api/services/financial.service";
        export { apiClient } from "./src/api/client";
        export { useFinancial as useActualFinancial } from "./src/hooks/useFinancial.js";
        export { default as FinancialScreen } from "./src/screens/Financial/FinancialScreen";
        export { setFixture } from "test-financial-state";
      `,
      resolveDir: root,
    },
    bundle: true, packages: "external", platform: "node", format: "esm", jsx: "automatic",
    define: { "import.meta.env": "{}" }, outfile: output,
    plugins: [{
      name: "financial-screen-fixtures",
      setup(builder) {
        builder.onResolve({ filter: /hooks\/useFinancial$|^test-financial-state$/ }, () => ({ path: "financial", namespace: "fixtures" }))
        builder.onResolve({ filter: /hooks\/useSettlement$/ }, () => ({ path: "settlement", namespace: "fixtures" }))
        builder.onResolve({ filter: /layout\/DashboardLayout$/ }, () => ({ path: "layout", namespace: "fixtures" }))
        builder.onResolve({ filter: /^react-router-dom$/ }, () => ({ path: "router", namespace: "fixtures" }))
        builder.onLoad({ filter: /.*/, namespace: "fixtures" }, ({ path }) => ({
          contents: {
            financial: `let state; export const setFixture = (value) => { state = value }; export const useFinancial = () => state;`,
            settlement: `export const useSettlement = () => ({ bankAccount: null });`,
            layout: `export const DashboardLayout = ({ children }) => children;`,
            router: `export const useNavigate = () => () => {};`,
          }[path],
        }))
      },
    }],
  })
  globalThis.localStorage = { getItem: () => null }
  bundle = await import(output)
})

after(async () => {
  delete globalThis.localStorage
  if (temporaryDirectory) await rm(temporaryDirectory, { recursive: true, force: true })
})

function balance(patch = {}) {
  return {
    currency: "NGN", creditedKobo: "100001", awaitingEligibilityKobo: "90001",
    reservedKobo: "2000", adjustedKobo: "1000", eligibleButUnavailableKobo: "7000",
    availableToWithdrawKobo: "0", withdrawalsEnabled: false, blockedForReview: false,
    ...patch,
  }
}

function render(withdrawalBalance, withdrawalBalanceError = null) {
  bundle.setFixture({
    withdrawalBalance, withdrawalBalanceError, summary: {}, transactions: [],
    loading: false, error: null, refetch() {},
  })
  return renderToStaticMarkup(React.createElement(bundle.FinancialScreen))
}

test("operator balances are separate, exact, and never activate the legacy payout form", () => {
  const html = render(balance())
  for (const label of ["Credited", "Pending verification", "Reserved", "Available to withdraw"]) assert.ok(html.includes(label))
  assert.match(html, /₦1,000\.01/)
  assert.match(html, /₦900\.01/)
  assert.match(html, /₦20\.00/)
  assert.match(html, /₦0\.00/)
  assert.match(html, /not queued booking credits/)
  assert.match(html, /disabled=""[^>]*title="Withdrawals remain unavailable/)
  assert.doesNotMatch(html, /Payout amount|Submit request|Request payout/)
})

test("missing balances and provider failures are unavailable, never reported as verified zero", () => {
  const html = render(null, "Wallet balances unavailable; refresh to retry")
  assert.match(html, /role="alert"/)
  assert.match(html, /Wallet balances unavailable/)
  assert.equal((html.match(/>Unavailable</g) || []).length, 4)
  assert.doesNotMatch(html, /₦0\.00/)
})

test("review holds and large exact kobo amounts are visible", () => {
  const html = render(balance({ blockedForReview: true, creditedKobo: "9007199254740993" }))
  assert.match(html, /requires a reconciliation review/)
  assert.match(html, /₦90,071,992,547,409\.93/)
})

test("service uses guarded balance endpoint without posting payouts", async () => {
  const calls = []
  bundle.apiClient.defaults.adapter = async (config) => {
    calls.push(config)
    return { data: balance(), status: 200, statusText: "OK", headers: {}, config }
  }
  assert.equal((await bundle.financialService.getWithdrawalBalance()).availableToWithdrawKobo, "0")
  assert.equal(calls.length, 1)
  assert.equal(calls[0].method, "get")
  assert.equal(calls[0].url, "/operator/wallet/withdrawals/balance")
})

test("service rejects missing, malformed, unsafe or newly enabled payout contracts", async () => {
  for (const data of [
    null, {}, balance({ availableToWithdrawKobo: "100" }), balance({ withdrawalsEnabled: true }),
    balance({ creditedKobo: 10 }), balance({ creditedKobo: "1.1" }), balance({ creditedKobo: "-1" }),
    balance({ creditedKobo: "9223372036854775808" }), balance({ currency: "USD" }),
  ]) {
    bundle.apiClient.defaults.adapter = async (config) => ({ data, status: 200, headers: {}, config })
    await assert.rejects(bundle.financialService.getWithdrawalBalance(), /could not be verified/)
  }
})

test("balance refresh ignores an older response and reports failures without manufacturing zero", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost" })
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const { createRoot } = await import("react-dom/client")
  const container = document.createElement("div")
  const root = createRoot(container)
  let latest
  const pending = []
  bundle.apiClient.defaults.adapter = (config) => {
    const response = (data) => ({ data, status: 200, headers: {}, config })
    if (config.url.endsWith("/withdrawals/balance")) {
      return new Promise((resolve, reject) => pending.push({
        resolve: (value) => resolve(response(value)), reject,
      }))
    }
    return Promise.resolve(response(config.url.endsWith("/transactions") ? [] : {}))
  }
  function Probe() {
    latest = bundle.useActualFinancial()
    return null
  }
  try {
    await React.act(async () => root.render(React.createElement(Probe)))
    assert.equal(pending.length, 1)
    await React.act(async () => latest.refetch())
    assert.equal(pending.length, 2)
    await React.act(async () => pending[1].resolve(balance({ creditedKobo: "20000" })))
    await React.act(async () => pending[0].resolve(balance({ creditedKobo: "10000" })))
    assert.equal(latest.withdrawalBalance.creditedKobo, "20000")
    await React.act(async () => latest.refetch())
    assert.equal(latest.withdrawalBalance, null)
    await React.act(async () => pending[2].reject(new Error("provider unreachable")))
    assert.equal(latest.withdrawalBalance, null)
    assert.equal(latest.withdrawalBalanceError, "provider unreachable")
  } finally {
    await React.act(async () => root.unmount())
    dom.window.close()
    delete globalThis.window
    delete globalThis.document
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  }
})
