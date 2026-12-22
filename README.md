# Booking and product search QA

Playwright runs English Gherkin scenarios through playwright-bdd. Test data
and browser contexts are isolated per scenario. The UI and API projects have
separate feature roots, step registries and base URLs.

## Quick start

Install Node.js 22.18 or later (with npm) and Google Chrome. Clone the
repository or extract the GitHub ZIP. Open a terminal in the project folder
that contains `package.json`, then run these commands in order.

```sh
npm ci --include=dev
npm run check
npm test
```

Run the install step on each fresh copy before running tests. It uses
`package-lock.json` to install the pinned versions into the local
`node_modules/` directory, which Git ignores. The test tools, including
`bddgen` and `tsc`, are development dependencies. If you see
`bddgen: not found` or `tsc: not found`, rerun the install command above
from the project folder.

If you use Playwright's Chromium instead of Google Chrome, run these
commands after installing the npm dependencies.

```sh
npx playwright install chromium
BROWSER_CHANNEL=chromium npm test
```

Linux desktop runs are headed by default. Set `HEADLESS=true` to run
without a window. Override `BOOKING_BASE_URL` or `API_BASE_URL` in the
shell to target a compatible test environment.

| Command | Scope |
| --- | --- |
| `npm run check` | Type-check, generate the scenarios and list tests |
| `npm test` | Run both projects, one worker |
| `npm run test:ui` | Booking in English |
| `npm test -- --grep @e2e` | Full journey through the third property |
| `npm run test:api` | Product catalogue and search only |
| `npm run report` | Build Allure HTML from allure-results |
| `npm run report:open` | Serve Allure locally |
| `npm run perf:check` | Validate performance analysis and plan schedules |
| `npm run perf -- load` | JMeter Load against the local fixture |
| `npm run perf -- stress` | JMeter Stress against the local fixture |

Run the report command even after a failure. The UI project retains
screenshots and traces on failure. Keep traces local because they can include
session details. Move allure-results aside before starting a new campaign
to keep prior attempts out of the report. Generated files are ignored.

## London search modes

`npm test` runs the London E2E scenario with text search enabled by default.
Run `npm test -- --grep @e2e` to isolate it. Look for
`Booking search: text search enabled` before the search and
`Text search: removed dest_id and dest_type from the city request` after verification.

The [request helper](tests/ui/utils/search-request.ts) checks that the original
selection is a city, removes only `dest_id` and `dest_type` from the outgoing
search and verifies their absence. The address bar can still show the original URL.
This covers the results and hotel tabs with a modified request.

To investigate the redirect with the original browser request in Bash, run
`BOOKING_TEXT_SEARCH=false npm test -- --grep @e2e`. That mode can still return
HTTP 301. It is the relevant mode for reproducing the underlying behavior.

## Changing scenario data

Edit [Booking data](tests/ui/data/booking.ts) for the destination, currency,
flexible duration, party and property position. The district case has its own
path, heading and position. Both positions start at 1. The date picker reads
the current month from the browser at runtime.

Edit [product data](tests/api/data/products.ts) for the catalogue brand,
search term and expected category. The category selects the expected products
from the live catalogue independently of the search response.

Steps pass these inputs to page objects and clients. Keep scenario titles
in sync if the business example changes.

## Coverage and design

- [Home](tests/ui/features/home.feature) covers TRY and reopening the
  occupancy control to verify eight adults and pets. The guest dialog reads the
  current count and clicks the adult plus or minus button once per step. It
  checks each change, skips clicks when already at the target, and matches
  the whole adult count in the summary.
- [Results](tests/ui/features/results.feature) starts a fresh browser session,
  selects TRY, chooses London city by its full suggestion label regardless of
  its rank and selects a flexible
  month using the browser's current Gregorian month and year. It sets eight
  adults and pets and submits in list view. It checks the submitted parameters
  and checks the third property's name in a new tab while the original
  results stay open. No reservation is made.
- [District](tests/ui/features/district.feature) independently checks the
  third featured hotel's availability request. See the [redirect evidence](KNOWN-ISSUES.md)
  for the limitation of the flexible-date flow.
- [Shared UI steps](tests/ui/step-definitions/common.steps.ts) open the home
  page, select the currency and configure the party for both Home and Results.
- [UI fixtures](tests/ui/fixtures/test.ts) create scenario-scoped page
  objects. [HomePage](tests/ui/pages/home.ts) coordinates the search and
  delegates currency, dates and occupancy to [dialog components](tests/ui/pages/components).
  [BasePage](tests/ui/pages/basepage.ts) handles shared clicks and late hydration.
  The page fixture and the hotel tab register [SignInPopup](tests/ui/pages/components/SignInPopup.ts)
  and [CookieBanner](tests/ui/pages/components/CookieBanner.ts) with Playwright.
  If dismissing either closes the guest panel, the dialog can reopen it up to
  twice. Verification only reads the saved settings.
  Run `npx playwright test -c tests/ui/regression` for the isolated
  [guest count and overlay tests](tests/ui/regression/occupancy.spec.ts) without contacting Booking.
- [API fixtures](tests/api/fixtures/test.ts) create a client and fresh state
  for each scenario. The [client](tests/api/clients/products.ts) validates
  responses against the [Zod schema](tests/api/schemas/product.ts).
- [Catalogue](tests/api/features/catalogue.feature) prints all Polo names.
  [Search](tests/api/features/search.feature) sends the form parameter
  `search_product=tshirt` from the [API list](https://automationexercise.com/api_list).
  The public service uses Tshirts for T-shirts. The test compares the full
  search response to matching catalogue products, independent of order.
  It checks HTTP and application status, required fields and unique IDs.
- [Performance cases](performance/README.md) cover six designs, two executable JMeter plans,
  automated thresholds and [measured local results](performance/RESULTS.md).

Edit the feature files and TypeScript under tests/. The .features-gen
directory is rebuilt by bddgen. Live websites may vary by region, experiment
and inventory. A redirect that discards search criteria should be investigated
before accepting the run.
