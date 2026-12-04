import { DataTable, Given, Then, When } from '@badeball/cypress-cucumber-preprocessor';

import globalPage from '../../pages/global_page/global.page';
import merchantPage from '../../pages/merchant_page/merchant.page';

When('user fills the merchant {string} with {string}', (fieldLabel: string, value: string) => {
  merchantPage.fillRegistrationField(fieldLabel, globalPage.resolveTestValue(value));
});

When('user fills the merchant registration form:', (fields: DataTable) => {
  fields.raw().forEach(([fieldLabel, value]) => {
    merchantPage.fillRegistrationField(fieldLabel, globalPage.resolveTestValue(value));
  });
});

When('user selects the business type {string}', (optionLabel: string) => {
  merchantPage.selectBusinessType(optionLabel);
});

Then('the registered merchant should have status {string}', (status: string) => {
  globalPage.registeredRow('status').should('contain.text', status);
});

Then('the registered merchant should show a masked NIK', () => {
  globalPage.registeredRow('nik').should('have.text', '3201********0001');
});

Then('the registered merchant should show no rejection reason', () => {
  globalPage.registeredRow('rejectReason').should('have.text', '');
});

When('user uploads KTP, NPWP and store photo for the registered merchant', () => {
  merchantPage.uploadDocument('KTP');
  merchantPage.uploadDocument('NPWP');
  merchantPage.uploadDocument('Store photo');
});

When('user clicks the "Submit for review" button for the registered merchant', () => {
  merchantPage.submitForReview();
});

Then(
  'the merchant {string} should show the error {string}',
  (fieldLabel: string, message: string) => {
    merchantPage.expectFieldError(fieldLabel, message);
  }
);

Then('the registered merchant should show the rejection reason {string}', (reason: string) => {
  globalPage.registeredRow('rejectReason').should('contain.text', reason);
});

When('user uploads the {string} document for the registered merchant', (documentLabel: string) => {
  merchantPage.uploadDocument(documentLabel);
});

Then('the registered merchant should offer no "Submit for review" button', () => {
  merchantPage.expectNoSubmitButton();
});

Given('a merchant has been registered', () => {
  merchantPage.registerValidMerchant();
});

/**
 * Setup, so a scenario about the review does not re-walk the registration.
 *
 * Clicking only fires the request, and the page re-renders the whole table on
 * every answer, so each stage waits for the state it produced: the documents
 * cell before submitting, the status before the scenario leaves the page.
 * Without that, a slow upload leaves the merchant a draft and the reviewer
 * steps fail for a reason that has nothing to do with what they test.
 */
Given('a merchant has been submitted for review', () => {
  merchantPage.registerValidMerchant();

  merchantPage.uploadDocument('KTP');
  globalPage.registeredRow('documents').should('contain.text', 'KTP');
  merchantPage.uploadDocument('NPWP');
  merchantPage.uploadDocument('Store photo');
  globalPage.registeredRow('documents').should('contain.text', 'STORE_PHOTO');

  merchantPage.submitForReview();
  globalPage.registeredRow('status').should('contain.text', 'SUBMITTED');
});
