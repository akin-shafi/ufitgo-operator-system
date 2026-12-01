import assert from "node:assert/strict"
import test from "node:test"
import { calculatePaymentSplit, findPaymentSplit } from "./paymentSplit.js"

test("suggested splits allocate the entire package price", () => {
  for (const [percent, initial, final] of [[50, 500, 500], [60, 600, 400], [70, 700, 300]]) {
    assert.deepEqual(calculatePaymentSplit(1000, percent), { firstDeposit: initial, balance: final })
  }
  assert.deepEqual(calculatePaymentSplit(1001, 50), { firstDeposit: 501, balance: 500 })
  assert.deepEqual(calculatePaymentSplit(1001.25, 60), { firstDeposit: 601, balance: 400.25 })
  assert.deepEqual(calculatePaymentSplit(1000, 30), { firstDeposit: 300, balance: 700 })
})

test("recognizes preset and legacy splits", () => {
  assert.equal(findPaymentSplit(1001.25, 601, 400.25), 60)
  assert.equal(findPaymentSplit(1000, 400, 600), null)
})
