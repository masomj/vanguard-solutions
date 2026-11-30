import { watch } from 'vue'
import { useRouter } from 'vue-router'
import { useCookieConsent } from './useCookieConsent'

const GA_MEASUREMENT_ID = 'G-3P6Z7MTJLN'
let scriptLoaded = false
let lastTrackedUrl: string | null = null

function injectGtagScript(): void {
  if (scriptLoaded) return
  scriptLoaded = true

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`
  document.head.appendChild(script)

  window.dataLayer = window.dataLayer || []
  window.gtag = function (..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  // Page views are sent explicitly by trackPageView, so config must not send one.
  window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false })
}

function removeGtagScript(): void {
  document
    .querySelectorAll('script[src*="googletagmanager.com/gtag"]')
    .forEach((el) => el.remove())

  window.dataLayer = []
  window.gtag = undefined

  // Delete GA cookies
  document.cookie.split(';').forEach((cookie) => {
    const name = cookie.split('=')[0]?.trim()
    if (name && (name.startsWith('_ga') || name.startsWith('_gid'))) {
      const hostname = window.location.hostname
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${hostname}`
    }
  })

  scriptLoaded = false
  lastTrackedUrl = null
}

/**
 * Send a GA4 page_view for the URL currently in the address bar.
 *
 * page_location is the full href, so gclid and utm_* on the landing URL reach
 * GA4 on the very first hit and the session is attributed to its real source.
 * Deduped by URL so the consent watcher and the router hook can never count
 * the same page twice.
 */
function trackPageView(): void {
  try {
    if (!scriptLoaded || typeof window.gtag !== 'function') return
    const url = window.location.href
    if (url === lastTrackedUrl) return
    lastTrackedUrl = url
    window.gtag('event', 'page_view', {
      page_location: url,
      page_title: document.title,
    })
  } catch {
    // Analytics must never break the app.
  }
}

/**
 * Fire a GA4 event. Safe to call unconditionally: no-ops during SSR, before
 * consent has been granted (window.gtag not yet installed), or if gtag is
 * otherwise unavailable. Never throws.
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

  watch(
    consentStatus,
    (status) => {
      if (status === 'accepted') {
        injectGtagScript()
        // The landing page (or the page the visitor accepted cookies on).
        // Title is already correct here: it comes from the pre-rendered HTML.
        void router.isReady().then(trackPageView)
      } else if (status === 'declined') {
        removeGtagScript()
      }
    },
    { immediate: true },
  )

  router.afterEach((_to, _from, failure) => {
    if (failure) return
    // Give the new page a moment to render so useHead has updated the title.
    window.setTimeout(trackPageView, 100)
  })
}
