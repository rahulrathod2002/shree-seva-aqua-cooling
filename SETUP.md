# Setup Guide — Shree Seva Aqua Cooling

## Prerequisites

- Node.js 20+ (project verified on Node 26)
- npm 10+
- Git
- Firebase CLI (`npm install -g firebase-tools`)
- Expo account (free) for EAS Cloud APK builds — or local Android Studio/SDK

## Steps

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Environment variables**
   Copy `.env.example` to `.env.local` and set your Firebase client values:
   ```env
   EXPO_PUBLIC_FIREBASE_API_KEY=...
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=shree-seva-aqua-cooling.firebaseapp.com
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=shree-seva-aqua-cooling
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=shree-seva-aqua-cooling.firebasestorage.app
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=137413033046
   EXPO_PUBLIC_FIREBASE_APP_ID=...
   EXPO_PUBLIC_GITHUB_REPO=rahulrathod2002/shree-seva-aqua-cooling
   ```
   Never commit `.env.local`, `google-services.json`, keystores, or service-account keys.

3. **Start the dev server**
   ```bash
   npx expo start
   ```

4. **Typecheck, Lint, and Tests**
   ```bash
   npx tsc --noEmit
   npx expo lint
   node scripts/test-core.mjs
   ```
