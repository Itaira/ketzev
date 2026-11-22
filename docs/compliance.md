# Trainer: compliance (phase 3)

Checked on 2026-11-22 by live search. Method adapted from the building-client-websites `legal-compliance.md` reference: one buildable item per requirement, a source link each, primary sources preferred. Design reference: [the design document](superpowers/specs/2026-11-22-trainer-app-design.md), sections 1, 5 and 6.

This is not legal advice. If the app is ever given to other people, the items in the last list need a second look, and the Gemini and privacy points should be checked by a lawyer.

## Scope

Trainer is a single-user iPhone app installed by its owner through TestFlight. No backend, no accounts, no analytics, no sale, no public listing. Assumption used throughout: **the owner is an adult living in Israel**. Where that changes an answer it is marked "Israel assumption".

Website-style obligations do **not** apply and are deliberately left out: cookie banner, public privacy policy page, terms of use, accessibility statement, business identity disclosure, marketing consent. There is no website, no public, and no second person whose data is handled.

How to read the evidence marks:

- **[V]** verified today in a primary source (Apple, Expo, Google, or the Expo/React Native source code).
- **[S]** found only in a secondary source (law firm, unofficial translation).
- **[I]** inferred by Claude from the verified facts. Treat as a reasoned guess.

Apple documentation pages render with JavaScript, so their text was read through Apple's JSON data form of the same page. The links below are the normal page addresses.

---

## 1. iOS permissions and Info.plist

### 1.1 Purpose strings are mandatory and must be specific

- **Rule.** Every protected resource needs a purpose string. Missing strings make the request fail or crash the app, and App Store Connect rejects the upload with ITMS-90683. The string must be "accurate, meaningful, and specific". Libraries count: "Although your app might not use these APIs, a purpose string is still necessary". Wording guidance: "a brief, complete sentence that's straightforward, specific, and easy to understand", sentence case, active voice, a period at the end. Localize the string for each language the app supports. **[V]**
- **Applies.** Yes. The upload check runs on every build sent to App Store Connect, TestFlight included **[I]** (Apple's text says "App Review checks"; the ITMS code is an upload-time message).
- **Build.** Replace every Expo default ("Allow $(PRODUCT_NAME) to …") with the sentences in 1.6. Provide Hebrew versions (1.7).
- **Sources.** <https://developer.apple.com/documentation/uikit/requesting-access-to-protected-resources> · <https://developer.apple.com/design/human-interface-guidelines/privacy> · <https://developer.apple.com/app-store/review/guidelines/> (5.1.1(ii))

### 1.2 Location: ask for "While Using", not "Always"

- **Rule.** Apple: When in Use "is the preferred choice". "If you enable background location updates, an app with When in Use authorization continues to run in the background when location services are active". Always only adds relaunching a terminated app, and only for significant-change, visit and region services, not for the standard GPS stream a run uses. Keys: `NSLocationWhenInUseUsageDescription` is needed for any request; `NSLocationAlwaysAndWhenInUseUsageDescription` is needed if the app requests Always. Background delivery needs the Location updates background mode (`UIBackgroundModes` → `location`). **[V]**
- **Expo detail.** The SDK 58 iOS source of `startLocationUpdatesAsync` checks only the foreground permission and the `location` background mode; its comment says a "user-initiated foreground service … does NOT require the background location permission". **[V]** The Expo prose docs say the opposite for background use ("must be granted with the `Always` option"). The source and Apple's page agree with each other, so the recommendation follows them, but **confirm it in the locked-screen outdoor run test**.
- **Applies.** Yes.
- **Build.**
  - Call `requestForegroundPermissionsAsync()` only, the first time the owner taps Start (not at launch or in onboarding: Apple says to ask "when people actually use an app feature that requires access"). Do not call `requestBackgroundPermissionsAsync()` unless the run test shows tracking stops when locked.
  - Start the run from the foreground with `startLocationUpdatesAsync`, `activityType: Fitness`, `pausesUpdatesAutomatically: false`, `showsBackgroundLocationIndicator: true`.
  - Keep location updates running during auto-pause; if they stop, iOS suspends the app. **[I]**
  - Set both location strings anyway. The Expo plugin writes `NSLocationAlwaysAndWhenInUseUsageDescription` by default and the library contains the Always request, so the key should stay, with truthful text. **[I]**
  - A run survives the screen locking but not the app being terminated; iOS does not relaunch it. Save run points to SQLite as they arrive so a killed run is recoverable. **[I]** from the verified relaunch table.
- **Sources.** <https://developer.apple.com/documentation/corelocation/requesting-authorization-to-use-location-services> · <https://developer.apple.com/documentation/bundleresources/information-property-list/nslocationalwaysandwheninuseusagedescription> · <https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background> · <https://docs.expo.dev/versions/latest/sdk/location/> · <https://github.com/expo/expo/blob/sdk-58/packages/expo-location/ios/LocationModule.swift>

### 1.3 Background modes: declare only what is used

- **Rule.** Guideline 2.5.4: background services only "for their intended purposes: VoIP, audio playback, location, task completion, local notifications". Apple: "Use background execution modes sparingly". `location` = "The app provides location-based information and requires the use of the platform's standard location service"; `audio` = "The app plays audible content in the background". **[V]**
- **Applies.** `location`: yes. `audio`: probably, for spoken cues with the screen locked (see section 8, not verified in a primary source).
- **Build.** `isIosBackgroundLocationEnabled: true` in the expo-location plugin. Do not add `fetch`, `processing` or `remote-notification`. Add `audio` only if the device test shows spoken cues are silent when locked.
- **Sources.** <https://developer.apple.com/documentation/xcode/configuring-background-execution-modes> · <https://developer.apple.com/app-store/review/guidelines/> (2.5.4) · <https://docs.expo.dev/versions/latest/sdk/task-manager/>

### 1.4 Calendar: this design needs full access

- **Rule.** iOS 17 and later has two levels. Write-only "lets your app create new events but doesn't let it read any events or other calendar information, including events your app created"; the calendar list comes back as one virtual calendar and the person, not the app, decides where the event lands. Full access "lets your app create, view, edit, and delete data". Apple: "Don't request full access if your app's features only need write-only access." Keys: `NSCalendarsWriteOnlyAccessUsageDescription` or `NSCalendarsFullAccessUsageDescription`. With no key, or only the old `NSCalendarsUsageDescription`, "iOS automatically denies any access request". Expo adds: write-only "does not grant permission to create, update, or delete calendars". **[V]**
- **Applies.** Yes, **full access**. The design lets the owner pick a calendar, creates a "Trainer" calendar, and later edits or removes the events it created. None of that is possible with write-only. **[I]** from the verified rules.
- **Build.** expo-calendar plugin with `calendarPermission` set (writes `NSCalendarsFullAccessUsageDescription` and the legacy key), `writeOnlyAccess` left `false`. Request with `requestCalendarPermissions()` at the onboarding step where the owner chooses the calendar. If full access is refused, offer the fallback of no calendar sync and keep the app fully usable. Reminders are not used: never request them (see 1.5 for the key).
- **Sources.** <https://developer.apple.com/documentation/eventkit/accessing-the-event-store> · <https://docs.expo.dev/versions/latest/sdk/calendar/> · <https://github.com/expo/expo/blob/sdk-58/packages/expo-calendar/plugin/src/withCalendar.ts>

### 1.5 Notifications, motion, Face ID, reminders

| Item | Rule | Applies | Build | Source |
|---|---|---|---|---|
| Local notifications | No Info.plist string ("No usage description is required"). Permission is asked at run time. The Expo plugin adds the push (APNs) entitlement by default; `enableRemoteNotifications: false` is "useful for apps that use only local notifications". **[V]** | Yes | `requestPermissionsAsync` with alert and sound, at the onboarding step that explains reminders. Plugin option `enableRemoteNotifications: false`. | <https://docs.expo.dev/versions/latest/sdk/notifications/> |
| Motion (`NSMotionUsageDescription`) | Needed only for motion-activity APIs. In SDK 58 the expo-location plugin adds this key by default; `motionUsagePermission: false` removes the key and excludes the CoreMotion code from the build. **[V]** | No. Auto-pause can use GPS speed. | `motionUsagePermission: false`. Revisit only if auto-pause from GPS proves unreliable. | <https://github.com/expo/expo/blob/sdk-58/packages/expo-location/plugin/src/withLocation.ts> |
| Face ID (`NSFaceIDUsageDescription`) | Added by the expo-secure-store plugin by default; only used with `requireAuthentication`. **[V]** | No prompt is ever shown if `requireAuthentication` is not used. | Leave the key with a plain sentence, or set `faceIDPermission: false` and watch for an ITMS-90683 email after the first upload. **[I]** | <https://docs.expo.dev/versions/latest/sdk/securestore/> |
| Reminders keys | Added by the expo-calendar plugin by default; `remindersPermission: false` removes them. **[V]** | Not used. | Same choice as Face ID: keep with a plain sentence, or remove and watch the upload email. **[I]** | <https://github.com/expo/expo/blob/sdk-58/packages/expo-calendar/plugin/src/withCalendar.ts> |
| Speech, haptics, Apple Maps view | No permission string found in the Expo docs read. **[I]** not checked page by page. | — | Nothing. | — |

In every plugin, a permission option set to `false` deletes the key from Info.plist. **[V]** <https://github.com/expo/expo/blob/sdk-58/packages/%40expo/config-plugins/src/ios/Permissions.ts>

### 1.6 Draft purpose strings (English)

Drafts by Claude, written to Apple's wording guidance. Change freely as long as each stays a true, specific sentence.

| Key | Draft |
|---|---|
| `NSLocationWhenInUseUsageDescription` | Trainer uses your location during a run to measure distance and pace and to draw your route. Tracking continues with the screen locked until you finish the run. |
| `NSLocationAlwaysAndWhenInUseUsageDescription` | Trainer uses your location in the background only while a run is being recorded, so distance and pace keep counting with the screen locked. |
| `NSCalendarsFullAccessUsageDescription` (and legacy `NSCalendarsUsageDescription`) | Trainer adds your planned workouts to the calendar you choose and updates or removes them when the plan changes. |

### 1.7 App config sketch and Hebrew strings

How each key is set in an Expo SDK 58 app config. A sketch to adapt, not tested. **[V]** for each option name; the combination is **[I]**.

```json
{
  "expo": {
    "ios": {
      "config": { "usesNonExemptEncryption": false },
      "infoPlist": { "CFBundleAllowMixedLocalizations": true },
      "privacyManifests": { "NSPrivacyTracking": false, "NSPrivacyAccessedAPITypes": [] }
    },
    "locales": { "he": "./locales/ios.he.json" },
    "plugins": [
      ["expo-location", {
        "locationWhenInUsePermission": "…1.6…",
        "locationAlwaysAndWhenInUsePermission": "…1.6…",
        "isIosBackgroundLocationEnabled": true,
        "motionUsagePermission": false
      }],
      ["expo-calendar", { "calendarPermission": "…1.6…" }],
      ["expo-notifications", { "enableRemoteNotifications": false }],
      "expo-secure-store"
    ]
  }
}
```

`ios.privacyManifests` is filled in section 3.1. Hebrew purpose strings go in the `locales` file under an `ios` object keyed by the same Info.plist names; Expo writes them to `InfoPlist.strings` at prebuild, and `CFBundleAllowMixedLocalizations` must be `true`. **[V]** The Expo example shows other keys; that the location and calendar keys work the same way is **[I]**.

Hebrew drafts (Claude's translation; the owner should read them once):

- Location, when in use: ‏"Trainer משתמשת במיקום שלך בזמן ריצה כדי למדוד מרחק וקצב ולשרטט את המסלול. המעקב נמשך גם כשהמסך נעול, עד לסיום הריצה."
- Location, background: ‏"Trainer משתמשת במיקום ברקע רק בזמן שריצה מוקלטת, כדי שהמרחק והקצב ימשיכו להימדד כשהמסך נעול."
- Calendar: ‏"Trainer מוסיפה את האימונים המתוכננים ליומן שבחרת, ומעדכנת או מסירה אותם כשהתוכנית משתנה."

Check after the first prebuild: run `npx expo prebuild --platform ios` (or `npx expo config --type introspect`) and read the generated Info.plist and `he.lproj/InfoPlist.strings`.

Sources: <https://docs.expo.dev/versions/latest/config/app/> · <https://docs.expo.dev/guides/localization/>

---

## 2. TestFlight

### 2.1 Internal testing is the right lane, and it has no review

- **Rule.** Internal testers are "up to 100 App Store Connect users with access to your content" holding the Account Holder, Admin, App Manager, Developer or Marketing role. "TestFlight App Review is the process of reviewing apps distributed to external testers". **[V]** Expo's table states it outright: Beta App Review is not required for internal testing, builds reach testers "Immediately after processing", and the beta description and feedback email are not required. **[V, Expo docs]** Apple's own pages never say "internal builds are not reviewed" in so many words.
- **Applies.** Yes. The owner is the Account Holder and therefore already an eligible internal tester.
- **Build.** One App Store Connect app record, one internal group containing the owner, automatic distribution on. Build with `"distribution": "store"` and submit (`eas build --platform ios --auto-submit`, or `npx testflight`). Do not create an external group.
- **Sources.** <https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/> · <https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/> · <https://developer.apple.com/help/glossary/testflight-app-review/> · <https://docs.expo.dev/submit/testflight/>

### 2.2 Builds expire after 90 days

- **Rule.** "Your build becomes unavailable for testers after 90 days." "Internal testers can download and test all builds for 90 days." **[V]**
- **Applies.** Yes. Matches design section 6.
- **Build.** A repeating reminder at about day 80 to build and submit again. A JavaScript-only update does not reset the 90 days; a new binary does. **[I]**
- **Source.** <https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/>

### 2.3 Background location at the TestFlight stage

- **Rule.** Apple publishes no TestFlight-specific rule for background location. What exists is general: purpose strings (1.1), background modes used only for their purpose (2.5.4), and 5.1.5: "Use Location Services in your app only when it is directly relevant to the features", "be sure to explain the purpose in your app". These are App Review guidelines, so a person checks them only when a build is reviewed. **[V]** for the texts; the conclusion is **[I]**.
- **Applies.** Internal testing: only the automatic upload checks (purpose strings, privacy manifest, export compliance). External testing or App Store: the guidelines in full.
- **Build.** Sections 1.1 to 1.3 cover it. Nothing extra for version 1.
- **Source.** <https://developer.apple.com/app-store/review/guidelines/>

### 2.4 Apple's stated purpose for TestFlight (a point to know, not a blocker)

- **Rule.** Guideline 2.2: "Any app submitted for beta distribution via TestFlight should be intended for public distribution and should comply with the App Review Guidelines." The guidelines' introduction says an app "you just want to show to family and friends" is better installed with Xcode or Ad Hoc distribution. **[V]**
- **Applies.** As a caution. Nothing reviews an internal build, so in practice a personal app runs on internal TestFlight indefinitely **[I]**, but it is not the use Apple describes. The alternative Apple names is Ad Hoc distribution (in Expo: internal distribution, limited to registered devices **[V]**); how long an ad hoc install lasts was not confirmed.
- **Build.** Nothing. Keep TestFlight as the owner asked; know that Ad Hoc is the fallback.
- **Sources.** <https://developer.apple.com/app-store/review/guidelines/> (introduction and 2.2) · <https://docs.expo.dev/build/internal-distribution/>

### 2.5 External testing (only if shared)

First build of each version needs TestFlight App Review; a beta app description, feedback email and contact information are required; the App Review Guidelines apply in full; up to 10,000 testers. **[V]** <https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/> · <https://developer.apple.com/testflight/>

---

## 3. Privacy manifest and the privacy questionnaire

### 3.1 Required-reason API declarations

- **Rule.** "Starting May 1, 2024, apps that don't describe their use of required reason API in their privacy manifest file aren't accepted by App Store Connect." Before rejection Apple "sends you an email". **[V]** Expo: every Expo SDK package that uses these APIs ships its own manifest, but "Apple does not correctly parse all the PrivacyInfo files included by static CocoaPods dependencies", so the app config may need to repeat the reasons. Apple emails "within a few minutes of submitting" if any are missing. **[V]**
- **Applies.** Yes. A TestFlight build is uploaded to App Store Connect like any other.
- **Build.** Put this in `expo.ios.privacyManifests`. Codes were read from the SDK 58 branch and the React Native template today **[V]**; include the expo-file-system lines only if that package is installed (it is likely needed for export and import).

| Category | Reasons | Declared by |
|---|---|---|
| `NSPrivacyAccessedAPICategoryUserDefaults` | `CA92.1` | React Native core, expo-constants, expo-notifications, expo-task-manager, expo-localization |
| `NSPrivacyAccessedAPICategoryFileTimestamp` | `C617.1`, plus `0A2A.1` and `3B52.1` | React Native core and expo-application; expo-file-system |
| `NSPrivacyAccessedAPICategorySystemBootTime` | `35F9.1` | React Native app template |
| `NSPrivacyAccessedAPICategoryDiskSpace` | `E174.1`, `85F4.1` | expo-file-system |

  Set `NSPrivacyTracking` to `false`. After the first upload, read Apple's email and add any reason it names (ITMS-91053). The chart library and any other native dependency chosen later may add more.
- **Sources.** <https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api> · <https://docs.expo.dev/guides/apple-privacy/> · <https://github.com/expo/expo/tree/sdk-58/packages> (each package's `ios/PrivacyInfo.xcprivacy`) · <https://github.com/facebook/react-native/blob/main/packages/react-native/React/Resources/PrivacyInfo.xcprivacy> · <https://github.com/react-native-community/template/blob/main/template/ios/HelloWorld/PrivacyInfo.xcprivacy>

### 3.2 App Store Connect privacy questionnaire ("nutrition label")

- **Rule.** "This information is required to submit new apps and app updates to the App Store." A public privacy policy URL is required there too. "Data that is processed only on device is not 'collected'". "Collect" means sending data off the device so that "you and/or your third-party partners" can access it for longer than needed to service the request. **[V]**
- **Applies.** No for a TestFlight-only app **[I]**: Apple's page ties the requirement to App Store submission and does not mention TestFlight. Only if the app is later published.
- **Build.** Nothing in version 1. If published: the runs, plan and profile kept in SQLite are not collected; what the Coach sends to Google probably is (Fitness, and Other User Content for chat text) on the free Gemini tier, where Google keeps it. **[I]**
- **Source.** <https://developer.apple.com/app-store/app-privacy-details/>

---

## 4. Export compliance (the encryption question)

- **Rule.** Any app that "uses, accesses, contains, implements, or incorporates encryption" must answer; without the Info.plist key, App Store Connect asks on every version and a TestFlight build can sit at "Missing Compliance". "Typically, the use of encryption that's built into the operating system—for example, when your app makes HTTPS connections using URLSession—is exempt from export documentation upload requirements". Apple's table: "encryption limited to that within the Apple operating system" → "No documentation required". Set `ITSAppUsesNonExemptEncryption` to `NO` if the app "including any third-party libraries it links against" uses no encryption or only exempt forms. **[V]** Expo's secure-store page gives the same instruction for Keychain use. **[V]**
- **Applies.** Yes, and the answer is "no non-exempt encryption": HTTPS to Gemini and the Keychain are both iOS-provided. That React Native's networking goes through the system HTTPS stack is **[I]**.
- **Build.** `expo.ios.config.usesNonExemptEncryption: false` (sets `ITSAppUsesNonExemptEncryption`). Keep it true to its word: do not add a library that ships its own cryptography (for example to encrypt the export file) without revisiting this.
- **Not settled.** Apple notes that exempt apps "might alternatively be required to submit a year-end self-classification report to the U.S. government". Whether that reaches an unpublished personal app was not confirmed. The French declaration applies only "if you're distributing your app on the App Store in France". **[V]**
- **Sources.** <https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations> · <https://developer.apple.com/help/app-store-connect/reference/export-compliance-documentation-for-encryption/> · <https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-export-compliance-information-for-beta-builds/> · <https://docs.expo.dev/versions/latest/sdk/securestore/>

---

## 5. Gemini API

Google's developer pages now redirect from `ai.google.dev/gemini-api/…` to `aistudio.google.com/docs/…`. Terms read: "Gemini API Additional Terms of Service", effective 23 March 2026.

### 5.1 What happens to what the Coach sends (the point the owner should know)

Every Coach request carries height, weight, the plan, four weeks of runs with notes, and food preferences (design section 5).

- **Free tier ("Unpaid Services").** "Google uses the content you submit to the Services and any generated responses to provide, improve, and develop Google products and services and machine learning technologies." Also: "human reviewers may read, annotate, and process your API input and output." Before review the data is disconnected "from your Google Account, API key, and Cloud project". Google's own instruction: **"Do not submit sensitive, confidential, or personal information to the Unpaid Services."** **[V]**
- **Paid tier.** "Google doesn't use your prompts" or responses "to improve our products"; prompts and responses are logged "for a limited period of time, solely for detecting and preventing violations". The pricing table shows "Used to improve our products": Free tier Yes, Paid tier No. **[V]**
- **Both tiers.** Abuse monitoring keeps prompts and output "for fifty-five (55) days"; flagged content "can be accessed for human review"; it is not used for training. **[V]** (the page does not separate the tiers)
- **What changes it.** The tier belongs to the Google project the key was created in. Linking a billing account to that project and prepaying (minimum 5 USD on the day of this check) makes its key a paid-tier key with the paid data terms. **[V]** There is no per-request privacy switch **[I]**.
- **Israel assumption.** In the EEA, Switzerland and the UK the paid data terms "apply to all Services, including Google AI Studio and unpaid quota". Israel is not in that group, so on a free key in Israel the free-tier terms above apply. **[V]** for the terms; that Israel falls outside is plain geography. If the owner actually lives in the EEA, Switzerland or the UK, the free tier already carries the paid data terms.
- **Applies.** Yes.
- **Build.**
  1. A short "What the coach sends to Google" note on the Settings screen beside the key field and on the Coach tab's first use: what is sent, that a free key lets Google use it to improve its products and lets reviewers read it, and that a key from a billed project does not. English and Hebrew. Link to the terms.
  2. Recommended to the owner: use a key from a billed project, since the context includes body measurements and free-text notes. The cost for one person's chat is expected to be small **[I]**; set a budget alert.
  3. If the owner stays on a free key: send less. Height and weight are not needed for most coaching answers and the fuel rules run on the phone; make them opt-in for the Coach context, and keep pain notes out of it. **[I]** design suggestion.
  4. Send only what the design lists. No precise GPS traces, no calendar contents, no device identifiers.
  5. Do not turn on Grounding with Google Search: it has its own display rules and 30-day storage. **[V]**
- **Sources.** <https://aistudio.google.com/docs/terms> · <https://aistudio.google.com/docs/pricing> · <https://aistudio.google.com/docs/billing> · <https://aistudio.google.com/docs/usage-policies>

### 5.2 Age, region, permitted use

| Rule | Applies | Build | Source |
|---|---|---|---|
| "You must be 18 years of age or older to use the APIs", and the app must not be aimed at or likely to be used by under-18s. **[V]** | Yes (assumed met: adult owner). If shared: adults only. | Nothing for version 1. | <https://aistudio.google.com/docs/terms> |
| Israel is on the list of available regions. **[V]** Whether the free tier specifically is offered there was not stated. | Yes (Israel assumption). | Nothing. | <https://aistudio.google.com/docs/available-regions> |
| "You may not use the Services in clinical practice, to provide medical advice, or in any manner that is overseen by or requires clearance or approval from a medical device regulatory agency." Also: "Don't rely on the Services for medical, mental health, legal, financial, or other professional advice." **[V]** | Yes. The Coach talks about training, food and pain. | See 6.2: system instruction that keeps the Coach to training and general food guidance, sends pain and health questions to a professional, and never diagnoses. | <https://aistudio.google.com/docs/terms> |
| "Use of Google AI Studio and Gemini API is for developers building with Google AI models for professional or business purposes, not for consumer use." **[V]** | Unclear. The owner is the developer of their own app, which reads as inside the rule **[I]**, but the terms do not mention personal projects. | Nothing; noted in section 8. | <https://aistudio.google.com/docs/terms> |
| Generative AI Prohibited Use Policy (17 December 2024): no "misleading claims of expertise or capability in sensitive areas" such as health. **[V]** | Yes. | The Coach presents itself as an AI running coach, never as a doctor, dietitian or physiotherapist. | <https://policies.google.com/terms/generative-ai/use-policy> |

### 5.3 Handling the API key in a client app

- **Rule.** "Treat your Gemini API key like a password." "Never check API keys into source control". "Never expose keys client-side in production"; keys in client code "can be extracted by users"; Google's recommended pattern is a backend proxy. Keys can be restricted to the Gemini API. REST examples pass the key in the `x-goog-api-key` header. **[V]**
- **Applies.** Partly. Google's warning is about a key shipped inside an app that other people download. Here the key is typed in by its owner and never ships in the app file, which is the design's reason for the choice (section 2). That this is acceptable for a single-owner app is **[I]**; it stops being acceptable the moment a shared build would carry or collect someone else's key carelessly.
- **Build.**
  1. The key lives only in the Keychain through expo-secure-store, with `keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY` so it does not travel in a backup to another device. **[V]** for the option's meaning.
  2. Never in app config, `EXPO_PUBLIC_*` variables, EAS secrets, SQLite, logs, crash text, the chat context, or the export file.
  3. Send it in the `x-goog-api-key` header, not in the URL.
  4. Mask it in Settings after entry; offer Replace and Delete. Reset deletes it.
  5. Owner setup step: restrict the key to the Gemini API in AI Studio; with billing on, add a budget alert.
- **Sources.** <https://aistudio.google.com/docs/api-key> · <https://aistudio.google.com/docs/quickstart> · <https://docs.expo.dev/versions/latest/sdk/securestore/>

### 5.4 Apple's rule on sending data to third-party AI (only if shared)

Guideline 5.1.2(i): "You must clearly disclose where personal data will be shared with third parties, including with third-party AI, and obtain explicit permission before doing so." **[V]** It binds reviewed builds. The note in 5.1 step 1, turned into an explicit consent step, would satisfy it. <https://developer.apple.com/app-store/review/guidelines/>

---

## 6. Health and fitness content

### 6.1 Apple's guidelines

- **Rule.** 1.4.1: "Medical apps that could provide inaccurate data or information, or that could be used for diagnosing or treating patients may be reviewed with greater scrutiny." Apps "must clearly disclose data and methodology to support accuracy claims relating to health measurements", and "should remind users to check with a doctor in addition to using the app and before making medical decisions." 5.1.3 restricts use of health and fitness data for advertising and says apps "may not store personal health information in iCloud". No guideline speaks specifically about diet or training plans. **[V]**
- **Applies.** Not enforced on an internal TestFlight build. Only if the app is reviewed (external testing or App Store). Trainer is a fitness app, not a medical app **[I]**, so even then the main points are honest claims and the doctor reminder.
- **Build (cheap, and the design already intends it).**
  1. One "not medical advice" note, in English and Hebrew, shown in onboarding and reachable from the Fuel tab, the Coach tab and the pain flow: general fitness and food guidance, not a substitute for a doctor or dietitian, check with a doctor before starting or if something hurts.
  2. Label the energy figure as an estimate (the design already says "estimated"). No claims of measuring anything medical.
  3. HealthKit is not used, so the HealthKit rules do not apply.
- **Source.** <https://developer.apple.com/app-store/review/guidelines/> (1.4.1, 5.1.3)

### 6.2 The Coach and food ideas (from the Gemini terms, plus judgement)

- **Rule.** Section 5.2: no medical advice through the Gemini API. **[V]**
- **Applies.** Yes.
- **Build.**
  1. A fixed system instruction: running coach only; general food guidance only; no diagnosis, no treatment, no supplement or medication advice, no weight-loss programme; for pain, illness or symptoms, advise stopping and seeing a professional. Add a canned-response test for a pain question.
  2. Recipes from "More ideas" are AI-written: show a "check the ingredients against your allergies" line on each generated recipe and before saving it. **[I]** No rule requires this; it is a safety judgement because allergies are among the stored preferences.
  3. The pain rules in design section 4 stay inside the app's fixed logic; the Coach does not override them.
- **Source.** <https://aistudio.google.com/docs/terms>

### 6.3 Anything else for a personal app

Nothing found. Medical-device regulation was not researched in depth; a general-wellness running app used by its author does not look like a medical device **[I]**. Revisit before any public release.

---

## 7. Israel

All of this rests on the Israel assumption.

| Topic | Finding | Applies | Source |
|---|---|---|---|
| Privacy Protection Law (Amendment 13, in force 14 August 2025) | The amended definition of "database" excludes "a collection for personal use that is not for business purposes". The app's on-device data about its own owner is that. **[S]** unofficial English translation by a law firm; the official Hebrew text was not read. | No. Would apply if the app held other people's data for any organised purpose. | <https://ebnlaw.co.il/wp-content/uploads/2024/09/Amendment-13-Israeli-Privacy-Law-non-formal-translation.docx> |
| Accessibility regulations (IS 5568), consumer protection, the "spam law" | These address services offered to the public, sales and marketing messages. None exist here. **[I]** not checked one by one. | No. Only if published as a service. | Reference file `legal-compliance.md`, Israel table |
| Encryption control order (Ministry of Defense, 1974) | A law-firm update reports the order's repeal was signed on 18 November 2025, taking effect within four months of publication. The app uses only iOS's built-in encryption and is not sold or exported by the owner. **[S]**; could not confirm the current state in a government source. | Very likely no. Could not confirm. | <https://herzoglaw.co.il/en/?p=72197> |
| Gemini API availability | Israel is listed. **[V]** Free-tier data terms apply (5.1). | Yes. | <https://aistudio.google.com/docs/available-regions> |

Hebrew and right-to-left layout are a product requirement here, not a legal one.

---

## 8. Not verified, or left open

1. **Spoken cues with the screen locked.** An Apple engineer's forum reply says "AVSpeechSynthesizer obeys the same rules as other audio being played back by your app. As such, the shared audio session for your app needs to be set up to allow for background audio." That points to needing the `audio` background mode and a playback audio session, which design section 6 does not list. A forum reply, not documentation; search results showed other threads reporting speech still pausing on lock. Test on the phone during the outdoor run. <https://developer.apple.com/forums/thread/737157>
2. **Expo's docs versus its source on "Always" permission** (1.2). Settled only by the run test.
3. **Whether ITMS-90683 fires** if the Reminders or Face ID keys are removed while the libraries stay linked (1.5).
4. **Privacy policy URL for external TestFlight testers.** Apple's pages read today do not list it; secondary sources disagree.
5. **Year-end US self-classification report** for exempt encryption (section 4).
6. **Gemini "not for consumer use" clause** and personal projects (5.2), and whether the free tier is offered in Israel specifically.
7. **How long Google keeps free-tier prompts.** The terms give no period.
8. **Official text of the Israeli Privacy Protection Law** and the current state of Israeli encryption control (section 7).
9. **Whether app data survives a lapsed TestFlight build**, and the lifetime of an Ad Hoc install (2.2, 2.4). The design's manual export is the safeguard either way.
10. **Device backups.** The SQLite file is probably included in the phone's iCloud or computer backup by default; not checked. Relevant only to 5.1.3's iCloud sentence if the app is ever reviewed.
11. **Local notification limits** on iOS were not checked. Schedule a rolling window (the next few weeks) instead of all 34 weeks at once.
12. Font licences, recipe content and map attribution were outside this phase.

---

## Build into version 1

1. Custom English and Hebrew purpose strings for location (both keys) and calendar full access; Hebrew through `locales` with `CFBundleAllowMixedLocalizations` (1.6, 1.7).
2. Location: `location` background mode on; ask for "While Using" only, at the first Start tap; `showsBackgroundLocationIndicator: true`; motion key removed with `motionUsagePermission: false` (1.2, 1.3, 1.5).
3. Calendar: full access (not write-only), requested at the calendar-choice step, with a no-calendar fallback (1.4).
4. Notifications: run-time permission only; `enableRemoteNotifications: false` (1.5).
5. `ios.config.usesNonExemptEncryption: false` (section 4).
6. `ios.privacyManifests` with the reasons in 3.1; after the first upload, add anything Apple's email names.
7. TestFlight internal group with the owner only; a rebuild reminder at about day 80 (2.1, 2.2).
8. Gemini key: Keychain only, this-device-only, header not URL, never in config, logs, chat context or export; masked, replaceable, deletable (5.3).
9. "What the coach sends to Google" note beside the key field and on first Coach use, stating the free-tier and paid-tier difference; height and weight opt-in for the Coach context if a free key is used (5.1).
10. Coach system instruction that refuses medical advice and refers pain and health questions to a professional, with a test (5.2, 6.2).
11. "Not medical advice" note in onboarding, Fuel, Coach and the pain flow, in both languages; energy shown as an estimate; allergy line on AI recipes (6.1, 6.2).
12. Device checks in the outdoor run test: tracking with "While Using" and the screen locked; spoken cues when locked (section 8, items 1 and 2).

## Only needed if the app is ever shared beyond the owner

1. TestFlight external testing: App Review of the first build of each version, beta description, feedback email, contact information (2.5).
2. Full App Review Guidelines compliance, including 2.5.4 and 5.1.5 for background location (2.3).
3. Explicit in-app consent before any personal data goes to Gemini (guideline 5.1.2(i)) (5.4).
4. A different key model: each person's own key with the same safeguards, or a backend proxy as Google recommends; never a shared key in the app (5.3).
5. Paid Gemini tier for any user in the EEA, Switzerland or the UK; adults only (5.1, 5.2).
6. App Store Connect privacy questionnaire, a public privacy policy URL, and matching `NSPrivacyCollectedDataTypes` in the privacy manifest, for an App Store release (3.2).
7. The doctor reminder and accuracy rules of guideline 1.4.1, and the iCloud sentence of 5.1.3 (6.1).
8. Israeli Privacy Protection Law duties once the app or its maker holds other people's data; accessibility and consumer rules if offered as a public service (section 7).
9. A fresh look at medical-device rules and at export compliance (France declaration, US reporting) before a public release (4, 6.3).
