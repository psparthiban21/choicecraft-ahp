# Architecture

## Decision boundary

ChoiceCraft keeps probabilistic assistance separate from deterministic decision logic:

```text
Decision objective --> suggested template --> editable criteria and weights
                                                 |
                                                 v
Reviewed evidence --> constraints --> deterministic AHP --> ranking + sensitivity
        ^
        |
Optional OpenAI research (pending human review)
```

OpenAI is used only to discover and summarize evidence about an alternative. Research output is stored with the selected model, source links, time and review state. It cannot write scores, constraints, pairwise comparisons or results.

## Suggested weights and AHP

Each curated template supplies human-readable criteria and suggested percentage weights. When direct weights are applied, ChoiceCraft creates the reciprocal comparison value `wᵢ / wⱼ` for each criterion pair. This produces a mathematically consistent AHP matrix. The user may then refine individual pairwise judgments through the Saaty-style comparison screen.

The AHP engine calculates geometric-mean priorities, `lambda max`, the Consistency Index and the Consistency Ratio using the Random Index table. Mandatory constraints are evaluated before weighted scores, so an ineligible alternative cannot compensate through another criterion.

## Runtime components

| Component          | Responsibility                                             |
| ------------------ | ---------------------------------------------------------- |
| Browser UI         | Decision canvas, templates, judgments, scoring and results |
| Express API        | Validation, orchestration and safe model-profile exposure  |
| Template library   | Domain starters and objective keyword recommendation       |
| AHP domain module  | Matrix, priorities, consistency, ranking and sensitivity   |
| Research service   | Optional OpenAI Responses API and web search               |
| PostgreSQL         | Decision documents and research artifacts                  |
| Kubernetes ingress | Local k3d entry point                                      |

## Production roadmap

Before production use, add OIDC/RBAC, immutable audit events, signed exports, evidence approval, multi-reviewer aggregation, encrypted backups, TLS, external secrets, network policies, accessibility testing and formal threat modeling.
