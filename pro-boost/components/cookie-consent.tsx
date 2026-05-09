"use client"

// Cookie consent banner for Pro Boost
// Essential cookies only — no analytics or marketing cookies.
// Per CNPD guidance, accept and decline options must have equal visibility.

import React from "react"
import Link from "next/link"

const CONSENT_COOKIE_NAME = "proBoostConsentV2"
const CONSENT_MAX_AGE_DAYS = 180

type StoredConsent = { acknowledged: boolean; declined?: boolean; timestamp?: number; version?: number }

function readConsent(): StoredConsent | null {
  if (typeof document === "undefined") return null
  const match = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE_NAME}=([^;]*)`))
  if (!match) return null
  try {
    const decoded = decodeURIComponent(match[1])
    return JSON.parse(decoded)
  } catch {
    return null
  }
}

function writeConsent(acknowledged: boolean) {
  if (typeof document === "undefined") return
  const value = encodeURIComponent(JSON.stringify({
    acknowledged,
    declined: !acknowledged,
    timestamp: Date.now(),
    version: 2
  }))
  const maxAge = CONSENT_MAX_AGE_DAYS * 24 * 60 * 60
  document.cookie = `${CONSENT_COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax`
}

export function getCurrentConsent(): boolean {
  const consent = readConsent()
  return consent?.acknowledged ?? false
}

export function openConsentModal() {
  window.dispatchEvent(new CustomEvent('open-consent-banner'))
}

export default function CookieConsentBanner() {
  const [mounted, setMounted] = React.useState(false)
  const [show, setShow] = React.useState(false)

  // Allow reopening via footer link or other triggers
  React.useEffect(() => {
    const handler = () => setShow(true)
    window.addEventListener('open-consent-banner', handler)
    return () => window.removeEventListener('open-consent-banner', handler)
  }, [])

  // Check existing consent on mount
  React.useEffect(() => {
    setMounted(true)
    const existing = readConsent()
    if (!existing) {
      setShow(true)
    }
  }, [])

  function accept() {
    writeConsent(true)
    setShow(false)
  }

  function decline() {
    writeConsent(false)
    setShow(false)
  }

  if (!mounted || !show) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-screen-lg rounded-t-md border bg-background/95 p-4 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:p-6"
    >
      <div className="flex flex-col gap-4 text-sm">
        <div className="flex items-start gap-3">
          {/* Cookie icon */}
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <svg
              className="h-4 w-4 text-primary"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>

          <div className="flex-1">
            <h2 className="mb-1 text-base font-semibold text-foreground">
              We use essential cookies
            </h2>
            <p className="text-muted-foreground text-xs leading-relaxed sm:text-sm">
              Pro Boost uses only essential cookies required for the site to function, including payment processing via Stripe.
              {" "}We do not use analytics or marketing cookies. For details, see our{" "}
              <Link
                href="/cookies"
                className="underline underline-offset-2 hover:text-foreground"
                target="_blank"
                rel="noopener noreferrer"
              >
                Cookie Policy
              </Link>
              {" "}(<Link
                href="/privacy-policy"
                className="underline underline-offset-2 hover:text-foreground"
                target="_blank"
                rel="noopener noreferrer"
              >
                Privacy Policy
              </Link>).
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            onClick={decline}
            className="rounded border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors sm:text-sm"
          >
            Decline
          </button>
          <button
            onClick={accept}
            className="rounded bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 sm:text-sm"
          >
            Accept & Continue
          </button>
        </div>
      </div>
    </div>
  )
}
