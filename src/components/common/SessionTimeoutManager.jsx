import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import { authService } from "../../api/services/auth.service"
import { readSession, SESSION_KEY, sessionDeadline, WARNING_LIMIT } from "../../utils/browserSession"
import { SessionTimeoutModal } from "./SessionTimeoutModal"

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "scroll", "touchstart"]
const HEARTBEAT_INTERVAL = 30000

export const SessionTimeoutManager = () => {
  const { operator, logout } = useAuth()
  const navigate = useNavigate()
  const logoutRef = useRef(logout)
  logoutRef.current = logout
  const extendRef = useRef(null)
  const [countdown, setCountdown] = useState(null)
  const [extending, setExtending] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    setCountdown(null)
    setError("")
    if (!operator) return
    let active = true
    let warning = false
    let ended = false
    let inFlight = false
    let lastHeartbeat = 0
    const token = localStorage.getItem("auth_token")

    const endSession = () => {
      if (ended) return
      const currentToken = localStorage.getItem("auth_token")
      if (currentToken && currentToken !== token) {
        window.location.reload()
        return
      }
      ended = true
      setCountdown(null)
      void logoutRef.current()
      const returnTo = window.location.pathname + window.location.search
      navigate(`/login?reason=inactivity&returnTo=${encodeURIComponent(returnTo)}`, { replace: true })
    }

    const check = () => {
      if (!active || ended) return
      const session = readSession()
      if (session && session.token !== token && sessionDeadline(session) > Date.now()) {
        window.location.reload()
        return
      }
      if (!session || session.token !== token || sessionDeadline(session) <= Date.now()) return endSession()
      const remaining = sessionDeadline(session) - Date.now()
      warning = remaining <= WARNING_LIMIT
      setCountdown(warning ? Math.ceil(remaining / 1000) : null)
      return true
    }

    const heartbeat = async (explicit = false) => {
      if (inFlight || ended) return
      const session = readSession()
      if (!session || session.token !== token || sessionDeadline(session) <= Date.now()) return endSession()
      if (!explicit && (warning || Date.now() - lastHeartbeat < HEARTBEAT_INTERVAL)) return
      inFlight = true
      lastHeartbeat = Date.now()
      if (explicit) { setExtending(true); setError("") }
      try {
        const response = await authService.sessionActivity()
        if (!active || ended) return
        const current = readSession()
        if (!current || current.token !== token) return
        if (sessionDeadline(current) <= Date.now()) return endSession()
        const idleExpiresAt = Date.parse(response.idleExpiresAt)
        const sessionExpiresAt = Date.parse(response.sessionExpiresAt)
        if (!Number.isFinite(idleExpiresAt) || !Number.isFinite(sessionExpiresAt)) throw new Error("Invalid session response")
        localStorage.setItem(SESSION_KEY, JSON.stringify({
          ...current, lastActiveAt: Date.now(), idleExpiresAt, sessionExpiresAt,
        }))
        warning = false
        setError("")
        check()
      } catch (requestError) {
        if (active && !ended) {
          if (requestError.status === 401) endSession()
          else setError("Could not extend your session. Check your connection and try again.")
        }
      } finally {
        inFlight = false
        if (active) setExtending(false)
      }
    }

    const activity = () => {
      if (!check() || ended || warning || document.visibilityState === "hidden") return
      const session = readSession()
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, lastActiveAt: Date.now() }))
      void heartbeat()
    }
    const resume = () => check()
    extendRef.current = () => heartbeat(true)
    check()
    const interval = window.setInterval(check, 1000)
    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, activity, { passive: true }))
    window.addEventListener("focus", resume)
    window.addEventListener("storage", resume)
    window.addEventListener("operator-session-expired", endSession)
    document.addEventListener("visibilitychange", resume)
    return () => {
      active = false
      window.clearInterval(interval)
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, activity))
      window.removeEventListener("focus", resume)
      window.removeEventListener("storage", resume)
      window.removeEventListener("operator-session-expired", endSession)
      document.removeEventListener("visibilitychange", resume)
      extendRef.current = null
    }
  }, [operator?.id, navigate])

  if (!operator || countdown === null) return null
  return <SessionTimeoutModal countdown={countdown} extending={extending} error={error}
    onStayLoggedIn={() => void extendRef.current?.()} onLogout={() => {
      void logoutRef.current()
      navigate("/login", { replace: true })
    }} />
}
