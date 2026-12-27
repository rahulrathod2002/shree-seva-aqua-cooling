# Android Build, Keystore & GitHub Actions Signing Guide

## Identifiers

- **Display Name**: `Shree Seva Aqua Cooling`
- **Package Name**: `com.shreesevaaqua.cooling`
- **Version**: `1.0.0` (`versionCode: 1`)
- **CI Workflow**: [`.github/workflows/android-release.yml`](./.github/workflows/android-release.yml)

---

## Step 1 — Generate Your Release Keystore (Run Once on Windows PowerShell)

> **CRITICAL:** Save your keystore file and passwords in a secure offline backup (e.g., encrypted drive/password manager). **Never commit the `.keystore` file or passwords to Git.** The same keystore must be used for every future update so Android lets users update seamlessly.

```powershell
# Creates the keystore OUTSIDE your Git repository
keytool -genkeypair -v `
  -storetype PKCS12 `
  -keystore "$env:USERPROFILE\shree-seva-release.keystore" `
  -alias shree-seva-key `
  -keyalg RSA `
  -keysize 2048 `
  -validity 10000
```

You will be prompted for:
- Keystore password (remember as `ANDROID_KEYSTORE_PASSWORD`)
- Key password (can match keystore password; remember as `ANDROID_KEY_PASSWORD`)
- Certificate details (Name, Org: `Shree Seva Aqua Cooling`, City: `Omerga`, State: `Maharashtra`, Country: `IN`)

## Step 2 — Base64-Encode Your Keystore (and Optional `google-services.json`)

```powershell
# Copy keystore Base64 string straight to clipboard (Windows PowerShell)
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\shree-seva-release.keystore")) | Set-Clipboard
Write-Output "Keystore Base64 copied to clipboard!"
```

Optional (if you want `google-services.json` written during CI):
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes(".\google-services.json")) | Set-Clipboard
Write-Output "google-services.json Base64 copied to clipboard!"
```

## Step 3 — Add GitHub Repository Secrets

Go to your GitHub Repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** and add:

| Secret Name | Value | Required |
|---|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64 output of `shree-seva-release.keystore` | **Yes** |
| `ANDROID_KEYSTORE_PASSWORD` | Your keystore password | **Yes** |
| `ANDROID_KEY_ALIAS` | `shree-seva-key` | **Yes** |
| `ANDROID_KEY_PASSWORD` | Your key password | **Yes** |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Value from `.env.local` | **Yes** |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | `shree-seva-aqua-cooling.firebaseapp.com` | **Yes** |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | `shree-seva-aqua-cooling` | **Yes** |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | `shree-seva-aqua-cooling.firebasestorage.app` | **Yes** |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `137413033046` | **Yes** |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | Value from `.env.local` | **Yes** |
| `ANDROID_GOOGLE_SERVICES_JSON_BASE64` | Base64 of `google-services.json` | Optional |

## Step 4 — Trigger a Direct Signed APK Release

Push a version tag (or run **Actions → Build & Release Signed Android APK → Run workflow**):

```bash
git tag v1.0.0
git push origin main --tags
```

GitHub Actions will:
1. Run `tsc --noEmit`, `expo lint`, and `node scripts/test-core.mjs`.
2. Generate the native Android project with `expo prebuild --clean`.
3. Sign the release APK using your keystore secrets.
4. Verify the APK signature using `apksigner`.
5. Compute SHA-256 checksum & file size.
6. Publish the **signed APK** directly to **GitHub Releases**.
7. Delete the keystore & `.env.local` from the runner.
