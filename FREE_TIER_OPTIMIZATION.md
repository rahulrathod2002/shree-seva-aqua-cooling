# Firebase Free-Tier (Spark Plan) Optimization & Usage Estimate

## Spark Plan Quotas (Verified)

| Service | Free Limit | Resets |
|---|---|---|
| Cloud Firestore Reads | **50,000 / day** | Midnight Pacific Time |
| Cloud Firestore Writes | **20,000 / day** | Midnight Pacific Time |
| Cloud Firestore Deletes | **20,000 / day** | Midnight Pacific Time |
| Cloud Firestore Storage | **1 GiB total** | Hard cap |
| Cloud Firestore Egress | **10 GiB / month** | Monthly |
| Firebase Auth (Email/Pwd) | **50,000 MAU** (~3,000 DAU) | Monthly |
| Phone Auth (SMS OTP) | **Not available on Spark** | Avoided |
| Cloud Functions / Storage Bucket | **Not available on Spark** | Avoided |

> **Warning:** On the Spark plan, exceeding a daily quota pauses that service until reset (it does **not** automatically charge you).

## Architecture Optimizations Implemented

1. **Zero real-time `onSnapshot` listeners** — uses one-time queries with pull-to-refresh.
2. **6-hour AsyncStorage cache** for `businessSettings/public` and `banners` (saves ~90% of config reads).
3. **Pagination (`limit` + `startAfter`)** on bookings, ledger entries, and payments.
4. **Single-doc customer balance summary** (`customers/{uid}`) — dashboard loads balance in **1 read**.
5. **Bounded admin queries** and cached `appMeta/dashboardStats`.
6. **Local bundled banner artwork** (`assets/images/brand/*.jpg`) — zero Firebase Storage egress.
7. **No Cloud Functions / no polling loops**.

## Per-Operation Consumption

| Operation | Firestore Reads | Firestore Writes |
|---|---|---|
| Customer session open (cached config) | ~3 reads (`users`, `customers`, latest booking) | 0 |
| New booking (transaction) | ~2 reads | 2 writes (`bookings` + `availability`) + 1 notif |
| Delivery completion (delivery boy) | ~1 read | 2 writes (`deliveries` + `bookings`) + 2 notifs |
| Delivery ledger finalization (admin) | ~4–5 reads | 4–6 writes (`ledgerEntries`, `customers`, `bookings`, `deliveries`, optional `payments`, `auditLogs`) |
| Manual payment (admin) | ~2 reads | 3 writes (`payments`, `ledgerEntries`, `customers`) + 1 notif + 1 audit |

## Estimated Daily Usage Projections

Assumes ~25% of customers open the app daily and ~10% place a booking/delivery per day.

| Scale | Daily Active | Est. Reads / Day | % of 50k | Est. Writes / Day | % of 20k | Status |
|---|---|---|---|---|---|---|
| **100 customers** | 25 | ~400–800 | ~1.5% | ~120–250 | ~1.2% | Very Safe |
| **500 customers** | 125 | ~2,000–4,000 | ~8% | ~600–1,200 | ~6% | Very Safe |
| **1,000 customers** | 250 | ~4,500–8,500 | ~17% | ~1,200–2,400 | ~12% | Safe |

## Monitoring Usage

Monitor daily reads/writes inside **Firebase Console → Firestore Database → Usage** and **Authentication → Usage**. Upgrade to Blaze only if daily reads regularly exceed **35,000** (70% of free quota) or you later decide to enable SMS OTP / server-side FCM push.
