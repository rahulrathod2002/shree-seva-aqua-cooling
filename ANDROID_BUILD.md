# Android Build & Signing Guide

## Identifiers

- **Display Name**: `Shree Seva Aqua Cooling`
- **Package Name**: `com.shreesevaaqua.cooling`
- **Version**: `1.0.0` (`versionCode: 1`)
- **Output**: Signed Release APK (`eas.json` configured with `"buildType": "apk"`)

## Recommended: EAS Build (Cloud Signing & APK)

Because Android Studio / Android SDK is not installed locally on this machine, **EAS Build** builds and signs the APK cleanly in the cloud with a managed release keystore:

```bash
# 1. Login to Expo (free account)
npx eas-cli@latest login

# 2. Initialize EAS project (adds projectId to app.json)
npx eas-cli@latest init

# 3. Build signed production APK
npx eas-cli@latest build --platform android --profile production
```

EAS automatically creates, encrypts, and stores your Android release keystore securely outside Git. Always use the **same Expo project & keystore** for future app updates so users can install updates seamlessly over existing installs!

To back up your EAS keystore locally:
```bash
npx eas-cli@latest credentials -p android
```

## Alternative: Local Keystore + Gradle Build

If Android Studio & SDK are installed later:

```bash
# Generate release keystore OUTSIDE the Git repository
keytool -genkeypair -v -storetype PKCS12 -keystore ../shree-seva-release.keystore -alias shree-seva-key -keyalg RSA -keysize 2048 -validity 10000

# Prebuild native android folder & build release APK
npx expo prebuild --platform android --clean
cd android
./gradlew assembleRelease
```

Store `shree-seva-release.keystore` and its passwords safely offline (never commit to Git).
