# Shipping Neon Runner to TestFlight

The repo contains a native iOS wrapper (Capacitor, in `ios/`) and a GitHub Actions
workflow (`.github/workflows/ios-testflight.yml`) that builds the app on a macOS
runner and uploads it to TestFlight. You need to do the one-time Apple setup below;
after that, every release is one click.

## One-time setup

### 1. Apple Developer Program

Enroll at https://developer.apple.com/programs/ ($99/year). You need this for
TestFlight — there is no way around it.

### 2. App Store Connect app record

1. Go to https://appstoreconnect.apple.com → My Apps → **+** → New App.
2. Platform **iOS**, Bundle ID **com.lelandjin.neonrunner** (register the bundle ID
   first at https://developer.apple.com/account/resources/identifiers if it isn't
   offered in the dropdown), any name (e.g. "Neon Runner"), any SKU.

### 3. Signing assets

1. **Distribution certificate**: in Xcode (Settings → Accounts → Manage Certificates)
   or at https://developer.apple.com/account/resources/certificates, create an
   **Apple Distribution** certificate. Export it (with its private key) from Keychain
   Access as a `.p12` with a password.
2. **Provisioning profile**: at
   https://developer.apple.com/account/resources/profiles, create an **App Store**
   profile for `com.lelandjin.neonrunner`, name it exactly **Neon Runner App Store**
   (the workflow references this name), and download the `.mobileprovision`.

### 4. App Store Connect API key

At https://appstoreconnect.apple.com/access/integrations/api, generate a team API key with
**App Manager** access. Note the **Key ID** and **Issuer ID** and download the `.p8` file
(downloadable only once).

### 5. GitHub repository secrets

Add these under Settings → Secrets and variables → Actions:

| Secret | Value |
| --- | --- |
| `APPLE_TEAM_ID` | Your 10-character Team ID (visible at developer.apple.com → Membership) |
| `IOS_DIST_CERT_P12_BASE64` | `base64 -i cert.p12 \| pbcopy` |
| `IOS_DIST_CERT_PASSWORD` | The password you set when exporting the `.p12` |
| `IOS_PROVISIONING_PROFILE_BASE64` | `base64 -i profile.mobileprovision \| pbcopy` |
| `APPSTORE_ISSUER_ID` | Issuer ID from the API keys page |
| `APPSTORE_KEY_ID` | Key ID of the generated API key |
| `APPSTORE_PRIVATE_KEY` | Full contents of the `.p8` file |

## Releasing a build

Either:

- **Actions tab** → "iOS TestFlight" → Run workflow, or
- push a tag: `git tag v1.1.0 && git push origin v1.1.0`

The workflow builds `www/`, syncs it into the iOS project, archives, signs, and
uploads. After Apple finishes processing (usually 5–15 minutes), the build appears
in App Store Connect → TestFlight, where you can add yourself as an internal tester
and install it via the TestFlight app on your iPhone.

Build numbers are set automatically from the workflow run number, so consecutive
uploads never collide.

## Local development on a Mac (optional)

```bash
npm install
npm run ios:sync   # build www/ and sync into ios/, runs pod install
npm run ios:open   # opens Xcode; select your device and hit Run
```

With a free Apple ID you can run on your own phone directly from Xcode (7-day
signing), without TestFlight.
