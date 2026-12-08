import { apiClient } from "../client"
import { ENDPOINTS } from "../endpoints"

export const cancellationService = {
  getPolicy: () => apiClient.get(ENDPOINTS.CANCELLATIONS.POLICY),
  agree: (version) => apiClient.post(ENDPOINTS.CANCELLATIONS.AGREE, { version, channel: "web" }),
  list: () => apiClient.get(ENDPOINTS.CANCELLATIONS.LIST),
  recordOutcome: (bookingId, record) => apiClient.post(ENDPOINTS.CANCELLATIONS.OUTCOME(bookingId), record),
}

export function bandRows(bands = []) {
  const ordered = [...bands].sort((a, b) => b.minDaysBefore - a.minDaysBefore)
  return ordered.map((band, index) => {
    const upper = index === 0 ? null : ordered[index - 1].minDaysBefore - 1
    const days = upper === null ? `${band.minDaysBefore}+ days left`
      : upper === band.minDaysBefore ? `${band.minDaysBefore} days left` : `${band.minDaysBefore} to ${upper} days left`
    return { key: band.minDaysBefore, days, refund: band.refundPercent === 0 ? "No refund" : `${band.refundPercent}%` }
  })
}
