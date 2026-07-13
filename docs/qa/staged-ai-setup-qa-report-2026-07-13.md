# ChoiceCraft AI setup staged QA report

**Test date:** 13 July 2026  
**Environment:** Local k3d deployment at `http://localhost:8080`  
**Scope:** Minimum-alternative repair and manager-controlled AI decision setup  
**Overall result:** **Pass for the next prototype stage; not production-approved**

## Executive summary

The previously reported high-severity empty-decision defect is fixed. Calculation now requires at least two alternatives and at least two alternatives that pass every mandatory constraint. The UI disables calculation and explains missing prerequisites; the domain and API enforce the same rule. Startup normalization repairs impossible results created by older builds without removing manager criteria or pending review data.

The AI Decision Setup Wizard now separates probabilistic assistance from deterministic AHP:

1. OpenAI generates clarification questions.
2. Web search proposes structured alternatives, criteria/subcriteria, constraints, weight ranges, scoring guidance, assumptions, confidence and sources.
3. Suggestions are stored as `pending-manager-approval` without changing active AHP inputs.
4. The manager can accept, reject and edit every suggestion.
5. Only an explicit approval request initializes alternatives, neutral scores, unconfirmed gates and reciprocal weight comparisons.

Live paid AI research was not executed in this cycle. Structured OpenAI responses, web-search configuration and failure fallback were verified with mocks.

## Result summary

| Stage | Scope                                               | Result          |
| ----- | --------------------------------------------------- | --------------- |
| 1     | Domain and API quality-gate repair                  | Pass            |
| 2     | Structured AI clarification and suggestion boundary | Pass with mocks |
| 3     | Pending review and explicit manager approval        | Pass            |
| 4     | Manager-review UI and responsive behavior           | Pass            |
| 5     | k3d deployment, smoke and deterministic regression  | Pass            |
| 6     | Live paid OpenAI request                            | Not executed    |

## Automated evidence

| Check               | Evidence                                          | Result |
| ------------------- | ------------------------------------------------- | ------ |
| Automated tests     | 20 of 20 passed                                   | Pass   |
| Line coverage       | 96.37%                                            | Pass   |
| Function coverage   | 93.10%                                            | Pass   |
| Branch coverage     | 74.15%                                            | Pass   |
| Lint and formatting | ESLint and Prettier passed                        | Pass   |
| Dependency audit    | Zero known vulnerabilities                        | Pass   |
| Container rollout   | k3d application and PostgreSQL rollouts completed | Pass   |
| Runtime smoke       | `/healthz` and `/readyz` passed                   | Pass   |

## AI boundary evidence

| Requirement          | Evidence                                                             | Result |
| -------------------- | -------------------------------------------------------------------- | ------ |
| Clarification first  | Dedicated clarification endpoint and Stage 1/2 UI                    | Pass   |
| Structured response  | Strict schemas validate questions and suggestions                    | Pass   |
| Web research         | Mock verified the `web_search` Responses API tool configuration      | Pass   |
| Source-backed review | Per-item source URLs and collected research sources render as links  | Pass   |
| No silent mutation   | Pending draft leaves active alternatives and criteria unchanged      | Pass   |
| Manager control      | Accept/reject, editing, weight selection and explicit Apply controls | Pass   |
| No AI ranking        | Prompt and service schema contain no winner or score output          | Pass   |
| Fallback             | Curated checklist and template are clearly labelled when AI fails    | Pass   |
| API key safety       | Key remains server-side and survived k3d redeployment                | Pass   |

## Browser evidence

| Check                 | Evidence                                                                 | Result |
| --------------------- | ------------------------------------------------------------------------ | ------ |
| Empty decision        | House evaluation remained draft with Calculate disabled                  | Pass   |
| Missing prerequisite  | UI displayed “Add at least two alternatives”                             | Pass   |
| Pending review        | Mock draft displayed manager-approval status, assumptions and confidence | Pass   |
| Alternative rejection | Rejecting one of two alternatives blocked Apply                          | Pass   |
| Editable alternative  | Alternative name edit succeeded without applying                         | Pass   |
| Editable weight       | Changing 55% to 50% updated accepted total from 100% to 95%              | Pass   |
| Mobile review         | 390 × 844 viewport had no horizontal overflow                            | Pass   |
| Browser health        | No errors or warnings                                                    | Pass   |
| AHP regression        | Car ranking recalculated with 0.00% consistency ratio                    | Pass   |

## Defect disposition

### AHP-001 — Calculation accepts fewer than two alternatives

**Previous severity:** High  
**Status:** Closed  
**Verification:** Domain exception, API 422 response, disabled UI control, explanatory blocker and legacy-state repair all passed.

## Test-data handling

A clearly labelled mock pending-review draft was temporarily attached to the house evaluation to exercise the manager-review UI. It was not applied. The mock was removed after testing, and the house evaluation remains a draft with zero alternatives. No paid OpenAI request was made.

## Recommendation

Proceed to the next prototype stage for a controlled live-AI acceptance test. Do not approve production or real procurement use yet. The next stage should explicitly authorize one paid setup request, verify that returned sources support the suggested items, exercise timeout/refusal/rate-limit behavior, and add authentication plus an immutable approval audit trail.
