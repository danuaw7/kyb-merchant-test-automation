import { Then, When } from '@badeball/cypress-cucumber-preprocessor';

import globalPage from '../../pages/global_page/global.page';
import reviewerPage from '../../pages/reviewer_page/reviewer.page';

Then('the registered merchant should be owned by {string}', (owner: string) => {
  globalPage.registeredRow('owner').should('contain.text', owner);
});

When('user clicks the "Start review" button for the registered merchant', () => {
  reviewerPage.startReview();
});

When(
  'user clicks the {string} button for the registered merchant with reason {string}',
  (buttonLabel: string, reason: string) => {
    if (buttonLabel === 'Approve') {
      reviewerPage.approve();
    } else {
      reviewerPage.reject(reason);
    }
  }
);
