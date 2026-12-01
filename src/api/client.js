// src/client.js
import axios from "axios"
import { clearSession, readSession, sessionDeadline } from "../utils/browserSession"

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 30000,
})

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("auth_token")
    const isPublicAuth = config.url?.includes("/auth/login") || config.url === "/operator/onboarding/account" ||
      config.url?.includes("/auth/logout")
    const session = readSession()
    if (token && !isPublicAuth && (!session || sessionDeadline(session) <= Date.now())) {
      clearSession()
      window.dispatchEvent(new window.Event("operator-session-expired"))
      return Promise.reject(new Error("Session expired. Please sign in again."))
    }

    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  },
)

apiClient.interceptors.response.use(
  (response) => {
    return response.data
  },
  (error) => {
    const status = error.response?.status
    const url = error.response?.config?.url

    if (status === 401 && !url?.includes("/auth/login") && !url?.includes("/auth/logout")) {
      const currentToken = localStorage.getItem("auth_token")
      const requestToken = error.response?.config?.headers?.Authorization
      if (currentToken && requestToken === `Bearer ${currentToken}`) {
        console.warn("[v0] Session expired, redirecting to login")
        clearSession()
        window.dispatchEvent(new window.Event("operator-session-expired"))

        if (window.location.pathname !== "/login") {
          const returnTo = `${window.location.pathname}${window.location.search}`
          window.location.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`)
        }
      }
    }

    return Promise.reject({
      message: error.response?.data?.message || error.message,
      status: status,
      data: error.response?.data,
    })
  },
)

export { apiClient }
export default apiClient
