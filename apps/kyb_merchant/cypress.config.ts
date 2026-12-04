import { addCucumberPreprocessorPlugin } from '@badeball/cypress-cucumber-preprocessor';
import { createEsbuildPlugin } from '@badeball/cypress-cucumber-preprocessor/esbuild';
import createBundler from '@bahmutov/cypress-esbuild-preprocessor';
import allureWriter from '@shelex/cypress-allure-plugin/writer';
import { defineConfig } from 'cypress';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const COMMAND_TIMEOUT_MS = 10000;
const REQUEST_TIMEOUT_MS = 30000;

export default defineConfig({
  e2e: {
    baseUrl: BASE_URL,
    specPattern: 'cypress/{api,web}/features/**/*.feature',
    supportFile: 'cypress/support/e2e.ts',
    defaultCommandTimeout: COMMAND_TIMEOUT_MS,
    requestTimeout: REQUEST_TIMEOUT_MS,
    video: false,
    screenshotsFolder: 'cypress/screenshots',
    retries: { runMode: 0, openMode: 0 },
    async setupNodeEvents(on, config) {
      await addCucumberPreprocessorPlugin(on, config);
      on('file:preprocessor', createBundler({ plugins: [createEsbuildPlugin(config)] }));
      allureWriter(on, config);
      on('task', { log: (message: string) => { console.log(message); return null; } });
      return config;
    },
    env: {
      allure: true,
      allureResultsPath: 'cypress/reports/allure-results',
      merchant1: process.env.MERCHANT1_USERNAME || 'merchant1',
      merchant2: process.env.MERCHANT2_USERNAME || 'merchant2',
      reviewer: process.env.REVIEWER_USERNAME || 'reviewer1',
      password: process.env.DEFAULT_PASSWORD || 'Password123!',
    },
  },
});
