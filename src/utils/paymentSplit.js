export function calculatePaymentSplit(price, initialPercent) {
  const firstDeposit = Math.round(price * initialPercent / 100)
  return { firstDeposit, balance: Math.round(price * 100 - firstDeposit * 100) / 100 }
}

export function findPaymentSplit(price, initial, final) {
  if (price <= 0 || initial <= 0 || final <= 0) return null
  return [50, 30, 60, 70].find((percent) => {
    const split = calculatePaymentSplit(price, percent)
    return split.firstDeposit === initial && split.balance === final
  }) ?? null
}
