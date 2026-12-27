# Firebase Setup Guide — Shree Seva Aqua Cooling

## Project Details

- **Project ID**: `shree-seva-aqua-cooling`
- **Project Number**: `137413033046`
- **Firestore Region**: `asia-south1` (Mumbai, closest to Omerga, Maharashtra)
- **Android Package**: `com.shreesevaaqua.cooling`
- **Plan**: **Spark (Free Tier)** — NO Blaze billing enabled.

## Authentication Decision (Spark Free-Tier Requirement)

Firebase Phone Authentication (SMS OTP) and Cloud Functions require the paid **Blaze** plan. To stay 100% on the free **Spark** plan without insecure fake authentication:

1. **Customers**: Standard Firebase **Email + Password** authentication with mandatory full name, phone number, and delivery address stored in Firestore. Password reset uses Firebase `sendPasswordResetEmail`.
2. **Admins**: Standard Firebase **Email + Password** authentication verified strictly by an owner-provisioned document in `adminUsers/{uid}` (rules set `allow write: if false`).
3. **Delivery Boys**: Admin creates a Delivery Boy ID (e.g., `DB001`) + login email + initial password using a short-lived secondary Firebase App instance (does not sign out the Admin). No plaintext passwords are stored anywhere in Firestore.

## Required One-Time Firebase Console Step

1. Go to **Firebase Console → Build → Authentication → Sign-in method**.
2. Enable **Email/Password** provider and click **Save**.

## Deploy Rules & Indexes

```bash
firebase deploy --only firestore:rules,firestore:indexes --project shree-seva-aqua-cooling
```

## Initial Admin Account Provisioning (Owner-Only)

**Never allow admin self-registration inside the app.**

1. In **Firebase Console → Authentication → Users**, click **Add user** and create the owner's email & strong password.
2. Copy the new user's **UID**.
3. Go to **Firestore Database → Data → Start collection**:
   - Collection ID: `adminUsers`
   - Document ID: `<paste UID>`
   - Fields:
     - `email` (string): owner email
     - `name` (string): `"Shree Seva Admin"`
     - `createdAt` (number): current epoch milliseconds (e.g., `1766810000000`)
4. Sign in to the app using that email & password — you will automatically enter the **Admin Console**.
5. Optional: Set your initial jar price in **Manage → Pricing Management** and seed the 5 promotional banners in **Manage → Promotional Banners**.
