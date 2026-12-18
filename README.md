# HelpTab Customer App — Test Automation

Automated tests for the **HelpTab customer Android app** (Flutter) and its backend API.
Every mobile test maps 1:1 to a case in the test-case workbook (`sheet/HelpTab_Mobile_App_Test_Cases.xlsx`, 101 cases).

## Tech stack

| Layer | Tools |
|---|---|
| Language | TypeScript (Node.js, ESM) |
| Test runner | Playwright Test |
| Mobile | Appium 4 + UiAutomator2 driver, driven by WebdriverIO |
| Device | Android emulator (Pixel 6, API 35) + `adb` |
| API | Playwright request client + zod schemas |
| Test data | Postgres (`pg`), Redis, locally minted JWTs, Admin API |
| Payments | Local Razorpay mock (no real money) |

## Folder structure

```
tests/
  api/                 backend API tests (auth, booking, payment, assignment, security)
  customer/            customer app tests, one folder per module
    onboarding/  location/  catalog/  booking/
src/
  helptab/
    mobile/customer/screens/   screen objects (one class per app screen)
    mobile/customer/customer-app.ts   multi-screen journeys (onboard, goToReview…)
    api/                       API client, endpoints, schemas
    workflows/                 API-side setup: booking, payment, assignment, job, OTP
    fixtures/                  Playwright fixtures (app, device, API clients, test customer)
    support/                   DB / Redis / auth helpers, global setup
    test-data/                 workbook cases (JSON) and test data
    config/                    environment config
  shared/                      BaseScreen, Appium driver, adb device, utilities
tools/                         stack/emulator scripts, Razorpay mock
sheet/                         test-case workbook
playwright.config.ts
```

## How it works

- **Tests** use `tc('CA-BKG-001')`, which pulls the title, priority and tags from the workbook, so reports keep the original case IDs.
- **UI steps** go through screen objects; **preconditions** (addresses, paid bookings, technician actions, Admin toggles) go through the API so UI tests stay short and independent.
- **Each test** gets a fresh app install and a new synthetic customer (`qa.customer.<id>@example.test`).
- The backend runs in **development mode**, which returns the login OTP in the API response — no real emails are sent.

## Prerequisites

- Node.js LTS, JDK 21
- Android SDK: platform-tools, emulator, build-tools 35, `system-images;android-35;google_apis;x86_64`
- AVD `Pixel_6_API_35` with `hw.keyboard = yes`
- A **local, non-production** HelpTab backend (NestJS) with Postgres + PostGIS and Redis
- On Windows: WSL2 for Postgres/Redis (see `tools/wsl-setup-db.sh`)

## Setup

```bash
npm ci
npx appium driver install uiautomator2      # with APPIUM_HOME=./.appium
cp .env.example .env.test                   # then fill in the local values
```

`.env.test` holds local-only values (the local backend's JWT secret, Razorpay mock secret). It is git-ignored — never commit it.
Place the customer APK at `apps/helptab-customer.apk` (not in the repo).

## Running (Windows)

1. Start the stack (Postgres/Redis in WSL, Razorpay mock, backend):
   ```powershell
   powershell -ExecutionPolicy Bypass -File tools\start-local-stack.ps1        # add -Init the first time
   ```
2. Start the emulator + Appium (keep this terminal open):
   ```powershell
   powershell -ExecutionPolicy Bypass -File tools\start-appium.ps1
   ```
3. Prepare the emulator: `bash tools/prepare-emulator.sh`
4. Run tests:
   ```bash
   npm run test:api                  # API suite
   npm run test:customer             # all customer app tests
   npm run test:customer:smoke       # @smoke  (workbook Smoke = Y)
   npm run test:customer:sanity      # @sanity (Critical/High)
   npx playwright test tests/customer/catalog --project=helptab-customer-android
   ```

## Tags

`@regression` (all), `@smoke`, `@sanity`, module tags (`@CA-CAT`, `@CA-BKG`…), and integration tags:
`@mocked-payment` (Razorpay mock), `@api-driven` (technician side via API), `@device` (adb-controlled device state).

## Reports

| Report | Location |
|---|---|
| HTML | `playwright-report/helptab/` — open with `npm run report` |
| JSON | `test-results/helptab-results.json` |
| JUnit | `test-results/helptab-junit.xml` |

Failed tests also attach a device screenshot, the screen's page source and a Playwright trace.

## Status

| Module | Cases | Automated |
|---|---|---|
| Onboarding | 13 | 12 (ONB-008 N/A: email OTP) |
| Location | 10 | 9 (LOC-009 not possible on emulator) |
| Catalog | 9 | 9 |
| Booking | 13 | 13 |
| Payment, Tracking, Job, Profile, Mobile resilience | 56 | in progress |

Plus 6 API tests (all passing).

## Known limitations

- The native Razorpay checkout needs real Razorpay **test** keys; until then payments are completed through the local mock (`@mocked-payment`).
- Push notifications need Firebase credentials; photo/video upload needs S3 — those cases are blocked.
- Tests fail on real app defects by design; assertions are never weakened to make them pass.

## Rules

No real payments or production bookings · local/test backends only · no secrets in source.
