# Test strategy: Merchant KYB Service

How to run the suites: [README](../README.md). The defects found: [bug reports](bug-reports.md).

The aim is to catch a broken merchant journey or a data leak before a release goes out. Every rule
the service states is checked by an automated test, on the layer where it is cheapest to check.

## Scope

- **In scope:** the REST API, the merchant page (`/`) and the reviewer page (`/admin.html`) of
  `jasonoesinn/kyb-qa-mock:1.0`, black box, against the requirements document and `api/openapi.yaml`.
- **Out of scope:** performance and load, penetration testing, and the Android app.

## Priorities

What gets tested hardest depends on how bad the damage is, not on how often the code runs.

- **P1** The flow a merchant cannot do without, and anything that cannot be undone: the journey to
  approval, rejection and resubmission, an approved merchant staying final, the reviewer page masking
  the NIK, and login being refused. If the flow breaks there is no product, and a leaked NIK or an
  approval given without a review cannot be taken back.
- **P2** The document rules and the guards around them: submitting refused while a document is
  missing. It stops a merchant finishing, but it is fixable and nothing is lost.
- **P3** Field validation, duplicate NIB and phone, the international phone format, and logout. The
  user sees the error and tries again.

## Risks

- **Flaky tests.** They get traced and fixed, never retried. The web suite was unstable on a
  container holding thousands of merchants; the cause was rows being found by position while the
  page re-rendered, and it was fixed rather than papered over.
- **Shared test data.** One container holds everything, and `nib` and `phone` must be unique. Every
  scenario registers its own merchant with generated values, and `npm test` resets the container, so
  order never matters.
- **Tests that fail on a defective build.** Tests follow the requirements, so the ones covering a
  real defect fail. They carry `@known_bug` and run separately.

## Automated vs Manual

| Layer | What is tested | Tests |
| --- | --- | --- |
| API | Contract, validation, error codes, permissions, status flow, masking | 65 |
| Web UI | The journey from registration to a reviewer decision, login, form errors, duplicates | 25 |

Both suites are Cypress with Cucumber and TypeScript, in one repo.

- **Structure:** Gherkin feature files with step definitions, a page object per web page and a client
  for the API. The API is driven through `cy.request`, never through the UI.
- **Test data:** every scenario registers its own merchant through the API with generated unique
  values, so scenarios are independent and order does not matter.
- **Test quality:** one scenario proves one thing, no fixed waits, rows addressed by the merchant the
  scenario registered rather than by position, no credentials in Gherkin, and gherkin-lint plus
  eslint on the tree.

What stays manual:

- **Visual and wording review.** Whether a layout reads well or an error message says the right
  thing is a product decision. A test can only check the wording the product team has agreed on, so
  until that exists this is read by eye.
- **Exploratory testing.** Working through the service by hand, without a script.
