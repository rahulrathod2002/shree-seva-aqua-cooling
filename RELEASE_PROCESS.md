# Release Process — GitHub Releases & In-App Updates

## Publishing a New Version (e.g., `v1.0.0`)

1. Bump `version` and `android.versionCode` in `app.json` and `APP_VERSION` in `src/constants/business.ts`.
2. Verify checks:
   ```bash
   npx tsc --noEmit
   npx expo lint
   node scripts/test-core.mjs
   ```
3. Build signed release APK:
   ```bash
   npx eas-cli@latest build --platform android --profile production
   ```
4. Download the `.apk` file and compute its SHA-256 checksum (PowerShell):
   ```powershell
   Get-FileHash .\shree-seva-aqua-cooling-v1.0.0.apk -Algorithm SHA256
   ```
5. Commit, tag, and push source code:
   ```bash
   git add .
   git commit -m "Release v1.0.0"
   git tag v1.0.0
   git push origin main --tags
   ```
6. Create a GitHub Release for tag `v1.0.0` (`gh release create` or GitHub web UI), attach the signed `.apk`, and include:
   - Version number & build date
   - Release notes
   - Minimum Android version (Android 7.0+ / API 24+)
   - APK size & SHA-256 checksum
   - Installation instructions (enable "Install unknown apps" when prompted)
7. Verify the direct download URL resolves:
   `https://github.com/rahulrathod2002/shree-seva-aqua-cooling/releases/latest`
8. Installed apps automatically detect the new version via the GitHub Releases API and show a **Download & Install Update** button!
