# Testing and QA

## Automated layers

| Layer           | Coverage                                                                |
| --------------- | ----------------------------------------------------------------------- |
| Domain tests    | Matrices, weights, consistency, constraints, scoring and sensitivity    |
| Template tests  | Recommendation, template application and direct-weight conversion       |
| API integration | Health, readiness, CRUD, alternatives, calculation and model allow-list |
| Static quality  | ESLint and Prettier                                                     |
| Supply chain    | npm audit and Dependabot                                                |
| Packaging       | Production container build                                              |
| Runtime         | k3d rollout, probes and ingress smoke test                              |

## Commands

```bash
npm run quality
npm audit --audit-level=high
npm run docker:build
BASE_URL=http://localhost:8080 sh scripts/smoke-test.sh
```

## Manual generic-AHP acceptance test

1. Open the seeded Family car purchase decision.
2. Confirm Maruti Suzuki, Hyundai and Honda appear as alternatives.
3. Confirm the Car purchase template contains seven criteria totaling 100%.
4. Change weight dropdowns and apply; confirm consistency remains near zero.
5. Clear one mandatory constraint and calculate; confirm that alternative is ineligible.
6. Restore the constraint, change a score and recalculate.
7. Confirm criteria weights total 100% and sensitivity leaders appear.
8. Enter a software-selection objective and confirm the software template is recommended.
9. Restart with PostgreSQL and confirm data persists.
10. With an API key configured, research an alternative and confirm sources and pending-review status.

Changes to AHP mathematics or templates require corresponding known-answer tests.
