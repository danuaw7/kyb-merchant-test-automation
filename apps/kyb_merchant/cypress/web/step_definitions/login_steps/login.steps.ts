import { Given, Then, When } from '@badeball/cypress-cucumber-preprocessor';

import loginPage from '../../pages/login_page/login.page';

Given('user opens the {string} page', (pageName: string) => {
  loginPage.openPage(pageName);
});

When(
  'user fills the login form with {string} and a {string} password',
  (username: string, passwordKind: string) => {
    loginPage.fillLoginFields(username, passwordKind);
  }
);

Then('the {string} page should be displayed for {string}', (pageName: string, username: string) => {
  loginPage.expectPageDisplayed(pageName, username);
});

Then('the login form should be displayed', () => {
  loginPage.expectLoginFormShown();
});
