# Testing and QA

## Automated layers

| Layer           | Coverage                                                                 |
| --------------- | ------------------------------------------------------------------------ |
| Domain tests    | Matrices, minimum alternatives, consistency, constraints and sensitivity |
| Template tests  | Recommendation, template application and direct-weight conversion        |
| API integration | CRUD, quality gates, AI clarification, pending review and approval       |
| AI boundary     | Mocked structured responses, web-search configuration and fallback       |
| Static quality  | ESLint and Prettier                                                      |
| Supply chain    | npm audit and Dependabot                                                 |
| Packaging       | Production container build                                               |
| Runtime         | k3d rollout, probes and ingress smoke test                               |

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
10. Create an empty decision and confirm Results blocks calculation until two alternatives qualify.
11. Start AI decision setup and answer the clarification questions.
12. Confirm suggestions are marked pending manager approval and show rationale, confidence and sources.
13. Reject one item, edit another and change a weight; confirm active AHP inputs remain unchanged.
14. Apply at least two alternatives and criteria; confirm weights normalize, scores start neutral and gates start unconfirmed.
15. With explicit approval for a paid call, run one live setup request and validate sources and fallback handling.

Changes to AHP mathematics or templates require corresponding known-answer tests.
