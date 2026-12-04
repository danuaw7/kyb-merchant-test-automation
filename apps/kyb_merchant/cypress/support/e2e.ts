/**
 * Loaded into the browser before every spec.
 *
 * The Allure plugin has two halves: a writer registered in cypress.config.ts
 * that saves the files, and this import, which is what actually collects the
 * steps and results while a test runs. Without it the writer only ever receives
 * spec-level errors, so the report comes out empty.
 */
import '@shelex/cypress-allure-plugin';

/**
 * Group the report by layer.
 *
 * Both suites run against the same container, so without this the API and the
 * web features sit side by side in one list. The spec's own folder already says
 * which layer it belongs to, so the label is taken from there and nothing has to
 * be repeated in the feature files.
 */
beforeEach(() => {
  const layer = Cypress.spec.relative.includes('/api/') ? 'API' : 'Web';

  cy.allure().parentSuite(layer);
});
