# Testing and QA

## Test layers

| Layer                 | Current coverage                                                         |
| --------------------- | ------------------------------------------------------------------------ |
| Domain unit tests     | Matrix construction, weights, consistency, gates, scores and sensitivity |
| API integration tests | Health, readiness, CRUD, validation, calculation and model allow-list    |
| Static quality        | ESLint and Prettier                                                      |
| Supply chain          | npm audit and Dependabot                                                 |
| Packaging             | Production Docker image build in CI                                      |
| Smoke test            | Health, readiness and evaluation-list endpoints                          |

## Commands

```bash
npm run lint
npm run format
npm run test:ci
npm run quality
npm audit --audit-level=high
npm run docker:build
BASE_URL=http://localhost:3000 sh scripts/smoke-test.sh
```

## Manual acceptance test

1. Open the seeded demonstration evaluation.
2. Confirm three vendor cards are displayed.
3. Clear a mandatory gate and calculate; confirm the vendor is disqualified.
4. Restore the gate and modify at least one score.
5. Change a pairwise judgment and calculate.
6. Confirm the criteria weights total 100%.
7. Confirm the consistency ratio is displayed and status changes when necessary.
8. Restart the app with PostgreSQL and confirm changes persist.
9. With an API key configured, run research and confirm sources and pending-review status.
10. Confirm the browser never receives `OPENAI_API_KEY`.

## Release gate

A change is releasable when `npm run quality`, `npm audit --audit-level=high`, the Docker build and the manual acceptance test pass. Changes to `src/domain/ahp.js` require new or updated known-answer tests.
