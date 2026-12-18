# HelpTab Unified Automation Framework

Comprehensive reference for the **HelpTab** (`FixHub`) TypeScript + ESM automation framework covering **Admin Web Panel** (Playwright), **Customer Android App** (Appium + UiAutomator2 via WebdriverIO), **Technician/Partner Android App** (Appium + UiAutomator2 via WebdriverIO), **Backend API**, and **Cross-Application E2E** flows.

---

## 1. Tech Stack & Configuration

| Component | Details | Source |
| :--- | :--- | :--- |
| Language / Module | TypeScript `^5.7.3`, ESM (`"type": "module"`, `NodeNext`) | [package.json](package.json), [tsconfig.json](tsconfig.json) |
| Web & API Runner | `@playwright/test` `^1.50.0` | [playwright.config.ts](playwright.config.ts) |
| Mobile Automation | `webdriverio` `^9.12.0` (Appium + UiAutomator2) | [appium-driver.ts](src/shared/mobile/appium-driver.ts) |
| Schema Validation | `zod` `^3.24.2` | [helptab-schemas.ts](src/helptab/api/schemas/helptab-schemas.ts) |
| Env Loading | `dotenv` `^16.4.7` | [env.config.ts](src/helptab/config/env.config.ts) |
| Path Aliases | `@shared/*` → `src/shared/*`, `@helptab/*` → `src/helptab/*` | [tsconfig.json](tsconfig.json) |

### Playwright Projects ([playwright.config.ts](playwright.config.ts))

| Project Name | Test Directory | Base URL / Timeout | Notes |
| :--- | :--- | :--- | :--- |
| `helptab-api` | `./tests/api` | `helptabEnv.apiUrl` / `60s` | API contract, auth, booking, payment, security |
| `helptab-admin-web` | `./tests/admin` | `helptabEnv.adminUrl` / `60s` | Desktop Chrome |
| `helptab-customer-android` | `./tests/customer` | `120s` | Appium Android session (`customerApp` fixture) |
| `helptab-technician-android` | `./tests/technician` | `120s` | Appium Android session (`technicianApp` fixture) |
| `helptab-e2e` | `./tests/e2e` | `helptabEnv.adminUrl` / `180s` | Desktop Chrome + API + Mobile cross-app flows |

Reporters: `list`, HTML (`playwright-report/helptab`), JSON (`test-results/helptab-results.json`).

---

## 2. Directory Structure

```text
helptab-automation/
├── .env.example                 # Environment template
├── .gitignore
├── package.json                 # NPM scripts and dependencies
├── playwright.config.ts         # Playwright project & reporter config
├── tsconfig.json                # TypeScript strict ESM config
├── sheet/
│   └── FixHub_Detailed_Test_Cases.xlsx   # 770 test cases across 25 sheets
├── src/
│   ├── shared/                  # App-agnostic reusable infrastructure
│   │   ├── api/base-api-client.ts
│   │   ├── mobile/
│   │   │   ├── appium-driver.ts
│   │   │   └── base-screen.ts
│   │   ├── pages/base.page.ts
│   │   └── utils/
│   │       ├── data-generator.ts
│   │       ├── logger.ts
│   │       └── wait.ts
│   └── helptab/                 # HelpTab-specific domain layer
│       ├── api/
│       │   ├── clients/helptab-api.client.ts
│       │   ├── endpoints/helptab-endpoints.ts
│       │   └── schemas/helptab-schemas.ts
│       ├── config/env.config.ts
│       ├── fixtures/test-fixtures.ts
│       ├── mobile/
│       │   ├── customer/screens/    # 10 Customer Android screen objects
│       │   └── technician/screens/  # 9 Technician Android screen objects
│       ├── mocks/
│       │   ├── mock-data.ts
│       │   └── network-mock.ts
│       ├── pages/admin/             # 10 Admin Web Page Object Models
│       ├── test-data/helptab-test-data.ts
│       └── workflows/               # 8 reusable business workflows
└── tests/
    ├── admin/                   # Admin Web UI specs (currently empty)
    ├── api/                     # 5 API spec files (6 tests)
    ├── customer/                # Customer Android specs (currently empty)
    ├── e2e/                     # 1 E2E spec file (1 test)
    └── technician/              # Technician Android specs (currently empty)
```

---

## 3. Architecture Layers

### 3.1 Shared Infrastructure (`src/shared/`)

- **`BaseApiClient`** ([base-api-client.ts](src/shared/api/base-api-client.ts)): Wraps Playwright `APIRequestContext` with `get`, `post`, `put`, `patch`, `delete`, Bearer token injection (`setAuthToken`), URL resolution, and request/response logging.
- **`Logger` & `redactSensitive`** ([logger.ts](src/shared/utils/logger.ts)): Structured timestamped logger that recursively redacts sensitive keys (`password`, `otp`, `token`, `accesstoken`, `refreshtoken`, `authorization`, `secret`, `apikey`, `pin`).
- **`BasePage`** ([base.page.ts](src/shared/pages/base.page.ts)): Base Playwright POM providing `goto` (`domcontentloaded`), `waitForVisible`, `click`, `fill`, `selectOption`, and `captureScreenshot`.
- **`AppiumDriver`** ([appium-driver.ts](src/shared/mobile/appium-driver.ts)): Manages WebdriverIO `remote()` Android UiAutomator2 sessions (`start`, `saveScreenshot`, `quit`).
- **`BaseScreen`** ([base-screen.ts](src/shared/mobile/base-screen.ts)): Base Android screen object with `byResourceId`, `byText`, `byTextContains`, `byContentDesc`, `waitForDisplayed`, `tap`, `type`, `getText`, `isDisplayed`, and `scrollToText`.
- **Utilities**:
  - `waitUntil` ([wait.ts](src/shared/utils/wait.ts)): Generic async polling helper (`timeoutMs = 15_000`, `intervalMs = 500`).
  - `data-generator.ts` ([data-generator.ts](src/shared/utils/data-generator.ts)): `uniqueId`, `uniqueSyntheticPhone`, `uniqueEmail`, `futureIsoDate`.

### 3.2 Configuration, Fixtures & Test Data (`src/helptab/`)

- **Environment Config** ([env.config.ts](src/helptab/config/env.config.ts)): Exposes `helptabEnv` and `requireEnvValue`. Loads `.env` from project root.
  - Pilot defaults: `pilotPincode = '600099'`, `pilotArea = 'Kolathur, Chennai'`, `pilotService = 'Fan Repair'`.
- **Playwright Fixtures** ([test-fixtures.ts](src/helptab/fixtures/test-fixtures.ts)):
  - Web: `helptabAdminPage` (`Page`)
  - Role-isolated API clients: `helptabApi`, `helptabAdminApi`, `helptabCustomerApi`, `helptabTechnicianApi` (`HelpTabApiClient`)
  - Mobile drivers: `customerApp`, `technicianApp` (`AppiumDriver` with automatic failure screenshot capture)
  - Synthetic data: `testCustomer`, `testTechnician`, `testBooking`
- **Pilot Test Data** ([helptab-test-data.ts](src/helptab/test-data/helptab-test-data.ts)):
  - `PILOT_SCOPE`: `pincode: '600099'`, `unsupportedPincode: '600001'`, `area: 'Kolathur, Chennai'`, `category: 'Home Appliances'`, `subcategory: 'Fans & Cooling'`, `service: 'Fan Repair'`, `basePrice: 299`.
  - Factories: `createTestCustomer()`, `createTestTechnician()`, `createPilotBookingInput()`.

### 3.3 API Layer (`src/helptab/api/`)

- **Endpoints** ([helptab-endpoints.ts](src/helptab/api/endpoints/helptab-endpoints.ts)): `/api/v1/` routes for `auth`, `customers`, `technicians`, `serviceAreas`, `categories`, `services`, `bookings` (including `startOtp`, `completionOtp`, `collectionOtp`), `assignments`, `payments`, `additionalCharges`, `notifications`, and `ratings`.
- **Client** ([helptab-api.client.ts](src/helptab/api/clients/helptab-api.client.ts)): `HelpTabApiClient` extending `BaseApiClient` with typed methods for all 8 domain groups.
- **Schemas** ([helptab-schemas.ts](src/helptab/api/schemas/helptab-schemas.ts)): Zod runtime validation schemas (`AuthResponseSchema`, `ServiceabilitySchema`, `BookingSchema`, `AdditionalChargeSchema`).

### 3.4 Business Workflows (`src/helptab/workflows/`)

| Workflow | Responsibility | File |
| :--- | :--- | :--- |
| `AuthenticationWorkflow` | Admin login, Customer & Technician OTP login + token binding | [authentication.workflow.ts](src/helptab/workflows/authentication.workflow.ts) |
| `BookingWorkflow` | Pincode serviceability check, booking creation, booking fetch | [booking.workflow.ts](src/helptab/workflows/booking.workflow.ts) |
| `AssignmentWorkflow` | Technician accept/reject job, Admin manual override | [assignment.workflow.ts](src/helptab/workflows/assignment.workflow.ts) |
| `JobLifecycleWorkflow` | Start job & complete job via OTP + booking verification | [job-lifecycle.workflow.ts](src/helptab/workflows/job-lifecycle.workflow.ts) |
| `OTPWorkflow` | Start, completion, and collection OTP verification | [otp.workflow.ts](src/helptab/workflows/otp.workflow.ts) |
| `PaymentWorkflow` | Online payment verification | [payment.workflow.ts](src/helptab/workflows/payment.workflow.ts) |
| `AdditionalChargeWorkflow` | Request, approve, and reject additional charges | [additional-charge.workflow.ts](src/helptab/workflows/additional-charge.workflow.ts) |
| `CollectionWorkflow` | Pending collection settlement (cash OTP or online) | [collection.workflow.ts](src/helptab/workflows/collection.workflow.ts) |

### 3.5 Page Object Models & Mobile Screen Objects

- **Admin Web POMs (`src/helptab/pages/admin/`)**:
  `admin-login.page.ts`, `dashboard.page.ts`, `service-area.page.ts`, `category-management.page.ts`, `subcategory-management.page.ts`, `service-management.page.ts`, `technician-management.page.ts`, `booking-management.page.ts`, `assignment-management.page.ts`, `payment-management.page.ts`.
- **Customer Android Screens (`src/helptab/mobile/customer/screens/`)**:
  `customer-login.screen.ts`, `location.screen.ts`, `customer-home.screen.ts`, `service-selection.screen.ts`, `address.screen.ts`, `booking.screen.ts`, `booking-details.screen.ts`, `payment.screen.ts`, `technician-tracking.screen.ts`, `rating.screen.ts`.
- **Technician Android Screens (`src/helptab/mobile/technician/screens/`)**:
  `technician-login.screen.ts`, `technician-dashboard.screen.ts`, `availability.screen.ts`, `job-request.screen.ts`, `job-details.screen.ts`, `work-status.screen.ts`, `additional-charge.screen.ts`, `completion.screen.ts`, `collection.screen.ts`.

### 3.6 Network Mocking (`src/helptab/mocks/`)

- `HelpTabNetworkMock` ([network-mock.ts](src/helptab/mocks/network-mock.ts)) + `MockScenario` ([mock-data.ts](src/helptab/mocks/mock-data.ts)) intercept browser `**/api/v1/**` calls across 13 scenarios (e.g., `SUCCESSFUL_BOOKING`, `INVALID_OTP`, `UNSUPPORTED_PINCODE`, `PAYMENT_FAILURE`, `NO_AVAILABLE_TECHNICIAN`, `NETWORK_FAILURE`, `NOTIFICATION_FAILURE`).

---

## 4. Test Suite & Commands

### Available NPM Scripts ([package.json](package.json))

```bash
npm run typecheck         # TypeScript check (tsc --noEmit)
npm run test:list         # List all discovered Playwright tests
npm run test:api          # Run helptab-api project
npm run test:admin        # Run helptab-admin-web project
npm run test:admin:smoke  # Run Admin @smoke tests
npm run test:customer     # Run helptab-customer-android project
npm run test:technician   # Run helptab-technician-android project
npm run test:e2e          # Run tests/e2e
npm run report            # Open HTML report
```

### Current Automated Test Inventory

- `tests/api/authentication/auth-api.spec.ts` (`TC-HT-API-001`)
- `tests/api/booking/booking-api.spec.ts` (`TC-HT-API-002`, `TC-HT-API-003`)
- `tests/api/assignment/assignment-api.spec.ts` (`TC-HT-API-004`)
- `tests/api/payment/payment-api.spec.ts` (`TC-HT-API-005`)
- `tests/api/security/security-api.spec.ts` (`TC-HT-API-006`)
- `tests/e2e/booking-lifecycle/fan-repair-lifecycle.spec.ts` (`TC-HT-E2E-001`)
- `tests/admin/`, `tests/customer/`, `tests/technician/`: **0 specs** currently implemented.

### Manual / Master Test Case Workbook

- [FixHub_Detailed_Test_Cases.xlsx](sheet/FixHub_Detailed_Test_Cases.xlsx): **770 total test cases** across 25 sheets (**55** Smoke Tests, **499** Automation Candidates, **66** Admin Web Panel cases across v1.0 + v1.1).

---

## 5. Known Gaps & Next Steps

1. **Environment Loading**: [env.config.ts](src/helptab/config/env.config.ts) currently loads only `.env` (not `.env.test`), and [.gitignore](.gitignore) does not list `.env.test`.
2. **UI & Mobile Coverage**: `tests/admin/`, `tests/customer/`, and `tests/technician/` have no spec files yet despite full POM and Screen Object coverage.
3. **API Auth in Tests**: `helptabCustomerApi` and `helptabAdminApi` fixtures are unauthenticated by default; specs using them need `AuthenticationWorkflow` before calling protected endpoints.
4. **Assertion Hardening**: Tighten `TC-HT-API-004` (replace hardcoded `'bkg-sample-id'` and `[200, 404]` check) and `TC-HT-API-005` (assert specific `400`/`422` validation status), and expand `TC-HT-E2E-001` to cover the full job lifecycle.
5. **Network Mock Completeness**: Extend `HelpTabNetworkMock` to handle `GET /bookings/:id` and successful `POST /payments/verify` responses for offline browser testing.
