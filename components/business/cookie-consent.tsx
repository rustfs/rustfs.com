'use client'

import '@/lib/posthog.js'
import {
  capturePostHog,
  CONSENT_LIFETIME_MS,
  CONSENT_STORAGE_KEY,
  analyticsReferrer,
  persistConsent,
  blockConsentForVisit,
  checkSavedConsent,
  getConsentSnapshot,
  parseConsent,
  withPageTitle,
} from '@/lib/analytics'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Script from 'next/script'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

const CONSENT_EVENT = 'rustfs-cookie-consent-change'
const GOOGLE_ANALYTICS_ID = 'G-TWW7WMTWL9'

declare global {
  interface Window {
    dataLayer: unknown[]
    [key: `ga-disable-${string}`]: boolean | undefined
    gtag?: (...args: unknown[]) => void
  }
}

type CookieConsentContextValue = {
  analyticsEnabled: boolean
  hasDecision: boolean
  openSettings: () => void
}

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null)

// Read-only storage cannot deliver a storage event. This same-origin
// fallback only carries withdrawal, never permission to start tracking.
function withdrawalChannel() {
  try {
    return new BroadcastChannel(CONSENT_EVENT)
  } catch {
    return null
  }
}

let activeChannel: BroadcastChannel | null = null

function getBrowserConsent() {
  const raw = getConsentSnapshot()
  // A read-only tab needs a working path to receive a withdrawal.
  if (!activeChannel && parseConsent(raw)?.analytics) return null
  return raw
}

function subscribeToConsent(onStoreChange: () => void) {
  checkSavedConsent()
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== CONSENT_STORAGE_KEY && event.key !== null) return
    checkSavedConsent()
    if (window.gtag && !parseConsent(getBrowserConsent())?.analytics) {
      disableAnalytics()
    }
    onStoreChange()
  }

  const channel = withdrawalChannel()
  activeChannel = channel
  if (channel) {
    channel.onmessage = (event) => {
      if (event.data !== 'withdraw') return
      blockConsentForVisit()
      if (window.gtag) disableAnalytics()
      onStoreChange()
    }
  }
  window.addEventListener('storage', handleStorage)
  window.addEventListener(CONSENT_EVENT, onStoreChange)

  return () => {
    channel?.close()
    activeChannel = null
    window.removeEventListener('storage', handleStorage)
    window.removeEventListener(CONSENT_EVENT, onStoreChange)
  }
}

function getServerConsentSnapshot() {
  return undefined
}

function clearGoogleAnalyticsCookies() {
  let cookies: string
  try {
    cookies = document.cookie
  } catch {
    // Browsers can block cookie access along with local storage.
    return
  }
  const cookieNames = cookies
    .split(';')
    .map((cookie) => cookie.split('=')[0]?.trim())
    .filter((name): name is string => Boolean(name))
    .filter((name) => (
      name === '_ga' ||
      name === '_gid' ||
      name.startsWith('_ga_') ||
      name.startsWith('_gat') ||
      name.startsWith('_gac_')
    ))

  const hostnameParts = window.location.hostname.split('.')
  const registrableDomain = hostnameParts.length > 1
    ? `.${hostnameParts.slice(-2).join('.')}`
    : null
  const domains = ['', window.location.hostname, registrableDomain]

  for (const cookieName of cookieNames) {
    for (const domain of domains) {
      if (domain === null) continue

      const domainAttribute = domain ? `; Domain=${domain}` : ''
      try {
        document.cookie = `${cookieName}=; Max-Age=0; Path=/; SameSite=Lax${domainAttribute}`
      } catch { /* Cookies are blocked. */ }
    }
  }
}

function disableAnalytics() {
  window.RustFSPostHog?.reset()
  window[`ga-disable-${GOOGLE_ANALYTICS_ID}`] = true
  window.gtag?.('consent', 'update', {
    ad_personalization: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    analytics_storage: 'denied',
  })
  clearGoogleAnalyticsCookies()
}

function GoogleAnalytics({ measurementId }: { measurementId: string }) {
  const pathname = usePathname()
  const previousPathname = useRef<string | null>(null)

  useEffect(() => withPageTitle((title) => {
    if (window.location.pathname !== pathname) return
    if (previousPathname.current === pathname || !parseConsent(getConsentSnapshot())?.analytics) return

    const page = {
      page_location: `${window.location.origin}${pathname}`,
      page_path: pathname,
      page_title: title,
      page_referrer: previousPathname.current
        ? `${window.location.origin}${previousPathname.current}`
        : analyticsReferrer(document.referrer, window.location.origin),
    }

    if (previousPathname.current === null) {
      const resume = Boolean(window.gtag && window[`ga-disable-${measurementId}`])
      window[`ga-disable-${measurementId}`] = false
      window.dataLayer ||= []
      window.gtag ||= function () {
        // Google tag consumes an Arguments object, not a plain array.
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer.push(arguments)
      }
      window.gtag('consent', resume ? 'update' : 'default', {
        ad_personalization: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        analytics_storage: 'granted',
      })
      if (!resume) window.gtag('js', new Date())
      // Keep page context at global scope so the next route can replace it.
      window.gtag('set', page)
      if (!resume) window.gtag('config', measurementId, {
        allow_ad_personalization_signals: false,
        allow_google_signals: false,
        anonymize_ip: true,
        cookie_domain: 'none',
        send_page_view: false,
      })
    } else {
      window.gtag?.('set', page)
    }

    // History measurement is disabled on this stream. Use sanitized context
    // for the first consented view, client navigations and back/forward.
    window.gtag?.('event', 'page_view', page)
    capturePostHog('$pageview', pathname)
    previousPathname.current = pathname
  }), [measurementId, pathname])

  return (
    <Script
      id="google-analytics-loader"
      src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
      strategy="afterInteractive"
      referrerPolicy="no-referrer"
      data-cookie-category="analytics"
    />
  )
}

export function CookieConsentProvider({ children }: { children: React.ReactNode }) {
  const rawConsent = useSyncExternalStore(
    subscribeToConsent,
    getBrowserConsent,
    getServerConsentSnapshot,
  )
  const consent = useMemo(() => parseConsent(rawConsent), [rawConsent])
  // A tab may outlive its stored decision. Re-check on wake as well as on
  // the deadline, using short intervals within the browser timeout limit.
  useEffect(() => {
    if (!consent?.analytics && window.gtag && !window[`ga-disable-${GOOGLE_ANALYTICS_ID}`]) {
      disableAnalytics()
    }
    if (!consent) return
    let timer: number
    const check = () => {
      window.clearTimeout(timer)
      const current = parseConsent(getConsentSnapshot())
      if (consent.analytics && !current?.analytics) disableAnalytics()
      // Do not reload an active form or console when a decision expires.
      window.dispatchEvent(new Event(CONSENT_EVENT))
      if (!current) return
      const remaining = Date.parse(current.updatedAt) + CONSENT_LIFETIME_MS - Date.now()
      timer = window.setTimeout(check, Math.max(1, Math.min(remaining, 86_400_000)))
    }
    check()
    window.addEventListener('pageshow', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pageshow', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [consent])

  const [dismissedForVisit, setDismissedForVisit] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [draftAnalytics, setDraftAnalytics] = useState(false)

  const openSettings = useCallback(() => {
    setDraftAnalytics(consent?.analytics ?? false)
    setSettingsOpen(true)
  }, [consent])

  const saveConsent = useCallback((analytics: boolean) => {
    const shouldReload = consent?.analytics === true && !analytics

    const saved = (!analytics || activeChannel !== null) && persistConsent(analytics)
    if (!analytics || !saved) disableAnalytics()
    if (!saved) {
      try { activeChannel?.postMessage('withdraw') } catch { /* The page may be closing. */ }
    }
    window.dispatchEvent(new Event(CONSENT_EVENT))
    setDismissedForVisit(!saved)
    setSettingsOpen(false)

    if (shouldReload && saved) window.location.reload()
  }, [consent])

  const contextValue = useMemo<CookieConsentContextValue>(() => ({
    analyticsEnabled: consent?.analytics ?? false,
    hasDecision: consent !== null,
    openSettings,
  }), [consent, openSettings])

  const isClientReady = rawConsent !== undefined

  return (
    <CookieConsentContext.Provider value={contextValue}>
      {children}

      {consent?.analytics && GOOGLE_ANALYTICS_ID ? (
        <GoogleAnalytics measurementId={GOOGLE_ANALYTICS_ID} />
      ) : null}

      {isClientReady && !consent && !dismissedForVisit && !settingsOpen ? (
        <section
          aria-labelledby="cookie-consent-title"
          className="fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-background/95 shadow-[0_-12px_40px_rgba(0,0,0,0.12)] backdrop-blur"
          role="dialog"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
            <div className="max-w-3xl">
              <h2 id="cookie-consent-title" className="text-base font-semibold text-foreground">
                Your privacy choices
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                With your permission, Google Analytics and PostHog (US) measure visits and selected actions. PostHog uses shared cookies to link visits across RustFS sites where you opt in. We do not record sessions. Read our{' '}
                <Link href="/cookie-policy/" className="font-medium text-brand underline-offset-4 hover:underline">
                  Cookie Policy
                </Link>
                .
              </p>
            </div>
            <div className="grid shrink-0 gap-2 sm:grid-cols-3">
              <Button type="button" variant="outline" onClick={() => saveConsent(false)}>
                Reject non-essential
              </Button>
              <Button type="button" variant="outline" onClick={openSettings}>
                Manage preferences
              </Button>
              <Button type="button" onClick={() => saveConsent(true)}>
                Accept analytics
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      <AlertDialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <AlertDialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[calc(100%-2rem)] gap-6 overflow-y-auto p-6 sm:max-w-xl">
          <AlertDialogHeader className="place-items-start text-left">
            <AlertDialogTitle className="text-lg font-semibold">
              Cookie preferences
            </AlertDialogTitle>
            <AlertDialogDescription className="text-left text-sm leading-6 text-muted-foreground">
              Choose whether RustFS may use optional analytics technologies. Necessary storage is always active because it remembers your choices and provides requested website features.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-3">
            <div className="flex items-start justify-between gap-5 border border-border bg-muted/20 p-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Strictly necessary</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Remembers privacy, language, and appearance choices and supports website security.
                </p>
              </div>
              <span className="shrink-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">
                Always on
              </span>
            </div>

            <label className="flex cursor-pointer items-start justify-between gap-5 border border-border bg-muted/20 p-4">
              <span>
                <span className="block text-sm font-semibold text-foreground">Analytics</span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  Allow Google Analytics and PostHog (US) to measure visits and selected actions. PostHog cookies link participating RustFS sites where you opt in. Session recording and ad personalization are off.
                </span>
              </span>
              <input
                aria-label="Allow analytics technologies"
                checked={draftAnalytics}
                className="mt-1 size-4 shrink-0 accent-brand"
                onChange={(event) => setDraftAnalytics(event.target.checked)}
                type="checkbox"
              />
            </label>
          </div>

          <p className="text-xs leading-5 text-muted-foreground">
            See the{' '}
            <Link href="/cookie-policy/" className="font-medium text-brand underline-offset-4 hover:underline">
              Cookie Policy
            </Link>{' '}
            for providers, purposes, and retention periods.
          </p>

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => saveConsent(draftAnalytics)}>
              Save preferences
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CookieConsentContext.Provider>
  )
}

export function CookieSettingsButton({ className }: { className?: string }) {
  const context = useContext(CookieConsentContext)

  if (!context) {
    throw new Error('CookieSettingsButton must be used within CookieConsentProvider')
  }

  return (
    <button data-block-hover="outside" className={className} onClick={context.openSettings} type="button">
      Cookie Settings
    </button>
  )
}
