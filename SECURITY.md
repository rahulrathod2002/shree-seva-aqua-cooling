# Security Architecture — Shree Seva Aqua Cooling

## Role-Based Access Control (Enforced in `firestore.rules`)

1. **Admin Authority**: Verified exclusively via `exists(/databases/$(database)/documents/adminUsers/$(request.auth.uid))` (or custom claim `admin == true`). Clients can **never** create or modify `adminUsers`.
2. **Customer Isolation**: Customers can only read/edit their own `users/{uid}`, `customers/{uid}`, `bookings`, `payments`, `ledgerEntries`, `deliveries`, and `modificationRequests`.
3. **Booking Lock Lifecycle**:
   - `PENDING`: Customer can edit, cancel, or delete their own booking.
   - `CONFIRMED` / `ASSIGNED` / `OUT_FOR_DELIVERY`: Customer direct edits/deletes are **denied by Firestore rules**. Customer can only submit a `modificationRequests` document for admin approval.
   - `DELIVERED`: Locked permanently. Customer can submit a complaint request.
4. **Delivery Boy Isolation**: Delivery boys can only read/update bookings where `assignedDeliveryBoyUid == request.auth.uid`. They **cannot** list customers, read other delivery boys' orders, view global revenue, or mutate `customers/{uid}.balancePaise` / `payments` / `ledgerEntries`.
5. **Financial Record Protection**:
   - `payments` and `ledgerEntries` are **create-only** by Admin (`allow update, delete: if false`).
   - Deterministic IDs (`charge_{bookingId}`, `pay_col_{bookingId}`, `ledger_{paymentId}`) prevent double-charging or duplicate payment credits on network retries.
6. **Audit Trail**: `auditLogs` is append-only (`allow update, delete: if false`).
7. **Secrets Hygiene**: `.env.local`, `google-services.json`, keystores, APKs, and service-account keys are excluded in `.gitignore`.
8. **No Plaintext Passwords**: All passwords are handled exclusively by Firebase Authentication.
