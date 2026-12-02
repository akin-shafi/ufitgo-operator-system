import { useState, useEffect, useRef } from "react"
import { financialService } from "../api/services/financial.service"

export const useFinancial = () => {
  const [summary, setSummary] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [withdrawalBalance, setWithdrawalBalance] = useState(null)
  const [withdrawalBalanceError, setWithdrawalBalanceError] = useState(null)
  const balanceRequest = useRef(0)

  const fetchWithdrawalBalance = async () => {
    const request = ++balanceRequest.current
    setWithdrawalBalance(null)
    setWithdrawalBalanceError(null)
    try {
      const data = await financialService.getWithdrawalBalance()
      if (request === balanceRequest.current) setWithdrawalBalance(data)
    } catch (err) {
      if (request === balanceRequest.current) {
        setWithdrawalBalanceError(err?.message || "Wallet balances are unavailable. Please refresh to retry.")
      }
    }
  }

  const fetchSummary = async () => {
    try {
      setLoading(true)
      const data = await financialService.getSummary()
      setSummary(data)
      setError(null)
    } catch (err) {
      setError(err.message || "Failed to load summary")
    } finally {
      setLoading(false)
    }
  }

  const fetchTransactions = async () => {
    try {
      const data = await financialService.getTransactions()
      setTransactions(data || []) // ensure array
    } catch (err) {
      setError(err.message || "Failed to load transactions")
      setTransactions([])
    }
  }

  const requestPayout = async (amount) => {
    try {
      const result = await financialService.requestPayout({ amount })
      await fetchSummary()
      await fetchTransactions()
      return result
    } catch (err) {
      throw new Error(err.message || "Payout request failed")
    }
  }

  useEffect(() => {
    fetchSummary()
    fetchTransactions()
    fetchWithdrawalBalance()
    return () => { balanceRequest.current += 1 }
  }, [])

  return {
    summary,
    withdrawalBalance,
    withdrawalBalanceError,
    transactions,
    loading,
    error,
    requestPayout,
    refetch: () => {
      fetchSummary()
      fetchTransactions()
      fetchWithdrawalBalance()
    },
  }
}