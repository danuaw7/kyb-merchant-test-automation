import globalPage from '../global_page/global.page';

class LoginPage {
  private readonly loginSection = '#login-section';
  private readonly usernameInput = '#login-username';
  private readonly passwordInput = '#login-password';
  private readonly profile = '#whoami';
  private readonly merchantPath = '/';
  private readonly reviewerPath = '/admin.html';
  private readonly merchantHeading = 'Merchant KYB';
  private readonly reviewerHeading = 'KYB Review';

  public openPage(pageName: string): void {
    let path: string;

    switch (pageName.trim().toLowerCase()) {
      case 'merchant':
        path = this.merchantPath;
        break;
      case 'reviewer':
        path = this.reviewerPath;
        break;
      default:
        throw new Error(`Unknown page: "${pageName}".`);
    }

    cy.visit(path);
    cy.get(this.loginSection).should('exist');
  }

  public fillLoginFields(username: string, passwordKind: string): void {
    let password: string;

    switch (passwordKind.trim().toLowerCase()) {
      case 'valid':
        password = Cypress.env('password');
        break;
      case 'wrong':
        password = 'WrongPassword123!';
        break;
      default:
        throw new Error(`Unknown password kind: "${passwordKind}".`);
    }

    globalPage.fillInput(this.usernameInput, username);
    globalPage.fillInput(this.passwordInput, password);
  }

  public expectPageDisplayed(pageName: string, username: string): void {
    let heading: string;

    switch (pageName.trim().toLowerCase()) {
      case 'merchant':
        heading = this.merchantHeading;
        break;
      case 'reviewer':
        heading = this.reviewerHeading;
        break;
      default:
        throw new Error(`Unknown page: "${pageName}".`);
    }

    cy.contains(heading).should('be.visible');
    cy.get(this.profile).should('contain.text', username);
  }

  public expectLoginFormShown(): void {
    cy.get(this.loginSection).should('be.visible');
  }
}

export default new LoginPage();
