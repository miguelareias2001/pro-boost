"use client"

import { useState, useEffect } from "react"
import { logError } from "./logger"

/**
 * Hook to manage CSRF token on the client side.
 *
 * On mount, calls GET /api/csrf-token to seed both the cookie and
 * returns the token value for use as x-csrf-token header on POST requests.
 *
 * Usage:
 *   const { csrfToken, csrfHeaders } = useCsrfToken()
 *   fetch("/api/evaluate-resume", { method: "POST", headers: { ...csrfHeaders, Authorization: "Bearer ..." } })
 */
export function useCsrfToken() {
  const [csrfToken, setCsrfToken] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function fetchCsrfToken() {
      try {
        const res = await fetch("/api/csrf-token")
        if (!res.ok) {
          logError("[csrf-client]", "Failed to fetch CSRF token", new Error(`HTTP ${res.status}`))
          return
        }
        const data = await res.json()
        if (!cancelled) {
          setCsrfToken(data.token)
        }
      } catch (err) {
        logError("[csrf-client]", "Failed to fetch CSRF token", err)
      }
    }

    fetchCsrfToken()
    return () => {
      cancelled = true
    }
  }, [])

  /**
   * Ready-to-spread headers object for fetch calls.
   * Only includes the CSRF header when token is available.
   */
  const csrfHeaders = csrfToken
    ? { "x-csrf-token": csrfToken }
    : {}

  return { csrfToken, csrfHeaders }
}
