export type ApiResponse = Cypress.Response<unknown>;

export type Role = 'merchant1' | 'merchant2' | 'reviewer' | 'none' | 'invalid';

export interface MerchantPayload extends Record<string, unknown> {
  businessName: string;
  nib: string;
  npwp: string;
  nik: string;
  phone: string;
  address: string;
  businessType: string;
}

export const DOCUMENT_TYPES = ['KTP', 'NPWP', 'STORE_PHOTO'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const ONE_MB = 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 2 * ONE_MB;

const RESPONSE_ALIAS = 'response';
const DEFAULT_ROLE: Role = 'merchant1';
const INVALID_TOKEN = 'not-a-real-token';

const ROLES: Record<string, Role> = {
  merchant1: 'merchant1',
  merchant2: 'merchant2',
  reviewer: 'reviewer',
  missing: 'none',
  invalid: 'invalid',
};

const NAME_MIN = 10000;
const NAME_MAX = 99999;
const NIB_MIN = 1000000000000;
const NIB_MAX = 9999999999999;
const PHONE_BODY_MIN = 1000000000;
const PHONE_BODY_MAX = 9999999999;

const FIXTURE_FOR: Record<DocumentType, string> = {
  KTP: 'images/ktp.png',
  NPWP: 'images/npwp.jpg',
  STORE_PHOTO: 'images/store-photo.png',
};

const MIME_FOR_EXTENSION: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

const MASKED_PATTERN = /^\d{4}\*{8}\d{4}$/;

class GlobalClient {
  private actingRole: Role = DEFAULT_ROLE;
  private scenarioStamp = String(Date.now());
  private stampedScenario = '';

  public defaultPassword(): string {
    return Cypress.env('password') as string;
  }

  public passwordFor(passwordKind: string): string {
    switch (passwordKind.trim().toLowerCase()) {
      case 'valid':
        return this.defaultPassword();
      case 'wrong':
        return 'WrongPassword123!';
      default:
        throw new Error(`Unknown password kind: "${passwordKind}".`);
    }
  }

  public roleFromLabel(label: string): Role {
    const role = ROLES[label];

    expect(role, `known role "${label}"`).to.not.be.undefined;

    return role;
  }

  public setActingRole(role: Role): void {
    this.actingRole = role;
  }

  public currentRole(): Role {
    return this.actingRole;
  }

  public resetActingRole(): void {
    this.actingRole = DEFAULT_ROLE;
  }

  public tokenFor(role: Role): string | undefined {
    if (role === 'none') return undefined;
    if (role === 'invalid') return INVALID_TOKEN;

    return Cypress.env(`token_${role}`) as string | undefined;
  }

  public authHeaders(role: Role): Record<string, string> {
    const token = this.tokenFor(role);

    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  public apiSend<T = unknown>(
    method: Cypress.HttpMethod,
    endpoint: string,
    role: Role,
    body?: Cypress.RequestBody
  ): Cypress.Chainable<Cypress.Response<T>> {
    return cy.request<T>({
      method,
      url: this.url(endpoint),
      body,
      headers: { 'Content-Type': 'application/json', ...this.authHeaders(role) },
      failOnStatusCode: false,
    });
  }

  public login<T = unknown>(
    endpoint: string,
    username: string,
    password: string
  ): Cypress.Chainable<Cypress.Response<T>> {
    return cy.request<T>({
      method: 'POST',
      url: this.url(endpoint),
      body: { username, password },
      failOnStatusCode: false,
    });
  }

  public saveResponse(response: ApiResponse): void {
    cy.wrap(response, { log: false }).as(RESPONSE_ALIAS);
  }

  public lastResponse(): Cypress.Chainable<ApiResponse> {
    return cy.get<ApiResponse>(`@${RESPONSE_ALIAS}`);
  }

  public responseBody(): Cypress.Chainable<Record<string, unknown>> {
    return this.lastResponse().then(response => response.body as Record<string, unknown>);
  }

  public responseRows(): Cypress.Chainable<Record<string, unknown>[]> {
    return this.lastResponse().then(response => response.body as Record<string, unknown>[]);
  }

  public resolveTestValue(raw: string): string {
    const scenario = Cypress.currentTest.title;

    if (scenario !== this.stampedScenario) {
      this.stampedScenario = scenario;
      this.scenarioStamp = String(Date.now());
    }

    return raw
      .replace(/\{unique:(\d+)\}/g, (_placeholder, digits: string) =>
        this.scenarioStamp.slice(-Number(digits))
      )
      .replace(/\{repeat:(.):(\d+)\}/g, (_placeholder, character: string, count: string) =>
        character.repeat(Number(count))
      );
  }

  public validMerchant(overrides: Partial<MerchantPayload> = {}): MerchantPayload {
    return {
      businessName: `Warung API ${Cypress._.random(NAME_MIN, NAME_MAX)}`,
      nib: String(Cypress._.random(NIB_MIN, NIB_MAX)),
      npwp: '0912345678901234',
      nik: '3201567812340001',
      phone: `08${Cypress._.random(PHONE_BODY_MIN, PHONE_BODY_MAX)}`,
      address: 'Jl. Sudirman No. 1, Jakarta Pusat',
      businessType: 'FOOD_BEVERAGE',
      ...overrides,
    };
  }

  public uploadFixture(
    merchantId: number | string,
    role: Role,
    documentType: DocumentType
  ): Cypress.Chainable<Cypress.Response<unknown>> {
    const fixture = FIXTURE_FOR[documentType];
    const filename = fixture.split('/').pop() as string;
    const extension = filename.split('.').pop() as string;
    const mime = MIME_FOR_EXTENSION[extension.toLowerCase()];

    return cy
      .fixture(fixture, 'base64')
      .then(base64 =>
        this.uploadBytes(
          merchantId,
          role,
          documentType,
          Cypress.Blob.base64StringToBlob(base64, mime),
          filename
        )
      );
  }

  public uploadBytes(
    merchantId: number | string,
    role: Role,
    documentType: string,
    bytes: Blob,
    filename: string
  ): Cypress.Chainable<Cypress.Response<unknown>> {
    const form = new FormData();

    form.append('type', documentType);
    form.append('file', bytes, filename);

    return cy
      .request({
        method: 'POST',
        url: this.url(`/merchants/${merchantId}/documents`),
        body: form,
        headers: this.authHeaders(role),
        failOnStatusCode: false,
      })
      .then(response => this.decodeJsonBody(response));
  }

  public oversizedPng(totalBytes: number): Cypress.Chainable<Blob> {
    return cy.fixture(FIXTURE_FOR.KTP, 'base64').then(base64 => {
      const header = Cypress.Blob.base64StringToBlob(base64, 'image/png');
      const padding = new Uint8Array(Math.max(0, totalBytes - header.size));

      return new Blob([header, padding], { type: 'image/png' });
    });
  }

  public uploadAllDocuments(
    merchantId: number | string,
    role: Role
  ): Cypress.Chainable<Cypress.Response<unknown>> {
    let last: Cypress.Chainable<Cypress.Response<unknown>> | undefined;

    DOCUMENT_TYPES.forEach(documentType => {
      last = this.uploadFixture(merchantId, role, documentType);
    });

    return last as Cypress.Chainable<Cypress.Response<unknown>>;
  }

  public isMaskedNik(value: unknown): value is string {
    return typeof value === 'string' && MASKED_PATTERN.test(value);
  }

  public isUnmaskedNik(value: unknown): boolean {
    return typeof value === 'string' && /^\d{16}$/.test(value);
  }

  private decodeJsonBody(response: ApiResponse): ApiResponse {
    if (Object.prototype.toString.call(response.body) !== '[object ArrayBuffer]') {
      return response;
    }

    const text = new TextDecoder().decode(response.body as ArrayBuffer);

    return { ...response, body: text ? JSON.parse(text) : {} };
  }

  private url(endpoint: string): string {
    return `${Cypress.config('baseUrl')}${endpoint}`;
  }
}

export default new GlobalClient();
