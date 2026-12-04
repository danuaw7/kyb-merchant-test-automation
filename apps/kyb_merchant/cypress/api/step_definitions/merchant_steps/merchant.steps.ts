import { Given, When } from '@badeball/cypress-cucumber-preprocessor';
import globalClient, {
  DocumentType,
  MAX_DOCUMENT_BYTES,
  ONE_MB,
  Role,
} from '../../clients/global_client/global.client';

const OWNER: Role = 'merchant1';
const REVIEWER: Role = 'reviewer';
const CREATED = 201;
const OK = 200;
const SETUP_REJECT_REASON = 'Rejected during setup';

/**
 * Drive a fresh merchant to the requested status through the real endpoints:
 * POST /merchants, the uploads, /submit, /review and /decision.
 *
 * Each setup call is asserted, so a scenario about one transition does not
 * spell out the ones before it and a broken setup fails loudly instead of
 * being mistaken for the behaviour under test.
 */
Given(
  '{string} has a merchant in status {string} saved as {string}',
  (account: string, status: string, alias: string) => {
    const owner = globalClient.roleFromLabel(account);

    globalClient.setActingRole(owner);
    globalClient
      .apiSend<{ id: number }>('POST', '/merchants', owner, globalClient.validMerchant())
      .then(response => {
        expect(response.status, 'registration during setup').to.equal(CREATED);

        const id = response.body.id;

        cy.wrap(id, { log: false }).as(alias);
        if (status === 'DRAFT') return;

        globalClient.uploadAllDocuments(id, owner);
        globalClient
          .apiSend('POST', `/merchants/${id}/submit`, owner)
          .then(submitted => expect(submitted.status, 'submit during setup').to.equal(OK));
        if (status === 'SUBMITTED') return;

        globalClient
          .apiSend('POST', `/admin/merchants/${id}/review`, REVIEWER)
          .then(reviewed => expect(reviewed.status, 'start review during setup').to.equal(OK));
        if (status === 'IN_REVIEW') return;

        const decision = status === 'APPROVED' ? 'APPROVED' : 'REJECTED';
        const reason = status === 'REJECTED' ? SETUP_REJECT_REASON : undefined;

        globalClient
          .apiSend('POST', `/admin/merchants/${id}/decision`, REVIEWER, { decision, reason })
          .then(decided => expect(decided.status, `${decision} during setup`).to.equal(OK));
      });
  }
);

Given('the merchant saved as {string} has all three documents', (alias: string) => {
  cy.get(`@${alias}`).then(id => globalClient.uploadAllDocuments(Number(id), OWNER));
});

When(
  'user uploads the documents {string} to the merchant saved as {string}',
  (documentTypes: string, alias: string) => {
    cy.get(`@${alias}`).then(id =>
      documentTypes
        .split(',')
        .map(documentType => documentType.trim() as DocumentType)
        .forEach(documentType =>
          globalClient
            .uploadFixture(Number(id), globalClient.currentRole(), documentType)
            .then(response => globalClient.saveResponse(response))
        )
    );
  }
);

When(
  'user uploads a valid {string} document to the merchant saved as {string}',
  (documentType: string, alias: string) => {
    cy.get(`@${alias}`).then(id =>
      globalClient
        .uploadFixture(Number(id), globalClient.currentRole(), documentType as DocumentType)
        .then(response => globalClient.saveResponse(response))
    );
  }
);

When(
  'user uploads a {int} MB image as {string} to the merchant saved as {string}',
  (megabytes: number, documentType: string, alias: string) => {
    cy.get(`@${alias}`).then(id =>
      globalClient
        .oversizedPng(megabytes * ONE_MB)
        .then(blob =>
          globalClient
            .uploadBytes(
              Number(id),
              globalClient.currentRole(),
              documentType,
              blob,
              'oversized.png'
            )
            .then(response => globalClient.saveResponse(response))
        )
    );
  }
);

When(
  'user uploads an image just over the limit as {string} to the merchant saved as {string}',
  (documentType: string, alias: string) => {
    cy.get(`@${alias}`).then(id =>
      globalClient
        .oversizedPng(MAX_DOCUMENT_BYTES + ONE_MB)
        .then(blob =>
          globalClient
            .uploadBytes(
              Number(id),
              globalClient.currentRole(),
              documentType,
              blob,
              'just-over-2mb.png'
            )
            .then(response => globalClient.saveResponse(response))
        )
    );
  }
);
