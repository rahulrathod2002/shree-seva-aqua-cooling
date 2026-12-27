import fs from 'node:fs';
import path from 'node:path';

const gradlePath = path.join(process.cwd(), 'android', 'app', 'build.gradle');
if (!fs.existsSync(gradlePath)) {
  console.error(`build.gradle not found at ${gradlePath}`);
  process.exit(1);
}

let gradle = fs.readFileSync(gradlePath, 'utf8');

const releaseSigningBlock = `
        release {
            storeFile file('shree-seva-release.keystore')
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword System.getenv('ANDROID_KEY_PASSWORD')
            enableV1Signing true
            enableV2Signing true
            enableV3Signing true
        }`;

// Check only by marker so we never accidentally match `release {` inside `buildTypes`
if (!gradle.includes("shree-seva-release.keystore")) {
  if (!/signingConfigs\s*\{/.test(gradle)) {
    console.error('Could not find signingConfigs block in android/app/build.gradle');
    process.exit(1);
  }
  gradle = gradle.replace(/signingConfigs\s*\{/, `signingConfigs {${releaseSigningBlock}`);
}

const buildTypesMatch = gradle.match(/buildTypes\s*\{/);
if (!buildTypesMatch) {
  console.error('Could not find buildTypes block in android/app/build.gradle');
  process.exit(1);
}

const beforeBuildTypes = gradle.slice(0, buildTypesMatch.index);
let afterBuildTypes = gradle.slice(buildTypesMatch.index);

if (/signingConfig\s+signingConfigs\.debug/.test(afterBuildTypes)) {
  // Replace only the release block's signingConfig (after `release {`)
  afterBuildTypes = afterBuildTypes.replace(
    /(release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release',
  );
} else if (!afterBuildTypes.includes('signingConfig signingConfigs.release')) {
  afterBuildTypes = afterBuildTypes.replace(
    /(release\s*\{)/,
    '$1\n            signingConfig signingConfigs.release',
  );
}

gradle = beforeBuildTypes + afterBuildTypes;

// Sanity check both declarations exist before exiting
if (
  !gradle.includes("storeFile file('shree-seva-release.keystore')") ||
  !gradle.includes('signingConfig signingConfigs.release')
) {
  console.error('Failed to configure release signing in android/app/build.gradle');
  process.exit(1);
}

fs.writeFileSync(gradlePath, gradle, 'utf8');
console.log('Successfully configured Android release signing in android/app/build.gradle');
