# Shree Seva Aqua Cooling

<p align="center">
  <img src="./assets/images/Shree%20Seva%20Aqua%20Cooling%20Banner.png" alt="Shree Seva Aqua Cooling Banner" width="100%" />
</p>

<p align="center">
  <strong>Complete Production-Ready Water Delivery & Booking Management Android Application</strong><br/>
  Panchal Nagar, Diggi Road, Omerga, Maharashtra, India
</p>

<p align="center">
  <a href="https://github.com/rahulrathod2002/shree-seva-aqua-cooling/releases/latest">
    <img src="https://img.shields.io/badge/Download_APK-Latest_Release-0284C7?style=for-the-badge&logo=android&logoColor=white" alt="Download Latest Android APK" />
  </a>
</p>

> **Direct Download:** [Download Latest Signed Android APK](https://github.com/rahulrathod2002/shree-seva-aqua-cooling/releases/latest)
> *(Updates are also detected automatically inside the app with a direct Download & Install button.)*

---

## Features

- **Customer App**: Email/Password auth, 16:9 auto-sliding promotional carousel, Regular & Urgent water jar booking (with 1.5 km radius check), Event/Festival bookings with 24-hour advance notice warning, live slot availability, single consolidated clickable Balance Card, immutable financial ledger, payment & delivery history, edit/cancel pending bookings, post-confirmation modification requests, profile management, Light/Dark/System theme.
- **Admin Console**: Live dashboard KPIs, booking search/filter/confirmation/rejection/editing, delivery partner assignment, customer management & account ledger, record Cash/UPI/Bank Transfer/Advance/Refund/Adjustment payments, Delivery Boy account creation (`DB001` ID + Password via secondary Firebase Auth session), dynamic pricing management, daily availability & slot capacity control, promotional banner CMS, business settings, modification/complaint resolution, immutable audit logs.
- **Delivery Boy App**: Login with unique Delivery Boy ID + Password, view ONLY assigned orders (no access to other customers/revenue), one-tap call customer, mark Out for Delivery, record Full/Partial delivery & collection reported, report Customer Unavailable / Failed delivery with notes, delivery history.
- **Water Purifier Transparency**: **TDS Control** is active (separate from ozonation; ozonation does not reduce TDS). Both **Ozone Treatment (Ozonation)** and **UV Purification** are accurately marked as **Upcoming Features**.
- **In-App GitHub Release Updater**: Checks GitHub Releases API for newer versions and downloads/launches the signed Android APK installer directly from inside the app.
- **Firebase Spark Free-Tier Optimized**: Zero Cloud Functions, zero Cloud Storage buckets, zero Phone Auth SMS billing. Uses `firestore.rules`, `firestore.indexes.json`, local caching with TTL, pagination, one-time queries, and deterministic idempotent ledger IDs.

## Tech Stack

- **Mobile**: React Native 0.88, Expo SDK 58, TypeScript 6, Expo Router v58 (declarative `Stack.Protected`), React Hook Form, Zod v4, Zustand, Expo Image, Expo Linear Gradient, Expo Notifications, Expo File System, Expo Intent Launcher
- **Backend**: Firebase Authentication (Email/Password) + Cloud Firestore (`asia-south1`, Mumbai)
- **Build**: EAS Build (`android.buildType: apk`) / signed Android release APK


## Documentation

1. [SETUP.md](./SETUP.md) — Local development setup
2. [FIREBASE_SETUP.md](./FIREBASE_SETUP.md) — Firebase configuration & initial Admin provisioning
3. [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — Firestore collections, fields, and invariants
4. [SECURITY.md](./SECURITY.md) — Security model, RBAC, and Firestore rules
5. [FREE_TIER_OPTIMIZATION.md](./FREE_TIER_OPTIMIZATION.md) — Spark free-tier read/write budgets (100 / 500 / 1,000 customers)
6. [CUSTOMER_GUIDE.md](./CUSTOMER_GUIDE.md) — Customer manual
7. [ADMIN_GUIDE.md](./ADMIN_GUIDE.md) — Admin manual
8. [DELIVERY_BOY_GUIDE.md](./DELIVERY_BOY_GUIDE.md) — Delivery Partner manual
9. [ANDROID_BUILD.md](./ANDROID_BUILD.md) — Building & signing the release APK
10. [RELEASE_PROCESS.md](./RELEASE_PROCESS.md) — Publishing GitHub Releases
11. [DEVELOPMENT_PROGRESS.md](./DEVELOPMENT_PROGRESS.md) — Execution log

## Quick Start

```bash
npm install
cp .env.example .env.local   # fill in Firebase web config
npx expo start
```

## Verification

```bash
npx tsc --noEmit
npx expo lint
node scripts/test-core.mjs
```

## License

MIT — see [LICENSE](./LICENSE).
