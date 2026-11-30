import { watch } from 'vue'
import { useRouter } from 'vue-router'
import { useCookieConsent } from './useCookieConsent'

const GA_MEASUREMENT_ID = 'G-3P6Z7MTJLN'

/*
 * Google Consent Mode v2 (advanced).
 *
 * The Google tag loads for every visitor with all consent types defaulted to
 * "denied". Until the visitor clicks Accept, GA4 sets no cookies and sends only
 * cookieless pings, which Google uses for aggregate modelling. Accept upgrades
 * analytics and ad measurement to "granted"; Decline (or reset) drops back to
 * denied and deletes any Google cookies.
 *
 * ad_personalization is never granted: the banner only asks for analytics and
 * ad measurement, not remarketing or personalised ads.
 */

let initialised = false
let consentGranted = false
let lastTrackedKey: string | null = null

function consentParams(granted: boolean) {
  const value = granted ? 'granted' : 'denied'
  return {
    analytics_storage: value,
    ad_storage: value,
    ad_user_data: value,
    ad_personalization: 'denied',
  }
}

function initGtag(): void {
  if (initialised) return
  initialised = true

  window.dataLayer = window.dataLayer || []
  window.gtag = function (..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments)
  }

  // Must be queued before js/config and before the tag script runs.
  window.gtag('consent', 'default', consentParams(false))
  // Strip ad click identifiers from cookieless pings while ad_storage is denied.
  window.gtag('set', 'ads_data_redaction', true)
  window.gtag('js', new Date())
  // Page views are sent explicitly by trackPageView, so config must not send one.
  window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false })

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`
  document.head.appendChild(script)
}

function deleteGoogleCookies(): void {
  const hostname = window.location.hostname
  document.cookie.split(';').forEach((cookie) => {
    const name = cookie.split('=')[0]?.trim()
    if (name && (name.startsWith('_ga') || name.startsWith('_gid') || name.startsWith('_gcl'))) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${hostname}`
    }
  })
}

function setConsent(granted: boolean): void {
  consentGranted = granted
  window.gtag?.('consent', 'update', consentParams(granted))
  if (!granted) deleteGoogleCookies()
}

/**
 * Send a GA4 page_view for the URL currently in the address bar.
 *
 * page_location is the full href, so gclid and utm_* on the landing URL reach
 * GA4 on the very first hit and the session is attributed to its real source.
 * Deduped by URL and consent state: a page is counted once, plus once more if
 * the visitor accepts cookies while on it (the first hit was a cookieless ping
 * that does not show in standard reports).
 */
function trackPageView(): void {
  try {
    if (typeof window.gtag !== 'function') return
    const key = `${consentGranted}|${window.location.href}`
    if (key === lastTrackedKey) return
    lastTrackedKey = key
    window.gtag('event', 'page_view', {
      page_location: window.location.href,
      page_title: document.title,
    })
  } catch {
    // Analytics must never break the app.
  }
}

/**
 * Fire a GA4 event. Safe to call unconditionally: no-ops during SSR or if gtag
 * is unavailable, and never throws. Without consent the event goes out as a
 * cookieless ping.
 */
export function trackEvent(name: string, params?: Record<string, unknown>): void {
  try {
    if (import.meta.env.SSR) return
    if (typeof window === 'undefined' || typeof window.gtag !== 'function') return
    window.gtag('event', name, params)
  } catch {
    // Analytics must never break the app.
  }
}

export function useAnalytics(): void {
  if (import.meta.env.SSR) return

  const { consentStatus } = useCookieConsent()
  const router = useRouter()

  initGtag()

  let firstRun = true
  watch(
    consentStatus,
    (status) => {
      const granted = status === 'accepted'
      // Skip the no-op "still denied" update on first load.
      if (granted || consentGranted) setConsent(granted)
      else if (status === 'declined') deleteGoogleCookies()
      // Count the landing page, and count the current page again when the
      // visitor accepts on it. Withdrawing consent sends nothing extra.
      // Title is already correct here: it comes from the pre-rendered HTML.
      if (firstRun || granted) void router.isReady().then(trackPageView)
      firstRun = false
    },
    { immediate: true },
  )

  router.afterEach((_to, _from, failure) => {
    if (failure) return
    // Give the new page a moment to render so useHead has updated the title.
    window.setTimeout(trackPageView, 100)
  })
}
