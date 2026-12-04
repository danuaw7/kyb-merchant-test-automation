# Web UI & API Automation Testing for the Merchant KYB Service

This project uses [Cypress](https://www.cypress.io/) with Cucumber for both API and Web UI testing,
written in TypeScript, with Allure for reports.

**Author:** Danu Angga Wijaya ([danuaw7](https://github.com/danuaw7))  
**Repository:** https://github.com/danuaw7/kyb-merchant-test-automation

> **Jump to the three things you are probably looking for**
>
> 1. [How to run each suite](#-running-the-tests)
> 2. [What I skipped, and why](#-what-i-skipped-and-why)
> 3. [Where I used AI tools](#-where-i-used-ai-tools)

## 📚 Documents

- [Test strategy](docs/test-strategy.md): scope, priorities, risks, automated vs manual
- [Bug reports](docs/bug-reports.md): 13 defects, each with steps and evidence

## 📦 Requirements

| | What it is for |
| --- | --- |
| Node 20+ and npm | runs Cypress |
| Docker, running | the service under test |
| Java 8+ | Allure needs it to build the report. Without it the tests still run and still report pass or fail, only the last step fails |

### Installing them

**macOS.** If you do not have Homebrew yet:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Then:

```bash
brew install node                      # Node and npm
brew install --cask docker             # Docker Desktop, or: brew install colima docker
brew install --cask temurin            # Java
```

**Ubuntu or Debian.** The `nodejs` in apt is often older than 20, so Node comes from NodeSource:

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs             # Node and npm
sudo apt install -y default-jre        # Java

# Docker, the official convenience script. Manual steps: https://docs.docker.com/engine/install/
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER          # then log out and back in, so docker works without sudo
```

**Windows**, with winget:

```powershell
winget install OpenJS.NodeJS
winget install Docker.DockerDesktop
winget install EclipseAdoptium.Temurin.21.JDK
```

Docker only works once its daemon is running, so start it after installing:

```bash
open -a Docker             # macOS, Docker Desktop. Or open it from Launchpad
colima start               # macOS, if you use Colima instead of Docker Desktop
sudo systemctl start docker  # Linux
```

On Windows, open Docker Desktop from the Start menu. Whichever you use, wait until `docker ps`
answers without an error, which takes a few seconds on the first start. Then check all three:

```bash
node -v        # v20 or newer
docker ps      # lists containers, which means the daemon is up
java -version  # any 8 or newer
```

If `java -version` says the command is not found on macOS after a `brew install openjdk`, that
version is keg-only and not linked. Installing `temurin` as above avoids it.

## ⚙️ After cloning

```bash
npm install
cp .env.example .env     # optional: the defaults already point at http://localhost:3000
npm test
```

That is everything. `npm test` starts the container itself, pulling the image the first time, waits
for it, runs all 71 tests and opens the report.

## 🌐 Targets

| What | URL |
| --- | --- |
| API | `http://localhost:3000` |
| Merchant page | `http://localhost:3000/` |
| Reviewer page | `http://localhost:3000/admin.html` |

## 🗂️ Project structure

```
kyb-merchant-test-automation/
├── apps/
│   └── kyb_merchant/
│       ├── cypress/
│       │   ├── api/
│       │   │   ├── clients/          # API client (every request to the service)
│       │   │   ├── features/         # Cucumber .feature files (API scenarios)
│       │   │   └── step_definitions/ # Cucumber step implementations
│       │   ├── web/
│       │   │   ├── features/         # Cucumber .feature files (web scenarios)
│       │   │   ├── pages/            # Page Object Models (selectors + actions)
│       │   │   └── step_definitions/ # Cucumber step implementations
│       │   ├── fixtures/images/      # Files uploaded by the document tests
│       │   ├── support/
│       │   │   └── e2e.ts            # Global hooks (Allure, API/Web label)
│       │   └── reports/              # Allure results and report (auto-generated)
│       ├── .cypress-cucumber-preprocessorrc.json # Where step definitions live
│       └── cypress.config.ts         # Cypress configuration
├── docs/
│   ├── bug-reports.md                # 13 defects with steps and evidence
│   └── test-strategy.md              # Scope, priorities, risks, automated vs manual
├── scripts/
│   └── trim-allure-report.mjs        # Hides unused tabs in the Allure report
├── .env.example                      # Sample environment variables
├── .gherkin-lintrc                   # gherkin-lint configuration
├── .prettierrc                       # Prettier configuration
├── eslint.config.cjs                 # ESLint configuration
├── tsconfig.json                     # TypeScript configuration
└── package.json                      # Scripts and dependencies
```

Start from a `.feature` file to read what is tested, for example
[web/features/registration/registration.feature](apps/kyb_merchant/cypress/web/features/registration/registration.feature).
Every line there has a matching function in the `step_definitions` folder beside it, and that
function calls a page object or the API client.

## 🚀 Running the tests

Run these from the repo root:

```bash
cd kyb-merchant-test-automation
```

| Command | What it runs |
| --- | --- |
| `npm test` | All the tests. It starts the service fresh, skips the known-bug tests, and opens the report at the end |
| `TAGS='@known_bug' npm run test:tag` | Only the known-bug tests, which are meant to fail |
| `TAGS='@api' npm run test:tag` | One tag, such as `@web`, `@smoke_test` or `@api_reg_07`, or an expression like `'@web and not @known_bug'` |

**Headed or headless.** Headless is the default. Add `--headed` to watch the browser work:

```bash
npm test                                   # headless
npm test --headed                          # browser visible
npm test --headless                        # headless, said out loud
TAGS='@web' npm run test:tag --headed      # same switch on the tag command
```

`npm test` opens the Allure report by itself when it finishes, pass or fail, and keeps serving it
until you press Ctrl+C.

It also resets the container before it runs and leaves it up afterwards, so the tag commands have
something to run against. That reset is what keeps the numbers below repeatable: both pages
re-render the whole list after every action, so once the table holds a few thousand merchants the
web run slows down and starts failing on timing.

### ✅ Expected results on `jasonoesinn/kyb-qa-mock:1.0`

| Run | Tests | Result |
| --- | --- | --- |
| `npm test` | 71 | all pass (50 API, 21 web) |
| `TAGS='@known_bug' npm run test:tag` | 21 | all fail (16 API, 5 web) |

Those 21 tests cover 13 defects: a defect that shows on both the API and Web page gets a test on
each side. Every one of them asserts what the requirements ask for, so it stays red until its defect
is fixed. The defects are listed in [bug-reports.md](docs/bug-reports.md).

## 🧹 Code quality

```bash
npm run lint            # gherkin-lint and eslint
npm run format          # prettier
npx tsc --noEmit        # type check
```

## 🚧 What I skipped, and why

- **Android.** The task lets you pick web or mobile, and I picked web. The web pages cover both the
  merchant and the reviewer, run against the same container as the API tests, and reuse the same
  code and the same step wording. Mobile would only cover the merchant side, and most of the time
  would go into setting up an emulator instead of writing tests.

## 🤖 Where I used AI tools

I used Claude (Claude Code) to generate test cases, run the suites and summarise the results. The
judgment stayed with me: system understanding, risk assessment, engineering decisions, test strategy,
and what not to automate.

1. I read the requirements PDF myself first, so I had my own picture of the spec.
2. I had the AI read the same PDF and compared its reading with mine. Where we disagreed I went back
   to the document.
3. I asked it to generate test cases from the spec, section by section.
4. I reviewed every case by hand. Most of my time went here: dropping cases that tested the framework
   instead of the product, setting priority against the risk ranking in the strategy, merging
   near-duplicates into Scenario Outlines, moving defective rows into `@known_bug` Examples, fixing
   titles so each one says what it proves, and renumbering the ids.
5. I asked it to generate the code: clients, page objects and step definitions.
6. I reviewed the code by hand. Naming, readability for whoever picks this up next, no duplicated
   steps, nothing hardcoded that would break a re-run, and enough reuse that a new feature file needs
   little or no new TypeScript.
