# Contributing

Conventions for this repo, derived from the current codebase. This file did not
exist before the Portfolio section was added (2026-09) -- if something here
turns out to be wrong or out of date, fix the doc in the same change that
breaks it.

## Stack

Vue 3 + `<script setup lang="ts">`, Vite, `vite-ssg` (static prerendering to
`dist/`), Vue Router 4, `vue-i18n`, `@unhead/vue`, Tailwind CSS. No backend --
the contact form posts via EmailJS. Deployed to GitHub Pages.

## Component inventory

```
src/
├── pages/                  One file per route (or one shared template for a
│                            family of routes -- see "Route patterns" below).
├── components/
│   ├── layout/              SiteHeader, SiteFooter, SkipLink, MobileMenu,
│   │                        NavDropdown -- the page shell.
│   ├── home/                Home-page sections (incl. BespokeSection) +
│   │                        CallToAction (reused by most pages as the
│   │                        closing section).
│   ├── services/             ServiceCard.
│   ├── portfolio/           PortfolioCard, PortfolioEmptyState.
│   ├── contact/              ContactForm, FormField.
│   ├── cookie/                CookieBanner.
│   └── shared/               BaseButton, SectionHeading, FaqSection,
│                            BrandLogo -- generic, reused across pages.
├── composables/              useSeoMeta, usePageSchema,
│                            useContactForm, useCookieConsent, useAnalytics.
├── data/                    Structural, non-copy facts about a data-driven
│                            set of pages (slugs, tech lists, external
│                            links, image paths) -- typed via src/types. The
│                            actual copy for each entry lives in i18n, not
│                            here; see "i18n" below.
├── i18n/                    en.json (all site copy), locales.ts, index.ts.
├── seo/                     siteSchema.ts -- the site-wide JSON-LD graph.
├── router/index.ts           Route table (see below).
└── types/index.ts            Shared interfaces + the RouteMeta augmentation.
```

Before adding a new shared component, check `components/shared/` -- reuse
`PageHero`, `PageSection`, `RuledGrid`, `RuledList`, `LinkRows`, `BaseButton`
and `FaqSection` rather than one-off markup. Design tokens (ink, paper,
signal, accent, fonts, square corners) live in `src/assets/styles/main.css`;
signal orange is a fill colour only, never text on paper (contrast).
`BaseButton` only renders an internal `router-link` or a `<button>`; for an
external link, use a plain `<a>` styled to match (see `PortfolioDetail.vue`'s
"visit site" link) rather than misusing `BaseButton`'s props.

## Route patterns

Routes are defined once in the `pages` array in `src/router/index.ts`. A new
page needs one entry there.

Two shapes exist for "one template, many pages":

1. **Fixed, enumerable set -- meta-driven.** The four `/services/*` detail
   pages all render `ServiceDetailPage.vue`, distinguished by a
   `serviceKey` set per-route in the `pages` array. Use this when the set of
   pages is small and known (new entries are still rare, deliberate edits).
2. **Open-ended set -- param-driven.** `/portfolio/:slug` renders
   `PortfolioDetail.vue`, which reads `route.params.slug` and looks the item
   up in `src/data/portfolio.ts` at render time. Use this when the content is
   data (grows over time, no fixed list to hand-maintain in the router).

**Dynamic (`:param`) routes and prerendering:** a `:slug`-style path has no
concrete value for `vite-ssg` to prerender on its own, and `:` is an illegal
filename character on Windows, so `vite.config.ts`'s `ssgOptions.includedRoutes`
does two things: filters out any remaining `:`-containing path (the 404
catch-all, and `/portfolio/:slug` itself), then expands the real detail
pages by mapping `portfolioItems` to concrete paths (`/portfolio/intercopy`,
...) and appending them. Vue Router resolves a
pushed concrete path against the `:slug` pattern route automatically -- no
literal route needs registering per item. Add a portfolio entry and its
detail page prerenders on the next build with no other change; if the array
is empty, that item's detail pages simply don't exist yet (nothing to
enumerate), same as the section behaved before InterCopy was added.

Each route also carries `meta.seoKey` (drives the page's title/description
via `t('seo.<seoKey>.*')` in `useSeoMeta`, called once globally in `App.vue`
-- **do not call `useSeoMeta()` from a page**) and optionally
`meta.noindex: true`, which forces `noindex, follow` regardless of `seoKey`
and keeps the route out of `sitemap.xml` (see "SEO" below). Use it for a
real, linkable page that has no indexable content yet -- the portfolio
routes carried it while `portfolioItems` was empty, and it came off both
routes in the same change that added the first real entry. Unlike the 404
route, a `noindex` route keeps its canonical tag.

Breadcrumb JSON-LD for *top-level* pages is generated centrally in
`useSeoMeta.ts` from `pathLabelKeys` -- add one `'/path': 'i18n.key'` entry
there and the breadcrumb schema follows automatically (see the `/portfolio`
entry). This only works for paths with a static label; a param-driven detail
page has no static label for its last segment (the item's title lives in
i18n, keyed by slug, not in a lookup table of paths), so its own
`BreadcrumbList` + `CreativeWork` JSON-LD is built and passed to
`usePageSchema` directly in the page component instead -- see
`PortfolioDetail.vue` and `breadcrumbListSchema`/`creativeWorkSchema` in
`usePageSchema.ts`.

## i18n

The site is English only (en-GB). The Welsh `/cy/` tree was removed in the
October 2026 redesign; `scripts/generate-sitemap.mjs` writes redirect stubs
at every old `/cy/...` path so existing links land on the English page.
vue-i18n is kept purely as a copy store: every on-page string lives in
`src/i18n/en.json` and is read with `t()` / `tm()`.

Copy rules: no em dashes, no "honestly", "up front", "straight answers" or
similar filler, no ", not X" contrast reflex. Write in first person ("I") --
Vanguard is a one-person studio. Contact is by email or phone; don't promise
video calls.

Escape any `@` in a locale string as `{'@'}` -- vue-i18n treats a bare `@` as
linked-message syntax during SSR compilation and the build will fail.

**Copy for a data-driven set of items** (e.g. each portfolio case study)
lives under `portfolioItems.<slug>.*` in both locale files -- title, client,
status, summary, description, features -- exactly like `serviceDetail.<key>.*`
already does for the four services. Only genuinely non-copy, non-translated
facts (tech/tool names, image paths, external URLs, the slug itself) live on
the `PortfolioItem` object in `src/data/portfolio.ts`. A component resolves
an item's copy with `t(\`portfolioItems.${item.slug}.title\`)` etc., the same
pattern `ServiceDetailPage.vue`'s `c()` helper uses for `serviceKey`.

For a **variable-length translated list** (a project's feature bullets,
unlike a service's fixed 8-item checklist), read it with `tm()` from
`useI18n()` rather than `t()` -- `tm(\`portfolioItems.${slug}.features\`)`
returns the JSON array for the current locale as-is, no need to pre-declare
how many items exist or iterate fixed `f1..fN` keys.

## SEO / structured data

- `useSeoMeta()` (called once, in `App.vue`) owns title, description, OG/
  Twitter tags, canonical, hreflang, `<html lang>`, robots, and the
  site-wide + breadcrumb JSON-LD.
- `usePageSchema()` (called per-page, in `<script setup>`) layers additional
  JSON-LD on top -- e.g. `FAQPage` on service pages, `CollectionPage` on the
  portfolio index, `CreativeWork` on a portfolio detail page. Only add schema
  that matches content actually visible on the page.
- Title 41-67 characters, description 128-160 characters -- matches the rest
  of the site's search-result truncation targets.
- Adding a route requires no manual sitemap edit: `scripts/generate-sitemap.mjs`
  walks the actual `dist/` output after build. The one exception is a
  `noindex` route that still gets a static file (unlike the 404 catch-all,
  which never prerenders) -- add its base path to `EXCLUDED_FROM_SITEMAP` in
  that script in the same change that sets `noindex: true` on the route, and
  remove both together once the route has real content.

## CSS tokens

Defined in `src/assets/styles/main.css` under `@theme`. Key ones:
`bg-primary` / `bg-primary-dark` (header/footer, hero sections),
`bg-surface` (alternating section background against `bg-white`),
`border-border`, `text-text-primary` / `text-text-secondary`, `bg-accent`
(CTA buttons only), `bg-success` / `bg-error`. `--color-accent-cyan` is
dark-surface-only -- it fails contrast on white.

Layout conventions: hero `bg-primary text-white py-16 sm:py-20`; sections
`py-16 lg:py-24` alternating `bg-white`/`bg-surface` with `aria-labelledby`;
container `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`; cards `bg-white
rounded-lg p-6 border border-border`; icon chip `w-12 h-12 rounded-lg
bg-primary/10 text-primary flex items-center justify-center`.

## Header nav

`SiteHeader.vue`'s `navEntries` currently holds five top-level slots (Home,
Services group, Portfolio, Pricing, About group) plus the "Get a Quote" CTA
and the language toggle. Contact was deliberately dropped from top-level nav
because the CTA covers it. If you need to add another top-level entry, check
it doesn't wrap at the 1024-1280px breakpoint band specifically -- that band
has broken before (hamburger showing while desktop nav also shows, or vice
versa). Verify live in a browser, not just by reading the CSS.

Any dropdown/menu markup must use `v-show`, not `v-if` (see `NavDropdown.vue`).
The site is statically prerendered with `vite-ssg`; `v-if` strips hidden
markup out of the served HTML entirely, which has silently dropped nav links
from crawlers before.

## Accessibility

WCAG 2.1/2.2 AA. Skip link targets `#main-content` (set in `App.vue`).
Section headings use `aria-labelledby` pointing at a real heading `id` --
check the id exists when adding a new section, not just the reference.
Focus moves to `#main-content` on route change (handled globally). Dropdowns
and the mobile menu manage focus and Escape-to-close themselves --
see `NavDropdown.vue` / `MobileMenu.vue` before building another one.
