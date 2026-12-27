# Database Schema — Cloud Firestore

All monetary amounts are stored as **integer paise** (`₹1 = 100 paise`) to prevent floating-point rounding defects.

| Collection | Document ID | Purpose | Client Write Access |
|---|---|---|---|
| `adminUsers` | `{uid}` | Trusted owner-provisioned admin registry | **None** (`false`) — Console/Admin SDK only |
| `users` | `{uid}` | Minimal identity & role profile | Customer creates own (`role='customer'`), updates contact fields only |
| `customers` | `{uid}` | Profile + consolidated financial summary (`balancePaise`) | Customer creates own with `0` counters; financial fields Admin-only |
| `deliveryBoys` | `{uid}` | Delivery partner profile & delivery counts | Admin only |
| `deliveryBoyCodes` | `{CODE}` | `DB001` → `{ authEmail, active }` (no PII) | Admin only (`get` public, `list` Admin only) |
| `bookings` | `{idempotencyKey}` | Water jar & event bookings + pricing snapshot | Customer creates `PENDING`, edits/deletes own `PENDING`; Delivery Boy updates assigned status; Admin full |
| `deliveries` | `{bookingId}` | Immutable delivery completion record | Assigned Delivery Boy creates (`verifiedByAdmin=false`); Admin verifies |
| `payments` | `{paymentId}` | Immutable payment/advance/refund/adjustment record | Admin create-only (`update/delete: false`) |
| `ledgerEntries` | `charge_{bookingId}` / `ledger_{paymentId}` | Immutable double-entry-style customer ledger | Admin create-only (`update/delete: false`) |
| `businessSettings` | `public` | Editable business info, pricing, purifier features | Admin only (cached 6h locally) |
| `banners` | `{bannerId}` | Promotional 16:9 carousel banners | Admin only (cached 6h locally) |
| `availability` | `YYYY-MM-DD` | Daily status & slot capacities | Admin full; Customer atomic `+1` slot increment inside booking transaction |
| `notifications` | `{id}` | In-app notifications | Scoped create; recipient marks `read=true` |
| `modificationRequests` | `{id}` | Post-confirmation modify/cancel/complaint requests | Customer creates; Admin resolves |
| `auditLogs` | `{id}` | Immutable security & financial audit log | Create-only (`update/delete: false`) |
| `appMeta` | `dashboardStats` | Aggregated Admin dashboard snapshot | Admin only |

## Balance Formula

```
balancePaise = totalBilledPaise - totalPaidPaise + totalRefundsAdjustmentsPaise
```

- Positive = customer owes business.
- Negative = advance credit.
- Every finalized delivery posts `charge_{bookingId}` **exactly once** inside a Firestore transaction.
