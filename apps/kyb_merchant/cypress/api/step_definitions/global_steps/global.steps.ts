import { Before, Given, Then, When } from '@badeball/cypress-cucumber-preprocessor';
import { DataTable } from '@cucumber/cucumber';
import globalClient, { MerchantPayload } from '../../clients/global_client/global.client';

const ACCOUNTS: Record<string, string> = {
  token_merchant1: 'merchant1',
  token_merchant2: 'merchant2',
  token_reviewer: 'reviewer',
};

const OK = 200;
const LOGIN_ENDPOINT = '/auth/login';

Before({ tags: 'not @no_auth' }, () => {
  const password = globalClient.defaultPassword();

  Object.entries(ACCOUNTS).forEach(([tokenKey, envKey]) => {
    const username = Cypress.env(envKey) as string;
    globalClient.login<{ token: string }>(LOGIN_ENDPOINT, username, password).then(response => {
      expect(response.status, `login status for ${username}`).to.equal(OK);
      expect(response.body.token, `token for ${username}`).to.be.a('string').and.not.be.empty;
      Cypress.env(tokenKey, response.body.token);
    });
  });
});

Before(() => {
  globalClient.resetActingRole();
});

function resolvePath(value: string): Cypress.Chainable<string> {
  if (!value.includes('@')) {
    return cy.wrap(value, { log: false });
  }
  const alias = value.substring(value.indexOf('@') + 1).split('/')[0];
  return cy
    .get(`@${alias}`, { log: false })
    .then(stored => value.replace(`@${alias}`, String(stored)));
}

Given('user is logged in as {string}', (account: string) => {
  globalClient.setActingRole(globalClient.roleFromLabel(account));
});

Given('user sends a {string} token', (tokenCase: string) => {
  globalClient.setActingRole(globalClient.roleFromLabel(tokenCase));
});

When(
  'user performs POST request to {string} as {string} with a {string} password',
  (endpoint: string, username: string, passwordKind: string) => {
    globalClient
      .login(endpoint, username, globalClient.passwordFor(passwordKind))
      .then(response => globalClient.saveResponse(response));
  }
);

When(
  'user performs {word} request to {string} without parameters',
  (method: string, endpoint: string) => {
    resolvePath(endpoint).then(path =>
      globalClient
        .apiSend(method as Cypress.HttpMethod, path, globalClient.currentRole())
        .then(response => globalClient.saveResponse(response))
    );
  }
);

When(
  'user performs {word} request to {string} with parameters:',
  (method: string, endpoint: string, parameters: DataTable) => {
    const query = parameters
      .hashes()
      .map(row => `${row['Param Name']}=${encodeURIComponent(row['Param Value'])}`)
      .join('&');

    resolvePath(`${endpoint}?${query}`).then(path =>
      globalClient
        .apiSend(method as Cypress.HttpMethod, path, globalClient.currentRole())
        .then(response => globalClient.saveResponse(response))
    );
  }
);

When(
  'user performs {word} request to {string} with body:',
  (method: string, endpoint: string, body: string) => {
    resolvePath(endpoint).then(path =>
      globalClient
        .apiSend(
          method as Cypress.HttpMethod,
          path,
          globalClient.currentRole(),
          globalClient.resolveTestValue(body)
        )
        .then(response => globalClient.saveResponse(response))
    );
  }
);

function registerWith(overrides: Partial<MerchantPayload>, endpoint: string): void {
  globalClient
    .apiSend('POST', endpoint, globalClient.currentRole(), globalClient.validMerchant(overrides))
    .then(response => globalClient.saveResponse(response));
}

When('user performs POST request to {string} with a valid body', (endpoint: string) => {
  registerWith({}, endpoint);
});

When(
  'user performs POST request to {string} with a valid body except:',
  (endpoint: string, table: DataTable) => {
    const overrides = Cypress._.mapValues(table.rowsHash(), value =>
      globalClient.resolveTestValue(value)
    );

    registerWith(overrides as Partial<MerchantPayload>, endpoint);
  }
);

When(
  'user performs POST request to {string} without {string}',
  (endpoint: string, field: string) => {
    const payload = globalClient.validMerchant() as Record<string, unknown>;

    delete payload[field];
    globalClient
      .apiSend('POST', endpoint, globalClient.currentRole(), payload)
      .then(response => globalClient.saveResponse(response));
  }
);

Then('the response should have status {string}', (status: string) => {
  globalClient.lastResponse().should('have.property', 'status', Number(status));
});

Then('the response code should be {string}', (expected: string) => {
  globalClient.lastResponse().its('body.code').should('equal', expected);
});

Then('the response message should be {string}', (message: string) => {
  globalClient.lastResponse().its('body.message').should('equal', message);
});

Then('the field error on {string} should be {string}', (field: string, message: string) => {
  globalClient.lastResponse().its(`body.fields.${field}`).should('equal', message);
});

Then('the response should not contain an error field', () => {
  globalClient.lastResponse().its('body').should('not.have.property', 'error');
});

Then('the response data at {string} should be {string}', (path: string, expected: string) => {
  globalClient
    .lastResponse()
    .its(`body.${path}`)
    .then(actual => {
      expect(String(actual), `response data at "${path}"`).to.equal(expected);
    });
});

Then(
  'the response data at {string} should be the value saved as {string}',
  (path: string, alias: string) => {
    cy.get(`@${alias}`).then(expected => {
      globalClient.responseBody().then(body => {
        expect(String(Cypress._.get(body, path)), `response data at "${path}"`).to.equal(
          String(expected)
        );
      });
    });
  }
);

Then('the response data at {string} is saved as {string}', (path: string, alias: string) => {
  globalClient
    .lastResponse()
    .its(`body.${path}`)
    .then(value => cy.wrap(value, { log: false }).as(alias));
});

Then('the response data at {string} should be null', (path: string) => {
  globalClient.lastResponse().its(`body.${path}`).should('be.null');
});

Then('the response data at {string} should not be empty', (path: string) => {
  globalClient.lastResponse().its(`body.${path}`).should('not.be.empty');
});

Then('the response data at {string} should have length {int}', (path: string, length: number) => {
  globalClient.lastResponse().its(`body.${path}`).should('have.length', length);
});

function responseRows(response: Cypress.Response<unknown>): Record<string, unknown>[] {
  const body = response.body;

  return (Array.isArray(body) ? body : [body]) as Record<string, unknown>[];
}

Then('no nik in the response is unmasked', () => {
  globalClient.lastResponse().then(response => {
    const niks = responseRows(response).map(row => row.nik);

    expect(niks, 'nik values in the response').to.not.be.empty;
    expect(
      niks.filter(nik => globalClient.isUnmaskedNik(nik)),
      'unmasked nik values'
    ).to.deep.equal([]);
  });
});

Then('the merchant saved as {string} has a masked nik', (alias: string) => {
  cy.get(`@${alias}`).then(id => {
    globalClient.lastResponse().then(response => {
      const row = responseRows(response).find(candidate => String(candidate.id) === String(id));

      expect(row, `the row for merchant ${String(id)}`).to.not.be.undefined;

      const nik = (row as Record<string, unknown>).nik;

      expect(globalClient.isMaskedNik(nik), `nik "${String(nik)}" is masked as 3201********0001`).to
        .be.true;
    });
  });
});

Then('the response nik should be masked', () => {
  globalClient.responseBody().then(body => {
    expect(
      globalClient.isMaskedNik(body.nik),
      `nik "${String(body.nik)}" is masked as 3201********0001`
    ).to.be.true;
  });
});

Then('the response list should only contain status {string}', (status: string) => {
  globalClient.responseRows().then(rows => {
    const others = rows.filter(row => row.status !== status).map(row => row.status);
    expect(others, `statuses other than ${status}`).to.deep.equal([]);
  });
});
