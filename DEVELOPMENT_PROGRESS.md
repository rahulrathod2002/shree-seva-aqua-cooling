# Development Progress — Shree Seva Aqua Cooling

Last updated: 2026-12-27

## Phase Status

- [x] **Phase 1 — Inspection and Planning**
- [x] **Phase 2 — Project Foundation** (SDK 58 deps, theme system, reusable UI kit, brand icon + 5 banners, `app.json`, `eas.json`)
- [x] **Phase 3 — Firebase** (Android + Web apps registered, Firestore `(default)` created in `asia-south1`, `firestore.rules` + `firestore.indexes.json` deployed live)
- [x] **Phase 4 — Customer Application**
- [x] **Phase 5 — Admin Application**
- [x] **Phase 6 — Delivery Boy Application**
- [x] **Phase 7 — Integration & In-App GitHub Updater** (GitHub Releases API checker + direct APK download/install modal + `README.md` download badge)
- [x] **Phase 8 — Security, Optimization & Docs** (all 11 documentation files complete)
- [x] **Phase 9 — Verification**
  - `npx tsc --noEmit`: **0 errors**
  - `npx expo lint`: **0 errors, 0 warnings**
  - `node scripts/test-core.mjs`: **9/9 passed** (₹225 / ₹100 paid / ₹125 balance, urgent, partial delivery, bulk discount, advance credit, multi-payment/refund, float safety, idempotency, semver updater)
  - Secrets verified gitignored (`.env.local`, `google-services.json`)
- [ ] **Phase 10 — Signed APK Build & GitHub Release** (Blocked pending owner actions listed below)

## Updates (2026-12-27 — Cleanup, Admin Provisioning, Shree Branding & CI Release Workflow)

- **Admin Provisioned**: `shreeseva.aqua@gmail.com` (UID: `f8RcPNytINRrBmO0DPrb5iZE1Hs1`) added to `adminUsers/{uid}` and `users/{uid}` in Firestore; `businessSettings/public` seeded live.
- **Project Cleanup**: Removed unused Expo/React starter assets (`assets/expo.icon/`, `assets/images/tabIcons/`, `expo-logo.png`, `expo-badge*.png`, `react-logo*.png`, `logo-glow.png`, `tutorial-web.png`, old `app-icon.jpg`), dead code (`src/global.css`, `src/hooks/use-color-scheme*.ts`, `scripts/reset-project.js`), and oversized raw originals.
- **Shree Branding Wired**: Optimized `Shree Seva Aqua Cooling Eco Emblem.png` into app icons (`icon.png`, `android-icon-foreground.png`, `splash-icon.png`, `favicon.png`, `brand/shree-emblem.png`) and `Shree Seva Aqua Cooling Banner.png` into `brand/shree-banner.jpg` (1280×720, 273 KB), featured unobstructed as the #1 slide in the 16:9 carousel and in `README.md`.
- **GitHub Actions Direct Signed APK Workflow**: Created `.github/workflows/android-release.yml` to verify checks, prebuild Android, sign APK with GitHub Secrets keystore, verify signature with `apksigner`, compute SHA-256, and publish directly to GitHub Releases. Updated `ANDROID_BUILD.md` with step-by-step keystore & secrets setup.
- **Live Firebase Connectivity Verified**: Public read of `businessSettings/public` succeeded; unauthenticated read of `adminUsers/{uid}` and write to `businessSettings/public` were denied by live `firestore.rules`; Auth API endpoint returned HTTP 200.

## Updates (2026-12-27 — AM/PM Timestamps, Extra/Walk-in Sales & Admin Banner Carousel)

- **AM/PM Timestamps Everywhere**: Added deterministic `formatTimeAMPM()` and updated `formatDateTimeDisplay()` to always use 12-hour `AM`/`PM`. Captured `bookedTimeAMPM`, `deliveredTimeAMPM`, `paidTimeAMPM`, `occurredTimeAMPM`, and `soldTimeAMPM` across bookings, deliveries, payments, ledger entries, direct sales, notifications, and audit logs.
- **Extra / Walk-in Bottle Sales (`directSales`)**: Added Firestore collection, deployed strict RBAC rules (delivery boy creates own, admin views all/creates, immutable `update/delete: false`) & composite indexes, added **Extra Sale** tab for Delivery Boys (`src/app/(delivery)/extra-sale.tsx`), and **Extra / Walk-in Sales** screen for Admin (`src/app/(admin)/extra-sales.tsx`). Included in Admin today's revenue & jars delivered KPIs.
- **Admin Banner Carousel**: Wired `assets/images/Shree Seva Aqua Cooling Banner.png` directly into `PromoCarousel` and placed it right above **Total Pending Customer Balances** on the Admin Dashboard (`src/app/(admin)/index.tsx`).

## Pending External Owner Actions

1. **GitHub Keystore & Secrets**: Generate `shree-seva-release.keystore` locally, base64-encode it, and add the secrets listed in `ANDROID_BUILD.md` to your GitHub repository.
2. **Push & Tag Release**: Connect your GitHub remote (`git remote add origin <url>`), push `main`, and push tag `v1.0.0` (or trigger the workflow manually from GitHub Actions).
