"use client"

// Rebuilt consent banner to avoid issues with react-cookie-consent (SSR + styling collisions)
// Provides: Accept all, Reject, and Customize with category toggles.
// Loads non-essential scripts ONLY after consent.

import React from "react"

const CONSENT_COOKIE_NAME = "proBoostConsentV1"
const CONSENT_MAX_AGE_DAYS = 180

// Categories we support
const DEFAULT_CATEGORIES = {
  essential: true, // always true
  analytics: false,
  marketing: false,
}

// Keys order for UI
const CATEGORY_META: Record<string, { title: string; description: string; required?: boolean }> = {
  essential: {
    title: "Essential",
    description: "Required for core functionality such as security, network management & accessibility.",
    required: true,
  },
  analytics: {
    title: "Analytics",
    description: "Helps us understand usage and improve the product (aggregated / anonymized where possible).",
  },
  marketing: {
    title: "Marketing",
    description: "Personalized offers, remarketing & measuring campaign effectiveness.",
  },
}

type ConsentCategories = typeof DEFAULT_CATEGORIES

type StoredConsent = ConsentCategories & { timestamp?: number; version?: number }

function readConsent(): StoredConsent | null {
  if (typeof document === "undefined") return null
  const match = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE_NAME}=([^;]*)`))
  if (!match) return null
  try {
    const decoded = decodeURIComponent(match[1])
    const parsed = JSON.parse(decoded)
    return {
      ...DEFAULT_CATEGORIES,
      ...parsed,
      essential: true, // enforce
    }
  } catch {
    return null
  }
}

function writeConsent(consent: StoredConsent) {
  if (typeof document === "undefined") return
  const value = encodeURIComponent(JSON.stringify({ ...consent, timestamp: Date.now(), version: 1 }))
  const maxAge = CONSENT_MAX_AGE_DAYS * 24 * 60 * 60
  document.cookie = `${CONSENT_COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax` // Add Secure; in production over HTTPS
}

function dispatchConsentEvent(consent: ConsentCategories) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('cookie-consent-update', { detail: consent }))
  ;(window as any).dataLayer = (window as any).dataLayer || []
  ;(window as any).dataLayer.push({ event: 'cookie_consent_update', consent })
}

export function getCurrentConsent(): ConsentCategories | null {
  return readConsent()
}

export function openConsentModal() {
  window.dispatchEvent(new CustomEvent('open-consent-banner'))
}

export default function CookieConsentBanner() {
  const [mounted, setMounted] = React.useState(false)
  const [show, setShow] = React.useState(false)
  const [customizing, setCustomizing] = React.useState(false)
  const [categories, setCategories] = React.useState<ConsentCategories>(DEFAULT_CATEGORIES)

  // Allow reopening
  React.useEffect(() => {
    const handler = () => setShow(true)
    window.addEventListener('open-consent-banner', handler)
    return () => window.removeEventListener('open-consent-banner', handler)
  }, [])

  // Mount logic & existing consent
  React.useEffect(() => {
    setMounted(true)
    const existing = readConsent()
    if (existing) {
      setCategories(existing)
      loadPostConsent(existing)
    } else {
      setShow(true)
    }
  }, [])

  function updateCategory(key: keyof ConsentCategories, value: boolean) {
    setCategories((prev) => ({ ...prev, [key]: key === "essential" ? true : value }))
  }

  function acceptAll() {
    const next: ConsentCategories = { essential: true, analytics: true, marketing: true }
    persist(next)
  }

  function rejectAll() {
    const next: ConsentCategories = { essential: true, analytics: false, marketing: false }
    persist(next)
  }

  function saveCustom() {
    persist(categories)
  }

  function persist(consent: ConsentCategories) {
    writeConsent(consent)
    setCategories(consent)
    setShow(false)
    setCustomizing(false)
    loadPostConsent(consent)
    dispatchConsentEvent(consent)
  }

  function loadPostConsent(consent: ConsentCategories) {
    if (typeof document === 'undefined') return
    if (consent.analytics) {
      // Example (commented until ID provided):
      // if (!document.getElementById('ga-script')) {
      //   const s = document.createElement('script')
      //   s.id = 'ga-script'
      //   s.async = true
      //   s.src = 'https://www.googletagmanager.com/gtag/js?id=G-XXXXXXX'
      //   document.head.appendChild(s)
      //   ;(window as any).dataLayer = (window as any).dataLayer || []
      //   function gtag(){;(window as any).dataLayer.push(arguments)}
      //   gtag('js', new Date())
      //   gtag('config', 'G-XXXXXXX', { anonymize_ip: true })
      // }
    }
    if (consent.marketing) {
      // Insert marketing scripts/pixels (e.g., Meta Pixel) only after consent
    }
  }

  if (!mounted) return null

  return (
    <>
      {/* Reopen floating button */}
      {!show && (
        <button
          aria-label="Cookie preferences"
            onClick={() => setShow(true)}
            className="fixed bottom-4 right-4 z-40 rounded-full bg-primary px-3 py-2 text-[11px] font-medium text-primary-foreground shadow hover:opacity-90"
        >Cookies</button>
      )}
      {show && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={customizing ? "Customize cookie preferences" : "Cookie consent dialog"}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-screen-md rounded-t-md border bg-background/95 p-4 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-background/80"
        >
          <div className="flex flex-col gap-4 text-sm">
            <div>
              <h2 className="mb-1 text-base font-semibold">Your privacy matters</h2>
              <p className="text-muted-foreground text-xs leading-relaxed">
                We use essential cookies to make this site work. With your consent we will use analytics and marketing cookies to improve your experience. You can update your choices at any time.
                Read our <a href="/privacy-policy" className="underline hover:text-foreground" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.
              </p>
            </div>
            {customizing && (
              <div className="grid gap-3 rounded-md border p-3 text-xs" role="group" aria-label="Cookie categories">
                {Object.keys(DEFAULT_CATEGORIES).map((key) => {
                  const meta = CATEGORY_META[key]
                  return (
                    <ConsentToggle
                      key={key}
                      label={meta.title}
                      description={meta.description}
                      checked={categories[key as keyof ConsentCategories]}
                      disabled={meta.required}
                      onChange={(v) => updateCategory(key as keyof ConsentCategories, v)}
                    />
                  )
                })}
              </div>
            )}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
              {!customizing && (
                <button
                  onClick={() => setCustomizing(true)}
                  className="order-3 rounded border px-3 py-2 text-xs font-medium hover:bg-accent sm:order-1"
                >
                  Customize
                </button>
              )}
              {customizing && (
                <button
                  onClick={() => setCustomizing(false)}
                  className="order-3 rounded border px-3 py-2 text-xs font-medium hover:bg-accent sm:order-1"
                >
                  Back
                </button>
              )}
              {customizing ? (
                <button
                  onClick={saveCustom}
                  className="order-2 rounded bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  Save preferences
                </button>
              ) : (
                <button
                  onClick={acceptAll}
                  className="order-2 rounded bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  Accept all
                </button>
              )}
              <button
                onClick={rejectAll}
                className="order-1 rounded px-3 py-2 text-xs font-medium underline-offset-2 hover:underline sm:order-3"
              >
                Reject non-essential
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function ConsentToggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string
  description: string
  checked: boolean
  disabled?: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-md p-2 transition-colors ${disabled ? "opacity-70" : "hover:bg-accent"}`}> 
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 cursor-pointer accent-primary"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="flex flex-col">
        <span className="font-medium">{label}{disabled && ' (required)'} </span>
        <span className="text-muted-foreground text-[10px] leading-snug">{description}</span>
      </span>
    </label>
  )
}
