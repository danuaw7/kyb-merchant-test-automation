import { Then, When } from '@badeball/cypress-cucumber-preprocessor';

import globalPage from '../../pages/global_page/global.page';

When('user clicks the {string} button', (label: string) => {
  globalPage.clickButton(label);
});

Then('system will displayed {string}', (text: string) => {
  globalPage.verifyText(text);
});
