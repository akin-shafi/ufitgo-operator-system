export const SESSION_KEY = "operator_browser_session"
export const IDLE_LIMIT = 15 * 60 * 1000
export const WARNING_LIMIT = 60 * 1000

export function readSession() {
  const raw = localStorage.getItem(SESSION_KEY)
  if (!raw) return null
  let session
  try { session = JSON.parse(raw) } catch (error) {
    console.error("Invalid stored browser session:", error)
    return null
  }
  if (!session || session.token !== localStorage.getItem("auth_token") ||
    !Number.isFinite(session.lastActiveAt) || !Number.isFinite(session.idleExpiresAt) ||
    !Number.isFinite(session.sessionExpiresAt)) return null
  return session
}

export function sessionDeadline(session) {
  return Math.min(session.lastActiveAt + IDLE_LIMIT, session.idleExpiresAt, session.sessionExpiresAt)
}

export function saveSession(response) {
  const session = {
    token: response.access_token, lastActiveAt: Date.now(),
    idleExpiresAt: Date.parse(response.idleExpiresAt), sessionExpiresAt: Date.parse(response.sessionExpiresAt),
  }
  if (!session.token || !Number.isFinite(session.idleExpiresAt) || !Number.isFinite(session.sessionExpiresAt)) {
    throw new Error("Browser sessions are not available. Please contact support.")
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearSession() {
  for (const key of ["auth_token", "operator", "login_time", SESSION_KEY]) localStorage.removeItem(key)
}
