class GlobalPage {
  private readonly button = 'button';
  private readonly notice = '#notice';
  private readonly merchantRows = '#merchant-rows tr';
  private registeredBusinessName = '';
  private scenarioStamp = String(Date.now());
  private stampedScenario = '';

  public resolveTestValue(raw: string): string {
    const scenario = Cypress.currentTest.title;

    if (scenario !== this.stampedScenario) {
      this.stampedScenario = scenario;
      this.scenarioStamp = String(Date.now());
    }

    return raw.replace(/\{unique:(\d+)\}/g, (_placeholder, digits: string) =>
      this.scenarioStamp.slice(-Number(digits))
    );
  }

  /**
   * Clear and type, re-querying in between.
   *
   * Chaining .clear().type() keeps hold of the element found before the clear,
   * and these pages re-render while a scenario is typing, which detaches it.
   */
  public fillInput(selector: string, value: string): void {
    cy.get(selector).clear();

    if (value !== '') {
      cy.get(selector).type(value, { log: !selector.includes('password') });
    }
  }

  public clickButton(buttonLabel: string): void {
    cy.get(this.button).contains(buttonLabel).click();
  }

  /**
   * Remember the merchant this scenario registered, so later steps can find its
   * row again.
   */
  public rememberMerchant(businessName: string): void {
    this.registeredBusinessName = businessName;
  }

  /**
   * The row of the merchant this scenario registered.
   *
   * Both pages re-render the whole table after every action, and the reviewer
   * page lists every merchant of every account, so a row cannot be addressed by
   * its position: on a container holding thousands of records the table is still
   * re-rendering when the next command runs. cy.contains retries until the row
   * carrying this scenario's own business name is there, which is stable at any
   * data size and whoever else is registering at the time.
   */
  public registeredRow(field?: string): Cypress.Chainable<JQuery<HTMLElement>> {
    expect(this.registeredBusinessName, 'a merchant registered by this scenario').to.not.be.empty;

    const row = cy.contains(this.merchantRows, this.registeredBusinessName);

    return field ? row.find(`[data-field="${field}"]`) : row;
  }

  public verifyText(text: string): void {
    cy.get(this.notice).should('be.visible').and('contain.text', text);
  }
}

export default new GlobalPage();
