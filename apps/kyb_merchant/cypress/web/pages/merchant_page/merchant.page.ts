import globalPage from '../global_page/global.page';

class MerchantPage {
  private readonly businessNameInput = '#businessName';
  private readonly nibInput = '#nib';
  private readonly npwpInput = '#npwp';
  private readonly nikInput = '#nik';
  private readonly phoneInput = '#phone';
  private readonly addressInput = '#address';
  private readonly businessTypeSelect = '#businessType';
  private readonly documentTypeSelect = 'select[name="type"]';
  private readonly fileInput = 'input[name="file"]';
  private readonly uploadButton = '.upload-form button[type="submit"]';
  private readonly submitForReviewButton = '.submit-btn';

  public registerValidMerchant(): void {
    this.fillRegistrationField(
      'Business name',
      globalPage.resolveTestValue('Warung QA {unique:13}')
    );
    this.fillRegistrationField('NIB', globalPage.resolveTestValue('{unique:13}'));
    this.fillRegistrationField('NPWP', '0912345678901234');
    this.fillRegistrationField('Owner NIK', '3201567812340001');
    this.fillRegistrationField('Phone', globalPage.resolveTestValue('08{unique:9}'));
    this.fillRegistrationField('Address', 'Jl. Sudirman No. 1, Jakarta Pusat');
    this.selectBusinessType('Food & beverage');
    globalPage.clickButton('Register');
    globalPage.verifyText('registered');
  }

  public fillRegistrationField(fieldLabel: string, value: string): void {
    const selector = this.fieldSelector(fieldLabel);

    if (selector === this.businessNameInput) {
      globalPage.rememberMerchant(value);
    }

    globalPage.fillInput(selector, value);
  }

  public expectFieldError(fieldLabel: string, message: string): void {
    const field = this.fieldSelector(fieldLabel).replace('#', '');

    cy.get(`[data-error-for="${field}"]`).should('have.text', message);
  }

  private fieldSelector(fieldLabel: string): string {
    switch (fieldLabel.trim().toLowerCase()) {
      case 'business name':
        return this.businessNameInput;
      case 'nib':
        return this.nibInput;
      case 'npwp':
        return this.npwpInput;
      case 'owner nik':
        return this.nikInput;
      case 'phone':
        return this.phoneInput;
      case 'address':
        return this.addressInput;
      case 'business type':
        return this.businessTypeSelect;
      default:
        throw new Error(`Unknown merchant field: "${fieldLabel}".`);
    }
  }

  public selectBusinessType(optionLabel: string): void {
    cy.get(this.businessTypeSelect).select(optionLabel);
  }

  /**
   * Upload one document.
   *
   * Each step re-queries the row, because the page re-renders the whole table
   * after every answer and a reference taken earlier would be stale.
   */
  public uploadDocument(documentLabel: string): void {
    const fixture = this.fixtureFor(documentLabel);

    globalPage
      .registeredRow()
      .find(`${this.documentTypeSelect} option`)
      .then(options => {
        const index = options.toArray().findIndex(o => o.textContent?.trim() === documentLabel);

        expect(index, `an option labelled "${documentLabel}"`).to.be.at.least(0);
        globalPage.registeredRow().find(this.documentTypeSelect).select(index);
      });

    globalPage
      .registeredRow()
      .find(this.fileInput)
      .selectFile(`cypress/fixtures/images/${fixture}`, { force: true });
    globalPage.registeredRow().find(this.uploadButton).click();
  }

  private fixtureFor(documentLabel: string): string {
    switch (documentLabel.trim().toLowerCase()) {
      case 'ktp':
        return 'ktp.png';
      case 'npwp':
        return 'npwp.jpg';
      case 'store photo':
        return 'store-photo.png';
      default:
        throw new Error(`Unknown document type: "${documentLabel}".`);
    }
  }

  public expectNoSubmitButton(): void {
    globalPage.registeredRow().find(this.submitForReviewButton).should('not.be.visible');
  }

  public submitForReview(): void {
    globalPage.registeredRow().find(this.submitForReviewButton).click();
  }
}

export default new MerchantPage();
