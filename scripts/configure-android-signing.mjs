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
        }`;

if (!/signingConfigs\s*\{[\s\S]*?\brelease\s*\{/.test(gradle)) {
  gradle = gradle.replace(/signingConfigs\s*\{/, `signingConfigs {${releaseSigningBlock}`);
}

gradle = gradle.replace(
  /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
  '$1signingConfig signingConfigs.release',
);

if (!gradle.includes('signingConfig signingConfigs.release')) {
  gradle = gradle.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{)/,
    '$1\n            signingConfig signingConfigs.release',
  );
}

fs.writeFileSync(gradlePath, gradle, 'utf8');
console.log('Configured Android release signing in android/app/build.gradle');
