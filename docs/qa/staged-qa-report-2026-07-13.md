# ChoiceCraft staged QA report

**Test date:** 13 July 2026  
**Build:** `20eb81e`  
**Environment:** Local k3d deployment at `http://localhost:8080`  
**Test approach:** Development prototype validated in controlled stages  
**Overall result:** **Not ready for release — continue staged development**

## Executive summary

The generic AHP workflow works correctly for a complete evaluation. The reference car decision loaded seven weighted criteria, three qualified alternatives, 21 reciprocal judgments and 21 scores; it produced a consistent, deterministic ranking and sensitivity analysis.

One high-severity functional defect was found in the evaluation lifecycle: a decision with zero alternatives can be calculated and is incorrectly marked as evaluated. This violates the minimum input required for a meaningful AHP choice. The affected house evaluation was restored to its original draft state after testing.

The build should remain a development prototype until the calculation endpoint and UI block evaluations with fewer than two qualified alternatives.

## Result summary

| Stage | Scope                                           | Result                        |
| ----- | ----------------------------------------------- | ----------------------------- |
| 1     | Automated quality and deployment baseline       | Pass                          |
| 2     | Evaluation lifecycle and invalid-state handling | **Fail**                      |
| 3     | Complete workspace functional workflow          | Pass                          |
| 4     | UI, responsive layout and browser health        | Pass                          |
| 5     | OpenAI boundary and selection controls          | Pass with live-call exclusion |

## Stage 1 — baseline quality

| Check                 | Evidence                                        | Result |
| --------------------- | ----------------------------------------------- | ------ |
| Lint                  | ESLint completed without findings               | Pass   |
| Formatting            | Prettier check completed without differences    | Pass   |
| Automated tests       | 14 of 14 tests passed                           | Pass   |
| Coverage gates        | 94.65% lines, 92.31% functions, 82.93% branches | Pass   |
| Deployment smoke test | `/healthz` and `/readyz` returned healthy/ready | Pass   |

## Stage 2 — evaluation lifecycle

| Check                      | Evidence                                                                            | Result   |
| -------------------------- | ----------------------------------------------------------------------------------- | -------- |
| Evaluation switching       | House, car and cloud records opened correctly                                       | Pass     |
| New-evaluation form        | Name, Create and Cancel controls rendered; Cancel preserved data                    | Pass     |
| Empty alternatives state   | House draft displayed zero alternatives and the correct empty-state message         | Pass     |
| Empty decision calculation | Zero-alternative decision produced an empty ranking and changed status to evaluated | **Fail** |
| Test-data restoration      | House evaluation returned to draft with no result after the negative test           | Pass     |

## Stage 3 — workspace functions

Reference evaluation: **Family car purchase**.

| Workspace            | Evidence                                                                         | Result |
| -------------------- | -------------------------------------------------------------------------------- | ------ |
| Overview             | Three alternatives, seven criteria and 21 required judgments shown               | Pass   |
| Criteria and weights | Car template selected; seven criteria; direct weights total 100%                 | Pass   |
| Alternatives         | Maruti Suzuki, Hyundai and Honda shown; all six required gate checks selected    | Pass   |
| Pairwise judgments   | All 21 comparisons present and populated                                         | Pass   |
| Alternative scoring  | Three cards; 21 range inputs and 21 numeric inputs match and remain within 0–100 | Pass   |
| Calculation          | Consistency ratio 0.00%; quality gate passed                                     | Pass   |
| Ranking              | Maruti Suzuki 85.6, Hyundai 82.9, Honda 82.8                                     | Pass   |
| Sensitivity          | Seven `+20%` criterion scenarios calculated                                      | Pass   |

## Stage 4 — UI and usability

| Check          | Evidence                                                                               | Result |
| -------------- | -------------------------------------------------------------------------------------- | ------ |
| Mobile layout  | 390 × 844 viewport; no horizontal overflow; sidebar and workspace remain usable        | Pass   |
| Desktop layout | 1440 × 900 viewport; 280px sidebar and 1160px workspace; no overflow                   | Pass   |
| Navigation     | All seven workspace destinations are visible and operable                              | Pass   |
| Form controls  | Creation, template, weight, gate, judgment and scoring controls are browser-accessible | Pass   |
| Browser health | No console errors or warnings during the staged workflow                               | Pass   |

## Stage 5 — OpenAI boundary

| Check                      | Evidence                                              | Result       |
| -------------------------- | ----------------------------------------------------- | ------------ |
| Server configuration       | Safe client configuration reports `aiEnabled: true`   | Pass         |
| Alternative selection      | Maruti Suzuki, Hyundai and Honda options available    | Pass         |
| Model selection            | Quality, Balanced and Economy profiles selectable     | Pass         |
| Research action            | Research alternative button enabled                   | Pass         |
| Live Responses API request | Excluded to avoid an unapproved paid/external request | Not executed |

## Defects

### AHP-001 — Calculation accepts fewer than two alternatives

**Severity:** High  
**Status:** Open  
**Affected areas:** Results UI, calculation API, evaluation status

**Steps to reproduce**

1. Open an evaluation containing zero alternatives.
2. Open **Results**.
3. Select **Calculate ranking**.

**Actual result**

- The calculation succeeds.
- The evaluation status becomes `evaluated`.
- The ranking is empty.
- Sensitivity rows report that no eligible alternative leads.

**Expected result**

- Calculation is blocked unless at least two alternatives are present and eligible.
- The evaluation remains in `draft` or a clearly defined incomplete state.
- The UI explains which prerequisites are missing.

**Recommended correction**

Enforce the rule in the domain/API layer and mirror it in the UI. Add automated cases for zero alternatives, one alternative, and fewer than two qualified alternatives.

## Release recommendation

**No-Go for production or procurement decisions.** Continue staged development and rerun Stage 2 plus regression Stages 1 and 3 after fixing AHP-001. The build is suitable for prototype demonstrations using complete test evaluations.

## Next staged cycle

1. Add minimum-alternative and minimum-qualified-alternative validation.
2. Add automated regression tests for invalid decision states.
3. Rerun the automated quality gate.
4. Rerun evaluation lifecycle and complete workspace tests.
5. Run one explicitly approved OpenAI research request with source and error-handling verification.
6. Issue a new QA report and release decision.
