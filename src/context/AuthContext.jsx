"use client"

import { createContext, useContext, useState, useEffect } from "react"
import { authService } from "../api/services/auth.service"
import { clearSession, readSession, saveSession, sessionDeadline } from "../utils/browserSession"

const AuthContext = createContext(null)

const TOKEN_KEY = "auth_token"
const OPERATOR_KEY = "operator"
const LOGIN_TIME_KEY = "login_time"

export const AuthProvider = ({ children }) => {
  const [operator, setOperator] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const token = localStorage.getItem(TOKEN_KEY)
        const storedOperator = localStorage.getItem(OPERATOR_KEY)

        const session = readSession()
        if (token && storedOperator && session && sessionDeadline(session) > Date.now()) {
          const operatorData = JSON.parse(storedOperator)
          setOperator(operatorData)
        } else {
          clearSession()
        }
      } catch (error) {
        console.error("Error restoring auth:", error)
        clearSession()
      } finally {
        setLoading(false)
      }
    }

    initializeAuth()
  }, [])

  const login = async (email, password, turnstileToken) => {
    try {
      const response = await authService.login(email, password, turnstileToken)
      saveSession(response)

      // Save token and operator to localStorage
      if (response.access_token) {
        localStorage.setItem(TOKEN_KEY, response.access_token)
        localStorage.setItem(LOGIN_TIME_KEY, Date.now().toString())
      }
      if (response.operator) {
        localStorage.setItem(OPERATOR_KEY, JSON.stringify(response.operator))
        setOperator(response.operator)
      }

      return response
    } catch (error) {
      console.error("Login error:", error)
      throw error
    }
  }

  const logout = async () => {
    const token = localStorage.getItem(TOKEN_KEY)
    clearSession()
    setOperator(null)
    try {
      if (token) await authService.logout(token)
    } catch (error) {
      console.error("Logout error:", error)
    }
  }

  const updateOperator = (updatedData) => {
    const updated = { ...operator, ...updatedData }
    setOperator(updated)
    localStorage.setItem(OPERATOR_KEY, JSON.stringify(updated))
  }

  const startSession = (response) => {
    saveSession(response)
    localStorage.setItem(TOKEN_KEY, response.access_token)
    localStorage.setItem(LOGIN_TIME_KEY, Date.now().toString())
    localStorage.setItem(OPERATOR_KEY, JSON.stringify(response.operator))
    setOperator(response.operator)
  }

  return (
    <AuthContext.Provider value={{ operator, loading, login, logout, updateOperator, startSession }}>{children}</AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return context
}
