# SAMANI: guide for working in this repo

SAMANI ("Furniture, Made Accessible") is a premium multi-vendor furniture marketplace for Tanzania.
The repo holds the customer frontend (web, PWA and Capacitor Android/iOS) and a shared domain
package. No backend exists yet. Status, the phase roadmap and decision history are in `DEVELOPMENT.md`.
Update that file whenever a phase item lands.

## Commands

Run from the repo root (npm workspaces):

```bash
npm install
npm run dev         # Vite dev server, uses the demo catalogue when VITE_API_URL is empty
npm test            # vitest (apps/web/src/test), must stay green
npm run typecheck   # tsc -b across workspaces
npm run build       # tsc -b && vite build (+ service worker)
```

Android debug APK (needs JDK 21 from Android Studio):

```bash
cd apps/web
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME=$HOME/Library/Android/sdk
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Before reporting work as done, run tests, typecheck and the build. For any UI change, also check it
in the browser at desktop width and at about 390px.

## Layout

```
apps/web/src/
  api/          ApiClient contract (types.ts), http.ts (Fastify /api/v1), demo.ts (seed adapter), hooks.ts (TanStack Query)
  components/   ui/ primitives · layout/ (TopBar, Dock, TabBar, Footer, LiquidFilters, sheets) · product/
  data/seed.ts  development-only catalogue, used only when VITE_API_URL is empty
  features/     pricing.ts (resolves cart lines and delegates to @samani/shared)
  lib/          i18n.ts (sw/en), media.ts, motion.ts, env.ts, format.ts, haptics.ts
  pages/        route screens, lazy-loaded except Home. Help.tsx serves /help/:topic
  stores/       Zustand (cart, wishlist, prefs, recent, studioDraft, toast), persisted via storage.ts
  styles/       index.css: Tailwind v4 @theme tokens and the glass/liquid utilities
packages/shared/src/  money.ts, regions.ts, domain.ts, schemas.ts (Zod), commerce.ts (pricing math)
apps/web/android/     Capacitor-generated native project (tracked). local.properties is machine-specific
```

Stack: Vite 8, React 19, TypeScript (strict, `noUncheckedIndexedAccess`), Tailwind v4, Motion
(`motion/react`), TanStack Query, Zustand, React Hook Form with Zod, React Router 7, Lucide icons,
Capacitor 8 and vite-plugin-pwa.

## Business rules (do not break)

- **Money** is always an integer number of TZS. Percentages are basis points (`applyBps`). Never use floats for money.
- **One pricing source**: `@samani/shared` `groupBySeller`, `checkoutTotals`, `sellerDeliveryFee`
  and `commissionFor`. Client totals are previews only. The future API must reuse the same functions.
- **Multi-seller orders**: each seller is a separate fulfilment and ships separately.
  - Delivery is charged once per seller, at that seller's largest item fee.
  - The fee is waived when the order passes the seller's free-delivery threshold.
  - The fee is `null` when a quote is required.
- **Commission**: 4% on ready-made items and 3% on custom work, charged on product value only, never on delivery.
- **Payments**: the client never marks an order paid. Orders start as `awaiting_seller_confirmation`,
  and only the payment provider's confirmation counts. Order creation sends an `Idempotency-Key`.
- **Demo adapter**: it is selected only by an empty `VITE_API_URL`, and seed data stays in `data/seed.ts`.
  New data features must be added to the `ApiClient` contract and to both adapters.
- **Legal copy**: privacy and terms pages are drafts marked "pending legal review". Do not present them as final.

## UI conventions

- **Brand tokens** (set by the spec): forest `#153D2C`, forest-deep `#102D20`, ivory `#F5F5F0`, sage `#DDE5DA`,
  gold `#C6A56B`, ink `#171B18`, muted `#646A64` (adjusted from `#747A74` for contrast), line `#E7E9E3`.
  Use the tokens from `@theme`. Do not hard-code hex values in components.
- **Language**: Kiswahili is the default and English is second. Every user-facing string goes through
  `useT()` in `lib/i18n.ts`, with both `sw` and `en`, and so do validation messages (`err_*` keys).
- **Format**: format money with `formatTzs`, and Tanzanian phone numbers with the shared `tzPhone` schema (+255).
- **Font and icons**: Geist Variable (self-hosted) and Lucide icons only.
- **Motion**:
  - Default to critically damped springs. Add bounce only after a momentum gesture (sheets, lens).
  - Use `useMotionValue` for pointer-driven values, never `useState`.
  - Everything must degrade under `prefers-reduced-motion`.
- **Liquid glass** is a CSS approximation of Apple's material:
  - `liquid`, `liquid-lens`, `liquid-panel` for the dock, cart orb, top bar pill and footer.
  - `glass`, `glass-dark`, `glass-sheen` for older surfaces.
  - SVG refraction (`LiquidFilters.tsx`) applies only under `html.refract`, i.e. on Chromium.
    Other engines get blur only.
  - Keep the `prefers-reduced-transparency` and `prefers-contrast` fallbacks.
  - Never stack two light glass surfaces.
- **States**: every data view needs loading (skeleton), empty and error states. Tap targets are at least 44px.
- **Chrome**: the desktop Dock is top-centre inside `TopBar`, and the mobile Dock is fixed at the bottom
  via `TabBar`. The footer is hidden on checkout and Custom Studio.

## Gotchas learned the hard way

- **Backdrop filter**: write only the standard `backdrop-filter`, never a hand-written `-webkit-backdrop-filter`.
  Lightning CSS collapses the pair to the prefixed form alone, which Android WebView (Chrome 156) ignores,
  so the blur silently disappears.
- **Horizontal scrollers** must use the `scroll-row` utility (`contain: paint`). Otherwise Android WebView
  widens the layout viewport to about 1720px and pushes the fixed header and dock off-screen.
- **Service worker**: register it on the web only, in production. On native, `main.tsx` unregisters
  any worker because it served stale bundles after APK updates. Run `adb shell pm clear tz.samani.app`
  if an old bundle sticks.
- **ScrollRestoration** uses a boot-timestamp key for the "default" entry, so a fresh load does not
  restore a stale position.
- **See-through footer wordmark**: it is a compact `background-clip:text` strip. Its background is aligned
  to the cover photo by `useCoverAlign` (ResizeObserver). Keep the layer small, because large clip-text
  layers are expensive.
- **Debugging the Android WebView**: forward the devtools socket for the pid from `pidof tz.samani.app`.
  Other apps' WebView sockets also show up in the list.
- **Vitest config**: `vite.config.ts` imports `defineConfig` from `vitest/config` so the `test` key type-checks.

## Not built yet

Next is Fastify, Drizzle and PostgreSQL in `apps/api`, implementing the `ApiClient` contract. After that:
auth, seller dashboard, R2 uploads with a Sharp pipeline, quotations, payments (Selcom, AzamPay,
ClickPesa, Pesapal), delivery tracking, admin, messaging, SEO prerendering and dark mode.
See the phase table in `DEVELOPMENT.md`. Do not add placeholder screens for these.

## Git

- Commit only when asked. Branch off `main` first.
- Commit messages must not include "Co-authored-by" trailers or mention Claude, Anthropic or AI assistance.
  Authorship belongs solely to the user.
