// src/api/services/financial.service.js
import { apiClient } from "../client.js"
import { ENDPOINTS } from "../endpoints"

export const financialService = {
  getWithdrawalBalance: async () => {
    const response = await apiClient.get(ENDPOINTS.FINANCIAL.WITHDRAWAL_BALANCE)
    const balance = response?.data ?? response
    const amounts = ["creditedKobo", "awaitingEligibilityKobo", "reservedKobo", "adjustedKobo", "eligibleButUnavailableKobo", "availableToWithdrawKobo"]
    if (!balance || balance.currency !== "NGN" || balance.withdrawalsEnabled !== false ||
      typeof balance.blockedForReview !== "boolean" ||
      !amounts.every((key) => typeof balance[key] === "string" && balance[key].length <= 19 &&
        /^(0|[1-9][0-9]*)$/.test(balance[key]) && BigInt(balance[key]) <= 9223372036854775807n) ||
      balance.availableToWithdrawKobo !== "0") {
      throw new Error("Wallet withdrawal balances could not be verified. Withdrawals remain unavailable.")
    }
    return balance
  },

  getSummary: async () => {
    const response = await apiClient.get(ENDPOINTS.FINANCIAL.SUMMARY)
    // apiClient interceptor already unwraps to response.data
    return response.data ?? response
  },

  getTransactions: async () => {
    const response = await apiClient.get(ENDPOINTS.FINANCIAL.TRANSACTIONS)
    return response.data ?? response
  },

  getFilteredTransactions: async (params) => {
    const response = await apiClient.get(ENDPOINTS.FINANCIAL.TRANSACTIONS_FILTERED, { params })
    return response.data ?? response
  },

  requestPayout: async (data) => {
    const response = await apiClient.post(ENDPOINTS.FINANCIAL.REQUEST_PAYOUT, data)
    return response.data ?? response
  },
}
